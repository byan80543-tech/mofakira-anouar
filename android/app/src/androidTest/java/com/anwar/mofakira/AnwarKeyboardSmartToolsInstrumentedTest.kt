package com.anwar.mofakira

import android.text.InputType
import android.view.View
import android.view.ViewGroup
import android.view.MotionEvent
import android.widget.FrameLayout
import android.widget.ScrollView
import android.os.SystemClock
import android.view.inputmethod.EditorInfo
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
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

    @Test
    fun nativeAutoScrollMovesLongTextInBothDirectionsWithoutTouchGestures() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val movement = AtomicReference<Pair<Int, Int>?>(null)
        val movementFinished = CountDownLatch(1)
        var controller: NativeTextAutoScrollController? = null
        var speedDpPerSecond = 150f
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val frame = FrameLayout(activity)
                val field = AnwarSystemEditText(activity).apply {
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    minLines = 4
                    setPadding(0, 0, 0, 0)
                    setText((1..160).joinToString("\n") { "سطر طويل لاختبار التمرير التلقائي رقم $it" })
                    showSoftInputOnFocus = false
                }
                frame.addView(field, FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    dpForTest(activity, 220)
                ))
                root.addView(frame, ViewGroup.LayoutParams(
                    dpForTest(activity, 320),
                    dpForTest(activity, 220)
                ))
                frame.measure(
                    View.MeasureSpec.makeMeasureSpec(dpForTest(activity, 320), View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(dpForTest(activity, 220), View.MeasureSpec.EXACTLY)
                )
                frame.layout(0, 0, dpForTest(activity, 320), dpForTest(activity, 220))

                val maxScroll = {
                    val contentHeight = field.layout?.height ?: 0
                    val viewportHeight = (
                        field.height - field.compoundPaddingTop - field.compoundPaddingBottom
                    ).coerceAtLeast(0)
                    (contentHeight - viewportHeight).coerceAtLeast(0)
                }
                assertTrue("The fixture must contain scrollable long-form text.", maxScroll() > 0)
                val activeController = NativeTextAutoScrollController(
                    target = field,
                    maxScrollY = maxScroll,
                    speedDpPerSecond = { speedDpPerSecond }
                )
                controller = activeController

                // Keep instrumentation off ActivityScenario.onActivity while the
                // animation loop is active. onActivity waits for the main queue
                // to become idle, which a continuously posted animation frame
                // intentionally prevents. Main-thread callbacks sample both
                // positions and stop the controller before releasing the test.
                field.postDelayed({
                    activeController.start(1)
                    field.postDelayed({
                        val forwardPosition = field.scrollY
                        speedDpPerSecond = 90f
                        activeController.start(-1)
                        field.postDelayed({
                            val reversePosition = field.scrollY
                            movement.set(forwardPosition to reversePosition)
                            activeController.dispose()
                            movementFinished.countDown()
                        }, 500L)
                    }, 500L)
                }, 750L)
            }

            assertTrue(
                "Automatic scrolling should complete its forward and reverse samples.",
                movementFinished.await(8, TimeUnit.SECONDS)
            )
            val positions = requireNotNull(movement.get()) {
                "The UI thread must return both scroll positions."
            }
            assertTrue(
                "The upward-reading command must advance the document without a finger swipe.",
                positions.first > 0
            )
            assertTrue(
                "The reverse command must return toward the beginning of the document.",
                positions.second < positions.first
            )
        } finally {
            controller?.dispose()
            scenario.close()
        }
    }

    @Test
    fun primaryNotebookLayoutDoesNotOpenImeWhenLongTextIsSwiped() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val frame = FrameLayout(activity)
                val field = AnwarSystemEditText(activity).apply {
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    minLines = 4
                    setText((1..120).joinToString("\n") { "محتوى طويل لاختبار سحب المفكرة العادية رقم $it" })
                }
                frame.addView(field, FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    dpForTest(activity, 220)
                ))
                root.addView(frame, ViewGroup.LayoutParams(
                    dpForTest(activity, 320),
                    dpForTest(activity, 220)
                ))
                frame.measure(
                    View.MeasureSpec.makeMeasureSpec(dpForTest(activity, 320), View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(dpForTest(activity, 220), View.MeasureSpec.EXACTLY)
                )
                frame.layout(0, 0, dpForTest(activity, 320), dpForTest(activity, 220))

                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                var tapRequests = 0
                field.setOnClickListener {
                    tapRequests++
                    keyboard.showFor(field)
                }
                val requestsBeforeSwipe = keyboard.manualTapRequestsForInstrumentation + tapRequests
                val downTime = SystemClock.uptimeMillis()
                fun dispatch(action: Int, y: Float, offset: Long) {
                    val event = MotionEvent.obtain(
                        downTime,
                        downTime + offset,
                        action,
                        100f,
                        y,
                        0
                    )
                    field.dispatchTouchEvent(event)
                    event.recycle()
                }
                dispatch(MotionEvent.ACTION_DOWN, 190f, 0)
                dispatch(MotionEvent.ACTION_MOVE, 135f, 45)
                dispatch(MotionEvent.ACTION_MOVE, 75f, 90)
                dispatch(MotionEvent.ACTION_MOVE, 25f, 135)
                dispatch(MotionEvent.ACTION_UP, 15f, 170)

                assertEquals(
                    "A drag in the primary editor's FrameLayout must not be classified as an IME tap.",
                    requestsBeforeSwipe,
                    keyboard.manualTapRequestsForInstrumentation + tapRequests
                )
                assertFalse("A swipe must not enable automatic keyboard-on-focus.", field.showSoftInputOnFocus)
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

    @Test
    fun closingInlineAutoScrollToolsDoesNotStopTheRunningController() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val controller = NativeTextAutoScrollController(
                    target = View(activity),
                    maxScrollY = { 2_000 },
                    speedDpPerSecond = { 54f }
                )
                val controls = NativeTextAutoScrollControls(
                    context = activity,
                    controller = controller,
                    accentColor = android.graphics.Color.rgb(174, 132, 42),
                    contentColor = android.graphics.Color.DKGRAY,
                    surfaceColor = android.graphics.Color.WHITE,
                    outlineColor = android.graphics.Color.LTGRAY,
                    initialSpeedDpPerSecond = 54f,
                    onSpeedChanged = {}
                )

                val toggle = controls.createToggleButton()
                controller.start(1)
                assertTrue("The scroll controller should be running.", controller.isRunning)
                assertTrue("The tool-dock toggle should respond to a tap.", toggle.performClick())
                assertTrue("The native control panel should be visible.", controls.isPanelVisible)

                val header = controls.panel.getChildAt(0) as ViewGroup
                val closeButton = header.getChildAt(1)
                assertTrue("The dedicated close action should respond to a tap.", closeButton.performClick())
                assertFalse("The inline panel should close.", controls.isPanelVisible)
                assertTrue(
                    "Closing the controls must not stop automatic scrolling.",
                    controller.isRunning
                )

                controller.stop()
                assertFalse("The dedicated stop action must stop scrolling.", controller.isRunning)
                controller.dispose()
            }
        } finally {
            scenario.close()
        }
    }

}
