package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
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
 * Android must still recognize this as an editor so its own Editor pipeline can
 * draw and manage the insertion cursor, long-press selection, and selection
 * handles. Returning no InputConnection, disabling soft input on focus, and
 * rejecting external text events keeps third-party IMEs out.
 */
internal class AnwarLockedEditText(context: Context) : EditText(context) {
    init {
        showSoftInputOnFocus = false
        isCursorVisible = true
        highlightColor = android.graphics.Color.argb(112, 184, 137, 37)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
            val density = resources.displayMetrics.density
            textCursorDrawable = android.graphics.drawable.GradientDrawable().apply {
                shape = android.graphics.drawable.GradientDrawable.RECTANGLE
                setColor(android.graphics.Color.rgb(35, 67, 79))
                setSize(
                    (3f * density).toInt().coerceAtLeast(2),
                    (28f * density).toInt().coerceAtLeast(18)
                )
                cornerRadius = 2f * density
            }
        }
    }

    /**
     * Keep Android's native editing gestures enabled without exposing an IME
     * connection. showSoftInputOnFocus=false and the null InputConnection are
     * the keyboard boundary; onCheckIsTextEditor must remain true for Android's
     * cursor and selection-handle machinery to run.
     */
    override fun onCheckIsTextEditor(): Boolean = true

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
