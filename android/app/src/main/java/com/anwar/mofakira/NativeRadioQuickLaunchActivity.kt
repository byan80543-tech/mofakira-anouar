package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/**
 * Native home-screen launcher for Anouar's offline Quran radio.
 * It opens the local radio surface; no station URL, network probe, or
 * remote playback command is created here.
 */
class NativeRadioQuickLaunchActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startActivity(
            Intent(this, NativeAudioActivity::class.java)
                .putExtra(NativeAudioActivity.EXTRA_MODE, NativeAudioActivity.MODE_RADIO)
        )
        finish()
    }
}
