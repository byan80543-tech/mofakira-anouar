package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/**
 * The app has one launcher gate. The existing protected Android credential
 * screen accepts the system pattern, PIN, or password and then opens the
 * restored native home directly. This activity never renders a second home.
 */
class NativeAppGateActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) {
            // The Android device credential is the outer app gate.
            // Protected writing and document screens use the separate inner pattern.
            NativeInnerLockSession.lockForAppBackground()
            startActivity(
                Intent(this, NativeNotebookActivity::class.java)
                    .putExtra(NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME, true)
            )
        }
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }
}
