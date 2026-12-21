package com.anwar.mofakira

import android.app.Activity
import android.app.Application
import android.os.Build
import android.os.Bundle
import android.view.MotionEvent
import android.view.Window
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
            override fun onActivityPaused(activity: Activity) = Unit
            override fun onActivityStopped(activity: Activity) = Unit
            override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
            override fun onActivityDestroyed(activity: Activity) = Unit
        })
    }

    private fun protect(activity: Activity) {
        val window = activity.window
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)

        // Android 10+: reject the whole gesture if any part of the app window
        // is partially obscured. The framework's default filter covers direct
        // pass-through touches, but partial occlusion needs an explicit check.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            window.callback !is PartialOcclusionWindowCallback
        ) {
            window.callback = PartialOcclusionWindowCallback(window.callback)
        }

        // Android 12+: do not allow non-system overlay windows above any app
        // screen, including dialogs and controls on the native surfaces.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            runCatching { window.setHideOverlayWindows(true) }
        }

        // On supported Android versions, the framework drops input delivered
        // while another window obscures the touched view.
        window.decorView.filterTouchesWhenObscured = true
    }

    /**
     * Drops obscured gesture sequences before they reach any view listener.
     * Accessibility actions (ACTION_CLICK) are not touch events, so the
     * NativeInteractionGuard protects the sensitive commands wired to it at execution time.
     */
    private class PartialOcclusionWindowCallback(
        private val delegate: Window.Callback
    ) : Window.Callback by delegate {
        private var droppingGesture = false

        override fun dispatchTouchEvent(event: MotionEvent): Boolean {
            if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                droppingGesture = event.flags and
                    MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED != 0
            } else if (event.flags and MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED != 0) {
                droppingGesture = true
            }

            if (droppingGesture) {
                if (event.actionMasked == MotionEvent.ACTION_UP ||
                    event.actionMasked == MotionEvent.ACTION_CANCEL
                ) {
                    droppingGesture = false
                }
                return true
            }

            return delegate.dispatchTouchEvent(event)
        }
    }

}
