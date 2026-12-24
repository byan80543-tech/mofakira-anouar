package com.anwar.mofakira

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.PopupWindow
import android.widget.TextView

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

/**
 * One local-only keyboard shared by the native editor, archive search and
 * personal-adhkar editor. It writes directly to the focused EditText and
 * never observes, records, or transmits typed content.
 */
internal class AnwarInAppKeyboard(private val activity: Activity) {
    private var target: EditText? = null
    private var popup: PopupWindow? = null
    private var language = Language.ARABIC
    private var numeric = false

    private enum class Language { ARABIC, ENGLISH }

    fun attach(vararg fields: EditText) {
        fields.forEach { field ->
            if (android.os.Build.VERSION.SDK_INT >= 21) field.showSoftInputOnFocus = false
            field.setOnFocusChangeListener { _, hasFocus ->
                if (!hasFocus && target === field) dismiss()
            }
            field.setOnClickListener {
                target = field
                show()
            }
        }
    }

    fun dismiss() {
        popup?.dismiss()
        popup = null
    }

    private fun show() {
        val field = target ?: return
        if (activity.isFinishing || activity.isDestroyed || !field.isAttachedToWindow) return
        val content = buildKeyboard()
        popup?.dismiss()
        popup = PopupWindow(
            content,
            ViewGroup.LayoutParams.MATCH_PARENT,
            dp(280),
            false
        ).apply {
            isOutsideTouchable = false
            inputMethodMode = PopupWindow.INPUT_METHOD_NOT_NEEDED
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING
            elevation = dp(12).toFloat()
            setBackgroundDrawable(shape(Color.rgb(239, 242, 246), 18, Color.rgb(210, 216, 224)))
            showAtLocation(field.rootView, Gravity.BOTTOM, 0, 0)
        }
    }

    private fun buildKeyboard(): View {
        val root = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(6), dp(7), dp(6), dp(8))
            setBackgroundColor(Color.rgb(239, 242, 246))
        }
        val top = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = if (language == Language.ARABIC) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        }
        top.addView(key(if (language == Language.ARABIC) "العربية" else "English", 0.0f) {
            language = if (language == Language.ARABIC) Language.ENGLISH else Language.ARABIC
            numeric = false
            show()
        }, weighted(1f))
        top.addView(key("١٢٣", 0.0f) { numeric = !numeric; show() }, weighted(0.65f))
        top.addView(key("إخفاء", 0.0f) { dismiss() }, weighted(0.75f))
        root.addView(top, rowParams())

        if (!numeric) {
            root.addView(keyRow(AnwarKeyboardLayout.arabicDiacritics, 0.48f), rowParams())
            if (language == Language.ARABIC) {
                AnwarKeyboardLayout.arabicRows.forEach { root.addView(keyRow(it, 1f), rowParams()) }
            } else {
                AnwarKeyboardLayout.englishRows.forEach { root.addView(keyRow(it, 1f), rowParams()) }
            }
        } else {
            root.addView(keyRow(AnwarKeyboardLayout.arabicNumberRow, 1f), rowParams())
            root.addView(keyRow(AnwarKeyboardLayout.latinNumberRow, 1f), rowParams())
            root.addView(keyRow(AnwarKeyboardLayout.punctuationRow, 1f), rowParams())
        }

        val bottom = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = if (language == Language.ARABIC) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        }
        bottom.addView(key("؟", 0.0f) { insert("؟") }, weighted(0.7f))
        bottom.addView(key("،", 0.0f) { insert("،") }, weighted(0.7f))
        bottom.addView(key("مسافة", 0.0f) { insert(" ") }, weighted(2.5f))
        bottom.addView(key("↵", 0.0f) { insert(if (target?.inputType?.and(android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0) "\n" else " ") }, weighted(0.8f))
        bottom.addView(key("⌫", 0.0f) { deleteBeforeCursor() }, weighted(0.9f))
        root.addView(bottom, rowParams())
        return root
    }

    private fun keyRow(labels: List<String>, weight: Float): View {
        val row = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = if (language == Language.ARABIC && !numeric) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        }
        labels.forEach { label ->
            row.addView(key(label, 0.0f) { insert(label) }, weighted(1f))
        }
        return row
    }

    private fun key(label: String, ignored: Float, action: () -> Unit): TextView =
        TextView(activity).apply {
            text = label
            gravity = Gravity.CENTER
            textSize = if (label.length > 2) 12f else 17f
            setTextColor(Color.rgb(30, 42, 55))
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            isClickable = true
            isFocusable = false
            background = shape(Color.WHITE, 8, Color.rgb(215, 221, 229))
            setPadding(dp(2), dp(4), dp(2), dp(4))
            setOnClickListener { action() }
            contentDescription = when (label) {
                "⌫" -> "حذف الحرف السابق"
                "↵" -> "سطر جديد"
                "مسافة" -> "إدراج مسافة"
                else -> "إدراج $label"
            }
        }

    private fun insert(value: String) {
        val field = target ?: return
        val editable = field.text ?: return
        val start = field.selectionStart.coerceIn(0, editable.length)
        val end = field.selectionEnd.coerceIn(start, editable.length)
        editable.replace(start, end, value)
        field.setSelection((start + value.length).coerceAtMost(editable.length))
        field.requestFocus()
    }

    private fun deleteBeforeCursor() {
        val field = target ?: return
        val editable = field.text ?: return
        var start = field.selectionStart.coerceIn(0, editable.length)
        val end = field.selectionEnd.coerceIn(start, editable.length)
        if (start != end) {
            editable.delete(start, end)
            field.setSelection(start)
            return
        }
        if (start <= 0) return
        val previous = Character.offsetByCodePoints(editable, start, -1)
        editable.delete(previous, start)
        field.setSelection(previous)
    }

    private fun rowParams() = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, dp(39)
    ).apply { bottomMargin = dp(4) }

    private fun weighted(weight: Float) = LinearLayout.LayoutParams(
        0, ViewGroup.LayoutParams.MATCH_PARENT, weight
    ).apply { marginStart = dp(2); marginEnd = dp(2) }

    private fun shape(fill: Int, radius: Int, stroke: Int) = GradientDrawable().apply {
        setColor(fill)
        cornerRadius = dp(radius).toFloat()
        setStroke(dp(1), stroke)
    }

    private fun dp(value: Int): Int =
        (value * activity.resources.displayMetrics.density).toInt().coerceAtLeast(1)
}
