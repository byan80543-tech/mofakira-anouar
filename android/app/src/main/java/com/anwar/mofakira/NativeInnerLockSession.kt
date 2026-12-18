package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import java.lang.ref.WeakReference

/** A host is one of the native screens that can display the private notebook. */
interface NativeInnerLockHost {
    fun onInnerLockTimeout()
}

/**
 * Process-local session for the in-app passphrase gate.
 *
 * The five-minute timer is armed only while the home/editor is active. The
 * Application lifecycle hook locks the session as soon as the whole app moves
 * to the background; transitions between this app's own activities do not.
 */
internal object NativeInnerLockSession {
    const val IDLE_LOCK_TIMEOUT_MS = 5L * 60L * 1000L

    private val handler = Handler(Looper.getMainLooper())
    private var sessionUnlocked = false
    private var lockRequestPending = false
    private var gateInProgress = false
    private var lastActivityAt = 0L
    private var hostRef: WeakReference<Activity>? = null

    private val idleLock = Runnable { enforceIdleLock() }

    fun isUnlocked(): Boolean = sessionUnlocked

    fun isLockRequestPending(): Boolean = lockRequestPending

    fun attachHost(activity: Activity) {
        if (!sessionUnlocked) return
        hostRef = WeakReference(activity)
        if (!lockRequestPending) {
            lastActivityAt = SystemClock.elapsedRealtime()
            armIdleTimer()
        }
    }

    fun detachHost(activity: Activity) {
        if (hostRef?.get() === activity) {
            hostRef = null
            handler.removeCallbacks(idleLock)
        }
    }

    fun recordUserActivity(activity: Activity) {
        if (!sessionUnlocked) return
        lockRequestPending = false
        hostRef = WeakReference(activity)
        lastActivityAt = SystemClock.elapsedRealtime()
        armIdleTimer()
    }

    /** Pause idle counting while a non-writing service screen is in front. */
    fun pauseIdleTimer() {
        if (!sessionUnlocked) return
        hostRef = null
        lockRequestPending = false
        handler.removeCallbacks(idleLock)
    }

    /** Called when the last Activity in the process has moved to stopped state. */
    fun lockForAppBackground() {
        if (!sessionUnlocked) return
        sessionUnlocked = false
        lockRequestPending = false
        hostRef = null
        handler.removeCallbacks(idleLock)
    }

    fun cancelIdleLockRequest(activity: Activity) {
        if (!sessionUnlocked) return
        lockRequestPending = false
        hostRef = WeakReference(activity)
        lastActivityAt = SystemClock.elapsedRealtime()
        armIdleTimer()
    }

    fun completeAuthentication() {
        sessionUnlocked = true
        lockRequestPending = false
        gateInProgress = false
        hostRef = null
        lastActivityAt = SystemClock.elapsedRealtime()
        handler.removeCallbacks(idleLock)
    }

    fun closeGateWithoutAuthentication() {
        if (!sessionUnlocked) gateInProgress = false
    }

    /**
     * Show the internal passphrase gate. When returnToExisting is true, the
     * previous screen stays underneath and resumes only after authentication.
     */
    fun openGate(
        activity: Activity,
        nextWorkId: String? = null,
        returnToExisting: Boolean = false,
        finishHost: Boolean = true
    ) {
        sessionUnlocked = false
        lockRequestPending = false
        hostRef = null
        handler.removeCallbacks(idleLock)
        if (gateInProgress) {
            if (finishHost) activity.finish()
            return
        }
        gateInProgress = true
        val intent = Intent(activity, NativeInnerLockActivity::class.java).apply {
            putExtra(NativeInnerLockActivity.EXTRA_RETURN_TO_EXISTING, returnToExisting)
            if (!nextWorkId.isNullOrBlank()) {
                putExtra(NativeInnerLockActivity.EXTRA_NEXT_WORK_ID, nextWorkId)
            }
        }
        activity.startActivity(intent)
        if (finishHost) activity.finish()
    }

    private fun armIdleTimer() {
        handler.removeCallbacks(idleLock)
        if (!sessionUnlocked || hostRef?.get() == null || lockRequestPending) return
        lastActivityAt = lastActivityAt.takeIf { it > 0L } ?: SystemClock.elapsedRealtime()
        val remaining = IDLE_LOCK_TIMEOUT_MS -
            (SystemClock.elapsedRealtime() - lastActivityAt)
        handler.postDelayed(idleLock, remaining.coerceAtLeast(1L))
    }

    private fun enforceIdleLock() {
        if (!sessionUnlocked || lockRequestPending) return
        val elapsed = SystemClock.elapsedRealtime() - lastActivityAt
        val remaining = IDLE_LOCK_TIMEOUT_MS - elapsed
        if (remaining > 0L) {
            handler.postDelayed(idleLock, remaining)
            return
        }
        val host = hostRef?.get() as? NativeInnerLockHost
        if (host == null) {
            lockForAppBackground()
            return
        }
        lockRequestPending = true
        host.onInnerLockTimeout()
    }
}
