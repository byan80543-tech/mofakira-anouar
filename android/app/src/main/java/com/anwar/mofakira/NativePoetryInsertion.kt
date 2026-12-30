package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.Layout
import android.text.Selection
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextWatcher
import android.text.style.AlignmentSpan
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import kotlin.math.ceil

/** Shared in-place poetry insertion for the primary notebook and advanced editor. */
internal object NativePoetryInsertion {
    private const val PREVIEW_CHARS = 180
    private const val MIN_FIELD_DP = 156
    private const val FIELD_HEIGHT_DP = 48
    private const val HOST_TAG = "anwar-inline-poetry-host"
    private const val SADR_TAG = "anwar-inline-poetry-sadr"
    private const val AJUZ_TAG = "anwar-inline-poetry-ajuz"
    private const val INSERT_TAG = "anwar-inline-poetry-insert"
    private const val CANCEL_TAG = "anwar-inline-poetry-cancel"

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

    /**
     * Temporarily replaces the editor at the saved caret with a context / row /
     * context block. The original EditText and its spans stay intact off-layout
     * until confirmation, preserving the document's current text and styling.
     */
    fun showInlineComposer(
        activity: Activity,
        editor: EditText,
        keyboard: AnwarInAppKeyboard,
        selection: Pair<Int, Int> = captureSelection(editor),
        labelColor: Int = AnwarAndroidPalette.PrimaryDark,
        onInserted: () -> Unit = {}
    ): Boolean {
        val parent = editor.parent as? ViewGroup ?: return false
        val insertionIndex = parent.indexOfChild(editor)
        if (insertionIndex < 0) return false
        val editable = editor.text ?: return false
        val start = minOf(selection.first, selection.second).coerceIn(0, editable.length)
        val end = maxOf(selection.first, selection.second).coerceIn(start, editable.length)
        val originalParams = editor.layoutParams ?: ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        )

        val host = LinearLayout(activity).apply {
            tag = HOST_TAG
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(activity, 14), dp(activity, 10), dp(activity, 14), dp(activity, 10))
            background = GradientDrawable().apply {
                cornerRadius = dp(activity, 14).toFloat()
                setColor(AnwarAndroidPalette.SurfaceVariant)
                setStroke(dp(activity, 1), AnwarAndroidPalette.Outline)
            }
        }

        fun addPreview(label: String, value: CharSequence, prefixEllipsis: Boolean, suffixEllipsis: Boolean) {
            if (value.isEmpty()) return
            val section = LinearLayout(activity).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            section.addView(TextView(activity).apply {
                text = label
                setTextColor(AnwarAndroidPalette.Muted)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                gravity = Gravity.END
                textAlignment = View.TEXT_ALIGNMENT_VIEW_END
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            })
            val previewValue = SpannableStringBuilder(value).apply {
                if (prefixEllipsis) insert(0, "…")
                if (suffixEllipsis) append("…")
            }
            section.addView(TextView(activity).apply {
                text = previewValue
                setTextColor(editor.currentTextColor)
                setTextSize(TypedValue.COMPLEX_UNIT_PX, editor.textSize)
                typeface = editor.typeface
                gravity = Gravity.TOP or Gravity.END
                textAlignment = View.TEXT_ALIGNMENT_VIEW_END
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                textDirection = View.TEXT_DIRECTION_RTL
                maxLines = 3
                setPadding(dp(activity, 4), dp(activity, 2), dp(activity, 4), dp(activity, 3))
            })
            host.addView(section, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(activity, 7) })
        }

        val beforeStart = (start - PREVIEW_CHARS).coerceAtLeast(0)
        val afterEnd = (end + PREVIEW_CHARS).coerceAtMost(editable.length)
        val before = SpannableStringBuilder(editable.subSequence(beforeStart, start))
        val after = SpannableStringBuilder(editable.subSequence(end, afterEnd))
        addPreview("قبل موضع الإدراج", before, beforeStart > 0, false)
        if (before.isEmpty() && after.isEmpty()) {
            host.addView(TextView(activity).apply {
                text = "موضع إدراج البيت الشعري"
                setTextColor(AnwarAndroidPalette.Muted)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                gravity = Gravity.CENTER
                setPadding(0, dp(activity, 5), 0, dp(activity, 7))
            })
        }
        host.addView(TextView(activity).apply {
            text = "بيت شعري · الصدر والعجز"
            setTextColor(labelColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, dp(activity, 8))
        })

        val cells = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        val scroller = HorizontalScrollView(activity).apply {
            isFillViewport = false
            isHorizontalScrollBarEnabled = true
            overScrollMode = View.OVER_SCROLL_NEVER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            clipToPadding = false
        }

        fun createCell(title: String, hint: String, tagValue: String, imeAction: Int): Pair<LinearLayout, AnwarSystemEditText> {
            val column = LinearLayout(activity).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            column.addView(TextView(activity).apply {
                text = title
                textSize = 12f
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                setTextColor(labelColor)
                gravity = Gravity.CENTER
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(0, 0, 0, dp(activity, 5))
            })
            val input = AnwarSystemEditText(activity).apply {
                tag = tagValue
                this.hint = hint
                setSingleLine(true)
                maxLines = 1
                isHorizontallyScrolling = true
                imeOptions = imeAction
                inputType = android.text.InputType.TYPE_CLASS_TEXT or
                    android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                textSize = 15f
                setTextColor(AnwarAndroidPalette.OnSurface)
                setHintTextColor(AnwarAndroidPalette.Muted)
                gravity = Gravity.CENTER_VERTICAL or Gravity.END
                textAlignment = View.TEXT_ALIGNMENT_VIEW_END
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                textDirection = View.TEXT_DIRECTION_RTL
                minWidth = dp(activity, MIN_FIELD_DP)
                setPadding(dp(activity, 12), dp(activity, 7), dp(activity, 12), dp(activity, 7))
                background = GradientDrawable().apply {
                    cornerRadius = dp(activity, 9).toFloat()
                    setColor(Color.WHITE)
                    setStroke(dp(activity, 1), AnwarAndroidPalette.Outline)
                }
                addTextChangedListener(object : TextWatcher {
                    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
                    override fun afterTextChanged(s: Editable?) {
                        val textWidth = ceil(paint.measureText(s?.toString().orEmpty())).toInt()
                        val wanted = maxOf(dp(activity, MIN_FIELD_DP),
                            textWidth + paddingLeft + paddingRight + dp(activity, 8))
                        val params = layoutParams as? LinearLayout.LayoutParams
                            ?: LinearLayout.LayoutParams(wanted, dp(activity, FIELD_HEIGHT_DP))
                        if (params.width != wanted || params.height != dp(activity, FIELD_HEIGHT_DP)) {
                            params.width = wanted
                            params.height = dp(activity, FIELD_HEIGHT_DP)
                            layoutParams = params
                        }
                        scroller.post {
                            val endOffset = cells.width - scroller.width
                            if (endOffset > 0) scroller.scrollTo(endOffset, 0)
                        }
                    }
                })
            }
            column.addView(input, LinearLayout.LayoutParams(
                dp(activity, MIN_FIELD_DP), dp(activity, FIELD_HEIGHT_DP)
            ))
            return column to input
        }

        val (sadrColumn, sadrInput) = createCell(
            "الصدر", "اكتب الشطر الأول كاملاً", SADR_TAG, EditorInfo.IME_ACTION_NEXT
        )
        val (ajuzColumn, ajuzInput) = createCell(
            "العجز", "اكتب الشطر الثاني كاملاً", AJUZ_TAG, EditorInfo.IME_ACTION_DONE
        )
        cells.addView(sadrColumn, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = dp(activity, 10) })
        cells.addView(ajuzColumn, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))
        scroller.addView(cells, HorizontalScrollView.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))
        host.addView(scroller, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))
        addPreview("بعد موضع الإدراج", after, false, afterEnd < editable.length)

        val actions = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
            setPadding(0, dp(activity, 9), 0, 0)
        }
        fun action(label: String, tagValue: String, primary: Boolean, onClick: () -> Unit) =
            TextView(activity).apply {
                tag = tagValue
                text = label
                textSize = 12f
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                setTextColor(if (primary) Color.WHITE else AnwarAndroidPalette.PrimaryDark)
                gravity = Gravity.CENTER
                setPadding(dp(activity, 16), dp(activity, 10), dp(activity, 16), dp(activity, 10))
                background = GradientDrawable().apply {
                    cornerRadius = dp(activity, 10).toFloat()
                    setColor(if (primary) AnwarAndroidPalette.PrimaryDark else Color.WHITE)
                    if (!primary) setStroke(dp(activity, 1), AnwarAndroidPalette.Outline)
                }
                isClickable = true
                isFocusable = true
                setOnClickListener { onClick() }
            }

        var restored = false
        fun restoreEditor(caret: Pair<Int, Int>, showKeyboard: Boolean) {
            if (restored) return
            restored = true
            val currentIndex = parent.indexOfChild(host).takeIf { it >= 0 } ?: insertionIndex
            if (host.parent === parent) parent.removeView(host)
            (editor.parent as? ViewGroup)?.removeView(editor)
            parent.addView(editor, currentIndex.coerceIn(0, parent.childCount), originalParams)
            editor.post {
                val length = editor.text?.length ?: 0
                if (editor is AnwarSystemEditText) {
                    editor.restoreSavedSelection(caret.first, caret.second)
                } else {
                    editor.requestFocus()
                    editor.setSelection(caret.first.coerceIn(0, length), caret.second.coerceIn(0, length))
                }
                if (showKeyboard) keyboard.showFor(editor)
            }
        }

        val insertButton = action("إدراج في الكتابة", INSERT_TAG, true) {
            val inserted = insertAtSelection(
                editor = editor,
                selection = start to end,
                sadr = sadrInput.text?.toString().orEmpty(),
                ajuz = ajuzInput.text?.toString().orEmpty(),
                labelColor = labelColor
            )
            if (inserted) {
                val caret = editor.selectionStart.coerceIn(0, editor.text.length)
                restoreEditor(caret to caret, true)
                onInserted()
            } else {
                Toast.makeText(activity, "اكتب الصدر أو العجز أولاً.", Toast.LENGTH_SHORT).show()
            }
        }
        val cancelButton = action("إلغاء", CANCEL_TAG, false) {
            restoreEditor(start to end, true)
        }
        actions.addView(insertButton, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = dp(activity, 8) })
        actions.addView(cancelButton, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))
        host.addView(actions)

        parent.removeView(editor)
        parent.addView(host, insertionIndex, originalParams)
        sadrInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_NEXT) {
                ajuzInput.requestFocus()
                val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                manager?.showSoftInput(ajuzInput, InputMethodManager.SHOW_IMPLICIT)
                true
            } else false
        }
        ajuzInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                insertButton.performClick()
                true
            } else false
        }
        host.post {
            sadrInput.requestFocus()
            val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            manager?.showSoftInput(sadrInput, InputMethodManager.SHOW_IMPLICIT)
        }
        return true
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
        if (firstValue.isEmpty() && secondValue.isEmpty()) return false

        // NBSP keeps each hemistich intact; only the gap between halves can break.
        val firstRun = firstValue.replace(' ', '\u00A0')
        val secondRun = secondValue.replace(' ', '\u00A0')
        val separator = if (firstRun.isNotEmpty() && secondRun.isNotEmpty()) "\u2003\u2003" else ""
        val block = firstRun + separator + secondRun
        val prefix = if (start > 0 && editable[start - 1] != '\n') "\n" else ""
        val suffix = if (end < editable.length && editable[end] != '\n') "\n" else ""
        editable.replace(start, end, prefix + block + suffix)

        val blockStart = start + prefix.length
        val blockEnd = blockStart + block.length
        val paragraphEnd = (blockEnd + 1).coerceAtMost(editable.length)
        editable.setSpan(
            AlignmentSpan.Standard(Layout.Alignment.ALIGN_CENTER),
            blockStart, paragraphEnd, Spanned.SPAN_PARAGRAPH
        )
        editable.setSpan(StyleSpan(Typeface.BOLD), blockStart, blockEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        editable.setSpan(ForegroundColorSpan(labelColor), blockStart, blockEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        if (editor is AnwarSystemEditText) editor.restoreSavedSelection(blockEnd, blockEnd)
        else {
            editor.requestFocus()
            editor.setSelection(blockEnd)
        }
        return true
    }

    private fun singleLine(value: String): String =
        value.replace('\u0000', ' ').replace(Regex("[\\r\\n\\t]+"), " ").trim()

    private fun dp(context: Context, value: Int): Int =
        (value * context.resources.displayMetrics.density + 0.5f).toInt()
}
