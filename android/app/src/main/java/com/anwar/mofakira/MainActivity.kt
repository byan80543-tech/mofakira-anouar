package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent

/**
 * The installed Android app opens one native home. Writing and app services
 * stay on Android screens; the former in-app PWA home is retired.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        setContent {
            AnwarNativeTheme {
                NativeHomeScreen(
                    onOpenNotebook = { open(NativeNotebookActivity::class.java) },
                    onOpenPrayer = { open(NativePrayerActivity::class.java) },
                    onOpenRadio = { openAudio(NativeAudioActivity.MODE_RADIO, autoPlayRadio = true) },
                    onOpenQuran = { openAudio(NativeAudioActivity.MODE_QURAN) },
                    onOpenLessons = { openAudio(NativeAudioActivity.MODE_LESSONS) },
                    onOpenTasbih = { open(NativeTasbihActivity::class.java) },
                    onOpenAdhkar = { open(NativeAdhkarActivity::class.java) },
                    onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) },
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    onOpenNativeWriting = { open(NativeWritingActivity::class.java) },
                    onOpenToolCenter = {
                        startActivity(
                            Intent(this, NativeWritingActivity::class.java)
                                .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, true)
                        )
                    }
                )
            }
        }
    }

    private fun openAudio(mode: String, autoPlayRadio: Boolean = false) {
        startActivity(
            Intent(this, NativeAudioActivity::class.java)
                .putExtra(NativeAudioActivity.EXTRA_MODE, mode)
                .putExtra(NativeAudioActivity.EXTRA_AUTO_PLAY_RADIO, autoPlayRadio)
        )
    }

    private fun open(destination: Class<out Activity>) {
        startActivity(Intent(this, destination))
    }
}
