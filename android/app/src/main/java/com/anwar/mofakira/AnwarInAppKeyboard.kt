package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.PopupWindow
import android.widget.TextView

/**
 * One local-only keyboard shared by the native writing, notebook and adhkar
 * fields. It writes directly to the focused EditText and never registers as
 * an Android IME, observes unrelated input, or sends text outside the app.
 */
internal fun normalizedAnwarSelectionBounds(
    selectionStart: Int,
    selectionEnd: Int,
    textLength: Int
): Pair<Int, Int> {
    val first = selectionStart.coerceIn(0, textLength)
    val second = selectionEnd.coerceIn(0, textLength)
    return minOf(first, second) to maxOf(first, second)
}

internal object AnwarKeyboardLayout {
    val arabicDiacritics = listOf("َ", "ً", "ُ", "ٌ", "ِ", "ٍ", "ْ", "ّ", "ٰ", "ٓ")
    val arabicRows = listOf(
        "ض ص ث ق ف غ ع ه خ ح ج د".split(" "),
        "ش س ي ب ل ا ت ن م ك ط".split(" "),
        "ئ ء ؤ ر لا ى ة و ز ظ".split(" ")
    )
    val englishRows = listOf(
        "q w e r t y u i o p".split(" "),
        "a s d f g h j k l".split(" "),
        "z x c v b n m".split(" ")
    )
    val arabicNumberRow = "١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ٠".split(" ")
    val latinNumberRow = "1 2 3 4 5 6 7 8 9 0".split(" ")
    val punctuationRow = "، ؛ ؟ ! . : - ( )".split(" ")
}

internal class AnwarInAppKeyboard(private val activity: Activity) {
    private var popup: PopupWindow? = null
    private var activeField: EditText? = null
    private var english = false
    private var numeric = false
    private val attached = mutableSetOf<EditText>()
    private var activePanel: View? = null
    private var panelSeal: String? = null
    private var panelMonitor: Pair<ViewTreeObserver, ViewTreeObserver.OnGlobalLayoutListener>? = null

    /** Read-only state exposed for deterministic native instrumentation tests. */
    internal val isPanelShowing: Boolean
        get() = popup?.isShowing == true

    fun attach(vararg fields: EditText) {
        fields.forEach { attach(it) }
    }

    /** Attach fields without opening the panel automatically when they gain focus. */
    fun attachManually(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = false) }
    }

    fun attach(field: EditText, onFocusChanged: (Boolean) -> Unit) {
        attachField(field, onFocusChanged)
    }

    private fun attach(field: EditText) {
        attachField(field, null)
    }

    private fun attachField(
        field: EditText,
        onFocusChanged: ((Boolean) -> Unit)?,
        showOnFocus: Boolean = true
    ) {
        if (field !is AnwarLockedEditText) {
            field.clearFocus()
            AnwarKeyboardDefense.reportIntegrityFailure(activity)
            return
        }
        if (!attached.add(field)) return
        field.showSoftInputOnFocus = false
        field.onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
            onFocusChanged?.invoke(focused)
            if (focused) {
                val target = view as EditText
                if (target !is AnwarLockedEditText) {
                    target.clearFocus()
                    failClosed(target)
                    return@OnFocusChangeListener
                }
                activeField = target
                if (showOnFocus) show(target)
            }
        }
    }

    /** Open the local panel for a selected field, preserving its cursor/selection. */
    fun showFor(field: EditText) {
        if (field !in attached) attachField(field, null, showOnFocus = false)
        if (field !in attached) return
        activeField = field
        if (!field.hasFocus()) field.requestFocus()
        if (!field.hasFocus()) {
            failClosed(field)
            return
        }
        if (popup?.isShowing != true) show(field)
    }

    fun showForActiveField(): Boolean {
        val field = activeField ?: attached.firstOrNull { it.hasFocus() } ?: return false
        showFor(field)
        return true
    }

    /** Hide only the panel; retain the editing target and cursor for reopening. */
    fun hide() {
        removePanelMonitor()
        val window = popup
        popup = null
        window?.setOnDismissListener(null)
        window?.dismiss()
        activePanel = null
        panelSeal = null
    }

    fun dismiss() {
        hide()
        activeField = null
    }

    fun dispose() {
        dismiss()
        attached.clear()
    }

    private fun show(field: EditText) {
        if (activity.isFinishing || activity.isDestroyed) return
        if (!AnwarKeyboardDefense.isLayoutIntact() ||
            !AnwarKeyboardDefense.isTrustedField(activity, field)
        ) {
            failClosed(field)
            return
        }
        activeField = field
        numeric = (field.inputType and InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_NUMBER
        english = (field.inputType and InputType.TYPE_MASK_VARIATION) == InputType.TYPE_TEXT_VARIATION_URI
        render(field)
    }

    private fun refresh(field: EditText) {
        if (activeField === field) render(field)
    }

    private fun render(field: EditText) {
        val content = buildKeyboard(field)
        val seal = AnwarKeyboardDefense.sealPanel(content)
        if (seal == null || !AnwarKeyboardDefense.isLayoutIntact()) {
            failClosed(field)
            return
        }
        removePanelMonitor()
        activePanel = content
        panelSeal = seal
        val window = PopupWindow(
            content,
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            false
        ).apply {
            isTouchable = true
            isFocusable = false
            // Let taps on editor tools outside the keyboard close it instead of
            // leaving the bottom panel covering the workspace.
            isOutsideTouchable = true
            inputMethodMode = PopupWindow.INPUT_METHOD_NOT_NEEDED
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING
            setBackgroundDrawable(GradientDrawable().apply {
                setColor(Color.rgb(235, 239, 244))
                cornerRadius = dp(14).toFloat()
            })
            elevation = dp(12).toFloat()
        }
        val previousWindow = popup
        popup = null
        previousWindow?.setOnDismissListener(null)
        previousWindow?.dismiss()
        popup = window
        window.setOnDismissListener {
            // A tap in the empty workspace hides the keyboard without clearing
            // focus, so the toolbar icon can reopen it at the same cursor.
            removePanelMonitor()
            if (popup === window) {
                popup = null
                activePanel = null
                panelSeal = null
            }
        }
        window.showAtLocation(activity.window.decorView, Gravity.BOTTOM, 0, 0)
        installPanelMonitor(window, field, content, seal)
    }

    private fun buildKeyboard(field: EditText): View {
        val panel = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(6), dp(6), dp(6), dp(8))
            filterTouchesWhenObscured = true
            isSaveEnabled = false
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
            background = GradientDrawable().apply {
                setColor(Color.rgb(235, 239, 244))
                cornerRadius = dp(14).toFloat()
            }
        }
        val controls = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        controls.addView(key(field, if (english) "العربية" else "English") {
            english = !english
            refresh(field)
        }, weighted(1f))
        controls.addView(key(field, if (numeric) "أبجدية" else "١٢٣") {
            numeric = !numeric
            refresh(field)
        }, weighted(0.72f))
        controls.addView(key(field, "إخفاء") {
            hide()
        }, weighted(0.72f))
        panel.addView(controls, rowParams())

        if (!numeric && !english) {
            AnwarKeyboardLayout.arabicDiacritics.chunked(5).forEach { marks ->
                panel.addView(keyRow(field, marks, emphasized = true) { insert(field, it) }, rowParams())
            }
        }
        val rows = when {
            numeric -> listOf(
                AnwarKeyboardLayout.arabicNumberRow,
                AnwarKeyboardLayout.latinNumberRow,
                AnwarKeyboardLayout.punctuationRow
            )
            english -> AnwarKeyboardLayout.englishRows
            else -> AnwarKeyboardLayout.arabicRows
        }
        rows.forEach { labels ->
            // Labels use the same visible left-to-right order as the standard
            // Android Arabic keyboard rows shown in current Gboard layouts.
            panel.addView(keyRow(field, labels) { insert(field, it) }, rowParams())
        }

        val actions = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val multiline = field.maxLines > 1 ||
            (field.inputType and InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0
        actions.addView(key(field, "،") { insert(field, "،") }, weighted(0.48f))
        actions.addView(key(field, "؟") { insert(field, "؟") }, weighted(0.48f))
        actions.addView(key(field, "مسافة") { insert(field, " ") }, weighted(1.45f))
        actions.addView(key(field, "⌫") { delete(field) }, weighted(0.62f))
        if (multiline) {
            actions.addView(key(field, "↵") { insert(field, "\n") }, weighted(0.58f))
        }
        actions.addView(key(field, "تم") {
            hide()
        }, weighted(0.72f))
        panel.addView(actions, rowParams())
        return panel
    }

    private fun keyRow(
        field: EditText,
        labels: List<String>,
        emphasized: Boolean = false,
        onKey: (String) -> Unit
    ): View {
        val row = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            // The Arabic letter strings are authored in their familiar physical
            // left-to-right display order; do not reverse the row in this LTR view.
            layoutDirection = View.LAYOUT_DIRECTION_LTR
        }
        labels.forEach { label ->
            row.addView(
                key(field, label, emphasized) { onKey(label) },
                weighted(1f, if (emphasized) 54 else 40)
            )
        }
        return row
    }

    private fun key(
        field: EditText,
        label: String,
        emphasized: Boolean = false,
        action: () -> Unit
    ): TextView = AnwarKeyboardKeyView(activity).apply {
        text = label
        gravity = Gravity.CENTER
        textSize = if (emphasized) 24f else if (label.length > 2) 11f else 16f
        typeface = android.graphics.Typeface.create(
            "sans-serif",
            if (emphasized) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL
        )
        setTextColor(if (emphasized) Color.rgb(17, 24, 39) else Color.rgb(29, 42, 56))
        isClickable = true
        isFocusable = false
        minHeight = dp(if (emphasized) 46 else 40)
        setPadding(dp(2), dp(3), dp(2), dp(3))
        background = GradientDrawable().apply {
            setColor(if (emphasized) Color.rgb(211, 221, 234) else Color.WHITE)
            cornerRadius = dp(7).toFloat()
            setStroke(
                dp(if (emphasized) 2 else 1),
                if (emphasized) Color.rgb(103, 119, 140) else Color.rgb(218, 224, 231)
            )
        }
        setOnClickListener { performProtectedKeyAction(field, this, action) }
    }

    private fun selectionBounds(field: EditText, length: Int): Pair<Int, Int> =
        normalizedAnwarSelectionBounds(field.selectionStart, field.selectionEnd, length)

    private fun insert(field: EditText, value: String) {
        val editable = field.text ?: return
        val (start, end) = selectionBounds(field, editable.length)
        editable.replace(start, end, value)
        val cursor = (start + value.length).coerceIn(0, editable.length)
        field.setSelection(cursor)
        field.requestFocus()
    }

    private fun delete(field: EditText) {
        val editable = field.text ?: return
        val (start, end) = selectionBounds(field, editable.length)
        if (start != end) {
            editable.delete(start, end)
            field.setSelection(start.coerceAtMost(editable.length))
            return
        }
        if (start <= 0) return
        val previous = Character.offsetByCodePoints(editable, start, -1)
        editable.delete(previous, start)
        field.setSelection(previous.coerceAtMost(editable.length))
    }

    private fun installPanelMonitor(
        window: PopupWindow,
        field: EditText,
        panel: View,
        seal: String,
        attemptsRemaining: Int = 10
    ) {
        // PopupWindow.showAtLocation() schedules attachment through Android's
        // window manager. Do not interpret the expected pre-attachment frame
        // as tampering; install the monitor only after the panel is attached.
        panel.post {
            if (popup !== window || !window.isShowing ||
                activePanel !== panel || panelSeal != seal
            ) return@post

            if (!panel.isAttachedToWindow || !panel.viewTreeObserver.isAlive) {
                if (attemptsRemaining > 0) {
                    panel.postDelayed(
                        { installPanelMonitor(window, field, panel, seal, attemptsRemaining - 1) },
                        16L
                    )
                } else {
                    failClosed(field)
                }
                return@post
            }

            val observer = panel.viewTreeObserver
            val listener = object : ViewTreeObserver.OnGlobalLayoutListener {
                override fun onGlobalLayout() {
                    if (popup !== window || !window.isShowing || activePanel !== panel) return

                    // Global-layout callbacks are not proof that the editor's
                    // focus changed maliciously. Only the sealed key tree is
                    // monitored here; focus, signer and field trust are checked
                    // synchronously again before any key can modify text.
                    if (!AnwarKeyboardDefense.verifyPanelStructure(activePanel, panelSeal)) {
                        failClosed(field)
                    }
                }
            }
            panelMonitor = observer to listener
            observer.addOnGlobalLayoutListener(listener)

            if (!AnwarKeyboardDefense.verifyPanelStructure(panel, seal)) {
                failClosed(field)
            }
        }
    }

    private fun removePanelMonitor() {
        val monitor = panelMonitor ?: return
        if (monitor.first.isAlive) monitor.first.removeOnGlobalLayoutListener(monitor.second)
        panelMonitor = null
    }

    private fun performProtectedKeyAction(
        field: EditText,
        key: AnwarKeyboardKeyView,
        action: () -> Unit
    ) {
        val panel = activePanel
        if (!AnwarKeyboardDefense.verifyKeyAction(
                activity, field, activeField, panel, panelSeal, key
            )
        ) {
            failClosed(field)
            return
        }
        action()
    }

    private fun failClosed(field: EditText? = null) {
        hide()
        activeField = null
        field?.clearFocus()
        AnwarKeyboardDefense.reportIntegrityFailure(activity)
    }

    private fun weighted(weight: Float, heightDp: Int = 40) =
        LinearLayout.LayoutParams(0, dp(heightDp), weight).apply {
            marginStart = dp(2)
            marginEnd = dp(2)
        }

    private fun rowParams() = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
    ).apply {
        topMargin = dp(3)
        bottomMargin = dp(3)
    }

    private fun dp(value: Int): Int =
        (value * activity.resources.displayMetrics.density + 0.5f).toInt()
}


/** Compact native keyboard glyph used by the editor and adhkar toolbars. */
internal class AnwarKeyboardGlyphView(
    context: Context,
    private val tint: Int
) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = tint
        style = Paint.Style.STROKE
        strokeWidth = 1.8f
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val unit = minOf(width, height).toFloat() * 0.82f / 24f
        if (unit <= 0f) return
        canvas.save()
        canvas.translate((width - 24f * unit) / 2f, (height - 24f * unit) / 2f)
        canvas.scale(unit, unit)
        canvas.drawRoundRect(RectF(2.5f, 5f, 21.5f, 19f), 2.3f, 2.3f, paint)
        for (y in listOf(9f, 12.5f)) {
            for (x in listOf(6f, 10f, 14f, 18f)) {
                canvas.drawCircle(x, y, 0.65f, paint)
            }
        }
        canvas.drawLine(8f, 16.5f, 16f, 16.5f, paint)
        canvas.restore()
    }
}
