package com.anwar.mofakira

import android.app.Activity
import android.app.Application
import android.os.Build
import android.os.Bundle
import android.view.WindowManager

/**
 * Applies the native security boundary to every Activity window, including
 * screens that are added later. The policy does not inspect user input or
 * record document contents; it prevents capture and obscured-window taps.
 */
class NativeSecurityApplication : Application() {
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

        registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
            override fun onActivityCreated(activity: Activity, state: Bundle?) = protect(activity)
            override fun onActivityStarted(activity: Activity) = protect(activity)
            override fun onActivityResumed(activity: Activity) = protect(activity)
            override fun onActivityPaused(activity: Activity) = NativeOpticalPrivacyOverlay.stop(activity)
            override fun onActivityStopped(activity: Activity) = Unit
            override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
            override fun onActivityDestroyed(activity: Activity) = NativeOpticalPrivacyOverlay.detach(activity)
        })
    }

    private fun protect(activity: Activity) {
        AnwarKeyboardInputShield.install(activity)
        val window = activity.window
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)

        // Android 12+: do not allow non-system overlay windows above any app
        // screen, including dialogs and controls on the native surfaces.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            runCatching { window.setHideOverlayWindows(true) }
        }

        // On supported Android versions, the framework drops input delivered
        // while another window obscures the touched view.
        window.decorView.filterTouchesWhenObscured = true

        // Add the moving, non-interactive ownership watermark to every native
        // Activity window. It is stopped while the Activity is not visible.
        NativeOpticalPrivacyOverlay.attach(activity)

        // Watch native short-tap bursts without interfering with the dedicated tasbih rhythm guard.
        NativeInteractionShield.install(activity)
    }
}
