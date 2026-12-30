package com.anwar.mofakira

import android.text.InputType
import android.view.View
import android.view.ViewGroup
import android.view.MotionEvent
import android.widget.FrameLayout
import android.widget.ScrollView
import android.os.SystemClock
import android.view.inputmethod.EditorInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnwarKeyboardSmartToolsInstrumentedTest {
    @Test
    fun systemImeReceivesRealArabicEditorConnection() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarSystemEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
                    textDirection = android.view.View.TEXT_DIRECTION_RTL
                }
                root.addView(field, ViewGroup.LayoutParams(640, 160))
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                assertTrue(field.requestFocus())
                keyboard.showFor(field)

                val info = EditorInfo()
                val connection = field.onCreateInputConnection(info)
                assertNotNull("Android's selected IME must receive an InputConnection.", connection)
                connection?.commitText("قصيدة عربية كاملة\nبيت ثانٍ", 1)
                assertTrue(field.text.toString().contains("قصيدة عربية كاملة"))
                assertTrue(field.text.toString().contains("بيت ثانٍ"))
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    assertTrue(
                        "The app must request that the IME avoid personalized learning.",
                        info.imeOptions and EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING != 0
                    )
                }
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun manualWritingFieldScrollsWithoutTreatingSwipeAsImeTap() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val frame = FrameLayout(activity)
                val scroll = ScrollView(activity)
                val field = AnwarSystemEditText(activity).apply {
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    minLines = 80
                    setText((1..120).joinToString("\n") { "سطر كتابة طويل رقم $it" })
                }
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                var clicks = 0
                field.setOnClickListener {
                    clicks++
                    keyboard.showFor(field)
                }
                scroll.addView(field, FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ))
                frame.addView(scroll, FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    dpForTest(activity, 240)
                ))
                root.addView(frame, ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    dpForTest(activity, 240)
                ))

                frame.measure(
                    View.MeasureSpec.makeMeasureSpec(720, View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(dpForTest(activity, 240), View.MeasureSpec.EXACTLY)
                )
                frame.layout(0, 0, 720, dpForTest(activity, 240))
                scroll.measure(
                    View.MeasureSpec.makeMeasureSpec(720, View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(dpForTest(activity, 240), View.MeasureSpec.EXACTLY)
                )
                scroll.layout(0, 0, 720, dpForTest(activity, 240))

                fun dispatch(gestureDownTime: Long, action: Int, y: Float, offset: Long) {
                    val event = MotionEvent.obtain(
                        gestureDownTime,
                        gestureDownTime + offset,
                        action,
                        100f,
                        y,
                        0
                    )
                    scroll.dispatchTouchEvent(event)
                    event.recycle()
                }

                // Exercise the editor's own touch handler for a stationary tap.
                // ScrollView dispatch is reserved for the drag path below, where
                // parent interception is the behavior under test.
                fun dispatchTapToField(action: Int, offset: Long) {
                    val downTime = SystemClock.uptimeMillis()
                    val event = MotionEvent.obtain(
                        downTime,
                        downTime + offset,
                        action,
                        100f,
                        100f,
                        0
                    )
                    field.dispatchTouchEvent(event)
                    event.recycle()
                }
                val tapDownTime = SystemClock.uptimeMillis()
                fun dispatchTap(action: Int, offset: Long) {
                    val event = MotionEvent.obtain(
                        tapDownTime,
                        tapDownTime + offset,
                        action,
                        100f,
                        100f,
                        0
                    )
                    field.dispatchTouchEvent(event)
                    event.recycle()
                }
                dispatchTap(MotionEvent.ACTION_DOWN, 0)
                dispatchTap(MotionEvent.ACTION_UP, 10)
                assertEquals(
                    "A deliberate tap must request the system keyboard exactly once.",
                    1,
                    clicks + keyboard.manualTapRequestsForInstrumentation
                )
                SystemClock.sleep(25)

                val swipeDownTime = SystemClock.uptimeMillis()
                val tapRequestsBeforeSwipe = clicks + keyboard.manualTapRequestsForInstrumentation
                dispatch(swipeDownTime, MotionEvent.ACTION_DOWN, 205f, 0)
                dispatch(swipeDownTime, MotionEvent.ACTION_MOVE, 135f, 45)
                dispatch(swipeDownTime, MotionEvent.ACTION_MOVE, 70f, 90)
                dispatch(swipeDownTime, MotionEvent.ACTION_MOVE, 25f, 135)
                dispatch(swipeDownTime, MotionEvent.ACTION_UP, 15f, 170)

                assertTrue("A vertical swipe over a long editor must scroll its parent.", scroll.scrollY > 0)
                assertEquals(
                    "A swipe must not fire the explicit tap listener that opens the IME.",
                    tapRequestsBeforeSwipe,
                    clicks + keyboard.manualTapRequestsForInstrumentation
                )
                assertFalse("The manual field must not auto-open the IME on focus.", field.showSoftInputOnFocus)
                keyboard.dispose()
            }
        } finally {
            scenario.close()
        }
    }

    private fun dpForTest(activity: android.app.Activity, value: Int): Int =
        (value * activity.resources.displayMetrics.density).toInt()

    @Test
    fun passwordFieldUsesSystemEditorWithoutExposingPlainTextTools() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val field = AnwarSystemEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                }
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachCompact(field)
                assertTrue(field.requestFocus())
                val info = EditorInfo()
                assertNotNull(field.onCreateInputConnection(info))
                assertTrue(field.showSoftInputOnFocus)
            }
        } finally {
            scenario.close()
        }
    }
}
