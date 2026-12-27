package com.anwar.mofakira

import android.app.Activity
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.content.Context
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.DragEvent
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.Toast
import java.util.WeakHashMap

/**
 * Editable native field whose only accepted text source is AnwarInAppKeyboard.
 *
 * Returning no InputConnection prevents third-party software keyboards from
 * sending commitText/composing text. Hardware keyboard text events are rejected
 * as well. The approved in-app keyboard edits this field's Editable directly.
 */
internal class AnwarLockedEditText(context: Context) : EditText(context) {
    private var touchDownX = 0f
    private var touchDownY = 0f
    private var touchDownAt = 0L
    private var touchMoved = false

    init {
        showSoftInputOnFocus = false
        // Keep the insertion caret unmistakable on the white native writing
        // surface. Android still controls its normal blinking animation.
        isCursorVisible = true
        highlightColor = Color.argb(112, 184, 137, 37)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
            val density = resources.displayMetrics.density
            textCursorDrawable = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                setColor(Color.rgb(35, 67, 79))
                setSize(
                    (3f * density).toInt().coerceAtLeast(2),
                    (28f * density).toInt().coerceAtLeast(18)
                )
                cornerRadius = 2f * density
            }
        }
    }

    /**
     * Keep native tap-to-place-caret editing available while the system IME is
     * intentionally disabled. The in-app keyboard remains the only text input
     * source, but a short tap must still move the caret to the touched character.
     * Long-press and drag gestures are left to Android's normal text-selection
     * handling so selection handles continue to work.
     */
    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                touchDownX = event.x
                touchDownY = event.y
                touchDownAt = event.eventTime
                touchMoved = false
            }
            MotionEvent.ACTION_MOVE -> {
                val slop = ViewConfiguration.get(context).scaledTouchSlop
                if (kotlin.math.abs(event.x - touchDownX) > slop ||
                    kotlin.math.abs(event.y - touchDownY) > slop
                ) {
                    touchMoved = true
                }
            }
        }

        val handled = super.onTouchEvent(event)

        if (event.actionMasked == MotionEvent.ACTION_UP) {
            val duration = event.eventTime - touchDownAt
            if (!touchMoved &&
                duration >= 0L && duration < ViewConfiguration.getLongPressTimeout().toLong() &&
                hasFocus() && isEnabled
            ) {
                placeCaretAt(event.x, event.y)
            }
            touchMoved = false
        } else if (event.actionMasked == MotionEvent.ACTION_CANCEL) {
            touchMoved = false
        }
        return handled
    }

    private fun placeCaretAt(touchX: Float, touchY: Float) {
        val textLayout = layout ?: return
        val textLength = text?.length ?: return
        if (textLength == 0) {
            setSelection(0)
            return
        }

        // Convert view coordinates to the TextView layout's content coordinates.
        // Layout.getOffsetForHorizontal handles Arabic RTL and mixed-direction text.
        val layoutY = (touchY + scrollY - totalPaddingTop).toInt()
        val line = textLayout.getLineForVertical(layoutY)
        val layoutX = touchX + scrollX - totalPaddingLeft
        val offset = textLayout.getOffsetForHorizontal(line, layoutX)
            .coerceIn(0, textLength)
        setSelection(offset)
    }

    override fun onCheckIsTextEditor(): Boolean = false

    override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? = null

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (isExternalTextEntry(event)) {
            if (event.action == KeyEvent.ACTION_DOWN || event.action == KeyEvent.ACTION_MULTIPLE) {
                AnwarKeyboardBlockNotice.show(context)
            }
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onTextContextMenuItem(id: Int): Boolean {
        if (id == android.R.id.paste || id == android.R.id.pasteAsPlainText) {
            AnwarKeyboardBlockNotice.show(context)
            return true
        }
        return super.onTextContextMenuItem(id)
    }

    override fun onDragEvent(event: DragEvent): Boolean {
        if (event.action == DragEvent.ACTION_DROP) {
            AnwarKeyboardBlockNotice.show(context)
            return true
        }
        return super.onDragEvent(event)
    }

    override fun performAccessibilityAction(action: Int, arguments: Bundle?): Boolean {
        if (action == AccessibilityNodeInfo.ACTION_SET_TEXT ||
            action == AccessibilityNodeInfo.ACTION_PASTE
        ) {
            AnwarKeyboardBlockNotice.show(context)
            return true
        }
        return super.performAccessibilityAction(action, arguments)
    }

    private fun isExternalTextEntry(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_MULTIPLE) return true
        if (event.action != KeyEvent.ACTION_DOWN && event.action != KeyEvent.ACTION_UP) return false
        if (event.isPrintingKey()) return true
        if (event.keyCode == KeyEvent.KEYCODE_DEL ||
            event.keyCode == KeyEvent.KEYCODE_FORWARD_DEL ||
            event.keyCode == KeyEvent.KEYCODE_ENTER ||
            event.keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER
        ) return true
        // Do not allow a physical keyboard to paste or cut around the local keyboard.
        return (event.isCtrlPressed &&
            (event.keyCode == KeyEvent.KEYCODE_V || event.keyCode == KeyEvent.KEYCODE_X)) ||
            (event.isShiftPressed && event.keyCode == KeyEvent.KEYCODE_INSERT) ||
            event.keyCode == KeyEvent.KEYCODE_PASTE
    }
}

/**
 * Window-wide fail-closed policy. Every native Activity keeps the Android IME
 * hidden; an accidentally introduced ordinary EditText is immediately denied
 * focus instead of silently falling back to a third-party keyboard.
 */
internal object AnwarKeyboardInputShield {
    private val guardedRoots = WeakHashMap<View, Boolean>()

    fun install(activity: Activity) {
        val window = activity.window
        window.setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or
                WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        )
        val root = window.decorView
        val firstInstall = synchronized(guardedRoots) {
            if (guardedRoots.containsKey(root)) false
            else {
                guardedRoots[root] = true
                true
            }
        }
        if (firstInstall) {
            root.viewTreeObserver.addOnGlobalFocusChangeListener { _, focused ->
                if (focused is EditText && focused !is AnwarLockedEditText) {
                    focused.showSoftInputOnFocus = false
                    focused.clearFocus()
                    AnwarKeyboardBlockNotice.show(activity)
                }
            }
        }

        root.post {
            val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            manager?.hideSoftInputFromWindow(root.windowToken, 0)
        }
    }
}

private object AnwarKeyboardBlockNotice {
    @Volatile private var lastShownAt = 0L

    @Synchronized
    fun show(context: Context) {
        val now = SystemClock.elapsedRealtime()
        if (now - lastShownAt < 2_500L) return
        lastShownAt = now
        Toast.makeText(
            context.applicationContext,
            "حُجبت لوحة الإدخال الخارجية. استخدم لوحة مفكرة أنوار الداخلية.",
            Toast.LENGTH_SHORT
        ).show()
    }
}
