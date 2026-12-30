package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.accessibility.AccessibilityNodeInfo
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.widget.EditText

/**
 * Explicitly protected text field. It never exposes an IME connection and
 * rejects external text injection. Ordinary writing screens use
 * AnwarSystemEditText instead.
 */
internal class AnwarLockedEditText(context: Context) : EditText(context) {
    init {
        showSoftInputOnFocus = false
        isFocusable = true
        isFocusableInTouchMode = true
        isCursorVisible = true
    }

    override fun onCheckIsTextEditor(): Boolean = false

    override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? = null

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_MULTIPLE ||
            event.isPrintingKey() ||
            event.keyCode == KeyEvent.KEYCODE_DEL ||
            event.keyCode == KeyEvent.KEYCODE_FORWARD_DEL ||
            event.keyCode == KeyEvent.KEYCODE_ENTER ||
            event.keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER ||
            (event.isCtrlPressed && (event.keyCode == KeyEvent.KEYCODE_V || event.keyCode == KeyEvent.KEYCODE_X)) ||
            event.keyCode == KeyEvent.KEYCODE_PASTE
        ) return true
        return super.dispatchKeyEvent(event)
    }

    override fun onTextContextMenuItem(id: Int): Boolean {
        if (id == android.R.id.paste || id == android.R.id.pasteAsPlainText) return true
        return super.onTextContextMenuItem(id)
    }

    override fun performAccessibilityAction(action: Int, arguments: Bundle?): Boolean {
        if (action == AccessibilityNodeInfo.ACTION_SET_TEXT ||
            action == AccessibilityNodeInfo.ACTION_PASTE
        ) return true
        return super.performAccessibilityAction(action, arguments)
    }
}

/**
 * Standard Android text input for ordinary writing, search and credential
 * fields. The system IME handles Arabic composition, selection, clipboard,
 * cursor movement and multiline paste. Android 8+ IMEs are asked not to learn
 * from these fields; compliance is controlled by the selected IME.
 */
internal class AnwarSystemEditText(context: Context) : EditText(context) {
    private var rememberedSelectionStart = 0
    private var rememberedSelectionEnd = 0
    private var manualImeScrollGestureGateEnabled = false
    private var manualGestureDownX = 0f
    private var manualGestureDownY = 0f
    private var manualGestureDownTime = 0L
    private var manualGestureDragged = false
    private var manualGestureClickDispatched = false
    private var manualImeTapAction: (() -> Unit)? = null
    private val manualGestureTouchSlop = ViewConfiguration.get(context).scaledTouchSlop.toFloat()

    /**
     * Keep normal EditText caret/selection handling for taps, but prevent a
     * vertical document-scroll gesture from being reported as a click.
     *
     * The writing fields live inside ScrollViews and can be much taller than
     * the viewport. The inherited EditText hit rectangle therefore still
     * contains the finger after a long swipe; without this gate ACTION_UP may
     * call performClick() and the manual-IME click listener opens the keyboard.
     */
    internal fun enableManualImeScrollGestureGate(onTap: () -> Unit) {
        manualImeScrollGestureGateEnabled = true
        manualImeTapAction = onTap
        showSoftInputOnFocus = false
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!manualImeScrollGestureGateEnabled) return super.onTouchEvent(event)

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                manualGestureDownX = event.x
                manualGestureDownY = event.y
                manualGestureDownTime = event.eventTime
                manualGestureDragged = false
                manualGestureClickDispatched = false
                val handled = super.onTouchEvent(event)
                // TextView may ask its parent not to intercept while it tracks
                // selection. Let the containing ScrollView evaluate movement.
                parent?.requestDisallowInterceptTouchEvent(false)
                return handled
            }
            MotionEvent.ACTION_MOVE -> {
                if (!manualGestureDragged &&
                    (kotlin.math.abs(event.x - manualGestureDownX) > manualGestureTouchSlop ||
                     kotlin.math.abs(event.y - manualGestureDownY) > manualGestureTouchSlop)
                ) {
                    manualGestureDragged = true
                }
                val handled = super.onTouchEvent(event)
                if (manualGestureDragged) {
                    // Release the parent after TextView has processed this move;
                    // the next MOVE can then be intercepted by ScrollView.
                    parent?.requestDisallowInterceptTouchEvent(false)
                }
                return handled
            }
            MotionEvent.ACTION_UP -> {
                // Let EditText finish caret/selection handling first. Some Android
                // builds consume the first tap to focus the editor without calling
                // performClick(), so a stationary short tap needs an explicit IME
                // fallback after the native touch handling has completed.
                val wasDragged = manualGestureDragged
                val durationMs = event.eventTime - manualGestureDownTime
                val insideField = event.x >= 0f && event.x <= width.toFloat() &&
                    event.y >= 0f && event.y <= height.toFloat()
                val handled = super.onTouchEvent(event)

                val shouldOpenIme = !wasDragged &&
                    !manualGestureClickDispatched &&
                    insideField &&
                    durationMs in 0..ViewConfiguration.getLongPressTimeout().toLong()
                if (shouldOpenIme) manualImeTapAction?.invoke()

                manualGestureDragged = false
                manualGestureClickDispatched = false
                parent?.requestDisallowInterceptTouchEvent(false)
                return handled
            }
            MotionEvent.ACTION_CANCEL -> {
                val handled = super.onTouchEvent(event)
                manualGestureDragged = false
                parent?.requestDisallowInterceptTouchEvent(false)
                return handled
            }
            else -> return super.onTouchEvent(event)
        }
    }

    override fun performClick(): Boolean {
        if (manualImeScrollGestureGateEnabled && manualGestureDragged) {
            // A swipe is navigation, not a tap; do not dispatch the app's click
            // listener (which explicitly requests the system keyboard).
            return true
        }
        val handled = super.performClick()
        if (manualImeScrollGestureGateEnabled && handled) {
            manualGestureClickDispatched = true
        }
        return handled
    }

    init {
        showSoftInputOnFocus = true
        isFocusable = true
        isFocusableInTouchMode = true
        isCursorVisible = true
    }

    /**
     * Mirrors the web editor's document-level selectionchange bookmark.
     * Keep the last valid caret/range even when a toolbar or dialog takes focus.
     */
    override fun onSelectionChanged(selStart: Int, selEnd: Int) {
        super.onSelectionChanged(selStart, selEnd)
        val length = text?.length ?: 0
        if (selStart in 0..length && selEnd in 0..length) {
            rememberedSelectionStart = selStart
            rememberedSelectionEnd = selEnd
        }
    }

    fun captureSavedSelection(): Pair<Int, Int> {
        val length = text?.length ?: 0
        val currentStart = selectionStart
        val currentEnd = selectionEnd
        if (currentStart in 0..length && currentEnd in 0..length) {
            rememberedSelectionStart = currentStart
            rememberedSelectionEnd = currentEnd
        }
        val start = rememberedSelectionStart.coerceIn(0, length)
        val end = rememberedSelectionEnd.coerceIn(0, length)
        return minOf(start, end) to maxOf(start, end)
    }

    fun restoreSavedSelection(start: Int, end: Int) {
        val length = text?.length ?: 0
        val safeStart = start.coerceIn(0, length)
        val safeEnd = end.coerceIn(0, length)
        requestFocus()
        setSelection(safeStart, safeEnd)
        rememberedSelectionStart = safeStart
        rememberedSelectionEnd = safeEnd
    }

    override fun onCheckIsTextEditor(): Boolean = true

    override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? {
        val connection = super.onCreateInputConnection(outAttrs)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            outAttrs.imeOptions = outAttrs.imeOptions or
                EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
        }
        return connection
    }
}

/** Keeps native Activity resizing while leaving ordinary fields on Android IME. */
internal object AnwarKeyboardInputShield {
    fun install(activity: Activity) {
        activity.window.setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        )
    }
}
