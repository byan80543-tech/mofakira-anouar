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
import java.util.Arrays
import java.util.concurrent.Executors

/** Dedicated gesture-pattern gate for the writing space; independent from Android device authentication. */
class NativeInnerLockActivity : Activity() {
    private enum class Mode {
        SETUP_FIRST,
        SETUP_CONFIRM,
        VERIFY_PATTERN,
        LEGACY_PASSPHRASE
    }

    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var root: LinearLayout
    private lateinit var heading: TextView
    private lateinit var description: TextView
    private lateinit var patternView: NativePatternLockView
    private lateinit var legacyInput: EditText
    private lateinit var status: TextView
    private lateinit var submitButton: TextView
    private lateinit var exitButton: TextView
    private var mode = Mode.SETUP_FIRST
    private var firstPattern: IntArray? = null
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

        mode = try {
            when {
                NativeInnerLockStore.isPatternConfigured(this) -> Mode.VERIFY_PATTERN
                NativeInnerLockStore.hasLegacyPassphrase(this) -> Mode.LEGACY_PASSPHRASE
                else -> Mode.SETUP_FIRST
            }
        } catch (error: Exception) {
            storageReady = false
            Mode.VERIFY_PATTERN
        }
        buildGate()
        if (!storageReady) {
            showStatus("تعذّر التحقق من إعداد القفل الداخلي. أبقينا مساحة الكتابة مقفلة ولم نغيّر بياناتها.")
            setBusy(true)
        }
    }

    private fun buildGate() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(22), dp(20), dp(22), dp(20))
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
            setPadding(0, dp(12), 0, dp(12))
        }
        content.addView(TextView(this).apply {
            text = "مفكرة أنوار"
            textSize = 25f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            gravity = Gravity.CENTER
        }, LinearLayout.LayoutParams(-1, dp(52)))

        heading = TextView(this).apply {
            textSize = 20f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(AnwarAndroidPalette.OnSurface)
            gravity = Gravity.CENTER
            setPadding(0, dp(12), 0, dp(6))
        }
        content.addView(heading)

        description = TextView(this).apply {
            textSize = 14f
            setTextColor(AnwarAndroidPalette.Muted)
            gravity = Gravity.CENTER
            setPadding(dp(6), 0, dp(6), dp(10))
        }
        content.addView(description)

        patternView = NativePatternLockView(this).apply {
            setPadding(dp(10), dp(8), dp(10), dp(8))
            onPatternComplete = { pattern -> handlePattern(pattern) }
            isEnabled = mode != Mode.LEGACY_PASSPHRASE
        }
        content.addView(patternView, LinearLayout.LayoutParams(-1, dp(286)))

        legacyInput = EditText(this).apply {
            hint = "عبارة المرور القديمة"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            textSize = 16f
            setSingleLine(true)
            filters = arrayOf(InputFilter.LengthFilter(128))
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            visibility = if (mode == Mode.LEGACY_PASSPHRASE) View.VISIBLE else View.GONE
            contentDescription = "التحقق بعبارة المرور السابقة لمرة واحدة"
        }
        content.addView(legacyInput, LinearLayout.LayoutParams(-1, dp(56)))

        status = TextView(this).apply {
            textSize = 13f
            gravity = Gravity.CENTER
            setTextColor(0xffa33a32.toInt())
            setPadding(dp(8), dp(8), dp(8), dp(8))
        }
        content.addView(status, LinearLayout.LayoutParams(-1, -2))

        submitButton = actionButton("التحقق والمتابعة", primary = true).apply {
            visibility = if (mode == Mode.LEGACY_PASSPHRASE) View.VISIBLE else View.GONE
        }
        content.addView(submitButton, LinearLayout.LayoutParams(-1, dp(52)).apply {
            topMargin = dp(8)
        })

        exitButton = actionButton("إغلاق المفكرة", primary = false)
        content.addView(exitButton, LinearLayout.LayoutParams(-1, dp(46)).apply {
            topMargin = dp(8)
        })

        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)

        submitButton.setOnClickListener { verifyLegacyPassphrase() }
        exitButton.setOnClickListener { finishAffinity() }
        updateModeText()
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
    }

    private fun updateModeText() {
        when (mode) {
            Mode.SETUP_FIRST -> {
                heading.text = "إنشاء نمط قفل الكتابة"
                description.text = "ارسم نمطًا خاصًا من شبكة النقاط. استخدم أربع نقاط مختلفة على الأقل."
                status.text = "ارسم النمط الجديد."
            }
            Mode.SETUP_CONFIRM -> {
                heading.text = "تأكيد نمط القفل"
                description.text = "أعد رسم النمط نفسه لتأكيده."
                status.text = "أعد رسم النمط الذي اخترته."
            }
            Mode.VERIFY_PATTERN -> {
                heading.text = "افتح مساحة الكتابة"
                description.text = "ارسم نمطك الداخلي للمتابعة. وهو مستقل عن نمط الهاتف أو رمز قفله."
                status.text = "ارسم نمطك لفتح الأعمال."
            }
            Mode.LEGACY_PASSPHRASE -> {
                heading.text = "تحديث القفل الداخلي"
                description.text = "تحقق بعبارة المرور القديمة مرة واحدة، ثم أنشئ نمطًا جديدًا لمساحة الكتابة."
                status.text = "أدخل عبارة المرور السابقة للانتقال إلى نمط القفل."
            }
        }
    }

    private fun handlePattern(pattern: IntArray) {
        if (submitting || !storageReady || mode == Mode.LEGACY_PASSPHRASE) return
        patternView.isEnabled = false
        when (mode) {
            Mode.SETUP_FIRST -> {
                firstPattern?.fill(-1)
                firstPattern = pattern.copyOf()
                mode = Mode.SETUP_CONFIRM
                updateModeText()
                patternView.clearPattern()
                patternView.isEnabled = true
            }
            Mode.SETUP_CONFIRM -> {
                val expected = firstPattern
                if (expected == null || !expected.contentEquals(pattern)) {
                    firstPattern?.fill(-1)
                    firstPattern = null
                    mode = Mode.SETUP_FIRST
                    patternView.clearPattern()
                    updateModeText()
                    showStatus("النمطان غير متطابقين. اختر نمطًا جديدًا وأكّده.")
                    patternView.isEnabled = true
                    return
                }
                val confirmed = pattern.copyOf()
                firstPattern?.fill(-1)
                firstPattern = null
                persistNewPattern(confirmed)
            }
            Mode.VERIFY_PATTERN -> verifyPattern(pattern)
            Mode.LEGACY_PASSPHRASE -> Unit
        }
    }

    private fun persistNewPattern(pattern: IntArray) {
        submitting = true
        setBusy(true)
        worker.execute {
            val result = runCatching { NativeInnerLockStore.createPattern(this, pattern) }
            pattern.fill(-1)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                submitting = false
                setBusy(false)
                result.onSuccess {
                    completeAndOpen()
                }.onFailure { error ->
                    patternView.clearPattern()
                    mode = Mode.SETUP_FIRST
                    updateModeText()
                    showStatus(error.message ?: "تعذّر حفظ نمط القفل؛ بقيت مساحة الكتابة مقفلة.")
                }
            }
        }
    }

    private fun verifyPattern(pattern: IntArray) {
        submitting = true
        setBusy(true)
        val attempt = pattern.copyOf()
        worker.execute {
            val result = runCatching { NativeInnerLockStore.verifyPattern(this, attempt) }
            attempt.fill(-1)
            pattern.fill(-1)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                submitting = false
                setBusy(false)
                result.onSuccess { valid ->
                    if (valid) completeAndOpen()
                    else {
                        patternView.clearPattern()
                        showStatus("النمط غير صحيح. لم نفتح مساحة الكتابة.")
                        showPatternCooldown()
                    }
                }.onFailure { error ->
                    patternView.clearPattern()
                    showStatus(error.message ?: "تعذّر التحقق. بقيت مساحة الكتابة مقفلة.")
                    showPatternCooldown()
                }
            }
        }
    }

    private fun verifyLegacyPassphrase() {
        if (submitting || !storageReady) return
        val raw = legacyInput.text?.toString().orEmpty()
        legacyInput.text?.clear()
        val secret = raw.toCharArray()
        submitting = true
        setBusy(true)
        worker.execute {
            val result = runCatching { NativeInnerLockStore.verifyLegacy(this, secret) }
            Arrays.fill(secret, '\u0000')
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                submitting = false
                setBusy(false)
                result.onSuccess { valid ->
                    if (valid) {
                        mode = Mode.SETUP_FIRST
                        legacyInput.visibility = View.GONE
                        submitButton.visibility = View.GONE
                        patternView.isEnabled = true
                        updateModeText()
                        showStatus("تم التحقق. أنشئ الآن نمط القفل الداخلي الجديد.")
                    } else {
                        showStatus("عبارة المرور غير صحيحة. بقيت مساحة الكتابة مقفلة.")
                        legacyInput.visibility = View.VISIBLE
                    }
                }.onFailure { error ->
                    showStatus(error.message ?: "تعذّر التحقق. بقيت مساحة الكتابة مقفلة.")
                    legacyInput.visibility = View.VISIBLE
                }
            }
        }
    }

    private fun completeAndOpen() {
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
    }

    private fun showPatternCooldown() {
        val remaining = runCatching {
            NativeInnerLockStore.patternLockoutRemainingMs(this)
        }.getOrDefault(0L)
        if (remaining <= 0L) return
        patternView.isEnabled = false
        val seconds = (remaining + 999L) / 1000L
        showStatus("توقفت المحاولات مؤقتًا. أعد رسم النمط بعد $seconds ثانية.")
        patternView.postDelayed({
            if (!isFinishing && !isDestroyed && mode == Mode.VERIFY_PATTERN) {
                patternView.isEnabled = true
                showStatus("يمكنك إعادة رسم النمط الآن.")
            }
        }, remaining)
    }

    private fun setBusy(busy: Boolean) {
        patternView.isEnabled = !busy && storageReady && mode != Mode.LEGACY_PASSPHRASE
        submitButton.isEnabled = !busy && storageReady
        exitButton.isEnabled = !busy
        legacyInput.isEnabled = !busy && storageReady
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

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    override fun onBackPressed() {
        finishAffinity()
    }

    override fun onDestroy() {
        firstPattern?.fill(-1)
        if (!authenticated) NativeInnerLockSession.closeGateWithoutAuthentication()
        worker.shutdownNow()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_NEXT_WORK_ID = "com.anwar.mofakira.extra.INNER_LOCK_NEXT_WORK_ID"
        const val EXTRA_RETURN_TO_EXISTING = "com.anwar.mofakira.extra.INNER_LOCK_RETURN_TO_EXISTING"
    }
}
