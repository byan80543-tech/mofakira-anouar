package com.anwar.mofakira

import android.app.AlertDialog
import android.app.KeyguardManager
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.util.concurrent.Executors

/**
 * Two independent checks protect the writing space:
 * Android verifies the device credential for the Keystore key, then the
 * app verifies its own salted pattern. Neither credential is stored in text.
 */
class NativeInnerLockActivity : FragmentActivity() {
    private var authenticated = false
    private var credentialFlowStarted = false
    // Keep the prompt alive while Android's system credential UI owns focus.
    private var credentialPrompt: androidx.biometric.BiometricPrompt? = null
    private var returnToExisting = false
    private var nextWorkId: String? = null
    private var patternConfigured = false
    private var pendingPattern: List<Int>? = null
    private var patternBusy = false
    private lateinit var patternView: NativeInnerPatternView
    private lateinit var heading: TextView
    private lateinit var instructions: TextView
    private lateinit var status: TextView
    private val worker = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        returnToExisting = intent.getBooleanExtra(EXTRA_RETURN_TO_EXISTING, false)
        nextWorkId = intent.getStringExtra(EXTRA_NEXT_WORK_ID)
            ?.takeIf { it.matches(Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) }

        setContentView(TextView(this).apply {
            text = "مفكرة أنوار\nجارٍ استدعاء قفل الجهاز الأصلي…"
            textSize = 16f
            gravity = Gravity.CENTER
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            setBackgroundColor(AnwarAndroidPalette.Background)
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        })

        authenticateWithDeviceCredential()
    }

    private fun authenticateWithDeviceCredential() {
        if (credentialFlowStarted || isFinishing || isDestroyed) return
        credentialFlowStarted = true

        val keyguard = getSystemService(KEYGUARD_SERVICE) as KeyguardManager
        if (!keyguard.isDeviceSecure) {
            showDeviceLockRequired()
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            authenticateWithSystemPrompt()
        } else {
            authenticateWithLegacySystemCredential(keyguard)
        }
    }

    /** The device credential is required to authorize the auth-bound writing key. */
    private fun authenticateWithSystemPrompt() {
        credentialPrompt = androidx.biometric.BiometricPrompt(
            this,
            ContextCompat.getMainExecutor(this),
            object : androidx.biometric.BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(
                    result: androidx.biometric.BiometricPrompt.AuthenticationResult
                ) {
                    super.onAuthenticationSucceeded(result)
                    showPatternGate()
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    if (!isFinishing && !isDestroyed &&
                        errorCode != androidx.biometric.BiometricPrompt.ERROR_USER_CANCELED &&
                        errorCode != androidx.biometric.BiometricPrompt.ERROR_CANCELED
                    ) {
                        Toast.makeText(
                            this@NativeInnerLockActivity,
                            "لم يكتمل تحقق قفل الجهاز: $errString",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                    finish()
                }
            }
        )

        val promptInfo = androidx.biometric.BiometricPrompt.PromptInfo.Builder()
            .setTitle("فتح مساحة الكتابة")
            .setSubtitle("تحقق بقفل شاشة هذا الهاتف أولًا")
            .setAllowedAuthenticators(
                androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
            )
            .build()

        runCatching {
            credentialPrompt?.authenticate(promptInfo)
                ?: error("تعذّر إنشاء تحقق قفل الجهاز.")
        }
            .onFailure { error ->
                showAuthenticationFailure(error.message ?: "تعذّر استدعاء شاشة قفل الجهاز.")
            }
    }

    /** Android 6–10 use the operating system's own credential confirmation Activity. */
    @Suppress("DEPRECATION")
    private fun authenticateWithLegacySystemCredential(keyguard: KeyguardManager) {
        val intent = runCatching {
            keyguard.createConfirmDeviceCredentialIntent(
                "فتح مساحة الكتابة",
                "أدخل نمط أو رمز قفل هذا الهاتف للمتابعة"
            )
        }.getOrNull()

        if (intent == null) {
            showAuthenticationFailure("تعذّر استدعاء شاشة قفل الجهاز الأصلية.")
            return
        }

        runCatching { startActivityForResult(intent, REQUEST_DEVICE_CREDENTIAL) }
            .onFailure { error ->
                showAuthenticationFailure(error.message ?: "تعذّر فتح شاشة قفل الجهاز.")
            }
    }

    @Deprecated("Uses Android's system credential confirmation Activity for API 23–29.")
    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_DEVICE_CREDENTIAL) return
        if (resultCode == RESULT_OK) showPatternGate() else finish()
    }

    private fun showPatternGate() {
        if (isFinishing || isDestroyed) return
        val readiness = runCatching {
            NativeSecurityLedger.assertHealthy(this)
            NativeInnerPatternStore.isConfigured(this)
        }
        readiness.onFailure { error ->
            showAuthenticationFailure(
                error.message ?: "تعذّر التحقق من سجل سلامة الحماية؛ بقيت الكتابة مقفلة."
            )
            return
        }
        patternConfigured = readiness.getOrThrow()
        pendingPattern = null

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(24), dp(26), dp(24), dp(24))
            setBackgroundColor(AnwarAndroidPalette.Background)
        }
        root.addView(TextView(this).apply {
            text = "مفكرة أنوار"
            textSize = 24f
            gravity = Gravity.CENTER
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
        }, LinearLayout.LayoutParams(-1, dp(52)))

        heading = TextView(this).apply {
            text = if (patternConfigured) "تحقق نمط مساحة الكتابة" else "أنشئ نمط مساحة الكتابة"
            textSize = 19f
            gravity = Gravity.CENTER
            setTextColor(AnwarAndroidPalette.OnSurface)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            setPadding(0, dp(12), 0, dp(8))
        }
        root.addView(heading, LinearLayout.LayoutParams(-1, -2))

        instructions = TextView(this).apply {
            text = if (patternConfigured) {
                "ارسم نمطك الخاص لفتح الأعمال المحفوظة."
            } else {
                "اربط ست نقاط مختلفة على الأقل. ستُطلب منك إعادة رسم النمط لتأكيده."
            }
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(AnwarAndroidPalette.Muted)
            setPadding(dp(8), 0, dp(8), dp(12))
        }
        root.addView(instructions, LinearLayout.LayoutParams(-1, -2))

        patternView = NativeInnerPatternView(this).apply {
            tag = PATTERN_VIEW_TAG
            onPatternComplete = { pattern -> handlePattern(pattern) }
        }
        root.addView(patternView, LinearLayout.LayoutParams(dp(280), dp(280)))

        status = TextView(this).apply {
            textSize = 13f
            gravity = Gravity.CENTER
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            setPadding(dp(8), dp(8), dp(8), dp(8))
        }
        root.addView(status, LinearLayout.LayoutParams(-1, -2))
        root.addView(TextView(this).apply {
            text = "قفل الجهاز والنمط الداخلي حارسان مستقلان."
            textSize = 11f
            gravity = Gravity.CENTER
            setTextColor(AnwarAndroidPalette.Muted)
            setPadding(0, dp(12), 0, 0)
        }, LinearLayout.LayoutParams(-1, -2))
        setContentView(root)
    }

    private fun handlePattern(pattern: List<Int>) {
        if (patternBusy || isFinishing || isDestroyed) return
        if (pattern.size !in NativeInnerPatternStore.MIN_PATTERN_POINTS..NativeInnerPatternStore.MAX_PATTERN_POINTS) {
            showPatternStatus("النمط قصير؛ اربط ست نقاط مختلفة على الأقل.")
            return
        }

        if (patternConfigured) {
            patternBusy = true
            patternView.isEnabled = false
            worker.execute {
                val result = runCatching {
                    NativeSecurityLedger.assertHealthy(this)
                    NativeInnerPatternStore.verify(this, pattern)
                }
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    patternBusy = false
                    patternView.isEnabled = true
                    result.onSuccess { valid ->
                        if (valid) completeAndOpen()
                        else showPatternStatus("النمط غير صحيح. بقيت الكتابة مخفية.")
                    }.onFailure { error ->
                        showPatternStatus(error.message ?: "تعذّر التحقق؛ بقيت الكتابة مقفلة.")
                    }
                }
            }
            return
        }

        val first = pendingPattern
        if (first == null) {
            pendingPattern = pattern.toList()
            instructions.text = "أعد رسم النمط نفسه مرة ثانية لتأكيده."
            showPatternStatus("سُجل النمط الأول. أعد رسمه للتأكيد.")
            return
        }
        if (first != pattern) {
            pendingPattern = null
            instructions.text = "اربط ست نقاط مختلفة على الأقل، ثم أعد رسم النمط للتأكيد."
            showPatternStatus("النمطان غير متطابقين. ابدأ من جديد.")
            return
        }

        patternBusy = true
        patternView.isEnabled = false
        worker.execute {
            val result = runCatching {
                NativeSecurityLedger.assertHealthy(this)
                NativeInnerPatternStore.create(this, pattern)
                NativeSecurityLedger.record(
                    this,
                    com.anwar.anwarx.AnwarShadowLedger.Event.WRITING_PATTERN_CREATED,
                    com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_PATTERN_GATE,
                    com.anwar.anwarx.AnwarShadowLedger.Outcome.VERIFIED
                )
                true
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                patternBusy = false
                patternView.isEnabled = true
                result.onSuccess { completeAndOpen() }
                    .onFailure { error ->
                        pendingPattern = null
                        patternConfigured = runCatching { NativeInnerPatternStore.isConfigured(this) }.getOrDefault(false)
                        showPatternStatus(error.message ?: "تعذّر حفظ النمط المشفر؛ بقيت الكتابة مقفلة.")
                    }
            }
        }
    }

    private fun showPatternStatus(message: String) {
        if (!::status.isInitialized) return
        status.text = message
        patternView.clearPattern()
    }

    private fun showDeviceLockRequired() {
        AlertDialog.Builder(this)
            .setTitle("قفل الهاتف غير مفعّل")
            .setMessage("فعّل نمطًا أو رمز PIN أو كلمة مرور من إعدادات أمان الهاتف أولًا. تحتاج المفكرة إلى قفل الجهاز لحماية مفتاح الكتابة.")
            .setPositiveButton("إعداد قفل الهاتف") { _, _ ->
                runCatching { startActivity(Intent(Settings.ACTION_SECURITY_SETTINGS)) }
                finish()
            }
            .setNegativeButton("إغلاق") { _, _ -> finish() }
            .setOnCancelListener { finish() }
            .show()
    }

    private fun showAuthenticationFailure(message: String) {
        if (isFinishing || isDestroyed) return
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
        finish()
    }

    private fun completeAndOpen() {
        if (authenticated || isFinishing || isDestroyed) return
        authenticated = true
        NativeInnerLockSession.completeAuthentication()

        if (returnToExisting) {
            finish()
            return
        }

        val destination = if (nextWorkId != null) {
            Intent(this, NativeWritingActivity::class.java)
                .putExtra(NativeWritingActivity.EXTRA_WORK_ID, nextWorkId)
        } else {
            Intent(this, MainActivity::class.java)
        }
        startActivity(destination)
        finish()
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    override fun onBackPressed() {
        finish()
    }

    override fun onDestroy() {
        if (!authenticated) NativeInnerLockSession.closeGateWithoutAuthentication()
        credentialPrompt = null
        worker.shutdownNow()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_NEXT_WORK_ID = "com.anwar.mofakira.extra.INNER_LOCK_NEXT_WORK_ID"
        const val EXTRA_RETURN_TO_EXISTING = "com.anwar.mofakira.extra.INNER_LOCK_RETURN_TO_EXISTING"
        internal const val PATTERN_VIEW_TAG = "anwar-native-inner-pattern-gate"
        private const val REQUEST_DEVICE_CREDENTIAL = 8101
    }
}
