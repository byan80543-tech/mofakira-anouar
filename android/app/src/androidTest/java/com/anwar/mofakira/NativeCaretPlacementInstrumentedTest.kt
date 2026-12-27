package com.anwar.mofakira

import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import android.view.inputmethod.EditorInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.atomic.AtomicReference
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeCaretPlacementInstrumentedTest {
    @Test
    fun tappingInsideArabicWordMovesCaretAndBackspaceDeletesThere() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val fieldRef = AtomicReference<AnwarLockedEditText>()
        val keyboardRef = AtomicReference<AnwarInAppKeyboard>()
        val original = "هذا اختبار للمؤشر"
        val target = original.indexOf("اختبار") + 3

        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    textDirection = View.TEXT_DIRECTION_RTL
                    gravity = android.view.Gravity.TOP or android.view.Gravity.START
                    inputType = android.text.InputType.TYPE_CLASS_TEXT or
                        android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    setPadding(16, 16, 16, 16)
                    setText(original)
                    setSelection(original.length)
                }
                root.addView(field, ViewGroup.LayoutParams(640, 180))
                assertTrue("Android must recognize the field as an editor.", field.onCheckIsTextEditor())
                assertNull(
                    "The editor must not expose an InputConnection to external keyboards.",
                    field.onCreateInputConnection(EditorInfo())
                )
                assertTrue("The insertion caret must remain visible.", field.isCursorVisible)
                assertTrue(
                    "Text selection must have a visible highlight.",
                    field.highlightColor != android.graphics.Color.TRANSPARENT
                )
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                    val cursor = field.textCursorDrawable
                    assertNotNull("The editor must use its high-contrast native caret drawable.", cursor)
                    assertTrue("The caret must be thick enough to see.", requireNotNull(cursor).intrinsicWidth >= 2)
                    assertNotNull("Android's insertion handle drawable must be available.", field.textSelectHandle)
                    assertNotNull("Android's left selection handle drawable must be available.", field.textSelectHandleLeft)
                    assertNotNull("Android's right selection handle drawable must be available.", field.textSelectHandleRight)
                }
                field.measure(
                    View.MeasureSpec.makeMeasureSpec(640, View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(180, View.MeasureSpec.EXACTLY)
                )
                field.layout(0, 0, 640, 180)

                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                field.setOnClickListener { keyboard.toggleFor(field) }
                assertTrue("The editor must receive focus.", field.requestFocus())
                fieldRef.set(field)
                keyboardRef.set(keyboard)

                val textLayout = requireNotNull(field.layout)
                val line = textLayout.getLineForOffset(target)
                val x = textLayout.getPrimaryHorizontal(target) +
                    field.totalPaddingLeft - field.scrollX
                val y = field.totalPaddingTop +
                    (textLayout.getLineTop(line) + textLayout.getLineBottom(line)) / 2f -
                    field.scrollY
                val downTime = android.os.SystemClock.uptimeMillis()
                val down = MotionEvent.obtain(
                    downTime, downTime, MotionEvent.ACTION_DOWN, x, y, 0
                )
                val up = MotionEvent.obtain(
                    downTime, downTime + 80L, MotionEvent.ACTION_UP, x, y, 0
                )
                try {
                    field.dispatchTouchEvent(down)
                    field.dispatchTouchEvent(up)
                } finally {
                    down.recycle()
                    up.recycle()
                }
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()

            scenario.onActivity {
                val field = requireNotNull(fieldRef.get())
                val keyboard = requireNotNull(keyboardRef.get())
                assertEquals(
                    "Android's native touch pipeline must place the caret inside the Arabic word.",
                    target,
                    field.selectionStart
                )
                assertEquals(target, field.selectionEnd)
                assertTrue("The local Anwar keyboard must remain available.", keyboard.isPanelShowing)

                val backspace = findKey(keyboard.panelForInstrumentation, "⌫")
                assertNotNull("The local keyboard must expose its delete key.", backspace)
                assertTrue(requireNotNull(backspace).performClick())
                assertEquals(
                    "Backspace must remove the character immediately before the tapped caret.",
                    original.removeRange(target - 1, target),
                    field.text.toString()
                )
            }
        } finally {
            scenario.close()
        }
    }

    private fun findKey(root: View?, label: String): TextView? {
        if (root == null) return null
        if (root is TextView && root.text?.toString() == label) return root
        if (root is ViewGroup) {
            for (index in 0 until root.childCount) {
                findKey(root.getChildAt(index), label)?.let { return it }
            }
        }
        return null
    }
}
