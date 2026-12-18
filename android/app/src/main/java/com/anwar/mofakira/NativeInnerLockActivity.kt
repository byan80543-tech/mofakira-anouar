package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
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

/** Dedicated writing-space pattern gate; separate from the Android device lock. */
class NativeInnerLockActivity : Activity() {
    private enum class GateMode { VERIFY_PATTERN, CREATE_PATTERN, MIGRATE_OLD_PASSPHRASE }

    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var root: LinearLayout
    private lateinit var heading: TextView
    private lateinit var instructions: TextView
    private lateinit var legacyPassphraseInput: EditText
    private lateinit var patternView: NativeInnerPatternView
    private lateinit var status: TextView
    private lateinit var legacyContinueButton: TextView
    private lateinit var clearPatternButton: TextView
    private lateinit var exitButton: TextView

    private var mode = GateMode.CREATE_PATTERN
    private var storageReady = true
    private var busy = false
    private var authenticated = false
    private var migrationPassphraseVerified = false
    private var pendingPattern: List<Int>? = null
    private var returnToExisting = false
    private var nextWorkId: String? = null
    private var openToolCenter = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        returnToExisting = intent.getBooleanExtra(EXTRA_RETURN_TO_EXISTING, false)
        openToolCenter = intent.getBooleanExtra(EXTRA_OPEN_TOOL_CENTER, false)
        nextWorkId = intent.getStringExtra(EXTRA_NEXT_WORK_ID)
            ?.takeIf { it.matches(Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) }

        mode = try {
            when {
                NativeInnerPatternStore.isConfigured(this) -> GateMode.VERIFY_PATTERN
                NativeInnerPatternStore.hasLegacyPassphrase(this) -> GateMode.MIGRATE_OLD_PASSPHRASE
                else -> GateMode.CREATE_PATTERN
            }
        } catch (error: Exception) {
            storageReady = false
            GateMode.VERIFY_PATTERN
        }
        buildGate()
        if (!storageReady) {
            showStatus("تعذّر التحقق من إعداد قفل الكتابة. أبقينا النصوص مقفلة ولم نغيّر بياناتها.")
            setBusy(true)
        }
    }

    private fun buildGate() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(22), dp(22), dp(22), dp(22))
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
            setPadding(0, dp(16), 0, dp(18))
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
            setPadding(0, dp(12), 0, dp(8))
        }
        content.addView(heading)

        instructions = TextView(this).apply {
            textSize = 14f
            setTextColor(AnwarAndroidPalette.Muted)
            gravity = Gravity.CENTER
            setPadding(dp(6), 0, dp(6), dp(12))
        }
        content.addView(instructions, LinearLayout.LayoutParams(-1, -2))

        legacyPassphraseInput = EditText(this).apply {
            hint = "عبارة المرور السابقة"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            textSize = 16f
            setSingleLine(true)
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            contentDescription = "عبارة المرور السابقة لترحيل القفل إلى النمط"
            visibility = View.GONE
            background = cardBackground()
            setPadding(dp(14), 0, dp(14), 0)
        }
        content.addView(legacyPassphraseInput, LinearLayout.LayoutParams(-1, dp(56)))

        patternView = NativeInnerPatternView(this).apply {
            visibility = View.GONE
            onPatternComplete = { handlePattern(it) }
        }
        content.addView(patternView, LinearLayout.LayoutParams(dp(292), dp(292)).apply {
            topMargin = dp(4)
            bottomMargin = dp(4)
        })

        status = TextView(this).apply {
            textSize = 13f
            setTextColor(0xffa33a32.toInt())
            gravity = Gravity.CENTER
            setPadding(dp(6), dp(6), dp(6), dp(6))
            visibility = View.GONE
        }
        content.addView(status, LinearLayout.LayoutParams(-1, -2))

        legacyContinueButton = actionButton("التحقق والمتابعة", primary = true)
        content.addView(legacyContinueButton, LinearLayout.LayoutParams(-1, dp(52)).apply {
            topMargin = dp(12)
        })
        clearPatternButton = actionButton("مسح النمط", primary = false)
        content.addView(clearPatternButton, LinearLayout.LayoutParams(-1, dp(44)).apply {
            topMargin = dp(6)
        })
        exitButton = actionButton("إغلاق المفكرة", primary = false)
        content.addView(exitButton, LinearLayout.LayoutParams(-1, dp(44)).apply {
            topMargin = dp(6)
        })

        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)

        legacyContinueButton.setOnClickListener { verifyLegacyPassphrase() }
        clearPatternButton.setOnClickListener {
            patternView.clearPattern()
            pendingPattern = null
            updatePrompt()
            status.visibility = View.GONE
        }
        exitButton.setOnClickListener { finishAffinity() }
        updatePrompt()
    }

    private fun updatePrompt() {
        val migrating = mode == GateMode.MIGRATE_OLD_PASSPHRASE && !migrationPassphraseVerified
        val showingSetup = mode == GateMode.CREATE_PATTERN || migrationPassphraseVerified

        when {
            mode == GateMode.VERIFY_PATTERN -> {
                heading.text = "افتح مساحة الكتابة"
                instructions.text = "ارسم نمطك الداخلي لإظهار العمل. هذا النمط مستقل عن نمط قفل الهاتف."
            }
            migrating -> {
                heading.text = "تحديث قفل مساحة الكتابة"
                instructions.text = "أدخل عبارة المرور القديمة مرة واحدة لنحوّل القفل إلى نمط مستقل. لن تتغير أي كتابة محفوظة."
            }
            showingSetup -> {
                heading.text = if (pendingPattern == null) "إنشاء نمط الكتابة" else "تأكيد نمط الكتابة"
                instructions.text = if (pendingPattern == null) {
                    "اربط ست نقاط مختلفة على الأقل. استخدم نمطًا تتذكره ولا تشاركه مع أحد."
                } else {
                    "أعد رسم النمط نفسه لتأكيده وتفعيل حماية مساحة الكتابة."
                }
            }
        }

        legacyPassphraseInput.visibility = if (migrating) View.VISIBLE else View.GONE
        legacyContinueButton.visibility = if (migrating) View.VISIBLE else View.GONE
        patternView.visibility = if (!migrating && storageReady) View.VISIBLE else View.GONE
        clearPatternButton.visibility = if (!migrating) View.VISIBLE else View.GONE
    }

    private fun verifyLegacyPassphrase() {
        if (busy || !storageReady) return
        val chars = legacyPassphraseInput.text?.toString().orEmpty().toCharArray()
        legacyPassphraseInput.text?.clear()
        if (chars.isEmpty()) {
            showStatus("أدخل عبارة المرور السابقة أولاً.")
            return
        }
        busy = true
        setBusy(true)
        worker.execute {
            val result = runCatching {
                NativeInnerPatternStore.verifyLegacyPassphrase(this, chars)
            }
            Arrays.fill(chars, '\u0000')
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                busy = false
                setBusy(false)
                result.onSuccess { valid ->
                    if (valid) {
                        migrationPassphraseVerified = true
                        pendingPattern = null
                        status.visibility = View.GONE
                        updatePrompt()
                    } else {
                        showStatus("عبارة المرور السابقة غير صحيحة. بقيت الأعمال كما هي.")
                    }
                }.onFailure { error ->
                    showStatus(error.message ?: "تعذّر التحقق. بقيت الأعمال مقفلة.")
                }
            }
        }
    }

    private fun handlePattern(pattern: List<Int>) {
        if (busy || mode == GateMode.MIGRATE_OLD_PASSPHRASE && !migrationPassphraseVerified) return
        if (pattern.size !in NativeInnerPatternStore.MIN_PATTERN_POINTS..NativeInnerPatternStore.MAX_PATTERN_POINTS) {
            showStatus("النمط قصير. اربط ست نقاط مختلفة على الأقل.")
            return
        }

        if (mode == GateMode.VERIFY_PATTERN) {
            verifyPattern(pattern)
            return
        }

        val first = pendingPattern
        if (first == null) {
            pendingPattern = pattern.toList()
            updatePrompt()
            showStatus("سُجل النمط الأول. أعد رسمه للتأكيد.")
            return
        }
        if (first != pattern) {
            pendingPattern = null
            updatePrompt()
            showStatus("النمطان غير متطابقين. ابدأ برسم النمط من جديد.")
            return
        }
        createPattern(pattern)
    }

    private fun createPattern(pattern: List<Int>) {
        busy = true
        setBusy(true)
        worker.execute {
            val result = runCatching {
                NativeInnerPatternStore.create(this, pattern)
                if (migrationPassphraseVerified) {
                    // A leftover legacy verifier cannot open the gate once the
                    // new pattern is active; removal is a best-effort cleanup.
                    runCatching {
                        AnwarEncryptedStore.remove(this, "native_app_inner_lock_v1")
                    }
                }
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                busy = false
                setBusy(false)
                result.onSuccess { openAfterAuthentication() }
                    .onFailure { error ->
                        showStatus(error.message ?: "تعذّر حفظ النمط المشفر؛ بقيت الأعمال مقفلة.")
                    }
            }
        }
    }

    private fun verifyPattern(pattern: List<Int>) {
        busy = true
        setBusy(true)
        worker.execute {
            val result = runCatching { NativeInnerPatternStore.verify(this, pattern) }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                busy = false
                setBusy(false)
                result.onSuccess { valid ->
                    if (valid) openAfterAuthentication()
                    else showStatus("النمط غير صحيح. بقيت الكتابة مخفية.")
                }.onFailure { error ->
                    showStatus(error.message ?: "تعذّر التحقق. بقيت الكتابة مقفلة.")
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
                .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openToolCenter)
        } else {
            Intent(this, MainActivity::class.java)
        }
        startActivity(destination)
        finish()
    }

    private fun showStatus(message: String) {
        status.text = message
        status.visibility = View.VISIBLE
        patternView.clearPattern()
    }

    private fun setBusy(value: Boolean) {
        legacyContinueButton.isEnabled = !value && storageReady
        clearPatternButton.isEnabled = !value && storageReady
        exitButton.isEnabled = !value
        legacyPassphraseInput.isEnabled = !value && storageReady
        patternView.isEnabled = !value && storageReady
        root.alpha = if (value) 0.72f else 1f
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
        cornerRadius = dp(14).toFloat()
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
        const val EXTRA_OPEN_TOOL_CENTER = "com.anwar.mofakira.extra.INNER_LOCK_OPEN_TOOL_CENTER"
        const val EXTRA_RETURN_TO_EXISTING = "com.anwar.mofakira.extra.INNER_LOCK_RETURN_TO_EXISTING"
    }
}
