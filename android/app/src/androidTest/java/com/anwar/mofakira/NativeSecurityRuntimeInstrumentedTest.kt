package com.anwar.mofakira

import android.content.Context
import android.content.Intent
import android.util.Base64
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.FrameLayout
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
        preferences.edit().remove(WRITING_NAMESPACE).commit()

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

            val envelope = requireNotNull(preferences.getString(WRITING_NAMESPACE, null))
            assertFalse("Plaintext title must not be stored in the envelope.", envelope.contains(saved.title))
            assertFalse("Plaintext content must not be stored in the envelope.", envelope.contains(saved.text))

            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = keyStore.getKey(WRITING_KEY_ALIAS, null) as? SecretKey
            assertNotNull("The Android Keystore key must exist after the first encrypted write.", key)
            assertNull("The AES key must not be exportable as encoded key bytes.", key?.encoded)

            val tamperedEnvelope = JSONObject(envelope)
            val ciphertext = Base64.decode(
                tamperedEnvelope.getString("ciphertext"),
                Base64.NO_WRAP
            )
            assertTrue(ciphertext.size > 16)
            ciphertext[ciphertext.lastIndex] = (ciphertext.last().toInt() xor 1).toByte()
            tamperedEnvelope.put(
                "ciphertext",
                Base64.encodeToString(ciphertext, Base64.NO_WRAP)
            )
            val tamperedValue = tamperedEnvelope.toString()

            assertTrue(preferences.edit().putString(WRITING_NAMESPACE, tamperedValue).commit())
            assertThrows(Exception::class.java) {
                NativeWritingStore.load(context)
            }
            assertEquals(
                "A failed authenticated read must not erase or replace the damaged source envelope.",
                tamperedValue,
                preferences.getString(WRITING_NAMESPACE, null)
            )
            assertThrows(Exception::class.java) {
                NativeWritingStore.save(context, "محاولة استبدال", "بيانات جديدة")
            }
            assertEquals(
                "Saving over an unreadable draft must remain blocked.",
                tamperedValue,
                preferences.getString(WRITING_NAMESPACE, null)
            )
        } finally {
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
    fun packagedWebViewBridgeExecutesTheCanonicalProsodyModules() {
        val scenario = ActivityScenario.launch(NativeProsodyBridgeTestHostActivity::class.java)
        val runtimeRef = AtomicReference<NativeProsodyRuntime?>()
        val webViewRef = AtomicReference<WebView?>()
        val resultRef = AtomicReference<NativeProsodyResult?>()
        val resultLatch = CountDownLatch(1)

        try {
            scenario.onActivity { activity ->
                val webView = WebView(activity)
                webViewRef.set(webView)
                activity.setContentView(FrameLayout(activity).apply {
                    addView(webView, FrameLayout.LayoutParams(1, 1))
                })

                val runtime = NativeProsodyRuntime(activity, webView)
                runtimeRef.set(runtime)
                runtime.attach()
                runtime.analyze("كَتَبَ") { result ->
                    resultRef.set(result)
                    resultLatch.countDown()
                }
            }

            assertTrue(
                "The local bridge did not return an analysis result before the test deadline.",
                resultLatch.await(100, TimeUnit.SECONDS)
            )
            val result = resultRef.get()
            assertNotNull("The runtime callback must return a structured result.", result)
            assertTrue("The packaged shared prosody engine failed: " + result?.error, result?.success == true)
            assertTrue("A single input hemistich must retain its explicit result type.", result?.isSingleHemistich == true)
            assertEquals(
                "A single hemistich must not produce a poem-level rhyme verdict.",
                "insufficient-evidence",
                result?.qafiyaStatus
            )
            assertFalse("The analysis response should include a useful meter explanation.", result?.meterMessage.isNullOrBlank())
        } finally {
            runCatching {
                scenario.onActivity {
                    runtimeRef.get()?.destroy()
                    webViewRef.get()?.apply {
                        stopLoading()
                        destroy()
                    }
                }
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
                val dialAsView: android.view.View = nativeClock.dialView
                assertFalse(
                    "The native prosody dial must not use WebView.",
                    dialAsView is WebView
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
        private const val WRITING_KEY_ALIAS = "anwar_private_preferences_aes_gcm_v1"
    }
}
