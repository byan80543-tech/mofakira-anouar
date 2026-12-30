package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.Layout
import android.text.Selection
import android.text.Spanned
import android.text.style.AlignmentSpan
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Native equivalent of the web editor's two-cell verse row.
 *
 * The web editor keeps two independent editable cells in one structural row
 * and restores a continuously saved DOM Range before inserting it. The native
 * document is a single EditText, so the same interaction is provided by two
 * real system-IME fields in a compact composer and a stable caret bookmark.
 * The stored document remains ordinary text plus standard Android spans.
 */
internal object NativePoetryInsertion {
    fun captureSelection(editor: EditText): Pair<Int, Int> {
        if (editor is AnwarSystemEditText) return editor.captureSavedSelection()
        val editable = editor.text
        val start = Selection.getSelectionStart(editable)
        val end = Selection.getSelectionEnd(editable)
        if (start !in 0..editable.length || end !in 0..editable.length) {
            return editable.length to editable.length
        }
        return minOf(start, end) to maxOf(start, end)
    }

    fun showComposer(
        activity: Activity,
        editor: EditText,
        keyboard: AnwarInAppKeyboard,
        selection: Pair<Int, Int> = captureSelection(editor),
        labelColor: Int = AnwarAndroidPalette.PrimaryDark,
        onInserted: () -> Unit = {}
    ) {
        val context = activity
        val root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(context, 20), dp(context, 8), dp(context, 20), dp(context, 4))
        }
        val note = TextView(context).apply {
            text = "اكتب الشطرين كلٌّ في خانته، وسيُدرجان في موضع المؤشر المحفوظ."
            textSize = 12f
            setTextColor(AnwarAndroidPalette.Muted)
            gravity = Gravity.RIGHT
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        root.addView(note, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = dp(context, 12) })

        fun createCell(title: String, hint: String, imeAction: Int): Pair<LinearLayout, EditText> {
            val column = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            val heading = TextView(context).apply {
                text = title
                textSize = 13f
                setTypeface(typeface, Typeface.BOLD)
                setTextColor(labelColor)
                gravity = Gravity.CENTER
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            val input = AnwarSystemEditText(context).apply {
                this.hint = hint
                textSize = 15f
                setTextColor(AnwarAndroidPalette.OnSurface)
                setHintTextColor(AnwarAndroidPalette.Muted)
                gravity = Gravity.TOP or Gravity.RIGHT
                textAlignment = View.TEXT_ALIGNMENT_VIEW_END
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                textDirection = View.TEXT_DIRECTION_RTL
                inputType = android.text.InputType.TYPE_CLASS_TEXT or
                    android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                    android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                imeOptions = imeAction
                minLines = 2
                maxLines = 3
                setPadding(dp(context, 10), dp(context, 9), dp(context, 10), dp(context, 9))
                background = GradientDrawable().apply {
                    cornerRadius = dp(context, 9).toFloat()
                    setColor(Color.WHITE)
                    setStroke(dp(context, 1), AnwarAndroidPalette.Outline)
                }
            }
            column.addView(heading, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(context, 6) })
            column.addView(input, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ))
            return column to input
        }

        val cells = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
        }
        val (sadrColumn, sadrInput) = createCell("الصدر", "الشطر الأول", android.view.inputmethod.EditorInfo.IME_ACTION_NEXT)
        val (ajuzColumn, ajuzInput) = createCell("العجز", "الشطر الثاني", android.view.inputmethod.EditorInfo.IME_ACTION_DONE)
        cells.addView(sadrColumn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        cells.addView(ajuzColumn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginStart = dp(context, 9)
        })
        root.addView(cells, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))

        val dialog = AlertDialog.Builder(activity)
            .setTitle("إدراج بيت شعري")
            .setView(root)
            .setNegativeButton("إلغاء", null)
            .setPositiveButton("إدراج البيت", null)
            .create()

        dialog.setOnShowListener {
            dialog.window?.setSoftInputMode(
                WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or
                    WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE
            )
            sadrInput.setOnEditorActionListener { _, actionId, _ ->
                if (actionId == android.view.inputmethod.EditorInfo.IME_ACTION_NEXT) {
                    ajuzInput.requestFocus()
                    val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                    manager?.showSoftInput(ajuzInput, InputMethodManager.SHOW_IMPLICIT)
                    true
                } else false
            }
            ajuzInput.setOnEditorActionListener { _, actionId, _ ->
                if (actionId == android.view.inputmethod.EditorInfo.IME_ACTION_DONE) {
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).performClick()
                    true
                } else false
            }
            sadrInput.requestFocus()
            sadrInput.post {
                if (dialog.isShowing && sadrInput.hasFocus()) {
                    val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                    manager?.showSoftInput(sadrInput, InputMethodManager.SHOW_IMPLICIT)
                }
            }
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val inserted = insertAtSelection(
                    editor = editor,
                    selection = selection,
                    sadr = sadrInput.text?.toString().orEmpty(),
                    ajuz = ajuzInput.text?.toString().orEmpty(),
                    labelColor = labelColor
                )
                if (inserted) {
                    dialog.dismiss()
                    onInserted()
                    keyboard.showFor(editor)
                }
            }
        }
        dialog.show()
    }

    internal fun insertAtSelection(
        editor: EditText,
        selection: Pair<Int, Int>,
        sadr: String,
        ajuz: String,
        labelColor: Int = AnwarAndroidPalette.PrimaryDark
    ): Boolean {
        val editable: Editable = editor.text ?: return false
        val start = minOf(selection.first, selection.second).coerceIn(0, editable.length)
        val end = maxOf(selection.first, selection.second).coerceIn(start, editable.length)
        val firstValue = singleLine(sadr)
        val secondValue = singleLine(ajuz)
        val firstLabel = "الصدر: "
        val secondLabel = "العجز: "
        val firstLine = firstLabel + firstValue
        val secondLine = secondLabel + secondValue
        val prefix = if (start > 0 && editable[start - 1] != '\n') "\n" else ""
        val suffix = if (end < editable.length && editable[end] == '\n') "" else "\n"
        val block = firstLine + "\n" + secondLine
        editable.replace(start, end, prefix + block + suffix)

        val blockStart = start + prefix.length
        val firstLabelEnd = blockStart + firstLabel.length
        val firstLineEnd = blockStart + firstLine.length
        val secondLineStart = firstLineEnd + 1
        val secondLabelEnd = secondLineStart + secondLabel.length
        val secondLineEnd = secondLineStart + secondLine.length
        val paragraphEnd = (secondLineEnd + 1).coerceAtMost(editable.length)

        editable.setSpan(
            AlignmentSpan.Standard(Layout.Alignment.ALIGN_CENTER),
            blockStart, paragraphEnd, Spanned.SPAN_PARAGRAPH
        )
        editable.setSpan(StyleSpan(Typeface.BOLD), blockStart, firstLabelEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        editable.setSpan(ForegroundColorSpan(labelColor), blockStart, firstLabelEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        editable.setSpan(StyleSpan(Typeface.BOLD), secondLineStart, secondLabelEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        editable.setSpan(ForegroundColorSpan(labelColor), secondLineStart, secondLabelEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)

        val caret = when {
            firstValue.isEmpty() -> firstLabelEnd
            secondValue.isEmpty() -> secondLabelEnd
            else -> secondLineEnd
        }.coerceIn(0, editable.length)
        if (editor is AnwarSystemEditText) editor.restoreSavedSelection(caret, caret)
        else {
            editor.requestFocus()
            editor.setSelection(caret)
        }
        return true
    }

    private fun singleLine(value: String): String =
        value.replace('\u0000', ' ').replace(Regex("[\\r\\n]+"), " ").trim()

    private fun dp(context: Context, value: Int): Int =
        (value * context.resources.displayMetrics.density + 0.5f).toInt()
}
