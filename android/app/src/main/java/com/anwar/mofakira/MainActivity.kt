package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/**
 * Launch the canonical web notebook inside the secure, locally packaged WebView.
 * Android-only native services and the previous native notebook remain reachable
 * through the origin-restricted AnwarAndroidBridge.
 */
class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startActivity(Intent(this, LegacyWebActivity::class.java))
        finish()
    }
}
