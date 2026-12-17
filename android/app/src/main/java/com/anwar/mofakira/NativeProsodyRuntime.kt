package com.anwar.mofakira

import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.javascriptengine.JavaScriptIsolate
import androidx.javascriptengine.JavaScriptSandbox
import org.json.JSONObject
import java.util.ArrayDeque
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

internal data class NativeProsodyResult(
    val success: Boolean,
    val meterStatus: String = "unknown",
    val meterName: String = "",
    val meterMessage: String = "",
    val verseCount: Int = 0,
    val compatibleVerses: Int = 0,
    val isSingleHemistich: Boolean = false,
    val qafiyaStatus: String = "unknown",
    val qafiyaMessage: String = "",
    val rawiLetter: String? = null,
    val error: String? = null
)

/**
 * Runs the canonical Anwar prosody modules in AndroidX's isolated JavaScript
 * engine. It creates no WebView, DOM, browser page or JavaScript interface.
 * The editor and every visible control remain native Android Views.
 *
 * The runtime is intentionally capability-checked: devices that cannot host
 * the isolated engine receive an explicit error instead of falling back to
 * a hidden browser view.
 */
internal class NativeProsodyRuntime(context: Context) {
    private data class PendingRequest(
        val id: Long,
        val text: String,
        val callback: (NativeProsodyResult) -> Unit,
        var timeout: Runnable? = null
    )

    private val appContext = context.applicationContext
    private val mainHandler = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private val pending = linkedMapOf<Long, PendingRequest>()
    private val queued = ArrayDeque<PendingRequest>()
    @Volatile private var sandbox: JavaScriptSandbox? = null
    @Volatile private var isolate: JavaScriptIsolate? = null
    @Volatile private var promiseReturnSupported = false
    @Volatile private var destroyed = false
    @Volatile private var unavailableReason: String? = null
    private var ready = false
    private var nextRequestId = 1L

    private val engineReadyTimeout = Runnable {
        if (!ready && !destroyed) {
            unavailableReason = "تعذّر تشغيل محرك ميزان أنوار المعزول؛ تحقق من تحديث مكوّن Android المسؤول عن JavaScript."
            failQueued(unavailableReason!!)
        }
    }

    fun attach() {
        if (destroyed) return
        mainHandler.postDelayed(engineReadyTimeout, ENGINE_READY_TIMEOUT_MS)
        worker.execute {
            try {
                if (!JavaScriptSandbox.isSupported()) {
                    throw UnsupportedOperationException(
                        "يتطلب التحليل المعزول Android 8.0 أو أحدث ومكوّن Android يدعم JavaScriptEngine."
                    )
                }

                val connected = JavaScriptSandbox.createConnectedInstanceAsync(appContext)
                    .get(SANDBOX_START_TIMEOUT_MS, TimeUnit.MILLISECONDS)
                sandbox = connected
                promiseReturnSupported = connected.isFeatureSupported(
                    JavaScriptSandbox.JS_FEATURE_PROMISE_RETURN
                )
                val js = connected.createIsolate()
                isolate = js

                val bundleReady = loadCanonicalBundle(js)
                if (bundleReady != "function") {
                    throw IllegalStateException("حزمة محرك العروض المحلية غير مكتملة.")
                }

                mainHandler.post {
                    if (destroyed) return@post
                    ready = true
                    mainHandler.removeCallbacks(engineReadyTimeout)
                    dispatchQueued()
                }
            } catch (error: Exception) {
                val reason = error.message?.take(400)
                    ?.ifBlank { null }
                    ?: "تعذّر تهيئة محرك ميزان أنوار المعزول."
                mainHandler.post {
                    if (destroyed) return@post
                    unavailableReason = reason
                    failQueued(reason)
                }
                closeEngine()
            }
        }
    }

    private fun loadCanonicalBundle(js: JavaScriptIsolate): String {
        val assetName = "native-prosody-engine.js"
        val currentSandbox = sandbox
            ?: throw IllegalStateException("محرك JavaScript غير متصل.")

        val loadedFromDescriptor = if (
            currentSandbox.isFeatureSupported(JavaScriptSandbox.JS_FEATURE_EVALUATE_FROM_FD)
        ) {
            runCatching {
                appContext.assets.openFd(assetName).use { descriptor ->
                    js.evaluateJavaScriptAsync(descriptor)
                        .get(BUNDLE_LOAD_TIMEOUT_MS, TimeUnit.MILLISECONDS)
                }
                true
            }.getOrDefault(false)
        } else {
            false
        }

        if (!loadedFromDescriptor) {
            val source = appContext.assets.open(assetName).bufferedReader(Charsets.UTF_8).use { it.readText() }
            require(source.isNotBlank() && source.length <= MAX_BUNDLE_CHARS) {
                "حزمة محرك العروض المحلية فارغة أو تجاوزت الحد الآمن."
            }
            js.evaluateJavaScriptAsync(source)
                .get(BUNDLE_LOAD_TIMEOUT_MS, TimeUnit.MILLISECONDS)
        }

        return js.evaluateJavaScriptAsync(
            "typeof globalThis.analyzeNativePoem"
        ).get(BUNDLE_LOAD_TIMEOUT_MS, TimeUnit.MILLISECONDS)
    }

    fun analyze(text: String, callback: (NativeProsodyResult) -> Unit) {
        check(Looper.myLooper() == Looper.getMainLooper()) {
            "Native prosody requests must be started on the main thread."
        }
        if (destroyed) {
            callback(failure("أُغلقت جلسة التحليل. أعد فتح المحرر للمحاولة."))
            return
        }
        val source = text.trim()
        if (source.isEmpty()) {
            callback(failure("اكتب شطرًا أو قصيدة قبل الفحص."))
            return
        }
        if (source.length > MAX_INPUT_CHARS) {
            callback(failure("النص أطول من الحد المسموح للفحص في جلسة واحدة."))
            return
        }
        if (!unavailableReason.isNullOrBlank()) {
            callback(failure(unavailableReason!!))
            return
        }
        if (pending.size + queued.size >= MAX_PENDING_REQUESTS) {
            callback(failure("ينفّذ الميزان طلبًا سابقًا؛ انتظر اكتماله ثم أعد الفحص."))
            return
        }

        queued.addLast(PendingRequest(nextRequestId++, source, callback))
        dispatchQueued()
    }

    private fun dispatchQueued() {
        if (!ready || destroyed || isolate == null) return
        while (queued.isNotEmpty() && pending.size < MAX_PENDING_REQUESTS) {
            val request = queued.removeFirst()
            pending[request.id] = request
            request.timeout = Runnable {
                finishRequest(
                    request.id,
                    failure("استغرق تحليل النص وقتًا أطول من المعتاد؛ أبقِ المسودة محفوظة وأعد المحاولة.")
                )
            }
            mainHandler.postDelayed(request.timeout!!, REQUEST_TIMEOUT_MS)

            worker.execute {
                try {
                    val raw = evaluateRequest(request)
                    mainHandler.post { handleEngineMessage(raw) }
                } catch (error: Exception) {
                    val reason = error.message?.take(400)
                        ?.ifBlank { null }
                        ?: "تعذّر تحليل النص بالمحرك المحلي."
                    mainHandler.post { finishRequest(request.id, failure(reason)) }
                }
            }
        }
    }

    private fun evaluateRequest(request: PendingRequest): String {
        val js = isolate ?: throw IllegalStateException("محرك العروض غير متاح.")
        val payload = JSONObject()
            .put("requestId", request.id)
            .put("text", request.text)
            .toString()

        if (promiseReturnSupported) {
            val script = "(async()=>{" +
                "globalThis.__ANWAR_NATIVE_RESPONSE='';" +
                "await globalThis.analyzeNativePoem($payload);" +
                "return String(globalThis.__ANWAR_NATIVE_RESPONSE||'');" +
                "})()"
            return js.evaluateJavaScriptAsync(script)
                .get(REQUEST_TIMEOUT_MS, TimeUnit.MILLISECONDS)
        }

        val startScript = "(globalThis.__ANWAR_NATIVE_RESPONSE=''," +
            "globalThis.analyzeNativePoem($payload),'started')"
        js.evaluateJavaScriptAsync(startScript)
            .get(BUNDLE_LOAD_TIMEOUT_MS, TimeUnit.MILLISECONDS)

        val deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(REQUEST_TIMEOUT_MS)
        while (!destroyed && System.nanoTime() < deadline) {
            val raw = js.evaluateJavaScriptAsync(
                "String(globalThis.__ANWAR_NATIVE_RESPONSE||'')"
            ).get(POLL_TIMEOUT_MS, TimeUnit.MILLISECONDS)
            if (raw.isNotBlank()) return raw
            Thread.sleep(POLL_INTERVAL_MS)
        }
        throw IllegalStateException("انتهت مهلة تحليل النص.")
    }

    private fun handleEngineMessage(raw: String?) {
        if (destroyed || raw.isNullOrBlank() || raw.length > MAX_RESPONSE_CHARS) return
        val message = runCatching { JSONObject(raw) }.getOrNull() ?: return
        if (message.optString("type") != "result") return
        val requestId = message.optLong("requestId", -1L)
        if (requestId <= 0L) return
        if (!message.optBoolean("success", false)) {
            finishRequest(requestId, failure(message.optString("error").ifBlank {
                "تعذّر تحليل النص."
            }))
            return
        }

        val result = message.optJSONObject("result") ?: return
        val meter = result.optJSONObject("meter") ?: JSONObject()
        val qafiya = result.optJSONObject("qafiya") ?: JSONObject()
        finishRequest(
            requestId,
            NativeProsodyResult(
                success = true,
                meterStatus = meter.optString("status", "unknown"),
                meterName = meter.optString("meter", ""),
                meterMessage = meter.optString("message", ""),
                verseCount = meter.optInt("totalVerses", result.optInt("verseCount", 0)),
                compatibleVerses = meter.optInt("compatibleVerses", 0),
                isSingleHemistich = meter.optBoolean("isSingleHemistich", false),
                qafiyaStatus = qafiya.optString("status", "unknown"),
                qafiyaMessage = qafiya.optString("message", ""),
                rawiLetter = qafiya.optString("rawiLetter").takeIf { it.isNotBlank() }
            )
        )
    }

    private fun finishRequest(id: Long, result: NativeProsodyResult) {
        val request = pending.remove(id) ?: return
        request.timeout?.let(mainHandler::removeCallbacks)
        request.callback(result)
    }

    private fun failQueued(reason: String) {
        while (queued.isNotEmpty()) {
            queued.removeFirst().callback(failure(reason))
        }
    }

    fun destroy() {
        if (destroyed) return
        destroyed = true
        ready = false
        failQueued("أُغلقت جلسة التحليل.")
        pending.keys.toList().forEach {
            finishRequest(it, failure("أُغلقت جلسة التحليل."))
        }
        mainHandler.removeCallbacks(engineReadyTimeout)
        worker.execute { closeEngine() }
        worker.shutdown()
    }

    private fun closeEngine() {
        runCatching { isolate?.close() }
        isolate = null
        runCatching { sandbox?.close() }
        sandbox = null
    }

    private fun failure(message: String) = NativeProsodyResult(
        success = false,
        error = message
    )

    companion object {
        private const val MAX_INPUT_CHARS = 32_000
        private const val MAX_RESPONSE_CHARS = 64 * 1024
        private const val MAX_BUNDLE_CHARS = 4 * 1024 * 1024
        private const val MAX_PENDING_REQUESTS = 1
        private const val ENGINE_READY_TIMEOUT_MS = 30_000L
        private const val SANDBOX_START_TIMEOUT_MS = 25L * 1000L
        private const val BUNDLE_LOAD_TIMEOUT_MS = 45L * 1000L
        private const val REQUEST_TIMEOUT_MS = 90L * 1000L
        private const val POLL_TIMEOUT_MS = 10L * 1000L
        private const val POLL_INTERVAL_MS = 200L
    }
}
