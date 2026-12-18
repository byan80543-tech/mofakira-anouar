package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.InputFilter
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors

/** Separate in-app passphrase gate; it never invokes the Android device credential prompt. */
class NativeInnerLockActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var root: LinearLayout
    private lateinit var passphraseInput: EditText
    private lateinit var confirmationInput: EditText
    private lateinit var status: TextView
    private lateinit var submitButton: TextView
    private lateinit var exitButton: TextView
    private var setupMode = false
    private var storageReady = true
    private var submitting = false
    private var authenticated = false
    private var returnToExisting = false
    private var nextWorkId: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        returnToExisting = intent.getBooleanExtra(EXTRA_RETURN_TO_EXISTING, false)
        nextWorkId = intent.getStringExtra(EXTRA_NEXT_WORK_ID)
            ?.takeIf { it.matches(Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) }

        setupMode = try {
            !NativeInnerLockStore.isConfigured(this)
        } catch (error: Exception) {
            storageReady = false
            false
        }
        buildGate()
        if (!storageReady) {
            showStatus("تعذّر التحقق من إعداد القفل الداخلي. أبقينا المفكرة مقفلة ولم نغيّر بياناتها.")
            submitButton.isEnabled = false
            passphraseInput.isEnabled = false
            confirmationInput.isEnabled = false
        }
    }

    private fun buildGate() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(24), dp(24), dp(24), dp(24))
            setBackgroundColor(AnwarAndroidPalette.Background)
        }
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            overScrollMode = View.OVER_SCROLL_NEVER
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(0, dp(20), 0, dp(20))
        }
        content.addView(TextView(this).apply {
            text = "مفكرة أنوار"
            textSize = 25f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            gravity = Gravity.CENTER
        }, LinearLayout.LayoutParams(-1, dp(54)))
        content.addView(TextView(this).apply {
            text = if (setupMode) "تفعيل القفل الداخلي" else "تحقق للمتابعة"
            textSize = 20f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(AnwarAndroidPalette.OnSurface)
            gravity = Gravity.CENTER
            setPadding(0, dp(14), 0, dp(8))
        })
        content.addView(TextView(this).apply {
            text = if (setupMode) {
                "أنشئ عبارة مرور خاصة بالمفكرة. هذا القفل مستقل عن نمط الهاتف أو رمز PIN، ويُفعّل القفل التلقائي بعد خمس دقائق من عدم النشاط وعند مغادرة التطبيق."
            } else {
                "أدخل عبارة المرور الداخلية لفتح المفكرة. قفل الهاتف الخارجي يبقى وسيلة تحقق مستقلة."
            }
            textSize = 14f
            setTextColor(AnwarAndroidPalette.Muted)
            gravity = Gravity.CENTER
            setPadding(dp(8), 0, dp(8), dp(20))
        })
        val form = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(16), dp(16), dp(16), dp(16))
            background = cardBackground()
        }
        passphraseInput = EditText(this).apply {
            hint = if (setupMode) "عبارة مرور من 12 محرفًا على الأقل" else "عبارة المرور الداخلية"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            textSize = 16f
            setSingleLine(true)
            filters = arrayOf(InputFilter.LengthFilter(128))
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            contentDescription = "عبارة المرور الداخلية"
        }
        form.addView(passphraseInput, LinearLayout.LayoutParams(-1, dp(56)))
        confirmationInput = EditText(this).apply {
            hint = "أعد كتابة عبارة المرور"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            textSize = 16f
            setSingleLine(true)
            filters = arrayOf(InputFilter.LengthFilter(128))
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            visibility = if (setupMode) View.VISIBLE else View.GONE
        }
        form.addView(confirmationInput, LinearLayout.LayoutParams(-1, dp(56)))
        status = TextView(this).apply {
            textSize = 13f
            setTextColor(0xffa33a32.toInt())
            setPadding(0, dp(8), 0, dp(4))
            visibility = View.GONE
        }
        form.addView(status)
        content.addView(form, LinearLayout.LayoutParams(-1, -2))
        submitButton = actionButton(if (setupMode) "تفعيل القفل" else "فتح المفكرة", primary = true)
        content.addView(submitButton, LinearLayout.LayoutParams(-1, dp(54)).apply {
            topMargin = dp(18)
        })
        exitButton = actionButton("إغلاق المفكرة", primary = false)
        content.addView(exitButton, LinearLayout.LayoutParams(-1, dp(48)).apply {
            topMargin = dp(8)
        })
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)

        submitButton.setOnClickListener { submit() }
        exitButton.setOnClickListener { finishAffinity() }
        passphraseInput.requestFocus()
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
    }

    private fun submit() {
        if (submitting || !storageReady) return
        val raw = passphraseInput.text?.toString().orEmpty()
        val confirmation = confirmationInput.text?.toString().orEmpty()
        passphraseInput.text?.clear()
        confirmationInput.text?.clear()
        if (setupMode && raw != confirmation) {
            showStatus("عبارتا المرور غير متطابقتين.")
            return
        }
        val secret = raw.toCharArray()
        submitting = true
        setBusy(true)
        worker.execute {
            val result = runCatching {
                if (setupMode) {
                    NativeInnerLockStore.create(this, secret)
                    true
                } else {
                    NativeInnerLockStore.verify(this, secret)
                }
            }
            secret.fill('\u0000')
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                submitting = false
                setBusy(false)
                result.onSuccess { valid ->
                    if (valid) openAfterAuthentication()
                    else showStatus("عبارة المرور غير صحيحة. لم نفتح المفكرة.")
                }.onFailure { error ->
                    showStatus(error.message ?: "تعذّر التحقق. بقيت المفكرة مقفلة.")
                }
            }
        }
    }

    private fun openAfterAuthentication() {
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

    private fun showStatus(message: String) {
        status.text = message
        status.visibility = View.VISIBLE
    }

    private fun setBusy(busy: Boolean) {
        submitButton.isEnabled = !busy && storageReady
        exitButton.isEnabled = !busy
        passphraseInput.isEnabled = !busy && storageReady
        confirmationInput.isEnabled = !busy && storageReady
        root.alpha = if (busy) 0.72f else 1f
    }

    private fun actionButton(label: String, primary: Boolean): TextView =
        TextView(this).apply {
            text = label
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setTextColor(if (primary) Color.WHITE else AnwarAndroidPalette.PrimaryDark)
            background = GradientDrawable().apply {
                setColor(if (primary) AnwarAndroidPalette.PrimaryDark else Color.TRANSPARENT)
                cornerRadius = dp(13).toFloat()
                if (!primary) setStroke(dp(1), AnwarAndroidPalette.Outline)
            }
            isClickable = true
            isFocusable = true
        }

    private fun cardBackground() = GradientDrawable().apply {
        setColor(Color.WHITE)
        cornerRadius = dp(16).toFloat()
        setStroke(dp(1), AnwarAndroidPalette.Outline)
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    override fun onBackPressed() {
        finishAffinity()
    }

    override fun onDestroy() {
        if (!authenticated) NativeInnerLockSession.closeGateWithoutAuthentication()
        worker.shutdownNow()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_NEXT_WORK_ID = "com.anwar.mofakira.extra.INNER_LOCK_NEXT_WORK_ID"
        const val EXTRA_RETURN_TO_EXISTING = "com.anwar.mofakira.extra.INNER_LOCK_RETURN_TO_EXISTING"
    }
}
