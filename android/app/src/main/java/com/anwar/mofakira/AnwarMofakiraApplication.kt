package com.anwar.mofakira

import android.app.Activity
import android.app.Application
import android.os.Handler
import android.os.Looper

/**
 * Distinguishes leaving the app from moving between its own native screens.
 * A short grace period avoids false background locks during configuration
 * changes and normal Activity-to-Activity navigation.
 */
class AnwarMofakiraApplication : Application(), Application.ActivityLifecycleCallbacks {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var startedActivityCount = 0

    private val backgroundLockCheck = Runnable {
        if (startedActivityCount == 0) {
            NativeInnerLockSession.lockForAppBackground()
        }
    }

    override fun onCreate() {
        super.onCreate()
        registerActivityLifecycleCallbacks(this)
    }

    override fun onActivityStarted(activity: Activity) {
        startedActivityCount += 1
        mainHandler.removeCallbacks(backgroundLockCheck)
    }

    override fun onActivityStopped(activity: Activity) {
        startedActivityCount = (startedActivityCount - 1).coerceAtLeast(0)
        if (startedActivityCount == 0) {
            mainHandler.postDelayed(backgroundLockCheck, BACKGROUND_CONFIRM_DELAY_MS)
        }
    }

    override fun onActivityResumed(activity: Activity) {
        when (activity) {
            is MainActivity,
            is NativeWritingActivity,
            is NativeInnerLockActivity,
            is NativeNotebookActivity,
            is NativeAppGateActivity -> Unit
            else -> NativeInnerLockSession.pauseIdleTimer()
        }
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: android.os.Bundle?) = Unit
    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, outState: android.os.Bundle) = Unit
    override fun onActivityDestroyed(activity: Activity) = Unit

    companion object {
        private const val BACKGROUND_CONFIRM_DELAY_MS = 650L
    }
}
