package com.anwar.mofakira

import android.os.SystemClock
import android.view.MotionEvent
import android.widget.Button
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference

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
        val coordinates = AtomicReference<Pair<Float, Float>?>(null)
        val ready = CountDownLatch(1)
        val stableReady = CountDownLatch(1)

        NativeInteractionShield.resetForFreshLaunch()
        try {
            scenario.onActivity { activity ->
                val button = Button(activity).apply {
                    text = "اختبار استقبال النقر"
                    setOnClickListener { clickCount.incrementAndGet() }
                }
                activity.setContentView(button)
                NativeInteractionShield.install(activity)

                val captureCoordinates: () -> Unit = {
                    if (activity.hasWindowFocus() && button.isLaidOut && button.isAttachedToWindow &&
                        button.isShown && activity.window.decorView.isAttachedToWindow &&
                        activity.window.decorView.isShown
                    ) {
                        val position = IntArray(2)
                        button.getLocationOnScreen(position)
                        coordinates.set(
                            Pair(
                                position[0] + button.width / 2f,
                                position[1] + button.height / 2f
                            )
                        )
                        ready.countDown()
                    }
                }

                // Wait for both layout and actual window focus. Otherwise Android may
                // consume the first injected gesture while transferring focus.
                activity.window.decorView.viewTreeObserver
                    .addOnWindowFocusChangeListener { hasFocus ->
                        if (hasFocus) button.post { captureCoordinates() }
                    }
                button.post { captureCoordinates() }
                // NativeSecurityApplication hides the system IME asynchronously on Activity startup.
                // Wait for that window transition to settle before injecting the first synthetic tap.
                button.postDelayed({
                    captureCoordinates()
                    if (activity.hasWindowFocus() && button.isShown && button.isAttachedToWindow) {
                        stableReady.countDown()
                    }
                }, 500L)
            }

            assertTrue(
                "The test button did not become laid out and window-focused on the emulator.",
                ready.await(5, TimeUnit.SECONDS)
            )
            assertTrue(
                "The Activity window and keyboard-hide transition did not settle before touch injection.",
                stableReady.await(2, TimeUnit.SECONDS)
            )
            instrumentation.waitForIdleSync()
            val (x, y) = requireNotNull(coordinates.get())

            val firstNineStartedAt = SystemClock.uptimeMillis()
            repeat(9) { index ->
                val expectedClicks = clickCount.get() + 1
                sendTap(instrumentation, x, y)
                assertTrue(
                    "Normal tap ${index + 1} did not reach the focused test button.",
                    awaitClickCount(clickCount, expectedClicks, 250L)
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

            // The tenth tap begins the cooldown and must be cancelled before Button clicks.
            sendTap(instrumentation, x, y)
            instrumentation.waitForIdleSync()
            assertTrue(
                "The tenth rapid tap must activate the five-second cooldown.",
                NativeInteractionShield.isCoolingDownForTest()
            )
            assertEquals("The tenth tap must not click the button.", 9, clickCount.get())

            sendTap(instrumentation, x, y)
            instrumentation.waitForIdleSync()
            assertEquals(
                "Taps received during cooldown must not reach the button.",
                9,
                clickCount.get()
            )

            // A tap rejected during cooldown is discarded, not replayed later.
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

    private fun sendTap(
        instrumentation: android.app.Instrumentation,
        x: Float,
        y: Float
    ) {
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
            instrumentation.sendPointerSync(down)
        } finally {
            down.recycle()
        }

        SystemClock.sleep(20L)
        val up = MotionEvent.obtain(
            downTime,
            SystemClock.uptimeMillis(),
            MotionEvent.ACTION_UP,
            x,
            y,
            0
        )
        try {
            instrumentation.sendPointerSync(up)
        } finally {
            up.recycle()
        }
    }
}
