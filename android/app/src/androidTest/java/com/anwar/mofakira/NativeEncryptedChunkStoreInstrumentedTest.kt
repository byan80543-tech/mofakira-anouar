package com.anwar.mofakira

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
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
import java.security.KeyStore
import java.util.UUID
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory

@RunWith(AndroidJUnit4::class)
class NativeEncryptedChunkStoreInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun storesArabicAndEmojiInAuthenticatedChunksAndReadsOnlyRequestedRanges() {
        val name = documentName()
        val uniqueSecret = "نص-مستند-سري-" + UUID.randomUUID()
        val text = buildString {
            repeat(12_000) { index ->
                append(uniqueSecret)
                append(" | بِسْمِ اللَّهِ | 😀 | الفقرة ")
                append(index)
                append('\n')
            }
        }

        try {
            val saved = NativeEncryptedChunkStore.save(context, name, text)
            assertTrue("A long document must be split into several encrypted chunks.", saved.chunkCount > 1)
            assertEquals(text.length, saved.utf16Length)

            val firstEnd = text.indexOf("😀")
            val firstRange = NativeEncryptedChunkStore.readRange(context, name, 0, firstEnd)
            assertNotNull(firstRange)
            assertEquals(text.substring(0, firstEnd), firstRange?.text)
            assertFalse(firstRange?.recoveredFromPreviousGeneration == true)

            val emojiStart = text.indexOf("😀")
            val emojiRange = NativeEncryptedChunkStore.readRange(
                context,
                name,
                emojiStart,
                emojiStart + "😀".length
            )
            assertEquals("😀", emojiRange?.text)

            val lastPhrase = text.lastIndexOf("الفقرة ")
            val tail = NativeEncryptedChunkStore.readRange(
                context,
                name,
                lastPhrase,
                text.length
            )
            assertEquals(text.substring(lastPhrase), tail?.text)

            val complete = NativeEncryptedChunkStore.readAll(context, name)
            assertNotNull(complete)
            assertEquals(text, complete?.text)
            assertFalse(complete?.recoveredFromPreviousGeneration == true)

            val active = File(documentRoot(name), NativeEncryptedChunkStore.ACTIVE_DIRECTORY)
            val storedFiles = active.listFiles()?.toList().orEmpty()
            assertTrue(storedFiles.any { it.name == "manifest.enc" })
            assertTrue(storedFiles.any { it.name.startsWith("chunk-") })
            storedFiles.forEach { file ->
                val asText = String(file.readBytes(), Charsets.UTF_8)
                assertFalse("Plaintext must not appear in an encrypted chunk or manifest.", asText.contains(uniqueSecret))
            }
        } finally {
            NativeEncryptedChunkStore.remove(context, name)
        }
    }

    @Test
    fun corruptedActiveChunkFallsBackToPreviousCommittedGeneration() {
        val name = documentName()
        val previousText = buildString {
            repeat(8_000) { append("النسخة السابقة 😀 — محفوظة — ") }
        }
        val currentText = buildString {
            repeat(8_000) { append("النسخة الحالية بِسْمِ اللَّهِ — ") }
        }

        try {
            NativeEncryptedChunkStore.save(context, name, previousText)
            NativeEncryptedChunkStore.save(context, name, currentText)

            val firstChunk = File(
                File(documentRoot(name), NativeEncryptedChunkStore.ACTIVE_DIRECTORY),
                "chunk-00000000.enc"
            )
            assertTrue(firstChunk.isFile)
            val tampered = firstChunk.readBytes().apply {
                this[lastIndex] = (this[lastIndex].toInt() xor 1).toByte()
            }
            firstChunk.writeBytes(tampered)

            assertThrows(Exception::class.java) {
                NativeEncryptedChunkStore.save(context, name, "محاولة استبدال الجيل التالف")
            }
            assertTrue(
                "A failed authenticated overwrite must retain the damaged active bytes for diagnosis.",
                tampered.contentEquals(firstChunk.readBytes())
            )

            val recoveryEnd = previousText.indexOf("😀")
            val recovered = NativeEncryptedChunkStore.readRange(context, name, 0, recoveryEnd)
            assertNotNull(recovered)
            assertEquals(previousText.substring(0, recoveryEnd), recovered?.text)
            assertTrue("Fallback must be reported, not hidden.", recovered?.recoveredFromPreviousGeneration == true)
        } finally {
            NativeEncryptedChunkStore.remove(context, name)
        }
    }

    @Test
    fun failedMidCommitRestoresThePreviousActiveGeneration() {
        val name = documentName()
        val original = buildString { repeat(2_000) { append("مسودة آمنة — 😀 — ") } }
        val replacement = buildString { repeat(2_000) { append("مسودة بديلة — العربية — ") } }

        try {
            NativeEncryptedChunkStore.save(context, name, original)
            assertThrows(IOException::class.java) {
                NativeEncryptedChunkStore.save(context, name, replacement) { stage ->
                    if (stage == NativeEncryptedChunkStore.WriteStage.AFTER_PREVIOUS_ROTATION) {
                        throw IOException("simulated process interruption")
                    }
                }
            }

            val restored = NativeEncryptedChunkStore.readAll(context, name)
            assertNotNull(restored)
            assertEquals(original, restored?.text)
            assertFalse(restored?.recoveredFromPreviousGeneration == true)
        } finally {
            NativeEncryptedChunkStore.remove(context, name)
        }
    }

    @Test
    fun emptyDocumentHasAnAuthenticatedEmptyManifest() {
        val name = documentName()
        try {
            val saved = NativeEncryptedChunkStore.save(context, name, "")
            assertEquals(0, saved.utf16Length)
            assertEquals(0, saved.chunkCount)
            val loaded = NativeEncryptedChunkStore.readAll(context, name)
            assertNotNull(loaded)
            assertEquals("", loaded?.text)
            assertEquals(0, NativeEncryptedChunkStore.metadata(context, name)?.chunkCount)
        } finally {
            NativeEncryptedChunkStore.remove(context, name)
        }
    }

    @Test
    fun refusesMalformedUnicodeAndPreservesExistingGeneration() {
        val name = documentName()
        val original = "مسودة صالحة 😀 لا تستبدلها"
        try {
            NativeEncryptedChunkStore.save(context, name, original)
            assertThrows(IllegalArgumentException::class.java) {
                NativeEncryptedChunkStore.save(context, name, "نص تالف \uD800")
            }
            val restored = NativeEncryptedChunkStore.readAll(context, name)
            assertEquals(original, restored?.text)
        } finally {
            NativeEncryptedChunkStore.remove(context, name)
        }
    }


    @Test
    fun freshChunkStoreKeyIsNonExportableAndUsesStrongBoxWhenAvailable() {
        val alias = "anwar_chunk_audit_" + UUID.randomUUID().toString().replace("-", "")
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        assertFalse("The isolated audit alias must be fresh.", keyStore.containsAlias(alias))

        try {
            val key = NativeEncryptedChunkStore.generateNewKeystoreKey(alias)
            assertNotNull(key)
            assertNull("AES key material must not be exportable.", key.encoded)

            val info = SecretKeyFactory.getInstance(
                KeyProperties.KEY_ALGORITHM_AES,
                "AndroidKeyStore"
            ).getKeySpec(key, KeyInfo::class.java) as KeyInfo
            assertEquals("The chunk-store key must remain AES-256.", 256, info.keySize)

            val hasStrongBox = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                context.packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)
            val level = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                info.securityLevel.toString()
            } else if (info.isInsideSecureHardware) {
                "hardware-backed (pre-API-31)"
            } else {
                "software-backed or unknown (pre-API-31)"
            }
            Log.i(
                "GoldenKeyProtectionAudit",
                "alias=$alias; level=$level; " +
                    "insideSecureHardware=${info.isInsideSecureHardware}; strongBoxFeature=$hasStrongBox"
            )

            if (hasStrongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                assertEquals(
                    "A newly generated key must use StrongBox when the device advertises StrongBox.",
                    KeyProperties.SECURITY_LEVEL_STRONGBOX,
                    info.securityLevel
                )
            } else if (hasStrongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                assertTrue(
                    "A newly generated key must be hardware-backed on a device advertising StrongBox.",
                    info.isInsideSecureHardware
                )
            }

            val plaintext = "مفتاح اختبار معزول لا يمس بيانات المستخدم — أنوار".toByteArray(Charsets.UTF_8)
            val cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(javax.crypto.Cipher.ENCRYPT_MODE, key)
            val iv = cipher.iv
            val encrypted = cipher.doFinal(plaintext)
            try {
                val open = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
                open.init(
                    javax.crypto.Cipher.DECRYPT_MODE,
                    key,
                    javax.crypto.spec.GCMParameterSpec(128, iv)
                )
                val restored = open.doFinal(encrypted)
                try {
                    assertTrue("The generated key must support authenticated round-trip.", plaintext.contentEquals(restored))
                } finally {
                    restored.fill(0)
                }
            } finally {
                plaintext.fill(0)
                iv.fill(0)
                encrypted.fill(0)
            }
        } finally {
            if (keyStore.containsAlias(alias)) keyStore.deleteEntry(alias)
        }
    }

    private fun documentName(): String = "instrumented-" + UUID.randomUUID().toString().replace("-", "")

    private fun documentRoot(name: String): File =
        File(File(context.filesDir, NativeEncryptedChunkStore.ROOT_DIRECTORY), name)
}
