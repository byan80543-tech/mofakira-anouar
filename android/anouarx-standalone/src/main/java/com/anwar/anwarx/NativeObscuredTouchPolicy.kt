package com.anwar.anwarx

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
