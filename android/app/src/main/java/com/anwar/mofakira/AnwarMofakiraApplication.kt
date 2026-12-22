package com.anwar.mofakira

import android.app.Activity
import android.app.Application
import android.os.Handler
import android.os.Looper

/** Detects when the entire native app, not just one Activity, moves to background. */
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
            is NativeInnerLockHost -> NativeInnerLockSession.attachHost(activity)
            else -> NativeInnerLockSession.pauseIdleTimer()
        }
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: android.os.Bundle?) {
        // Enforce the privacy boundary consistently for every native screen.
        activity.window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        activity.window.decorView.filterTouchesWhenObscured = true
    }
    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, outState: android.os.Bundle) = Unit
    override fun onActivityDestroyed(activity: Activity) = Unit

    companion object {
        private const val BACKGROUND_CONFIRM_DELAY_MS = 650L
    }
}
