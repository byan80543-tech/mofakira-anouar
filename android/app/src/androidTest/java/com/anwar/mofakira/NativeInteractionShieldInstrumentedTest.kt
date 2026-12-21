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

        NativeInteractionShield.resetForFreshLaunch()
        try {
            scenario.onActivity { activity ->
                val button = Button(activity).apply {
                    text = "اختبار استقبال النقر"
                    setOnClickListener { clickCount.incrementAndGet() }
                }
                activity.setContentView(button)
                // The Application callback normally installs this wrapper. Calling
                // install again makes the instrumentation assertion self-contained.
                NativeInteractionShield.install(activity)
                button.post {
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

            assertTrue(
                "The test button did not finish layout on the emulator.",
                ready.await(5, TimeUnit.SECONDS)
            )
            instrumentation.waitForIdleSync()
            val (x, y) = requireNotNull(coordinates.get())

            repeat(10) {
                sendTap(instrumentation, x, y)
                SystemClock.sleep(45L)
            }
            instrumentation.waitForIdleSync()

            assertEquals(
                "The first nine taps should work; the tenth must be cancelled before its click.",
                9,
                clickCount.get()
            )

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
