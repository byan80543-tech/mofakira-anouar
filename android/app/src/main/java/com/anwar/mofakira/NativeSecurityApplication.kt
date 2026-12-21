package com.anwar.mofakira

import android.app.Activity
import android.app.Application
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.WindowManager

/**
 * Applies the native security boundary to every Activity window and coordinates
 * the writing-space lock when the complete application moves to the background.
 */
class NativeSecurityApplication : Application(), Application.ActivityLifecycleCallbacks {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var startedActivityCount = 0

    private val backgroundLockCheck = Runnable {
        if (startedActivityCount == 0) {
            NativeInnerLockSession.lockForAppBackground()
        }
    }

    override fun onCreate() {
        super.onCreate()

        // Verify once per process, not only when the launcher Activity opens.
        Thread(
            { NativeShadowLedger.verifyOrInitialize(applicationContext) },
            "AnwarShadowLedgerCheck"
        ).apply {
            isDaemon = true
            start()
        }

        registerActivityLifecycleCallbacks(this)
    }

    override fun onActivityCreated(activity: Activity, state: Bundle?) = protect(activity)

    override fun onActivityStarted(activity: Activity) {
        startedActivityCount += 1
        mainHandler.removeCallbacks(backgroundLockCheck)
        protect(activity)
    }

    override fun onActivityResumed(activity: Activity) {
        protect(activity)
        when (activity) {
            is NativeInnerLockHost -> NativeInnerLockSession.attachHost(activity)
            else -> NativeInnerLockSession.pauseIdleTimer()
        }
    }

    override fun onActivityStopped(activity: Activity) {
        startedActivityCount = (startedActivityCount - 1).coerceAtLeast(0)
        if (startedActivityCount == 0) {
            mainHandler.postDelayed(backgroundLockCheck, BACKGROUND_CONFIRM_DELAY_MS)
        }
    }

    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
    override fun onActivityDestroyed(activity: Activity) = Unit

    private fun protect(activity: Activity) {
        val window = activity.window
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)

        // Android 12+: do not allow non-system overlay windows above app screens.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            runCatching { window.setHideOverlayWindows(true) }
        }

        // Drop input delivered while another window obscures the touched view.
        window.decorView.filterTouchesWhenObscured = true
    }

    private companion object {
        const val BACKGROUND_CONFIRM_DELAY_MS = 650L
    }
}
