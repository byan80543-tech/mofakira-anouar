package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent

/**
 * The installed Android app opens its native Compose home on every build.
 * The established full experience remains an explicit separate destination,
 * while writing, the prosody clock and native services use Android screens.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.rgb(9, 38, 77)
        window.navigationBarColor = Color.rgb(9, 38, 77)
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        setContent {
            AnwarNativeTheme {
                NativeHomeScreen(
                    onOpenNotebook = { open(NativeNotebookActivity::class.java) },
                    onOpenPrayer = { open(NativePrayerActivity::class.java) },
                    onOpenAudio = {
                        startActivity(
                            Intent(this, NativeAudioActivity::class.java)
                                .putExtra(NativeAudioActivity.EXTRA_MODE, NativeAudioActivity.MODE_QURAN)
                        )
                    },
                    onOpenTasbih = { open(NativeTasbihActivity::class.java) },
                    onOpenAdhkar = { open(NativeAdhkarActivity::class.java) },
                    onOpenPdfLibrary = { open(NativePdfLibraryActivity::class.java) },
                    onOpenNativeWriting = { open(NativeWritingActivity::class.java) },
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    onOpenFullExperience = { open(LegacyWebActivity::class.java) }
                )
            }
        }
    }

    private fun open(destination: Class<out Activity>) {
        startActivity(Intent(this, destination))
    }
}
