package com.anwar.mofakira

import android.content.Context
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.io.IOException

@RunWith(AndroidJUnit4::class)
class NativeWritingChunkedStoreInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun longDraftUsesEncryptedChunksAndKeepsAnouarXPortableSnapshot() {
        val originalSnapshot = NativeWritingStore.exportSnapshot(context)
        val namespace = "native-writing-draft-v1"
        val text = buildString {
            repeat(6_000) { index ->
                append("أنوار — كتابة عربية طويلة 😀 — فقرة ")
                append(index)
                append(" — محفوظة محلياً — بِسْمِ اللَّهِ\n")
            }
        }
        val formats = listOf(
            NativeWritingFormatSpan(0, 6, "bold"),
            NativeWritingFormatSpan(10, 18, "underline")
        )
        val tables = listOf(
            NativeWritingTable("chunked-test-table", 1, 2, listOf("الصدر", "العجز"))
        )

        try {
            val first = NativeWritingStore.save(
                context = context,
                title = "اختبار التخزين المجزأ",
                text = text,
                formats = formats,
                tables = tables
            )
            val firstEnvelope = NativeEncryptedFileStore.readText(context, namespace)
                ?: throw AssertionError("The encrypted pointer envelope was not written.")
            val firstJson = JSONObject(firstEnvelope)
            assertEquals("anwar-native-writing-chunked-draft", firstJson.getString("format"))
            assertFalse("The encrypted metadata envelope must not duplicate private document text.", firstEnvelope.contains(text.take(128)))

            val firstStorageId = firstJson.getJSONObject("storage").getString("id")
            val firstMetadata = NativeEncryptedChunkStore.metadata(context, firstStorageId)
            assertNotNull(firstMetadata)
            assertTrue(firstMetadata!!.chunkCount > 1)
            assertEquals(text.length, firstMetadata.utf16Length)

            val portable = NativeWritingStore.exportSnapshot(context)
                ?: throw AssertionError("The portable AnouarX snapshot is missing.")
            val portableJson = JSONObject(portable)
            assertEquals("anwar-native-writing-draft", portableJson.getString("format"))
            assertEquals(1, portableJson.getInt("version"))
            assertEquals(text, portableJson.getString("text"))
            assertEquals(first, NativeWritingStore.parseSnapshot(portable))

            val pointerBeforeInterruptedSave = firstEnvelope
            assertThrows(IOException::class.java) {
                NativeWritingStore.save(
                    context = context,
                    title = "يجب ألا يعتمد هذا التعديل",
                    text = "محتوى مؤقت لا يجوز اعتماده",
                    chunkFaultInjector = { stage ->
                        if (stage == NativeEncryptedChunkStore.WriteStage.AFTER_STAGE_VERIFICATION) {
                            throw IOException("simulated interruption before chunk promotion")
                        }
                    }
                )
            }
            assertEquals(pointerBeforeInterruptedSave, NativeEncryptedFileStore.readText(context, namespace))
            assertEquals(first, NativeWritingStore.load(context))

            NativeWritingStore.save(
                context = context,
                title = "الجيل الثاني",
                text = "النسخة الثانية — محفوظة بمقاطع مستقلة 😀"
            )
            val secondEnvelope = NativeEncryptedFileStore.readText(context, namespace)
                ?: throw AssertionError("The second pointer envelope is missing.")
            val secondId = JSONObject(secondEnvelope).getJSONObject("storage").getString("id")
            assertNotNull("The prior chunk set must remain while it is the metadata backup.",
                NativeEncryptedChunkStore.metadata(context, firstStorageId))

            NativeWritingStore.save(
                context = context,
                title = "الجيل الثالث",
                text = "النسخة الثالثة — مع تدوير النسخ السابقة."
            )
            val current = NativeWritingStore.load(context)
            assertEquals("الجيل الثالث", current.title)
            assertNull("The obsolete chunk set must be removed only after the next pointer commits.",
                NativeEncryptedChunkStore.metadata(context, firstStorageId))
            assertNotNull("The immediately previous generation must remain available.",
                NativeEncryptedChunkStore.metadata(context, secondId))

            NativeWritingStore.restoreSnapshot(context, portable)
            assertEquals(first, NativeWritingStore.load(context))
            assertEquals(text, NativeWritingStore.parseSnapshot(
                NativeWritingStore.exportSnapshot(context)!!
            ).text)
        } finally {
            if (originalSnapshot != null) {
                NativeWritingStore.restoreSnapshot(context, originalSnapshot)
            } else {
                NativeWritingStore.exportSnapshot(context)?.let {
                    NativeWritingStore.removeSnapshot(context, it)
                }
            }
        }
    }

    @Test
    fun damagedCurrentChunkFallsBackToPreviousDraftReadOnlyAndKeepsAnouarXExportable() {
        val originalSnapshot = NativeWritingStore.exportSnapshot(context)
        val namespace = "native-writing-draft-v1"
        var cleanupSnapshot: String? = null

        try {
            val previous = NativeWritingStore.save(
                context = context,
                title = "النسخة السليمة السابقة",
                text = "هذه كتابة سليمة سابقة محفوظة في مقاطع مشفرة."
            )
            NativeWritingStore.save(
                context = context,
                title = "النسخة الحالية",
                text = "هذه النسخة الحالية سنفسد مقطعها للاختبار فقط."
            )
            val activePointer = NativeEncryptedFileStore.readText(context, namespace)
                ?: throw AssertionError("The current encrypted pointer is missing.")
            val currentId = JSONObject(activePointer).getJSONObject("storage").getString("id")
            val activeChunk = File(
                File(
                    File(context.filesDir, NativeEncryptedChunkStore.ROOT_DIRECTORY),
                    currentId
                ),
                NativeEncryptedChunkStore.ACTIVE_DIRECTORY + "/chunk-00000000.enc"
            )
            assertTrue("The current encrypted chunk must exist.", activeChunk.isFile)
            val damaged = activeChunk.readBytes().apply {
                this[lastIndex] = (this[lastIndex].toInt() xor 1).toByte()
            }
            activeChunk.writeBytes(damaged)

            val recovered = NativeWritingStore.load(context)
            assertTrue("A previous pointer fallback must be explicit and read-only.",
                recovered.recoveredFromBackup)
            assertEquals(previous, recovered.copy(recoveredFromBackup = false))

            val portable = NativeWritingStore.exportSnapshot(context)
                ?: throw AssertionError("The recovered portable AnouarX snapshot is missing.")
            val portableDraft = NativeWritingStore.parseSnapshot(portable)
            assertEquals(previous.title, portableDraft.title)
            assertEquals(previous.text, portableDraft.text)
            cleanupSnapshot = portable

            assertThrows(IllegalStateException::class.java) {
                NativeWritingStore.save(
                    context,
                    "لا يجوز تجاوز الاسترداد",
                    "لا ينبغي اعتماد نص جديد فوق النسخة المتضررة."
                )
            }
            assertEquals(previous, NativeWritingStore.load(context).copy(recoveredFromBackup = false))
        } finally {
            cleanupSnapshot = cleanupSnapshot ?: runCatching {
                NativeWritingStore.exportSnapshot(context)
            }.getOrNull()
            cleanupSnapshot?.let { runCatching { NativeWritingStore.removeSnapshot(context, it) } }
            if (originalSnapshot != null) {
                NativeWritingStore.restoreSnapshot(context, originalSnapshot)
            } else {
                NativeWritingStore.exportSnapshot(context)?.let {
                    NativeWritingStore.removeSnapshot(context, it)
                }
            }
        }
    }
}
