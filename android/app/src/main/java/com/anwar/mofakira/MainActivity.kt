package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.ImageButton
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent

/**
 * The installed Android app opens one native home. Writing and app services
 * stay on Android screens; the former in-app PWA home is retired.
 */
class MainActivity : ComponentActivity() {
    private var updateManager: AppUpdateManager? = null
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
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    onOpenNativeWriting = { open(NativeWritingActivity::class.java) },
                    onCreateUpdateButton = { updateButton ->
                        updateManager?.destroy()
                        updateManager = AppUpdateManager(this, updateButton).also { it.start() }
                    }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        updateManager?.onResume()
    }

    override fun onDestroy() {
        updateManager?.destroy()
        updateManager = null
        super.onDestroy()
    }

    private fun open(destination: Class<out Activity>) {
        startActivity(Intent(this, destination))
    }
}
