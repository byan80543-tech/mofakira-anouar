package com.anwar.mofakira

import android.os.SystemClock
import android.view.Gravity
import android.view.ViewGroup
import androidx.test.uiautomator.UiDevice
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

        NativeInteractionShield.resetForFreshLaunch()
        try {
            scenario.onActivity { activity ->
                val button = Button(activity).apply {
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
            val device = UiDevice.getInstance(instrumentation)
            device.waitForIdle()
            val x = device.displayWidth / 2
            val y = device.displayHeight / 2

            // The full-screen test button makes the target deterministic and
            // avoids relying on a transient decor/window-focus layout callback.
            assertTrue(
                "The emulator did not deliver a tap to the visible test activity.",
                device.click(x, y)
            )
            assertTrue(
                "The first tap did not reach the test button.",
                awaitClickCount(clickCount, 1, 500L)
            )

            val firstNineStartedAt = SystemClock.uptimeMillis()
            repeat(8) { index ->
                val expectedClicks = clickCount.get() + 1
                sendTap(device, x, y)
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

            // The tenth tap begins the cooldown and must be cancelled before Button clicks.
            sendTap(device, x, y)
            instrumentation.waitForIdleSync()
            assertTrue(
                "The tenth rapid tap must activate the five-second cooldown.",
                NativeInteractionShield.isCoolingDownForTest()
            )
            assertEquals("The tenth tap must not click the button.", 9, clickCount.get())

            sendTap(device, x, y)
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

    private fun sendTap(device: UiDevice, x: Int, y: Int) {
        assertTrue(
            "UiDevice could not inject a tap into the visible test activity.",
            device.click(x, y)
        )
    }
}
