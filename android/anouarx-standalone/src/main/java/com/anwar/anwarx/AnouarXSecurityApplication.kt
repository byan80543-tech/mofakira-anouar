package com.anwar.anwarx

import android.app.Activity
import android.app.Application
import android.os.Build
import android.os.Bundle
import android.view.WindowManager

/**
 * Applies the AnouarX security boundary to every Activity window.
 * It contains no Memo dependency and keeps the keyboard input shield local.
 */
class AnouarXSecurityApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        Thread(
            { NativeShadowLedger.verifyOrInitialize(applicationContext) },
            "AnouarXShadowLedgerCheck"
        ).apply {
            isDaemon = true
            start()
        }
        registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
            override fun onActivityCreated(activity: Activity, state: Bundle?) = protect(activity)
            override fun onActivityStarted(activity: Activity) = protect(activity)
            override fun onActivityResumed(activity: Activity) = protect(activity)
            override fun onActivityPaused(activity: Activity) = Unit
            override fun onActivityStopped(activity: Activity) = Unit
            override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
            override fun onActivityDestroyed(activity: Activity) = Unit
        })
    }

    private fun protect(activity: Activity) {
        AnwarKeyboardInputShield.install(activity)
        val window = activity.window
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            runCatching { window.setHideOverlayWindows(true) }
        }
        window.decorView.filterTouchesWhenObscured = true
    }
}
