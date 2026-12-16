package com.anwar.mofakira

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.WebChromeClient
import android.webkit.PermissionRequest
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebResourceResponse
import android.view.Gravity
import android.view.View
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import androidx.webkit.JavaScriptReplyProxy
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import java.security.KeyStore
import java.security.SecureRandom
import android.util.Base64
import com.anwar.mofakira.alarm.PrayerAlarmScheduler
import com.anwar.mofakira.alarm.PrayerRefreshWorker
import com.anwar.mofakira.playback.AdhanPlaybackService
import com.anwar.mofakira.playback.VoiceCatalog
import com.anwar.anwarx.AnouarXLibraryStore
import com.anwar.anwarx.MainActivity as AnouarXReaderActivity
import java.nio.charset.StandardCharsets
import org.json.JSONObject

/**
 * Compatibility surface for the complete existing notebook.
 *
 * This activity intentionally remains available while native feature screens
 * are migrated one by one. Do not remove it until feature parity and migration
 * of user data have been verified.
 */
class LegacyWebActivity : Activity() {
    private lateinit var webView: WebView
    private var appUpdateManager: AppUpdateManager? = null
    private var unsupportedVoiceToastShown = false
    private var pendingWebMicrophoneRequest: PermissionRequest? = null
    private var pendingVaultReply: JavaScriptReplyProxy? = null
    private var pendingVaultAction: String? = null
    private var pendingVaultPassword: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(9, 38, 77)
        window.navigationBarColor = android.graphics.Color.rgb(9, 38, 77)

        // Package the complete, original PWA inside the APK. The HTTPS-style
        // appassets origin keeps same-origin storage/fetch behavior without file:// access.
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.rgb(247, 243, 234))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread { handleWebPermissionRequest(request) }
                }

                override fun onPermissionRequestCanceled(request: PermissionRequest) {
                    runOnUiThread {
                        if (pendingWebMicrophoneRequest === request) {
                            pendingWebMicrophoneRequest = null
                        }
                    }
                }
            }
            webViewClient = object : WebViewClientCompat() {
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
                    if (uri.scheme == "https" && uri.host == SITE_HOST) return false
                    return if (uri.scheme == "https" || uri.scheme == "http" || uri.scheme == "mailto" || uri.scheme == "tel") {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                            true
                        } catch (_: Exception) {
                            true
                        }
                    } else {
                        true
                    }
                }
            }
        }
        val appRoot = FrameLayout(this).apply {
            addView(webView, FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            ))
        }
        val updateButton = ImageButton(this).apply {
            visibility = View.GONE
            contentDescription = "تحديث جديد متاح لمفكرة أنوار"
            setImageResource(R.drawable.ic_update_available)
            scaleType = android.widget.ImageView.ScaleType.CENTER_INSIDE
            setPadding(dp(12), dp(12), dp(12), dp(12))
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.rgb(9, 57, 49))
                setStroke(dp(2), Color.rgb(213, 175, 97))
            }
            elevation = dp(8).toFloat()
            isFocusable = true
        }
        appRoot.addView(
            updateButton,
            FrameLayout.LayoutParams(dp(48), dp(48), Gravity.TOP or Gravity.END).apply {
                topMargin = dp(12)
                marginEnd = dp(12)
            }
        )
        setContentView(appRoot)
        appUpdateManager = AppUpdateManager(this, updateButton).also { it.start() }

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(
                webView,
                "AnwarVaultBridge",
                setOf(SITE_ORIGIN)
            ) { _, message, sourceOrigin, isMainFrame, replyProxy ->
                if (isMainFrame && sourceOrigin.toString().trimEnd('/') == SITE_ORIGIN) {
                    message.data?.let { handleVaultBridgeMessage(it, replyProxy) }
                }
            }
            WebViewCompat.addWebMessageListener(
                webView,
                "AnwarAndroidBridge",
                setOf(SITE_ORIGIN)
            ) { _, message, sourceOrigin, isMainFrame, _ ->
                if (isMainFrame && sourceOrigin.toString().trimEnd('/') == SITE_ORIGIN) {
                    message.data?.let { handleAndroidNavigationMessage(it) }
                }
            }

            WebViewCompat.addWebMessageListener(
                webView,
                "AnwarAdhanBridge",
                setOf(SITE_ORIGIN)
            ) { _, message, sourceOrigin, isMainFrame, _ ->
                if (isMainFrame && sourceOrigin.toString().trimEnd('/') == SITE_ORIGIN) {
                    val data = message.data
                    if (data != null) onPrayerSettingsFromWeb(data)
                }
            }

            WebViewCompat.addWebMessageListener(
                webView,
                "AnouarDocumentBridge",
                setOf(SITE_ORIGIN)
            ) { _, message, sourceOrigin, isMainFrame, replyProxy ->
                if (isMainFrame && sourceOrigin.toString().trimEnd('/') == SITE_ORIGIN) {
                    message.data?.let { handleAnouarXDocumentMessage(it, replyProxy) }
                }
            }
        } else {
            Toast.makeText(
                this, "حدّث مكوّن Android System WebView لتفعيل الأذان في الخلفية",
                Toast.LENGTH_LONG
            ).show()
        }

        webView.loadUrl(SITE_URL)
    }

    /**
     * Opens only the two reviewed, internal Android destinations exposed by the
     * archive panel. The caller must be the top-level page on the packaged origin;
     * no component names, URLs, extras, or arbitrary intents are accepted.
     */
    private fun handleAndroidNavigationMessage(payload: String) {
        if (isFinishing || isDestroyed || payload.length !in 1..256) return
        val request = runCatching { JSONObject(payload) }.getOrNull() ?: return
        if (request.optString("type") != "OPEN_NATIVE_SCREEN" ||
            request.optInt("version", -1) != 1
        ) return

        val destination = when (request.optString("screen")) {
            "notebook" -> NativeNotebookActivity::class.java
            "services" -> ReligiousGateActivity::class.java
            else -> return
        }
        runOnUiThread {
            if (!isFinishing && !isDestroyed) {
                startActivity(Intent(this, destination))
            }
        }
    }

    /**
     * Receives the already-encrypted portable AnouarX document produced by the
     * notebook export button. The encrypted bytes are copied into the same
     * app-private library used by the embedded reader; no Downloads handoff,
     * external package lookup, or plaintext round-trip is involved.
     */
    private fun handleAnouarXDocumentMessage(
        payload: String,
        reply: JavaScriptReplyProxy
    ) {
        if (isFinishing || isDestroyed || payload.length > MAX_ANOUARX_HANDOFF_CHARS) {
            replyAnouarXDocument(reply, "", false, "تعذّر قبول وثيقة AnouarX؛ حجم الطلب غير صالح.")
            return
        }

        val request = runCatching { JSONObject(payload) }.getOrNull()
        if (request == null || request.optString("type") != "ANOUARX_IMPORT"
            || request.optInt("version", -1) != 1
        ) {
            replyAnouarXDocument(reply, "", false, "طلب استلام وثيقة AnouarX غير صالح.")
            return
        }

        val requestId = request.optString("requestId").take(80)
        val fileName = request.optString("fileName").take(240)
            .ifBlank { "AnouarX.anouarx" }
        val documentJson = request.optString("document")
        if (documentJson.isBlank()) {
            replyAnouarXDocument(reply, requestId, false, "لم تصل بيانات الوثيقة المشفّرة.")
            return
        }

        val encryptedBytes = documentJson.toByteArray(StandardCharsets.UTF_8)
        if (encryptedBytes.isEmpty() || encryptedBytes.size > MAX_ANOUARX_DOCUMENT_BYTES) {
            encryptedBytes.fill(0)
            replyAnouarXDocument(reply, requestId, false, "تجاوزت الوثيقة حد AnouarX المسموح.")
            return
        }

        Thread({
            try {
                val result = AnouarXLibraryStore.getInstance(this).importDocument(encryptedBytes, fileName)
                val itemId = result.getString("id")
                val duplicate = result.optBoolean("duplicate", false)
                val repaired = result.optBoolean("repaired", false)
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    replyAnouarXDocument(
                        reply,
                        requestId,
                        true,
                        if (repaired) "أُصلحت النسخة المحلية من الوثيقة السليمة."
                        else if (duplicate) "العمل موجود بالفعل في مكتبتك المحلية."
                        else "وصل العمل إلى مكتبة AnouarX المحلية."
                    )
                    Toast.makeText(
                        this,
                        if (repaired) "تم إصلاح نسخة AnouarX المحلية"
                        else if (duplicate) "العمل موجود في مكتبة AnouarX"
                        else "أُضيف العمل إلى مكتبة AnouarX",
                        Toast.LENGTH_SHORT
                    ).show()
                    startActivity(
                        Intent(this, AnouarXReaderActivity::class.java).apply {
                            putExtra(AnouarXReaderActivity.EXTRA_OPEN_LIBRARY_ITEM_ID, itemId)
                        }
                    )
                }
            } catch (error: Exception) {
                val message = error.message
                    ?.replace(Regex("[\\u0000-\\u001f\\u007f]"), " ")
                    ?.take(220)
                    ?.ifBlank { null }
                    ?: "تعذّر إدخال العمل إلى مكتبة AnouarX؛ بقيت المفكرة كما هي."
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        replyAnouarXDocument(reply, requestId, false, message)
                        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
                    }
                }
            } finally {
                encryptedBytes.fill(0)
            }
        }, "AnouarX-in-app-handoff").start()
    }

    private fun replyAnouarXDocument(
        reply: JavaScriptReplyProxy,
        requestId: String,
        success: Boolean,
        message: String
    ) {
        val response = JSONObject()
            .put("type", "ANOUARX_IMPORT_RESULT")
            .put("requestId", requestId)
            .put("state", if (success) "success" else "error")
            .put("message", message)
        runCatching { reply.postMessage(response.toString()) }
    }

    private fun handleVaultBridgeMessage(payload: String, reply: JavaScriptReplyProxy) {
        if (isFinishing || isDestroyed || payload.length > 20_000) {
            replyVault(reply, "", false, "invalid_request", "تعذّر قبول طلب فتح الخزنة.")
            return
        }
        val request = runCatching { org.json.JSONObject(payload) }.getOrNull()
        if (request == null) {
            replyVault(reply, "", false, "invalid_request", "طلب فتح الخزنة غير صالح.")
            return
        }
        val id = request.optString("id").take(100)
        val action = request.optString("action")
        val body = request.optJSONObject("payload") ?: org.json.JSONObject()
        if (id.isBlank() || id.any { Character.isISOControl(it) }) {
            replyVault(reply, id, false, "invalid_request", "معرّف الطلب غير صالح.")
            return
        }
        when (action) {
            "setup" -> {
                val password = body.optString("password")
                if (password.length !in 12..512) {
                    replyVault(reply, id, false, "invalid_password", "كلمة المرور الأساسية غير صالحة.")
                    return
                }
                beginVaultDeviceAuthentication("setup", password, reply, id)
            }
            "unlock" -> {
                val prefs = getSharedPreferences(VAULT_UNLOCK_PREFS, MODE_PRIVATE)
                if (!prefs.contains(VAULT_UNLOCK_RECORD)) {
                    replyVault(reply, id, false, "needs_setup", "اربط قفل الجهاز أولًا.")
                    return
                }
                beginVaultDeviceAuthentication("unlock", null, reply, id)
            }
            "disable" -> {
                val cleared = getSharedPreferences(VAULT_UNLOCK_PREFS, MODE_PRIVATE).edit()
                    .remove(VAULT_UNLOCK_RECORD).commit()
                if (!cleared) {
                    replyVault(reply, id, false, "storage_unavailable", "تعذّر تعطيل اعتماد الهاتف. لم نحذف مفتاح الحماية.")
                    return
                }
                runCatching {
                    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
                    if (store.containsAlias(VAULT_UNLOCK_KEY_ALIAS)) store.deleteEntry(VAULT_UNLOCK_KEY_ALIAS)
                }
                replyVault(reply, id, true)
            }
            else -> replyVault(reply, id, false, "invalid_action", "طلب فتح الخزنة غير معروف.")
        }
    }

    private fun beginVaultDeviceAuthentication(
        action: String,
        password: String?,
        reply: JavaScriptReplyProxy,
        requestId: String
    ) {
        if (pendingVaultReply != null) {
            replyVault(reply, requestId, false, "busy", "يوجد تحقق آخر قيد التنفيذ.")
            return
        }
        val keyguard = getSystemService(KEYGUARD_SERVICE) as android.app.KeyguardManager
        if (!keyguard.isDeviceSecure) {
            replyVault(reply, requestId, false, "device_lock_missing", "فعّل نمطًا أو PIN أو كلمة مرور لقفل الهاتف أولًا.")
            return
        }
        if (action == "setup") {
            try { ensureVaultUnlockKey() } catch (_: Exception) {
                replyVault(reply, requestId, false, "keystore_unavailable", "تعذّر تجهيز مفتاح Android Keystore. لم تتغير الخزنة.")
                return
            }
        } else {
            val store = runCatching { KeyStore.getInstance("AndroidKeyStore").apply { load(null) } }.getOrNull()
            if (store == null || !store.containsAlias(VAULT_UNLOCK_KEY_ALIAS)) {
                replyVault(reply, requestId, false, "key_unavailable", "مفتاح فتح الخزنة غير متاح. استخدم كلمة المرور الأساسية وأعد الربط.")
                return
            }
        }
        pendingVaultReply = reply
        pendingVaultAction = action
        pendingVaultPassword = password
        pendingVaultRequestId = requestId

        val intent = keyguard.createConfirmDeviceCredentialIntent(
            if (action == "setup") "ربط قفل الخزنة" else "فتح خزنة مفكرة أنوار",
            "أدخل نمط أو PIN أو كلمة مرور قفل الجهاز للمتابعة"
        )
        if (intent == null) {
            completeVaultDeviceAuthentication(false, "تعذّر استدعاء شاشة قفل الجهاز.")
        } else {
            startActivityForResult(intent, REQUEST_VAULT_DEVICE_AUTH)
        }
    }

    private var pendingVaultRequestId: String = ""

    private fun completeVaultDeviceAuthentication(success: Boolean, errorMessage: String = "") {
        val reply = pendingVaultReply ?: return
        val id = pendingVaultRequestId
        val action = pendingVaultAction
        val password = pendingVaultPassword
        pendingVaultReply = null
        pendingVaultAction = null
        pendingVaultPassword = null
        pendingVaultRequestId = ""
        if (!success || action == null) {
            replyVault(reply, id, false, "authentication_cancelled",
                errorMessage.ifBlank { "لم يكتمل التحقق من قفل الجهاز." })
            return
        }
        try {
            when (action) {
                "setup" -> {
                    val secret = password ?: throw IllegalStateException("كلمة المرور غير متاحة.")
                    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                    cipher.init(Cipher.ENCRYPT_MODE, getVaultUnlockKey())
                    cipher.updateAAD(VAULT_UNLOCK_AAD.toByteArray(Charsets.UTF_8))
                    val encrypted = cipher.doFinal(secret.toByteArray(Charsets.UTF_8))
                    val iv = cipher.iv
                    require(iv.size == 12)
                    val record = JSONObject()
                        .put("v", 1)
                        .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                        .put("ciphertext", Base64.encodeToString(encrypted, Base64.NO_WRAP))
                    val saved = getSharedPreferences(VAULT_UNLOCK_PREFS, MODE_PRIVATE)
                        .edit().putString(VAULT_UNLOCK_RECORD, record.toString()).commit()
                    if (!saved) throw IllegalStateException("تعذّر حفظ اعتماد قفل الجهاز.")
                    replyVault(reply, id, true)
                }
                "unlock" -> {
                    val record = JSONObject(
                        getSharedPreferences(VAULT_UNLOCK_PREFS, MODE_PRIVATE)
                            .getString(VAULT_UNLOCK_RECORD, null)
                            ?: throw IllegalStateException("اعتماد قفل الجهاز غير موجود.")
                    )
                    require(record.optInt("v") == 1)
                    val iv = Base64.decode(record.getString("iv"), Base64.NO_WRAP)
                    val ciphertext = Base64.decode(record.getString("ciphertext"), Base64.NO_WRAP)
                    require(iv.size == 12 && ciphertext.size in 16..4096)
                    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                    cipher.init(
                        Cipher.DECRYPT_MODE,
                        getVaultUnlockKey(),
                        GCMParameterSpec(128, iv)
                    )
                    cipher.updateAAD(VAULT_UNLOCK_AAD.toByteArray(Charsets.UTF_8))
                    val plain = cipher.doFinal(ciphertext).toString(Charsets.UTF_8)
                    require(plain.length in 12..512)
                    replyVault(reply, id, true, password = plain)
                }
            }
        } catch (_: Exception) {
            replyVault(reply, id, false, "vault_unlock_failed",
                "تعذّر فتح الخزنة بقفل الجهاز. استخدم كلمة المرور الأساسية لإعادة الربط.")
        }
    }

    private fun replyVault(
        reply: JavaScriptReplyProxy,
        id: String,
        ok: Boolean,
        code: String = "",
        message: String = "",
        password: String? = null
    ) {
        val response = JSONObject().put("id", id).put("ok", ok)
        if (code.isNotBlank()) response.put("code", code)
        if (message.isNotBlank()) response.put("message", message)
        if (password != null) response.put("password", password)
        runCatching { reply.postMessage(response.toString()) }
    }

    private fun ensureVaultUnlockKey() {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (store.containsAlias(VAULT_UNLOCK_KEY_ALIAS)) return
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(
            VAULT_UNLOCK_KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .setUserAuthenticationRequired(true)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            spec.setUserAuthenticationParameters(
                VAULT_UNLOCK_AUTH_SECONDS,
                KeyProperties.AUTH_DEVICE_CREDENTIAL
            )
        } else {
            @Suppress("DEPRECATION")
            spec.setUserAuthenticationValidityDurationSeconds(VAULT_UNLOCK_AUTH_SECONDS)
        }
        generator.init(spec.build())
        generator.generateKey()
    }

    private fun getVaultUnlockKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return store.getKey(VAULT_UNLOCK_KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException("مفتاح قفل الخزنة غير موجود.")
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_VAULT_DEVICE_AUTH) {
            completeVaultDeviceAuthentication(resultCode == Activity.RESULT_OK)
        }
    }

    /**
     * Web speech recognition may ask WebView for microphone capture.
     * Only the packaged HTTPS origin may receive audio, and only audio capture
     * is ever granted. No camera, location, or other web permission is exposed.
     */
    private fun handleWebPermissionRequest(request: PermissionRequest) {
        if (isFinishing || isDestroyed) {
            runCatching { request.deny() }
            return
        }

        val origin = request.origin.toString().trimEnd('/')
        val requestedResources = request.resources?.toSet().orEmpty()
        if (origin != SITE_ORIGIN ||
            requestedResources.isEmpty() ||
            requestedResources.any { it != PermissionRequest.RESOURCE_AUDIO_CAPTURE }
        ) {
            runCatching { request.deny() }
            return
        }

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        ) {
            runCatching {
                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            }
            return
        }

        pendingWebMicrophoneRequest?.let { old ->
            runCatching { old.deny() }
        }
        pendingWebMicrophoneRequest = request

        AlertDialog.Builder(this)
            .setTitle("السماح بالميكروفون")
            .setMessage(
                "يحتاج الميكروفون إلى إذن عند تشغيل العد الصوتي للسبحة أو الإملاء الصوتي في المفكرة. " +
                    "لن يُطلب هذا الإذن لتشغيل القرآن أو الدروس أو الإذاعة. يمكنك الرفض ومواصلة الاستخدام اليدوي."
            )
            .setPositiveButton("متابعة") { _, _ ->
                val pending = pendingWebMicrophoneRequest ?: return@setPositiveButton
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
                    PackageManager.PERMISSION_GRANTED
                ) {
                    grantPendingWebMicrophoneRequest()
                } else {
                    requestPermissions(
                        arrayOf(Manifest.permission.RECORD_AUDIO),
                        REQUEST_RECORD_AUDIO
                    )
                }
            }
            .setNegativeButton("ليس الآن") { _, _ -> denyPendingWebMicrophoneRequest() }
            .setOnCancelListener { denyPendingWebMicrophoneRequest() }
            .show()
    }

    private fun grantPendingWebMicrophoneRequest() {
        val pending = pendingWebMicrophoneRequest ?: return
        pendingWebMicrophoneRequest = null
        if (!isFinishing && !isDestroyed &&
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
        ) {
            runCatching {
                pending.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            }.onFailure { runCatching { pending.deny() } }
        } else {
            runCatching { pending.deny() }
        }
    }

    private fun denyPendingWebMicrophoneRequest() {
        val pending = pendingWebMicrophoneRequest
        pendingWebMicrophoneRequest = null
        if (pending != null) runCatching { pending.deny() }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun onPrayerSettingsFromWeb(payload: String) {
        val explicitPermissionRequest = runCatching {
            org.json.JSONObject(payload).optBoolean("requestPermissions", false)
        }.getOrDefault(false)
        val config = runCatching { PrayerSettings.updateFromWeb(this, payload) }.getOrNull()
            ?: return
        if (!config.enabled) {
            lastAdhanEnabled = false
            permissionPromptDeferred = false
            PrayerAlarmScheduler.cancel(this)
            stopService(Intent(this, AdhanPlaybackService::class.java))
            return
        }
        if (!lastAdhanEnabled) permissionPromptDeferred = false
        lastAdhanEnabled = true

        runOnUiThread {
            if (explicitPermissionRequest) {
                permissionPromptDeferred = false
                if (hasNotificationAccess() && hasExactAlarmAccess()) {
                    Toast.makeText(
                        this,
                        "أذونات الأذان الخلفي مفعّلة بالفعل. سيواصل أنوار جدولة الصلاة التالية.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
            requestRequiredAccess()
        }

        if (!VoiceCatalog.supports(config.voiceKey)) {
            if (!unsupportedVoiceToastShown) {
                unsupportedVoiceToastShown = true
                runOnUiThread {
                    Toast.makeText(
                        this,
                        "هذا التسجيل الخارجي غير متاح حاليًا للأذان الخلفي. اختر صوتًا مدعومًا.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
            PrayerAlarmScheduler.cancel(this)
            return
        }

        PrayerRefreshWorker.ensurePeriodic(this)
        PrayerRefreshWorker.enqueueNow(this)
    }

    private var permissionFlowInProgress = false
    private var waitingForExactAlarmSettings = false
    private var permissionPromptDeferred = false
    private var lastAdhanEnabled = false

    private fun hasNotificationAccess(): Boolean {
        return Build.VERSION.SDK_INT < 33 ||
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
            android.content.pm.PackageManager.PERMISSION_GRANTED
    }

    private fun hasExactAlarmAccess(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val alarmManager = getSystemService(ALARM_SERVICE) as AlarmManager
        return alarmManager.canScheduleExactAlarms()
    }

    private fun requestRequiredAccess() {
        if (permissionFlowInProgress || permissionPromptDeferred ||
            (hasNotificationAccess() && hasExactAlarmAccess())) return

        permissionFlowInProgress = true
        AlertDialog.Builder(this)
            .setTitle("تفعيل الأذان خارج المفكرة")
            .setIcon(R.drawable.ic_launcher_artwork)
            .setMessage(
                "حتى يعمل الأذان عند موعد الصلاة بعد مغادرة المفكرة، يحتاج تطبيق أنوار إلى إذن الإشعارات، " +
                    "وإذن «المنبهات والتذكيرات» حتى يوقظ الهاتف في الوقت المحدد. " +
                    "سيعرض Android طلب الإشعارات أولًا، ثم يفتح إعدادات المنبهات الدقيقة عند الحاجة. " +
                    "يمكنك اختيار «لاحقًا» والعودة إلى هذا الإعداد متى شئت."
            )
            .setPositiveButton("متابعة") { _, _ -> requestNotificationAccess() }
            .setNegativeButton("لاحقًا") { _, _ ->
                permissionFlowInProgress = false
                permissionPromptDeferred = true
            }
            .setOnCancelListener {
                permissionFlowInProgress = false
                permissionPromptDeferred = true
            }
            .show()
    }

    private fun requestNotificationAccess() {
        if (Build.VERSION.SDK_INT >= 33 && !hasNotificationAccess()) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_NOTIFICATIONS)
            return
        }
        requestExactAlarmAccessIfNeeded()
    }

    private fun requestExactAlarmAccessIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || hasExactAlarmAccess()) {
            permissionFlowInProgress = false
            PrayerRefreshWorker.enqueueNow(this)
            return
        }

        AlertDialog.Builder(this)
            .setTitle("السماح بالأذان في وقته")
            .setIcon(R.drawable.ic_launcher_artwork)
            .setMessage(
                "افتح إعدادات Android وفعّل خيار «المنبهات والتذكيرات» لتطبيق مفكرة أنوار. " +
                    "هذا الإذن مطلوب لجدولة الأذان بدقة حتى عندما تكون المفكرة مغلقة."
            )
            .setPositiveButton("فتح الإعدادات") { _, _ ->
                val settingsIntent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
                    .setData(Uri.parse("package:$packageName"))
                waitingForExactAlarmSettings = true
                try {
                    startActivity(settingsIntent)
                } catch (_: Exception) {
                    waitingForExactAlarmSettings = false
                    permissionFlowInProgress = false
                    permissionPromptDeferred = true
                    Toast.makeText(
                        this, "تعذّر فتح إعدادات المنبهات. افتح إعدادات التطبيق يدويًا.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
            .setNegativeButton("لاحقًا") { _, _ ->
                permissionFlowInProgress = false
                permissionPromptDeferred = true
            }
            .setOnCancelListener {
                permissionFlowInProgress = false
                permissionPromptDeferred = true
            }
            .show()
    }

    @Deprecated("Deprecated in Android API; retained for API 23 compatibility")
    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_RECORD_AUDIO) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED &&
                checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
                    PackageManager.PERMISSION_GRANTED
            ) {
                grantPendingWebMicrophoneRequest()
            } else {
                denyPendingWebMicrophoneRequest()
                Toast.makeText(
                    this,
                    "لم يُسمح بالميكروفون. يمكنك متابعة العد اليدوي أو الكتابة المعتادة.",
                    Toast.LENGTH_LONG
                ).show()
            }
            return
        }

        if (requestCode == REQUEST_NOTIFICATIONS) {
            if (!hasNotificationAccess()) {
                permissionPromptDeferred = true
                Toast.makeText(
                    this,
                    "لم يُمنح إذن الإشعارات؛ يمكنك تفعيله لاحقًا من إعدادات التطبيق.",
                    Toast.LENGTH_LONG
                ).show()
            }
            requestExactAlarmAccessIfNeeded()
        }
    }

    override fun onResume() {
        super.onResume()
        appUpdateManager?.onResume()

        if (waitingForExactAlarmSettings) {
            waitingForExactAlarmSettings = false
            permissionFlowInProgress = false
            if (hasExactAlarmAccess()) {
                Toast.makeText(
                    this, "تم السماح بالمنبهات والتذكيرات. يجري تحديث مواعيد الأذان.",
                    Toast.LENGTH_LONG
                ).show()
                permissionPromptDeferred = !hasNotificationAccess()
            } else {
                permissionPromptDeferred = true
                Toast.makeText(
                    this, "لم يُفعّل إذن المنبهات الدقيقة؛ قد يتأخر الأذان في وضع السكون.",
                    Toast.LENGTH_LONG
                ).show()
            }
        }

        if (PrayerSettings.read(this).enabled && hasExactAlarmAccess()) {
            PrayerRefreshWorker.enqueueNow(this)
        }
    }

    @Deprecated("Deprecated in Android API; retained for API 23 compatibility")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack()
        else super.onBackPressed()
    }

    override fun onDestroy() {
        pendingVaultReply = null
        pendingVaultPassword = null
        pendingVaultAction = null
        appUpdateManager?.destroy()
        appUpdateManager = null
        if (::webView.isInitialized) {
            webView.stopLoading()
            webView.destroy()
        }
        denyPendingWebMicrophoneRequest()
        super.onDestroy()
    }

    companion object {
        private const val MAX_ANOUARX_DOCUMENT_BYTES = 12 * 1024 * 1024
        private const val MAX_ANOUARX_HANDOFF_CHARS = 12 * 1024 * 1024 + 32_768
        private const val SITE_HOST = "appassets.androidplatform.net"
        private const val SITE_ORIGIN = "https://appassets.androidplatform.net"
        private const val SITE_URL = "$SITE_ORIGIN/assets/www/index.html"
        private const val REQUEST_NOTIFICATIONS = 721
        private const val REQUEST_RECORD_AUDIO = 722
        private const val REQUEST_VAULT_DEVICE_AUTH = 723
        private const val VAULT_UNLOCK_PREFS = "anwar_web_vault_device_unlock_v1"
        private const val VAULT_UNLOCK_RECORD = "wrapped_master_password"
        private const val VAULT_UNLOCK_KEY_ALIAS = "anwar_web_vault_unlock_aes_gcm_v1"
        private const val VAULT_UNLOCK_AUTH_SECONDS = 300
        private const val VAULT_UNLOCK_AAD = "mofakira-anouar/web-vault-password/v1"
    }
}
