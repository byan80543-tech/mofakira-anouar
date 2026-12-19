package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

class NativePrivateVaultActivity : Activity(), NativeInnerLockHost {
    private val worker = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val idleLockRunnable = Runnable { enforceIdleLock() }
    private var lastActivityAt = 0L
    private var workPreviewDialog: AlertDialog? = null
    private var session: NativePrivateVaultSession? = null
    private var unlocked = false
    private var reauthenticateOnResume = false
    private var prompting = false
    private var passwordPromptPending = false
    private var pendingDeviceGateMessage: String? = null
    private var activityInForeground = false
    private var pendingMoveWorkId: String? = null
    private lateinit var root: LinearLayout
    private lateinit var content: LinearLayout
    private lateinit var status: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        pendingMoveWorkId = intent.getStringExtra(EXTRA_MOVE_WORK_ID)
            ?.takeIf { it.matches(Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) }
        buildShell()
        requestDeviceAuthentication()
    }

    private fun buildShell() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
            setPadding(dp(16), dp(12), dp(16), dp(16))
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        header.addView(TextView(this).apply {
            text = "الخزنة الخاصة"
            textSize = 21f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            layoutParams = LinearLayout.LayoutParams(0, dp(52), 1f)
            gravity = Gravity.CENTER_VERTICAL
        })
        header.addView(actionButton("قفل الخزنة") { lockAndFinish() })
        root.addView(header)
        status = TextView(this).apply {
            text = "مساحة مستقلة للأعمال التي تختار إخفاءها."
            textSize = 13f
            setTextColor(AnwarAndroidPalette.Muted)
            setPadding(0, dp(4), 0, dp(12))
        }
        root.addView(status)
        val scroller = ScrollView(this)
        content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        scroller.addView(content)
        root.addView(scroller, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)
    }

    private fun requestDeviceAuthentication(message: String? = null) {
        if (isFinishing || isDestroyed) return
        passwordPromptPending = true
        pendingDeviceGateMessage = message
        if (NativeInnerLockSession.isGateInProgress()) return
        status.text = "تحقق بقفل شاشة الهاتف قبل فتح الخزنة الخاصة."
        content.removeAllViews()
        content.addView(TextView(this).apply {
            text = "الخزنة محمية بقفل Android الأصلي، ثم بعبارة مرور مستقلة."
            textSize = 14f
            setTextColor(AnwarAndroidPalette.Muted)
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(24), dp(12), dp(24))
        })
        NativeInnerLockSession.openGate(
            this,
            returnToExisting = true,
            finishHost = false
        )
    }

    private fun showDeviceAuthenticationRetry() {
        passwordPromptPending = false
        content.removeAllViews()
        status.text = "لم يكتمل تحقق قفل الهاتف. أعد المحاولة للمتابعة."
        content.addView(actionButton("إعادة التحقق بقفل الهاتف") {
            requestDeviceAuthentication()
        })
    }

    override fun onInnerLockTimeout() {
        if (unlocked) clearUnlockedSession("انتهت مهلة جلسة الخزنة. تحقق مجددًا.")
        reauthenticateOnResume = true
        if (activityInForeground) {
            reauthenticateOnResume = false
            requestDeviceAuthentication("انتهت مهلة الجلسة.")
        }
    }

    override fun onInnerLockBackground() {
        if (unlocked) clearUnlockedSession("قُفلت الخزنة عند انتقال التطبيق إلى الخلفية.")
        reauthenticateOnResume = true
        passwordPromptPending = false
    }

    override fun onInnerLockAuthenticated() {
        NativeInnerLockSession.attachHost(this)
        reauthenticateOnResume = false
        passwordPromptPending = true
        if (activityInForeground && !prompting) {
            passwordPromptPending = false
            showAccessPrompt(pendingDeviceGateMessage)
            pendingDeviceGateMessage = null
        }
    }

    private fun showAccessPrompt(message: String? = null) {
        if (isFinishing || prompting) return
        prompting = true
        val configured = try {
            NativePrivateVaultStore.isConfigured(this)
        } catch (error: Exception) {
            prompting = false
            if (NativeWritingEncryptedStore.isAuthenticationExpired(error)) {
                requestDeviceAuthentication("انتهت مهلة التحقق. تحقق بقفل الهاتف للمتابعة.")
            } else {
                Toast.makeText(this, error.message ?: "تعذّر التحقق من الخزنة.", Toast.LENGTH_LONG).show()
                finish()
            }
            return
        }
        val fields = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(20), dp(8), dp(20), dp(4))
        }
        if (message != null) fields.addView(TextView(this).apply {
            text = message
            textSize = 13f
            setTextColor(0xffa33a32.toInt())
            setPadding(0, 0, 0, dp(8))
        })
        val password = EditText(this).apply {
            hint = if (configured) "عبارة مرور الخزنة" else "أنشئ عبارة مرور من 12 محرفًا"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            textSize = 16f
            setSingleLine(true)
        }
        fields.addView(password, LinearLayout.LayoutParams(-1, dp(54)))
        val confirmation = if (configured) null else EditText(this).apply {
            hint = "أعد كتابة عبارة المرور"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            textSize = 16f
            setSingleLine(true)
        }
        if (confirmation != null) {
            fields.addView(View(this), LinearLayout.LayoutParams(1, dp(8)))
            fields.addView(confirmation, LinearLayout.LayoutParams(-1, dp(54)))
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle(if (configured) "فتح الخزنة الخاصة" else "إنشاء الخزنة الخاصة")
            .setMessage(
                if (configured) {
                    "أدخل عبارة المرور المستقلة. لا يكفي فتح التطبيق أو معرفة نمط الهاتف لفتح هذه المساحة."
                } else {
                    "اختر عبارة مرور مستقلة لا تقل عن 12 محرفًا. تبقى مختلفة عن قفل الهاتف الخارجي، ولا تُحفظ العبارة نفسها."
                }
            )
            .setView(fields)
            .setPositiveButton(if (configured) "فتح" else "إنشاء", null)
            .setNegativeButton("إغلاق") { _, _ -> finish() }
            .setOnCancelListener { finish() }
            .create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val typed = password.text?.toString()?.toCharArray() ?: charArrayOf()
                if (confirmation != null && String(typed) != confirmation.text?.toString()) {
                    typed.fill('\u0000')
                    Toast.makeText(this, "عبارتا المرور غير متطابقتين.", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                val minimumLength = if (configured) 10 else 12
                if (typed.size < minimumLength || typed.size > 128 || typed.all { it.isWhitespace() }) {
                    typed.fill('\u0000')
                    Toast.makeText(this, "استخدم عبارة مرور من $minimumLength إلى 128 محرفًا.", Toast.LENGTH_LONG).show()
                    return@setOnClickListener
                }
                password.text?.clear()
                confirmation?.text?.clear()
                dialog.dismiss()
                prompting = false
                performUnlock(typed, configured)
            }
        }
        dialog.show()
        password.requestFocus()
        dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN)
    }

    private fun performUnlock(password: CharArray, configured: Boolean) {
        status.text = "جارٍ التحقق من عبارة المرور…"
        setBusy(true)
        worker.execute {
            var opened: NativePrivateVaultSession? = null
            try {
                opened = if (configured) {
                    NativePrivateVaultStore.unlock(this, password)
                } else {
                    NativePrivateVaultStore.create(this, password)
                }
                password.fill('\u0000')
                val movingId = pendingMoveWorkId
                if (movingId != null) NativePrivateVaultStore.moveWorkToVault(this, movingId, opened)
                val cards = NativePrivateVaultStore.listWorks(this, opened)
                runOnUiThread {
                    if (isFinishing || isDestroyed || !activityInForeground) {
                        opened?.close()
                        if (!isFinishing && !isDestroyed) reauthenticateOnResume = true
                        return@runOnUiThread
                    }
                    session = opened
                    unlocked = true
                    pendingMoveWorkId = null
                    armIdleLock()
                    setBusy(false)
                    renderCards(cards)
                    if (movingId != null) {
                        Toast.makeText(this, "نُقل العمل إلى الخزنة بعد التحقق من النسخة المشفّرة.", Toast.LENGTH_LONG).show()
                    }
                }
            } catch (error: Exception) {
                password.fill('\u0000')
                opened?.close()
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    if (!activityInForeground) {
                        reauthenticateOnResume = true
                        return@runOnUiThread
                    }
                    setBusy(false)
                    if (NativeWritingEncryptedStore.isAuthenticationExpired(error)) {
                        clearUnlockedSession("انتهت مهلة مفتاح الخزنة.")
                        requestDeviceAuthentication("تحقق بقفل الهاتف ثم أعد إدخال عبارة مرور الخزنة.")
                    } else {
                        status.text = error.message ?: "تعذّر فتح الخزنة."
                        showAccessPrompt(error.message ?: "تعذّر التحقق من عبارة المرور.")
                    }
                }
            }
        }
    }

    private fun handleVaultOperationFailure(error: Throwable, fallback: String) {
        if (NativeWritingEncryptedStore.isAuthenticationExpired(error)) {
            clearUnlockedSession("انتهت مهلة مفتاح الخزنة. تحقق من الهاتف للمتابعة.")
            requestDeviceAuthentication("تحقق بقفل الهاتف ثم أعد إدخال عبارة المرور المستقلة.")
        } else {
            Toast.makeText(this, error.message ?: fallback, Toast.LENGTH_LONG).show()
        }
    }

    private fun renderCards(cards: List<NativePrivateVaultCard>) {
        content.removeAllViews()
        status.text = if (cards.isEmpty()) "الخزنة مفتوحة، ولا توجد أعمال مخفية بعد."
        else "الأعمال داخل الخزنة الخاصة: ${cards.size}"
        if (cards.isEmpty()) {
            content.addView(TextView(this).apply {
                text = "الخزنة فارغة"
                textSize = 18f
                gravity = Gravity.CENTER
                setTextColor(AnwarAndroidPalette.Muted)
                setPadding(0, dp(48), 0, dp(48))
            })
            return
        }
        cards.forEach { card ->
            val surface = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(14), dp(12), dp(14), dp(12))
                background = roundedCard()
                isClickable = true
                isFocusable = true
                setOnClickListener { showPrivateWork(card) }
            }
            surface.addView(TextView(this).apply {
                text = card.title
                textSize = 16f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(AnwarAndroidPalette.OnSurface)
            })
            surface.addView(TextView(this).apply {
                text = card.preview
                textSize = 13f
                setTextColor(AnwarAndroidPalette.Muted)
                setPadding(0, dp(6), 0, dp(5))
                maxLines = 3
            })
            surface.addView(TextView(this).apply {
                text = SimpleDateFormat("dd/MM/yyyy · HH:mm", Locale("ar"))
                    .format(Date(card.updatedAt))
                textSize = 10f
                setTextColor(AnwarAndroidPalette.Muted)
            })
            content.addView(surface, LinearLayout.LayoutParams(-1, -2).apply {
                bottomMargin = dp(9)
            })
        }
    }

    private fun showPrivateWork(card: NativePrivateVaultCard) {
        val active = session ?: return
        worker.execute {
            val result = runCatching { NativePrivateVaultStore.loadWork(this, card.id, active) }
            runOnUiThread {
                if (isFinishing || isDestroyed || !unlocked || session !== active) return@runOnUiThread
                result.onSuccess { draft ->
                    val preview = TextView(this).apply {
                        text = buildString {
                            append(draft.text)
                            if (draft.tables.isNotEmpty()) {
                                append("\n\n")
                                append("الجداول المحفوظة: ${draft.tables.size}")
                            }
                        }
                        textSize = 16f
                        setTextColor(AnwarAndroidPalette.OnSurface)
                        setPadding(dp(16), dp(12), dp(16), dp(12))
                        textDirection = View.TEXT_DIRECTION_RTL
                    }
                    val scroll = ScrollView(this).apply { addView(preview) }
                    val dialog = AlertDialog.Builder(this)
                        .setTitle(draft.title)
                        .setView(scroll)
                        .setPositiveButton("استعادة إلى المفكرة") { _, _ ->
                            restorePrivateWork(card.id)
                        }
                        .setNegativeButton("إغلاق", null)
                        .create()
                    dialog.setOnDismissListener {
                        if (workPreviewDialog === dialog) workPreviewDialog = null
                    }
                    workPreviewDialog = dialog
                    dialog.show()
                }.onFailure {
                    handleVaultOperationFailure(it, "تعذّر قراءة العمل الخاص.")
                }
            }
        }
    }

    private fun restorePrivateWork(id: String) {
        val active = session ?: return
        setBusy(true)
        worker.execute {
            val result = runCatching {
                NativePrivateVaultStore.restoreWork(this, id, active)
                NativePrivateVaultStore.listWorks(this, active)
            }
            runOnUiThread {
                if (isFinishing || isDestroyed || !unlocked || session !== active) return@runOnUiThread
                setBusy(false)
                result.onSuccess {
                    renderCards(it)
                    Toast.makeText(this, "استُعيد العمل إلى بطاقات المفكرة.", Toast.LENGTH_LONG).show()
                }.onFailure {
                    handleVaultOperationFailure(it, "تعذّرت استعادة العمل؛ بقي في الخزنة.")
                }
            }
        }
    }

    private fun setBusy(busy: Boolean) {
        if (::root.isInitialized) {
            root.isEnabled = !busy
            root.alpha = if (busy) 0.72f else 1f
        }
    }

    private fun clearUnlockedSession(message: String) {
        cancelIdleLock()
        workPreviewDialog?.dismiss()
        workPreviewDialog = null
        session?.close()
        session = null
        unlocked = false
        content.removeAllViews()
        status.text = message
    }

    private fun cancelIdleLock() {
        mainHandler.removeCallbacks(idleLockRunnable)
    }

    private fun armIdleLock() {
        cancelIdleLock()
        if (!unlocked || !activityInForeground || isFinishing || isDestroyed) return
        lastActivityAt = SystemClock.elapsedRealtime()
        mainHandler.postDelayed(idleLockRunnable, IDLE_LOCK_TIMEOUT_MS)
    }

    private fun enforceIdleLock() {
        if (!unlocked || isFinishing || isDestroyed) return
        val elapsed = SystemClock.elapsedRealtime() - lastActivityAt
        val remaining = IDLE_LOCK_TIMEOUT_MS - elapsed
        if (remaining > 0L) {
            mainHandler.postDelayed(idleLockRunnable, remaining)
            return
        }
        clearUnlockedSession("قُفلت الخزنة بعد خمس دقائق من عدم النشاط.")
        if (activityInForeground) {
            requestDeviceAuthentication("انتهت مدة الجلسة الخاصة. تحقق بقفل الهاتف ثم أدخل عبارة المرور.")
        } else {
            reauthenticateOnResume = true
        }
    }

    override fun onUserInteraction() {
        super.onUserInteraction()
        NativeInnerLockSession.recordUserActivity(this)
        if (unlocked) armIdleLock()
    }

    private fun lockAndFinish() {
        clearUnlockedSession("أُغلقت الخزنة الخاصة.")
        finish()
    }

    override fun onStart() {
        super.onStart()
        activityInForeground = true
    }

    override fun onStop() {
        activityInForeground = false
        super.onStop()
        if (unlocked && !isChangingConfigurations && !isFinishing) {
            clearUnlockedSession("قُفلت الخزنة عند انتقال التطبيق إلى الخلفية.")
            reauthenticateOnResume = true
        }
    }

    override fun onResume() {
        super.onResume()
        if (unlocked) armIdleLock()
        if (reauthenticateOnResume && !prompting && !unlocked) {
            reauthenticateOnResume = false
            requestDeviceAuthentication()
            return
        }
        if (passwordPromptPending && !prompting) {
            if (NativeInnerLockSession.isUnlocked()) {
                passwordPromptPending = false
                showAccessPrompt(pendingDeviceGateMessage)
                pendingDeviceGateMessage = null
            } else if (!NativeInnerLockSession.isGateInProgress()) {
                showDeviceAuthenticationRetry()
            }
        }
    }

    override fun onDestroy() {
        NativeInnerLockSession.detachHost(this)
        cancelIdleLock()
        workPreviewDialog?.dismiss()
        workPreviewDialog = null
        session?.close()
        session = null
        worker.shutdownNow()
        super.onDestroy()
    }

    private fun actionButton(label: String, action: () -> Unit): TextView =
        TextView(this).apply {
            text = label
            textSize = 12f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(8), dp(12), dp(8))
            background = GradientDrawable().apply {
                setColor(AnwarAndroidPalette.PrimaryDark)
                cornerRadius = dp(10).toFloat()
            }
            isClickable = true
            isFocusable = true
            setOnClickListener { action() }
        }

    private fun roundedCard() = GradientDrawable().apply {
        setColor(Color.WHITE)
        cornerRadius = dp(14).toFloat()
        setStroke(dp(1), AnwarAndroidPalette.Outline)
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    companion object {
        private const val IDLE_LOCK_TIMEOUT_MS = 5L * 60L * 1000L
        const val EXTRA_MOVE_WORK_ID = "com.anwar.mofakira.extra.PRIVATE_VAULT_MOVE_WORK_ID"
    }
}
