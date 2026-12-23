package com.anwar.mofakira

import android.app.Activity
import android.os.Build
import android.os.SystemClock
import android.widget.Toast
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.Window
import java.util.ArrayDeque

/**
 * Rejects touches delivered while another application window obscures any part
 * of the native surface. Android 10 (Q) added the partial-obscuration flag.
 */
internal object NativeObscuredTouchPolicy {
    fun isObscured(flags: Int, sdkInt: Int): Boolean {
        val fullyObscured = flags and MotionEvent.FLAG_WINDOW_IS_OBSCURED != 0
        val partiallyObscured = sdkInt >= Build.VERSION_CODES.Q &&
            flags and MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED != 0
        return fullyObscured || partiallyObscured
    }
}

/**
 * Process-local policy for abnormal bursts of short, single-pointer taps.
 *
 * Ten taps in two seconds stop the current gesture stream before the tenth
 * action is delivered. Continued attempts can reach the hard limit of fifteen
 * within the same rolling window and close the app task. Repeated bursts
 * escalate from a five-second to a fifteen-second recovery window; a third
 * burst in one minute closes the task.
 *
 * This policy never inspects text, coordinates beyond touch slop, or document
 * contents. It is intentionally separate from the tasbih counter.
 */
internal class TapFloodPolicy(
    private val windowMillis: Long = 2_000L,
    private val softLimit: Int = 10,
    private val hardLimit: Int = 15,
    private val firstCooldownMillis: Long = 5_000L,
    private val repeatCooldownMillis: Long = 15_000L,
    private val strikeWindowMillis: Long = 60_000L,
    private val exitAfterStrikes: Int = 3
) {
    enum class Decision { ALLOW, BLOCKED, COOLDOWN, EXIT }

    private val recentAttempts = ArrayDeque<Long>()
    private val strikeTimes = ArrayDeque<Long>()
    private var cooldownUntil = 0L

    @Synchronized
    fun isCoolingDown(nowMillis: Long): Boolean = nowMillis < cooldownUntil

    @Synchronized
    fun onTap(nowMillis: Long): Decision {
        prune(recentAttempts, nowMillis, windowMillis)
        recentAttempts.addLast(nowMillis)

        if (recentAttempts.size >= hardLimit) return Decision.EXIT
        if (nowMillis < cooldownUntil) return Decision.BLOCKED
        if (recentAttempts.size >= softLimit) return beginCooldown(nowMillis)

        return Decision.ALLOW
    }

    /**
     * Counts a tap attempt whose DOWN event was already rejected during the
     * cooldown. It can escalate protection, but it is never delivered to UI.
     */
    @Synchronized
    fun onBlockedAttempt(nowMillis: Long): Decision {
        prune(recentAttempts, nowMillis, windowMillis)
        recentAttempts.addLast(nowMillis)
        return if (recentAttempts.size >= hardLimit) Decision.EXIT else Decision.BLOCKED
    }

    @Synchronized
    fun reset() {
        recentAttempts.clear()
        strikeTimes.clear()
        cooldownUntil = 0L
    }

    private fun beginCooldown(nowMillis: Long): Decision {
        prune(strikeTimes, nowMillis, strikeWindowMillis)
        strikeTimes.addLast(nowMillis)

        if (strikeTimes.size >= exitAfterStrikes) return Decision.EXIT

        val duration = if (strikeTimes.size == 1) {
            firstCooldownMillis
        } else {
            repeatCooldownMillis
        }
        cooldownUntil = nowMillis + duration
        return Decision.COOLDOWN
    }

    private fun prune(queue: ArrayDeque<Long>, nowMillis: Long, window: Long) {
        while (queue.isNotEmpty() && nowMillis - queue.peekFirst() > window) {
            queue.removeFirst()
        }
    }
}

/**
 * Observes real tap gestures at each guarded native Activity window. Scrolling,
 * multi-touch, and long presses are excluded. Keyboard events are not touch events
 * dispatched to this Activity window and remain unaffected.
 * The dedicated tasbih screen and the device-credential gate use their own
 * interaction rules and are not monitored here.
 */
internal object NativeInteractionShield {
    private const val MAX_TAP_DURATION_MS = 900L
    private val policy = TapFloodPolicy()
    @Volatile private var exitStarted = false

    fun install(activity: Activity) {
        val window = activity.window
        val current = window.callback ?: return
        if (current is GuardedWindowCallback) return
        // Every native window rejects obscured touches. The launcher gate and
        // Tasbih keep their own rapid-input behavior without the tap-flood rule.
        val tapFloodEnabled =
            activity !is NativeTasbihActivity && activity !is NativeAppGateActivity
        window.callback = GuardedWindowCallback(activity, current, tapFloodEnabled)
    }

    /** Called only when the launcher gate starts a fresh authenticated session. */
    fun resetForFreshLaunch() {
        policy.reset()
        exitStarted = false
    }

    /** Runtime instrumentation observes the actual cooldown after injected taps. */
    internal fun isCoolingDownForTest(): Boolean =
        policy.isCoolingDown(SystemClock.uptimeMillis())

    private data class Gesture(
        val downTime: Long,
        val downX: Float,
        val downY: Float,
        val touchSlop: Float,
        var moved: Boolean = false,
        var blocked: Boolean = false
    )

    private class GuardedWindowCallback(
        private val activity: Activity,
        private val original: Window.Callback,
        private val tapFloodEnabled: Boolean
    ) : Window.Callback by original {
        private var gesture: Gesture? = null
        private var obscuredGesture = false

        override fun dispatchTouchEvent(event: MotionEvent): Boolean {
            val action = event.actionMasked

            // Reject fully and partially obscured gestures before they can
            // reach controls. If a gesture was already delivered, cancel it.
            if (NativeObscuredTouchPolicy.isObscured(event.flags, Build.VERSION.SDK_INT)) {
                if (gesture != null) cancelDeliveredGesture(event)
                gesture = null
                obscuredGesture = action != MotionEvent.ACTION_UP &&
                    action != MotionEvent.ACTION_CANCEL
                return true
            }
            if (obscuredGesture) {
                if (action == MotionEvent.ACTION_DOWN) {
                    // A new gesture starts a fresh decision after the rejected stream.
                    obscuredGesture = false
                } else {
                    if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                        obscuredGesture = false
                    }
                    return true
                }
            }

            val now = event.eventTime
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    val blocked = tapFloodEnabled && policy.isCoolingDown(now)
                    gesture = Gesture(
                        downTime = event.downTime,
                        downX = event.x,
                        downY = event.y,
                        touchSlop = ViewConfiguration.get(activity).scaledTouchSlop.toFloat(),
                        blocked = blocked
                    )
                    if (blocked) return true
                }

                MotionEvent.ACTION_MOVE -> {
                    val current = gesture
                    if (current != null) {
                        if (
                            event.pointerCount != 1 ||
                            kotlin.math.abs(event.x - current.downX) > current.touchSlop ||
                            kotlin.math.abs(event.y - current.downY) > current.touchSlop
                        ) current.moved = true
                        if (current.blocked) return true
                    }
                }

                MotionEvent.ACTION_POINTER_DOWN -> {
                    gesture?.moved = true
                    if (gesture?.blocked == true) return true
                }

                MotionEvent.ACTION_UP -> {
                    val current = gesture
                    gesture = null

                    if (current?.blocked == true) {
                        if (policy.onBlockedAttempt(now) == TapFloodPolicy.Decision.EXIT) {
                            exitToLauncher(activity)
                        }
                        return true
                    }

                    val isShortTap = current != null &&
                        !current.moved &&
                        event.pointerCount == 1 &&
                        now - current.downTime in 0L..MAX_TAP_DURATION_MS

                    if (isShortTap) {
                        if (!tapFloodEnabled) return original.dispatchTouchEvent(event)
                        when (policy.onTap(now)) {
                            TapFloodPolicy.Decision.ALLOW ->
                                return original.dispatchTouchEvent(event)

                            TapFloodPolicy.Decision.BLOCKED -> {
                                cancelDeliveredGesture(event)
                                return true
                            }

                            TapFloodPolicy.Decision.COOLDOWN -> {
                                cancelDeliveredGesture(event)
                                showCooldownNotice(activity)
                                return true
                            }

                            TapFloodPolicy.Decision.EXIT -> {
                                cancelDeliveredGesture(event)
                                exitToLauncher(activity)
                                return true
                            }
                        }
                    }
                }

                MotionEvent.ACTION_CANCEL -> {
                    val wasBlocked = gesture?.blocked == true
                    gesture = null
                    if (wasBlocked) return true
                }
            }

            if (gesture?.blocked == true) return true
            return original.dispatchTouchEvent(event)
        }

        private fun cancelDeliveredGesture(event: MotionEvent) {
            val cancel = MotionEvent.obtain(event)
            cancel.action = MotionEvent.ACTION_CANCEL
            try {
                original.dispatchTouchEvent(cancel)
            } finally {
                cancel.recycle()
            }
        }
    }

    private fun showCooldownNotice(activity: Activity) {
        Toast.makeText(
            activity.applicationContext,
            "رصدنا تكراراً سريعاً للنقرات؛ أوقفنا التفاعل مؤقتاً لحماية المفكرة.",
            Toast.LENGTH_LONG
        ).show()
    }

    private fun exitToLauncher(activity: Activity) {
        if (exitStarted) return
        exitStarted = true
        Toast.makeText(
            activity.applicationContext,
            "أُغلقت جلسة المفكرة لحماية التفاعل. افتحها مجدداً للتحقق.",
            Toast.LENGTH_LONG
        ).show()
        activity.window.decorView.postDelayed({
            if (!activity.isFinishing && !activity.isDestroyed) {
                activity.finishAffinity()
            }
        }, 500L)
    }
}
