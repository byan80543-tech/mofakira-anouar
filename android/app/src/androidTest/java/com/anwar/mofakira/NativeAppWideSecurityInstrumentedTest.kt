package com.anwar.mofakira

import android.os.Bundle
import android.view.KeyEvent
import android.view.ViewGroup
import android.view.WindowManager
import android.view.accessibility.AccessibilityNodeInfo
import android.view.inputmethod.EditorInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeAppWideSecurityInstrumentedTest {
    @Test
    fun everyNativeActivityWindowReceivesCaptureAndObscuredTouchProtection() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val flags = activity.window.attributes.flags
                assertTrue(
                    "Every native Activity must reject screenshots and ordinary screen capture.",
                    flags and WindowManager.LayoutParams.FLAG_SECURE != 0
                )
                assertTrue(
                    "Every native Activity root must filter touches delivered through obscured windows.",
                    activity.window.decorView.filterTouchesWhenObscured
                )
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun lockedTextFieldRejectsSystemImeHardwareKeysPasteAndAccessibilityTextInjection() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    setText("نص أصلي")
                }
                root.addView(field, ViewGroup.LayoutParams(240, 80))
                field.requestFocus()

                assertFalse("A protected field must not be advertised as an IME text editor.", field.onCheckIsTextEditor())
                assertNull("A protected field must not expose an InputConnection to system keyboards.", field.onCreateInputConnection(EditorInfo()))
                assertFalse("A protected field must not request the system keyboard.", field.showSoftInputOnFocus)

                assertTrue("Physical keyboard letter events must be consumed.", field.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_A)))
                assertEquals("نص أصلي", field.text.toString())

                assertTrue("Paste from the Android text menu must be consumed.", field.onTextContextMenuItem(android.R.id.paste))
                assertEquals("نص أصلي", field.text.toString())

                val setTextArguments = Bundle().apply {
                    putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "نص محقون")
                }
                assertTrue(
                    "Accessibility set-text injection must be consumed.",
                    field.performAccessibilityAction(AccessibilityNodeInfo.ACTION_SET_TEXT, setTextArguments)
                )
                assertEquals("نص أصلي", field.text.toString())
            }
        } finally {
            scenario.close()
        }
    }
}
