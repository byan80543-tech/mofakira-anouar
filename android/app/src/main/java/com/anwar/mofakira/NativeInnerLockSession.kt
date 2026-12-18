package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import java.lang.ref.WeakReference

/** A host is a native screen that can display private notebook content. */
interface NativeInnerLockHost {
    fun onInnerLockTimeout()
    fun onInnerLockBackground()
    fun onInnerLockAuthenticated()
}

/**
 * Process-local session for the in-app passphrase gate.
 *
 * Mirrors the web vault policy: five minutes without trusted interaction and
 * immediate locking after the whole app leaves the foreground. Moving between
 * this app's own Activities does not itself count as leaving the app.
 */
internal object NativeInnerLockSession {
    const val IDLE_LOCK_TIMEOUT_MS = 5L * 60L * 1000L

    private val handler = Handler(Looper.getMainLooper())
    private var sessionUnlocked = false
    private var lockRequestPending = false
    private var gateInProgress = false
    private var lastActivityAt = 0L
    private var hostRef: WeakReference<NativeInnerLockHost>? = null
    private var gateReturnHost: WeakReference<NativeInnerLockHost>? = null

    private val idleLock = Runnable { enforceIdleLock() }

    fun isUnlocked(): Boolean = sessionUnlocked
    fun isGateInProgress(): Boolean = gateInProgress
    fun isLockRequestPending(): Boolean = lockRequestPending

    fun attachHost(activity: Activity) {
        val host = activity as? NativeInnerLockHost ?: return
        if (!sessionUnlocked || gateInProgress) return
        hostRef = WeakReference(host)
        if (!lockRequestPending) {
            if (lastActivityAt <= 0L) lastActivityAt = SystemClock.elapsedRealtime()
            if (SystemClock.elapsedRealtime() - lastActivityAt >= IDLE_LOCK_TIMEOUT_MS) {
                enforceIdleLock()
            } else {
                armIdleTimer()
            }
        }
    }

    fun detachHost(activity: Activity) {
        if (hostRef?.get() === activity) {
            hostRef = null
            handler.removeCallbacks(idleLock)
        }
    }

    fun recordUserActivity(activity: Activity) {
        if (!sessionUnlocked || gateInProgress) return
        val host = activity as? NativeInnerLockHost ?: return
        lockRequestPending = false
        hostRef = WeakReference(host)
        lastActivityAt = SystemClock.elapsedRealtime()
        armIdleTimer()
    }

    /** Stop foreground idle counting while an in-app service screen is shown. */
    fun pauseIdleTimer() {
        if (!sessionUnlocked) return
        // Treat entering a separate service screen as a fresh foreground
        // checkpoint, but keep counting elapsed time while that screen is open.
        // When the private home/editor returns, an overdue session locks at once.
        lastActivityAt = SystemClock.elapsedRealtime()
        handler.removeCallbacks(idleLock)
    }

    /** Called after the last app Activity has stopped, not on internal navigation. */
    fun lockForAppBackground() {
        if (!sessionUnlocked) return
        val previousHost = hostRef?.get()
        sessionUnlocked = false
        lockRequestPending = false
        hostRef = null
        handler.removeCallbacks(idleLock)
        previousHost?.onInnerLockBackground()
    }

    fun cancelIdleLockRequest(activity: Activity) {
        if (!sessionUnlocked) return
        lockRequestPending = false
        val host = activity as? NativeInnerLockHost
        if (host != null) hostRef = WeakReference(host)
        lastActivityAt = SystemClock.elapsedRealtime()
        armIdleTimer()
    }

    /** Lock only the writing space when the editor is closed by the user or timeout. */
    fun lockWritingSpace() {
        sessionUnlocked = false
        lockRequestPending = false
        gateInProgress = false
        hostRef = null
        gateReturnHost = null
        handler.removeCallbacks(idleLock)
    }

    fun completeAuthentication() {
        val returningHost = gateReturnHost?.get()
        gateReturnHost = null
        sessionUnlocked = true
        lockRequestPending = false
        gateInProgress = false
        hostRef = null
        lastActivityAt = SystemClock.elapsedRealtime()
        handler.removeCallbacks(idleLock)
        returningHost?.onInnerLockAuthenticated()
    }

    fun closeGateWithoutAuthentication() {
        if (!sessionUnlocked) {
            gateInProgress = false
            gateReturnHost = null
        }
    }

    /** The existing Activity stays underneath the gate and is restored after authentication. */
    fun openGate(
        activity: Activity,
        nextWorkId: String? = null,
        returnToExisting: Boolean = true,
        finishHost: Boolean = false,
        openToolCenter: Boolean = false
    ) {
        if (gateInProgress) {
            if (finishHost) activity.finish()
            return
        }
        val returnHost = if (returnToExisting) activity as? NativeInnerLockHost else null
        sessionUnlocked = false
        lockRequestPending = false
        hostRef = null
        handler.removeCallbacks(idleLock)
        gateReturnHost = returnHost?.let { WeakReference(it) }
        gateInProgress = true

        val intent = Intent(activity, NativeInnerLockActivity::class.java).apply {
            putExtra(NativeInnerLockActivity.EXTRA_RETURN_TO_EXISTING, returnToExisting)
            putExtra(NativeInnerLockActivity.EXTRA_OPEN_TOOL_CENTER, openToolCenter)
            if (!nextWorkId.isNullOrBlank()) {
                putExtra(NativeInnerLockActivity.EXTRA_NEXT_WORK_ID, nextWorkId)
            }
        }
        activity.startActivity(intent)
        if (finishHost) activity.finish()
    }

    private fun armIdleTimer() {
        handler.removeCallbacks(idleLock)
        if (!sessionUnlocked || hostRef?.get() == null || lockRequestPending || gateInProgress) return
        val remaining = IDLE_LOCK_TIMEOUT_MS -
            (SystemClock.elapsedRealtime() - lastActivityAt)
        handler.postDelayed(idleLock, remaining.coerceAtLeast(1L))
    }

    private fun enforceIdleLock() {
        if (!sessionUnlocked || lockRequestPending || gateInProgress) return
        val elapsed = SystemClock.elapsedRealtime() - lastActivityAt
        val remaining = IDLE_LOCK_TIMEOUT_MS - elapsed
        if (remaining > 0L) {
            handler.postDelayed(idleLock, remaining)
            return
        }
        val host = hostRef?.get()
        if (host == null) {
            lockForAppBackground()
            return
        }
        lockRequestPending = true
        host.onInnerLockTimeout()
    }
}
