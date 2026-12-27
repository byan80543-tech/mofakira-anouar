package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.os.Build
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.widget.EditText

/**
 * Native editable field backed by Android's normal InputConnection.
 *
 * Android owns text composition, Arabic/RTL cursor movement, selection handles,
 * clipboard menus, hardware-key input and paste. On Android 8+ the field asks
 * the configured IME not to use this field for personalized learning.
 */
internal class AnwarLockedEditText(context: Context) : EditText(context) {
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

/**
 * Retains the Activity resize policy without suppressing or intercepting the
 * Android system keyboard. FLAG_SECURE and overlay protections remain owned by
 * NativeSecurityApplication.
 */
internal object AnwarKeyboardInputShield {
    fun install(activity: Activity) {
        activity.window.setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        )
    }
}
