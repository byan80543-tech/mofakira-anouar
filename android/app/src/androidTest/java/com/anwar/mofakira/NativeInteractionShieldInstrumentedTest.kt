package com.anwar.mofakira

import android.os.SystemClock
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.atomic.AtomicInteger

@RunWith(AndroidJUnit4::class)
class NativeInteractionShieldInstrumentedTest {
    @Test
    fun tenthRapidTapIsCancelledBeforeItsClickAndCooldownTapsAreNotQueued() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val intent = android.content.Intent(context, NativeProsodyClockActivity::class.java)
            .putExtra(NativeProsodyClockActivity.EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST, true)
        val scenario = ActivityScenario.launch<NativeProsodyClockActivity>(intent)
        val clickCount = AtomicInteger(0)
        val buttonId = View.generateViewId()

        NativeInteractionShield.resetForFreshLaunch()
        try {
            scenario.onActivity { activity ->
                val button = Button(activity).apply {
                    id = buttonId
                    text = "اختبار استقبال النقر"
                    gravity = Gravity.CENTER
                    setOnClickListener { clickCount.incrementAndGet() }
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                }
                activity.setContentView(button)
                NativeInteractionShield.install(activity)
            }
            instrumentation.waitForIdleSync()

            // Dispatch DOWN/UP through the Activity's real window callback.
            // This exercises the production guard and framework Button without
            // relying on emulator screen coordinates or transient focus callbacks.
            sendTap(scenario, buttonId)
            assertTrue(
                "The first native tap did not reach the test button.",
                awaitClickCount(clickCount, 1, 500L)
            )

            val firstNineStartedAt = SystemClock.uptimeMillis()
            repeat(8) { index ->
                val expectedClicks = clickCount.get() + 1
                sendTap(scenario, buttonId)
                assertTrue(
                    "Normal tap ${index + 2} did not reach the test button.",
                    awaitClickCount(clickCount, expectedClicks, 500L)
                )
            }
            instrumentation.waitForIdleSync()

            assertTrue(
                "The first nine taps must remain inside the two-second detection window.",
                SystemClock.uptimeMillis() - firstNineStartedAt < 2_000L
            )
            assertEquals("All first nine taps should be delivered.", 9, clickCount.get())
            assertTrue(
                "The guard must not cool down before the tenth tap.",
                !NativeInteractionShield.isCoolingDownForTest()
            )

            sendTap(scenario, buttonId)
            instrumentation.waitForIdleSync()
            assertTrue(
                "The tenth rapid tap must activate the five-second cooldown.",
                NativeInteractionShield.isCoolingDownForTest()
            )
            assertEquals("The tenth tap must not click the button.", 9, clickCount.get())

            sendTap(scenario, buttonId)
            instrumentation.waitForIdleSync()
            assertEquals(
                "Taps received during cooldown must not reach the button.",
                9,
                clickCount.get()
            )

            SystemClock.sleep(5_100L)
            instrumentation.waitForIdleSync()
            assertEquals(
                "A blocked tap must never be replayed after recovery.",
                9,
                clickCount.get()
            )
        } finally {
            scenario.close()
            NativeInteractionShield.resetForFreshLaunch()
        }
    }

    private fun sendTap(
        scenario: ActivityScenario<NativeProsodyClockActivity>,
        buttonId: Int
    ) {
        scenario.onActivity { activity ->
            val button = requireNotNull(activity.findViewById<Button>(buttonId))
            assertTrue("The native test button must be laid out before tap injection.", button.isLaidOut)
            val x = button.width / 2f
            val y = button.height / 2f
            val downTime = SystemClock.uptimeMillis()
            val down = MotionEvent.obtain(
                downTime,
                downTime,
                MotionEvent.ACTION_DOWN,
                x,
                y,
                0
            )
            try {
                assertTrue(
                    "The native Window.Callback did not accept ACTION_DOWN.",
                    activity.dispatchTouchEvent(down)
                )
                SystemClock.sleep(12L)
                val upTime = SystemClock.uptimeMillis()
                val up = MotionEvent.obtain(
                    downTime,
                    upTime,
                    MotionEvent.ACTION_UP,
                    x,
                    y,
                    0
                )
                try {
                    assertTrue(
                        "The native Window.Callback did not accept ACTION_UP.",
                        activity.dispatchTouchEvent(up)
                    )
                } finally {
                    up.recycle()
                }
            } finally {
                down.recycle()
            }
        }
    }

    private fun awaitClickCount(
        clickCount: AtomicInteger,
        expected: Int,
        timeoutMillis: Long
    ): Boolean {
        val deadline = SystemClock.uptimeMillis() + timeoutMillis
        while (SystemClock.uptimeMillis() < deadline) {
            if (clickCount.get() >= expected) return true
            SystemClock.sleep(5L)
        }
        return clickCount.get() >= expected
    }
}
