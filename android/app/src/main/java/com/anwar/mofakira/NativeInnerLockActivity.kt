package com.anwar.mofakira

import android.app.AlertDialog
import android.app.KeyguardManager
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity

/**
 * Writing-space gate backed only by the device's own secure lock screen.
 *
 * Android owns the credential UI and verifies the enrolled device credential.
 * This app never captures, stores, or imitates the user's phone pattern.
 */
class NativeInnerLockActivity : FragmentActivity() {
    private var authenticated = false
    private var credentialFlowStarted = false
    private var returnToExisting = false
    private var nextWorkId: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL

        returnToExisting = intent.getBooleanExtra(EXTRA_RETURN_TO_EXISTING, false)
        nextWorkId = intent.getStringExtra(EXTRA_NEXT_WORK_ID)
            ?.takeIf { it.matches(Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) }

        setContentView(TextView(this).apply {
            text = "مفكرة أنوار\nجارٍ استدعاء قفل الجهاز الأصلي…"
            textSize = 16f
            gravity = Gravity.CENTER
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            setBackgroundColor(AnwarAndroidPalette.Background)
            layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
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

    /** Android 11+ system prompt restricted to the phone's own credential. */
    private fun authenticateWithSystemPrompt() {
        val prompt = androidx.biometric.BiometricPrompt(
            this,
            ContextCompat.getMainExecutor(this),
            object : androidx.biometric.BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(
                    result: androidx.biometric.BiometricPrompt.AuthenticationResult
                ) {
                    super.onAuthenticationSucceeded(result)
                    if (result.authenticationType ==
                        androidx.biometric.BiometricPrompt.AUTHENTICATION_RESULT_TYPE_DEVICE_CREDENTIAL
                    ) {
                        completeAndOpen()
                    } else {
                        // Fail closed if an OEM reports a different authenticator type.
                        showAuthenticationFailure("لم يؤكد Android استخدام قفل الجهاز.")
                    }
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
            .setSubtitle("تحقق بقفل شاشة هذا الهاتف")
            .setAllowedAuthenticators(
                androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
            )
            .build()

        runCatching { prompt.authenticate(promptInfo) }
            .onFailure { error ->
                showAuthenticationFailure(
                    error.message ?: "تعذّر استدعاء شاشة قفل الجهاز."
                )
            }
    }

    /**
     * Android 6–10: use the operating system's own credential confirmation
     * Activity. DEVICE_CREDENTIAL-only BiometricPrompt is unsupported before
     * Android 11, so no app-drawn fallback is used.
     */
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

        runCatching {
            startActivityForResult(intent, REQUEST_DEVICE_CREDENTIAL)
        }.onFailure { error ->
            showAuthenticationFailure(
                error.message ?: "تعذّر فتح شاشة قفل الجهاز."
            )
        }
    }

    @Deprecated("Uses Android's system credential confirmation Activity for API 23–29.")
    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_DEVICE_CREDENTIAL) return

        if (resultCode == RESULT_OK) {
            completeAndOpen()
        } else {
            finish()
        }
    }

    private fun showDeviceLockRequired() {
        AlertDialog.Builder(this)
            .setTitle("قفل الهاتف غير مفعّل")
            .setMessage("فعّل نمطًا أو رمز PIN أو كلمة مرور من إعدادات أمان الهاتف أولًا. ستستخدم المفكرة قفل الجهاز نفسه.")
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

    override fun onBackPressed() {
        finish()
    }

    override fun onDestroy() {
        if (!authenticated) NativeInnerLockSession.closeGateWithoutAuthentication()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_NEXT_WORK_ID = "com.anwar.mofakira.extra.INNER_LOCK_NEXT_WORK_ID"
        const val EXTRA_RETURN_TO_EXISTING = "com.anwar.mofakira.extra.INNER_LOCK_RETURN_TO_EXISTING"
        private const val REQUEST_DEVICE_CREDENTIAL = 8101
    }
}
