package com.anwar.mofakira

import android.app.AlertDialog
import android.app.KeyguardManager
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity

/**
 * The Android system credential is the single authentication gate for the
 * encrypted writing space. The app does not collect a second, app-owned pattern.
 */
class NativeInnerLockActivity : FragmentActivity() {
    private var authenticated = false
    private var credentialFlowStarted = false
    // Keep the prompt alive while Android's system credential UI owns focus.
    private var credentialPrompt: androidx.biometric.BiometricPrompt? = null
    private var returnToExisting = false
    private var nextWorkId: String? = null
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
                    completeAfterDeviceCredential()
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
        if (resultCode == RESULT_OK) completeAfterDeviceCredential() else finish()
    }

    /** Check the integrity ledger, then open directly after Android authenticates the device owner. */
    private fun completeAfterDeviceCredential() {
        if (isFinishing || isDestroyed) return
        val readiness = runCatching { NativeSecurityLedger.assertHealthy(this) }
        readiness.onFailure { error ->
            showAuthenticationFailure(
                error.message ?: "تعذّر التحقق من سجل سلامة الحماية؛ بقيت الكتابة مقفلة."
            )
            return
        }

        // Remove the retired app-owned pattern verifier and attempt counter, if
        // this installation created them in an earlier version. Cleanup is
        // non-blocking: these legacy values are no longer part of authentication.
        runCatching {
            AnwarEncryptedStore.remove(this, LEGACY_PATTERN_NAMESPACE)
            AnwarEncryptedStore.remove(this, LEGACY_PATTERN_ATTEMPTS_NAMESPACE)
        }
        completeAndOpen()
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
        super.onDestroy()
    }

    companion object {
        const val EXTRA_NEXT_WORK_ID = "com.anwar.mofakira.extra.INNER_LOCK_NEXT_WORK_ID"
        const val EXTRA_RETURN_TO_EXISTING = "com.anwar.mofakira.extra.INNER_LOCK_RETURN_TO_EXISTING"
        private const val LEGACY_PATTERN_NAMESPACE = "native_app_inner_pattern_v1"
        private const val LEGACY_PATTERN_ATTEMPTS_NAMESPACE = "native_app_inner_pattern_attempts_v1"
        private const val REQUEST_DEVICE_CREDENTIAL = 8101
    }
}
