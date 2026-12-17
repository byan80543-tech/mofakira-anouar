package com.anwar.mofakira

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.mutableStateOf

/**
 * The prosody clock is an Android screen, not a browser surface.
 *
 * Its dial, station controls, hand animation, reading panels and guide are
 * rendered by Compose/Canvas. The only packaged input is a validated,
 * data-only catalog generated from the canonical prosody meter definitions.
 */
class NativeProsodyClockActivity : ComponentActivity() {
    private val isScreenActive = mutableStateOf(true)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.rgb(11, 17, 16)
        window.navigationBarColor = Color.rgb(11, 17, 16)
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        setContent {
            AnwarNativeTheme {
                NativeProsodyClockScreen(
                    isHostActive = isScreenActive.value &&
                        !intent.getBooleanExtra(EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST, false),
                    onBack = { finish() }
                )
            }
        }
    }

    override fun onStart() {
        super.onStart()
        isScreenActive.value = true
    }

    override fun onStop() {
        isScreenActive.value = false
        super.onStop()
    }

    companion object {
        const val EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST =
            "com.anwar.mofakira.extra.PAUSE_CLOCK_FOR_INSTRUMENTATION"
    }
}
