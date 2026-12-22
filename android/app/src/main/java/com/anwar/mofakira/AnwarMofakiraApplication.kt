package com.anwar.mofakira

import android.app.Activity
import android.app.Application
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.WindowManager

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
        // Verify the append-only local integrity ledger once per app process.
        Thread(
            { NativeShadowLedger.verifyOrInitialize(applicationContext) },
            "AnwarShadowLedgerCheck"
        ).apply {
            isDaemon = true
            start()
        }
        registerActivityLifecycleCallbacks(this)
    }

    override fun onActivityStarted(activity: Activity) {
        applyActivityPrivacyBoundary(activity)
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
        applyActivityPrivacyBoundary(activity)
        when (activity) {
            is NativeInnerLockHost -> NativeInnerLockSession.attachHost(activity)
            else -> NativeInnerLockSession.pauseIdleTimer()
        }
    }

    private fun applyActivityPrivacyBoundary(activity: Activity) {
        // Apply after the Activity has entered its started/resumed lifecycle so the
        // attached window and its final decor root both receive the native privacy guard.
        val window = activity.window
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            runCatching { window.setHideOverlayWindows(true) }
        }
        window.decorView.filterTouchesWhenObscured = true
        NativeInteractionShield.install(activity)
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: android.os.Bundle?) = Unit
    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, outState: android.os.Bundle) = Unit
    override fun onActivityDestroyed(activity: Activity) = Unit

    companion object {
        private const val BACKGROUND_CONFIRM_DELAY_MS = 650L
    }
}
