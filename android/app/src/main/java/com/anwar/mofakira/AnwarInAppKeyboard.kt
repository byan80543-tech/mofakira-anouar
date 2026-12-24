package com.anwar.mofakira

import android.app.Activity
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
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

    fun attach(vararg fields: EditText) {
        fields.forEach { attach(it) }
    }

    fun attach(field: EditText, onFocusChanged: (Boolean) -> Unit) {
        attachField(field, onFocusChanged)
    }

    private fun attach(field: EditText) {
        attachField(field, null)
    }

    private fun attachField(field: EditText, onFocusChanged: ((Boolean) -> Unit)?) {
        if (!attached.add(field)) return
        field.showSoftInputOnFocus = false
        field.onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
            onFocusChanged?.invoke(focused)
            if (focused) show(view as EditText)
            else if (activeField === view) dismiss()
        }
    }

    fun dismiss() {
        val window = popup
        popup = null
        activeField = null
        window?.dismiss()
    }

    fun dispose() {
        dismiss()
        attached.clear()
    }

    private fun show(field: EditText) {
        if (activity.isFinishing || activity.isDestroyed) return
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
            if (popup === window) {
                popup = null
                val previousField = activeField
                activeField = null
                previousField?.clearFocus()
            }
        }
        window.showAtLocation(activity.window.decorView, Gravity.BOTTOM, 0, 0)
    }

    private fun buildKeyboard(field: EditText): View {
        val panel = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(6), dp(6), dp(6), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.rgb(235, 239, 244))
                cornerRadius = dp(14).toFloat()
            }
        }
        val controls = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        controls.addView(key(if (english) "العربية" else "English") {
            english = !english
            refresh(field)
        }, weighted(1f))
        controls.addView(key(if (numeric) "أبجدية" else "١٢٣") {
            numeric = !numeric
            refresh(field)
        }, weighted(0.72f))
        controls.addView(key("إخفاء") {
            popup?.dismiss()
            popup = null
            activeField = null
            field.clearFocus()
        }, weighted(0.72f))
        panel.addView(controls, rowParams())

        if (!numeric && !english) {
            panel.addView(keyRow(AnwarKeyboardLayout.arabicDiacritics, rtlOrder = true) { insert(field, it) }, rowParams())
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
            // Arabic labels are stored in their logical right-to-left order.
            // Render the row in a fixed LTR container with reversed labels so
            // the visible key positions match the familiar Android Arabic layout.
            panel.addView(keyRow(labels, rtlOrder = !english && !numeric) { insert(field, it) }, rowParams())
        }

        val actions = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val multiline = field.maxLines > 1 ||
            (field.inputType and InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0
        actions.addView(key("،") { insert(field, "،") }, weighted(0.48f))
        actions.addView(key("؟") { insert(field, "؟") }, weighted(0.48f))
        actions.addView(key("مسافة") { insert(field, " ") }, weighted(1.45f))
        actions.addView(key("⌫") { delete(field) }, weighted(0.62f))
        if (multiline) {
            actions.addView(key("↵") { insert(field, "\n") }, weighted(0.58f))
        }
        actions.addView(key("تم") {
            dismiss()
            field.clearFocus()
        }, weighted(0.72f))
        panel.addView(actions, rowParams())
        return panel
    }

    private fun keyRow(
        labels: List<String>,
        rtlOrder: Boolean,
        onKey: (String) -> Unit
    ): View {
        val row = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            // Keep physical child placement deterministic on every Android
            // locale; Arabic rows are reversed below, English rows are not.
            layoutDirection = View.LAYOUT_DIRECTION_LTR
        }
        val visibleOrder = if (rtlOrder) labels.asReversed() else labels
        visibleOrder.forEach { label ->
            row.addView(key(label) { onKey(label) }, weighted(1f))
        }
        return row
    }

    private fun key(label: String, action: () -> Unit): TextView = TextView(activity).apply {
        text = label
        gravity = Gravity.CENTER
        textSize = if (label.length > 2) 11f else 16f
        setTextColor(Color.rgb(29, 42, 56))
        isClickable = true
        isFocusable = false
        minHeight = dp(40)
        setPadding(dp(2), dp(3), dp(2), dp(3))
        background = GradientDrawable().apply {
            setColor(Color.WHITE)
            cornerRadius = dp(7).toFloat()
            setStroke(dp(1), Color.rgb(218, 224, 231))
        }
        setOnClickListener { action() }
    }

    private fun insert(field: EditText, value: String) {
        val editable = field.text ?: return
        val start = field.selectionStart.coerceIn(0, editable.length)
        val end = field.selectionEnd.coerceIn(start, editable.length)
        editable.replace(start, end, value)
        val cursor = (start + value.length).coerceIn(0, editable.length)
        field.setSelection(cursor)
        field.requestFocus()
    }

    private fun delete(field: EditText) {
        val editable = field.text ?: return
        val start = field.selectionStart.coerceIn(0, editable.length)
        val end = field.selectionEnd.coerceIn(start, editable.length)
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

    private fun weighted(weight: Float) = LinearLayout.LayoutParams(0, dp(40), weight).apply {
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
