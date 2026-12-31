package com.anwar.mofakira

import android.content.Context
import android.content.Intent
import android.util.Base64
import android.view.ViewGroup
import androidx.test.core.app.ActivityScenario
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
import java.security.KeyStore
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import javax.crypto.SecretKey

@RunWith(AndroidJUnit4::class)
class NativeSecurityRuntimeInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun encryptedWritingDraftIsOpaqueAndTamperEvident() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        runCatching { NativeWritingStore.exportSnapshot(context) }.getOrNull()?.let {
            runCatching { NativeWritingStore.removeSnapshot(context, it) }
        }
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        NativeEncryptedFileStore.remove(context, WRITING_NAMESPACE)
        var currentChunkId: String? = null
        val draftFile = java.io.File(
            java.io.File(context.filesDir, FILE_DIRECTORY),
            "$WRITING_NAMESPACE.enc"
        )

        try {
            val formats = listOf(
                NativeWritingFormatSpan(0, 5, "bold"),
                NativeWritingFormatSpan(6, 11, "underline"),
                NativeWritingFormatSpan(12, 17, "strike"),
                NativeWritingFormatSpan(18, 23, "superscript"),
                NativeWritingFormatSpan(24, 29, "subscript"),
                NativeWritingFormatSpan(30, 34, "foreground", "#1F5AA6"),
                NativeWritingFormatSpan(35, 39, "background", "#FFF2A8"),
                NativeWritingFormatSpan(40, 44, "relative-size", "1.25")
            )
            val saved = NativeWritingStore.save(
                context,
                "اختبار سلامة التخزين",
                "هذا نص خاص لا ينبغي أن يظهر في ملف التفضيلات.",
                formats,
                fontSizeSp = 26,
                fontFamily = "serif",
                paperStyle = "cream",
                workType = "poem"
            )

            assertEquals("اختبار سلامة التخزين", saved.title)
            assertEquals("هذا نص خاص لا ينبغي أن يظهر في ملف التفضيلات.", saved.text)
            val restored = NativeWritingStore.load(context)
            assertEquals(formats, restored.formats)
            assertEquals(26, restored.fontSizeSp)
            assertEquals("serif", restored.fontFamily)
            assertEquals("cream", restored.paperStyle)
            assertEquals("poem", restored.workType)

            assertTrue("The encrypted metadata pointer must be stored in its app-private file.", draftFile.exists())
            val firstEncryptedFile = draftFile.readBytes()
            assertTrue(firstEncryptedFile.size > 32)
            val firstFileAsText = String(firstEncryptedFile, Charsets.UTF_8)
            assertFalse("Plaintext title must not be stored in the encrypted pointer.", firstFileAsText.contains(saved.title))
            assertFalse("Plaintext content must not be stored in the encrypted pointer.", firstFileAsText.contains(saved.text))
            val firstPortableSnapshot = requireNotNull(NativeWritingStore.exportSnapshot(context))
            assertEquals(saved, NativeWritingStore.parseSnapshot(firstPortableSnapshot))
            val firstPointer = requireNotNull(NativeEncryptedFileStore.readText(context, WRITING_NAMESPACE))
            assertEquals("anwar-native-writing-chunked-draft", JSONObject(firstPointer).getString("format"))
            assertFalse("The encrypted pointer must not duplicate the private text.", firstPointer.contains(saved.text))

            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = keyStore.getKey(FILE_KEY_ALIAS, null) as? SecretKey
            assertNotNull("The Android Keystore key must exist after the first encrypted write.", key)
            assertNull("The AES key must not be exportable as encoded key bytes.", key?.encoded)

            // A second verified write rotates the first authenticated pointer into the recovery copy.
            NativeWritingStore.save(context, "نسخة أحدث", "محتوى أحدث محفوظ محلياً")
            val currentPointer = requireNotNull(NativeEncryptedFileStore.readText(context, WRITING_NAMESPACE))
            currentChunkId = JSONObject(currentPointer).getJSONObject("storage").getString("id")
            val currentEncryptedFile = draftFile.readBytes()
            assertTrue(currentEncryptedFile.size > 32)

            val tamperedBytes = currentEncryptedFile.clone().apply {
                this[lastIndex] = (this[lastIndex].toInt() xor 1).toByte()
            }
            draftFile.writeBytes(tamperedBytes)

            val pointerRecovery = NativeEncryptedFileStore.read(
                context, WRITING_NAMESPACE, requireNotNull(key)
            ) ?: throw IllegalStateException("The encrypted recovery pointer should remain available.")
            try {
                assertTrue("A damaged primary pointer must recover from the prior authenticated pointer.", pointerRecovery.recoveredFromBackup)
                assertEquals(
                    "anwar-native-writing-chunked-draft",
                    JSONObject(String(pointerRecovery.plaintext, Charsets.UTF_8)).getString("format")
                )
            } finally {
                pointerRecovery.plaintext.fill(0)
            }

            val recoveredDraft = NativeWritingStore.load(context)
            assertTrue("A recovered writing draft must be marked read-only.", recoveredDraft.recoveredFromBackup)
            assertEquals(saved.title, recoveredDraft.title)
            assertEquals(saved.text, recoveredDraft.text)
            assertEquals(formats, recoveredDraft.formats)
            assertEquals(26, recoveredDraft.fontSizeSp)
            assertEquals("serif", recoveredDraft.fontFamily)
            assertEquals("cream", recoveredDraft.paperStyle)
            assertEquals("poem", recoveredDraft.workType)

            assertThrows(Exception::class.java) {
                NativeWritingStore.save(context, "محاولة استبدال", "بيانات جديدة")
            }
            assertTrue(
                "A failed authenticated write must leave the damaged primary pointer byte-for-byte unchanged.",
                tamperedBytes.contentEquals(draftFile.readBytes())
            )
        } finally {
            runCatching { NativeWritingStore.exportSnapshot(context) }.getOrNull()?.let {
                runCatching { NativeWritingStore.removeSnapshot(context, it) }
            }
            currentChunkId?.let { runCatching { NativeEncryptedChunkStore.remove(context, it) } }
            NativeEncryptedFileStore.remove(context, WRITING_NAMESPACE)
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    @Test
    fun encryptedEnvelopeCannotBeMovedAcrossNamespaces() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        val sourceNamespace = "instrumentation-source-" + UUID.randomUUID()
        val targetNamespace = "instrumentation-target-" + UUID.randomUUID()

        try {
            AnwarEncryptedStore.write(context, sourceNamespace, "بيانات مرتبطة بمساحتها الأصلية")
            val sourceEnvelope = requireNotNull(preferences.getString(sourceNamespace, null))
            assertTrue(preferences.edit().putString(targetNamespace, sourceEnvelope).commit())

            assertThrows(Exception::class.java) {
                AnwarEncryptedStore.read(context, targetNamespace)
            }
        } finally {
            preferences.edit()
                .remove(sourceNamespace)
                .remove(targetNamespace)
                .commit()
        }
    }

    @Test
    fun packagedIsolatedProsodyEngineExecutesTheCanonicalModules() {
        val scenario = ActivityScenario.launch(NativeProsodyBridgeTestHostActivity::class.java)
        val runtimeRef = AtomicReference<NativeProsodyRuntime?>()
        val resultRef = AtomicReference<NativeProsodyResult?>()
        val resultLatch = CountDownLatch(1)

        try {
            scenario.onActivity { activity ->
                val runtime = NativeProsodyRuntime(activity)
                runtimeRef.set(runtime)
                runtime.attach()
                runtime.analyze("كَتَبَ") { result ->
                    resultRef.set(result)
                    resultLatch.countDown()
                }
            }

            assertTrue(
                "The isolated prosody engine did not return before the test deadline.",
                resultLatch.await(100, TimeUnit.SECONDS)
            )
            val result = resultRef.get()
            assertNotNull("The runtime callback must return a structured result.", result)
            assertTrue("The packaged canonical prosody engine failed: " + result?.error, result?.success == true)
            assertTrue("A single input hemistich must retain its explicit result type.", result?.isSingleHemistich == true)
            assertEquals(
                "A single hemistich must not produce a poem-level rhyme verdict.",
                "insufficient-evidence",
                result?.qafiyaStatus
            )
            assertFalse("The analysis response should include a useful meter explanation.", result?.meterMessage.isNullOrBlank())
        } finally {
            runCatching {
                scenario.onActivity { runtimeRef.get()?.destroy() }
            }
            scenario.close()
        }
    }

    @Test
    fun packagedProsodyClockUsesNativeDialAndCanonicalClockData() {
        val catalog = NativeProsodyClockCatalog.load(context)
        assertEquals("The Android clock must expose the original sixteen meters.", 16, catalog.meters.size)
        assertEquals("The Android dial must expose twelve stations.", 12, catalog.stationCount)
        assertTrue("The canonical clock sequence must contain letters.", catalog.sequence.isNotEmpty())
        assertEquals(catalog.meters.first().key, catalog.tick(0).meterKey)
        catalog.meters.forEach { meter ->
            meter.feet.forEach { foot ->
                assertEquals(
                    "Every canonical foot must keep one binary symbol per letter.",
                    foot.letters.size,
                    foot.pattern.length
                )
            }
        }

        val launchIntent = Intent(context, NativeProsodyClockActivity::class.java)
            .putExtra(NativeProsodyClockActivity.EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST, true)
        val scenario = ActivityScenario.launch<NativeProsodyClockActivity>(launchIntent)
        try {
            scenario.onActivity { activity ->
                val content = activity.findViewById<ViewGroup>(android.R.id.content)
                assertTrue(
                    "The native Activity must attach its platform View hierarchy.",
                    content.childCount > 0
                )
                val clock = content.getChildAt(0)
                assertTrue(
                    "The clock must use its native Android View hierarchy.",
                    clock is NativeProsodyClockUi
                )
                val nativeClock = clock as NativeProsodyClockUi
                assertEquals(
                    "The custom dial view must be attached directly to the native clock.",
                    "NativeProsodyDialView",
                    nativeClock.dialView.javaClass.simpleName
                )
                assertTrue(
                    "The native dial must expose an accessible description.",
                    nativeClock.dialView.contentDescription.toString().contains("ساعة العروض")
                )
            }
        } finally {
            scenario.close()
        }
    }

    companion object {
        private const val STORE_FILE = "anwar_encrypted_preferences_v1"
        private const val WRITING_NAMESPACE = "native-writing-draft-v1"
        private const val FILE_DIRECTORY = "anwar-native-encrypted-documents"
        private const val FILE_KEY_ALIAS = "anwar_native_document_files_aes_gcm_v1"
    }
}
