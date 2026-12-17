package com.anwar.mofakira

import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat

/**
 * Presents the canonical prosody clock from the packaged web assets.
 *
 * The clock, its meter sequence, preferences and timing remain in
 * prosody/anwar-prosody-clock.js. This Activity is only a local, restricted
 * browser surface; it does not implement a second clock or prosody engine.
 */
class NativeProsodyClockActivity : ComponentActivity() {
    internal lateinit var clockWebView: WebView
        private set

    internal var isClockPageReady: Boolean = false
        private set

    internal var lastFinishedUrl: String? = null
        private set

    internal var lastMainFrameError: String? = null
        private set

    internal var onClockPageReadyForTest: (() -> Unit)? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.rgb(9, 38, 77)
        window.navigationBarColor = Color.rgb(9, 38, 77)
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(applicationContext))
            .build()

        clockWebView = WebView(this).apply {
            setBackgroundColor(Color.rgb(247, 243, 234))
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                javaScriptCanOpenWindowsAutomatically = false
                setSupportMultipleWindows(false)
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            }

            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    val uri = request?.url ?: return null
                    return if (isAppAssetsOrigin(uri)) {
                        assetLoader.shouldInterceptRequest(uri)
                    } else {
                        null
                    }
                }

                @Suppress("DEPRECATION")
                override fun shouldInterceptRequest(
                    view: WebView?,
                    url: String?
                ): WebResourceResponse? {
                    val uri = url?.let(Uri::parse) ?: return null
                    return if (isAppAssetsOrigin(uri)) {
                        assetLoader.shouldInterceptRequest(uri)
                    } else {
                        null
                    }
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean = !isAllowedLocalPage(request.url)

                override fun onPageCommitVisible(view: WebView?, url: String?) {
                    super.onPageCommitVisible(view, url)
                    markClockPageReady(url)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    lastFinishedUrl = url
                    markClockPageReady(url)
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    super.onReceivedError(view, request, error)
                    if (request?.isForMainFrame == true) {
                        lastMainFrameError = "WebView ${error?.errorCode}: ${error?.description}"
                    }
                }

                @Suppress("DEPRECATION")
                override fun onReceivedError(
                    view: WebView?,
                    errorCode: Int,
                    description: String?,
                    failingUrl: String?
                ) {
                    super.onReceivedError(view, errorCode, description, failingUrl)
                    lastMainFrameError = "WebView $errorCode: $description ($failingUrl)"
                }
            }
        }

        setContentView(
            clockWebView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (::clockWebView.isInitialized && clockWebView.canGoBack()) {
                    clockWebView.goBack()
                } else {
                    finish()
                }
            }
        })

        clockWebView.loadUrl(CLOCK_PAGE_URL)
    }

    private fun isAppAssetsOrigin(uri: Uri): Boolean =
        uri.scheme == "https" && uri.host == SITE_HOST

    private fun isAllowedLocalPage(uri: Uri): Boolean =
        isAppAssetsOrigin(uri) &&
            uri.path.orEmpty().startsWith(PACKAGED_WEB_PATH)

    private fun markClockPageReady(url: String?) {
        val uri = runCatching { Uri.parse(url ?: "") }.getOrNull() ?: return
        lastFinishedUrl = url
        if (uri.scheme == "https" &&
            uri.host == SITE_HOST &&
            uri.path == CLOCK_PAGE_PATH &&
            !isClockPageReady
        ) {
            isClockPageReady = true
            onClockPageReadyForTest?.invoke()
        }
    }

    override fun onDestroy() {
        if (::clockWebView.isInitialized) {
            clockWebView.stopLoading()
            clockWebView.loadUrl("about:blank")
            clockWebView.destroy()
        }
        onClockPageReadyForTest = null
        super.onDestroy()
    }

    companion object {
        private const val SITE_HOST = "appassets.androidplatform.net"
        private const val PACKAGED_WEB_PATH = "/assets/www/"
        private const val CLOCK_PAGE_PATH = "/assets/www/prosody/native-clock.html"
        private const val CLOCK_PAGE_URL = "https://$SITE_HOST$CLOCK_PAGE_PATH"
    }
}
