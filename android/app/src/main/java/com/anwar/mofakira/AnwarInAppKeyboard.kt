package com.anwar.mofakira

import android.app.Activity
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.content.Context
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import java.util.Collections
import java.util.WeakHashMap

/**
 * Compatibility facade for existing native screens.
 *
 * Text entry is delegated to Android's configured system IME. This class no
 * longer draws a keyboard, intercepts text, maintains an undo log, or handles
 * clipboard operations. Android owns composition, selection, paste and input.
 */
internal object AnwarKeyboardLayout {
    val arabicDiacritics = listOf("َ", "ً", "ُ", "ٌ", "ِ", "ٍ", "ْ", "ّ", "ٰ", "ٓ")
    val arabicRows = listOf(
        "ض ص ث ق ف غ ع ه خ ح ج د".split(" "),
        "ش س ي ب ل ا ت ن م ك ط".split(" "),
        "ئ ء ؤ ر لا ى ة و ز ظ".split(" ")
    )
    val arabicHamzaLetters = listOf("أ", "إ", "آ")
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
    private var activeField: EditText? = null
    private val attached = Collections.newSetFromMap(WeakHashMap<EditText, Boolean>())

    /** Kept for source compatibility with old instrumentation helpers. */
    internal val panelForInstrumentation: View? get() = null
    internal val toolsExpandedForInstrumentation: Boolean get() = false
    internal val isPanelShowing: Boolean get() = activeField?.hasFocus() == true

    fun attach(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = true) }
    }

    fun attachManually(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = false) }
    }

    fun attachCompact(vararg fields: EditText) {
        // Compact input fields use the user's system keyboard too. The IME
        // chooses its own layout from the field's inputType and imeOptions.
        fields.forEach { attachField(it, null, showOnFocus = true) }
    }

    fun attachCompactManually(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = false) }
    }

    fun attach(field: EditText, onFocusChanged: (Boolean) -> Unit) {
        attachField(field, onFocusChanged, showOnFocus = true)
    }

    private fun attachField(
        field: EditText,
        onFocusChanged: ((Boolean) -> Unit)?,
        showOnFocus: Boolean
    ) {
        if (!attached.add(field)) return
        // Manually opened fields must never let Android display the IME
        // merely because a drag/scroll gave the EditText focus. The explicit
        // click handler calls showFor(), which requests the IME directly.
        field.showSoftInputOnFocus = true
        if (!showOnFocus) {
            // Keep manually opened fields click-to-open; scrolling must not trigger the system IME.
            field.showSoftInputOnFocus = false
            var downX = 0f
            var downY = 0f
            var dragging = false
            val touchSlop = android.view.ViewConfiguration.get(field.context).scaledTouchSlop
            field.setOnTouchListener { view, event ->
                when (event.actionMasked) {
                    android.view.MotionEvent.ACTION_DOWN -> {
                        downX = event.x
                        downY = event.y
                        dragging = false
                        view.parent?.requestDisallowInterceptTouchEvent(true)
                    }
                    android.view.MotionEvent.ACTION_MOVE -> {
                        if (!dragging &&
                            (kotlin.math.abs(event.x - downX) > touchSlop ||
                             kotlin.math.abs(event.y - downY) > touchSlop)
                        ) {
                            dragging = true
                            view.parent?.requestDisallowInterceptTouchEvent(false)
                        }
                    }
                    android.view.MotionEvent.ACTION_UP,
                    android.view.MotionEvent.ACTION_CANCEL -> {
                        view.parent?.requestDisallowInterceptTouchEvent(false)
                    }
                }
                false
            }
        }
        field.onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
            onFocusChanged?.invoke(focused)
            if (focused) {
                activeField = view as EditText
                if (showOnFocus) showSystemKeyboard(activeField!!)
            } else if (activeField === view) {
                activeField = null
            }
        }
    }

    fun showFor(field: EditText) {
        if (field !in attached) attachField(field, null, showOnFocus = false)
        activeField = field
        if (!field.hasFocus()) field.requestFocus()
        showSystemKeyboard(field)
    }

    /** Existing editor buttons now request the Android IME; they never hide it. */
    fun toggleFor(field: EditText) = showFor(field)

    fun showForActiveField(): Boolean {
        val field = activeField ?: attached.firstOrNull { it.hasFocus() } ?: return false
        showFor(field)
        return true
    }

    fun toggleForActiveField(): Boolean = showForActiveField()

    fun hide() {
        val field = activeField ?: return
        val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        manager?.hideSoftInputFromWindow(field.windowToken, 0)
    }

    fun dismiss() {
        hide()
        activeField = null
    }

    fun dispose() {
        dismiss()
        attached.clear()
    }

    private fun showSystemKeyboard(field: EditText) {
        if (activity.isFinishing || activity.isDestroyed || !field.isEnabled) return
        // Keep manual fields click-to-open even after the first keyboard
        // invocation; otherwise a later scroll can reopen the system IME.
        field.showSoftInputOnFocus = false
        field.post {
            if (field.isAttachedToWindow && field.hasFocus()) {
                val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                manager?.showSoftInput(field, InputMethodManager.SHOW_IMPLICIT)
            }
        }
    }
}


/** Small decorative keyboard glyph for the editor's system-IME button. */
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
