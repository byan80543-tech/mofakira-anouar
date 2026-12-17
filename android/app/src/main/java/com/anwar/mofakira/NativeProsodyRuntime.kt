package com.anwar.mofakira

import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.util.ArrayDeque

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

internal class NativeProsodyRuntime(
    context: Context,
    private val webView: WebView
) {
    private data class PendingRequest(
        val id: Long,
        val text: String,
        val callback: (NativeProsodyResult) -> Unit,
        var timeout: Runnable? = null
    )

    private val appContext = context.applicationContext
    private val mainHandler = Handler(Looper.getMainLooper())
    private val pending = linkedMapOf<Long, PendingRequest>()
    private val queued = ArrayDeque<PendingRequest>()
    private var nextRequestId = 1L
    private var ready = false
    private var destroyed = false
    private var unavailableReason: String? = null
    private val engineReadyTimeout = Runnable {
        if (!ready && !destroyed) {
            unavailableReason = "تعذر تهيئة محرك ميزان أنوار المحلي؛ تحقق من ملفات التطبيق ثم أعد فتح المحرر."
            failQueued(unavailableReason!!)
        }
    }

    fun attach() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            unavailableReason = "يتطلب محرك التحليل تحديث مكوّن Android System WebView."
            return
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(appContext))
            .build()

        webView.setBackgroundColor(Color.TRANSPARENT)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        WebViewCompat.addWebMessageListener(
            webView,
            "AnwarProsodyNativeBridge",
            setOf(SITE_ORIGIN)
        ) { _, message: WebMessageCompat, sourceOrigin, isMainFrame, _ ->
            if (isMainFrame && sourceOrigin.toString().trimEnd('/') == SITE_ORIGIN &&
                Uri.parse(webView.url ?: "").path == BRIDGE_PATH) {
                handleEngineMessage(message.data)
            }
        }

        webView.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                return assetLoader.shouldInterceptRequest(uri)
            }

            @Suppress("DEPRECATION")
            override fun shouldInterceptRequest(
                view: WebView?,
                url: String?
            ): WebResourceResponse? {
                return url?.let { assetLoader.shouldInterceptRequest(Uri.parse(it)) }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url
                return !(uri.scheme == "https" &&
                    uri.host == SITE_HOST &&
                    uri.path == BRIDGE_PATH)
            }
        }

        mainHandler.postDelayed(engineReadyTimeout, ENGINE_READY_TIMEOUT_MS)
        webView.loadUrl(BRIDGE_URL)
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

        val request = PendingRequest(nextRequestId++, source, callback)
        queued.addLast(request)
        dispatchQueued()
    }

    private fun dispatchQueued() {
        if (!ready || destroyed) return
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

            val payload = JSONObject()
                .put("requestId", request.id)
                .put("text", request.text)
                .toString()
            webView.evaluateJavascript("window.analyzeNativePoem($payload);", null)
        }
    }

    private fun handleEngineMessage(raw: String?) {
        if (destroyed || raw.isNullOrBlank() || raw.length > MAX_RESPONSE_CHARS) return
        val message = runCatching { JSONObject(raw) }.getOrNull() ?: return
        when (message.optString("type")) {
            "ready" -> {
                if (message.optInt("version", -1) != 1) {
                    unavailableReason = "إصدار جسر ميزان أنوار غير متوافق."
                    failQueued(unavailableReason!!)
                } else {
                    ready = true
                    mainHandler.removeCallbacks(engineReadyTimeout)
                    dispatchQueued()
                }
            }
            "result" -> {
                val requestId = message.optLong("requestId", -1L)
                if (requestId <= 0L) return
                if (!message.optBoolean("success", false)) {
                    finishRequest(requestId, failure(message.optString("error").ifBlank {
                        "تعذر تحليل النص."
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
        }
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
        pending.keys.toList().forEach { finishRequest(it, failure("أُغلقت جلسة التحليل.")) }
        mainHandler.removeCallbacks(engineReadyTimeout)
        mainHandler.removeCallbacksAndMessages(null)
    }

    private fun failure(message: String) = NativeProsodyResult(
        success = false,
        error = message
    )

    companion object {
        private const val SITE_HOST = "appassets.androidplatform.net"
        private const val SITE_ORIGIN = "https://appassets.androidplatform.net"
        private const val BRIDGE_PATH = "/assets/www/prosody/native-editor-bridge.html"
        private const val BRIDGE_URL = SITE_ORIGIN + BRIDGE_PATH
        private const val MAX_INPUT_CHARS = 32_000
        private const val MAX_RESPONSE_CHARS = 64 * 1024
        private const val MAX_PENDING_REQUESTS = 2
        private const val REQUEST_TIMEOUT_MS = 90_000L
        private const val ENGINE_READY_TIMEOUT_MS = 20_000L
    }
}
