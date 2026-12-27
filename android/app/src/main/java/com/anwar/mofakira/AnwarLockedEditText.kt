package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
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
    init {
        showSoftInputOnFocus = true
        isFocusable = true
        isFocusableInTouchMode = true
        isCursorVisible = true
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
