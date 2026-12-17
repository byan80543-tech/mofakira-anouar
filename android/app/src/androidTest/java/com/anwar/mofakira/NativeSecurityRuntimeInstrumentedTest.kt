package com.anwar.mofakira

import android.content.Context
import android.util.Base64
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
            val saved = NativeWritingStore.save(
                context,
                "اختبار سلامة التخزين",
                "هذا نص خاص لا ينبغي أن يظهر في ملف التفضيلات."
            )

            assertEquals("اختبار سلامة التخزين", saved.title)
            assertEquals("هذا نص خاص لا ينبغي أن يظهر في ملف التفضيلات.", saved.text)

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
    fun packagedProsodyClockPageMountsTheCanonicalTwelveStationDial() {
        assertNotNull(
            "The canonical clock HTML must be included in the APK assets.",
            context.assets.open("www/prosody/native-clock.html").use { it.readBytes().take(32).toByteArray() }
        )
        assertNotNull(
            "The canonical clock module must be included in the APK assets.",
            context.assets.open("www/prosody/anwar-prosody-clock.js").use { it.readBytes().take(32).toByteArray() }
        )

        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val pageReady = CountDownLatch(1)
        val domResult = AtomicReference<JSONObject?>()
        val loadDiagnostics = AtomicReference("لم تبدأ الصفحة بعد")

        try {
            scenario.onActivity { activity ->
                if (activity.isClockPageReady) {
                    pageReady.countDown()
                } else {
                    activity.onClockPageReadyForTest = { pageReady.countDown() }
                }
            }

            val didLoad = pageReady.await(30, TimeUnit.SECONDS)
            if (!didLoad) {
                scenario.onActivity { activity ->
                    loadDiagnostics.set(
                        "url=${activity.lastFinishedUrl}; error=${activity.lastMainFrameError}; " +
                            "current=${activity.clockWebView.url}"
                    )
                }
            }
            assertTrue(
                "The packaged prosody clock page did not finish loading. ${loadDiagnostics.get()}",
                didLoad
            )

            val domDeadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20)
            while (System.nanoTime() < domDeadline) {
                val probeLatch = CountDownLatch(1)
                scenario.onActivity { activity ->
                    activity.clockWebView.evaluateJavascript(
                        """
                        (() => {
                          const root = document.querySelector("#prosody-clock-game");
                          const dial = root?.querySelector(".prosody-clock-dial");
                          return {
                            root: Boolean(root),
                            scriptStarted: root?.dataset.clockScriptStarted ?? null,
                            state: root?.dataset.clockState ?? null,
                            mounted: root?.dataset.mounted ?? null,
                            dial: Boolean(dial),
                            stations: root?.querySelectorAll(".prosody-clock-station").length ?? 0,
                            error: root?.dataset.clockError ?? null
                          };
                        })()
                        """.trimIndent()
                    ) { value ->
                        domResult.set(runCatching { JSONObject(value ?: "{}") }.getOrNull())
                        probeLatch.countDown()
                    }
                }

                assertTrue(
                    "The clock DOM probe did not respond.",
                    probeLatch.await(3, TimeUnit.SECONDS)
                )
                val state = domResult.get()?.optString("state")
                if (state == "mounted" || state == "failed") break
                Thread.sleep(250)
            }

            val clockDom = domResult.get()
            assertNotNull(
                "The clock DOM did not expose initialization state: " + clockDom,
                clockDom
            )
            assertEquals(
                "The canonical clock module must finish mounting: " + clockDom,
                "mounted",
                clockDom?.optString("state")
            )
            assertEquals("true", clockDom?.optString("scriptStarted"))
            assertEquals("true", clockDom?.optString("mounted"))
            assertTrue("The original dial element must be present: " + clockDom, clockDom?.optBoolean("dial") == true)
            assertEquals("The original dial must contain twelve stations: " + clockDom, 12, clockDom?.optInt("stations"))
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
