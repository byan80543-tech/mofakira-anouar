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
    private var updateManager: AppUpdateManager? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        updateManager = AppUpdateManager(this).also { it.start() }

        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        setContent {
            AnwarNativeTheme {
                NativeHomeScreen(
                    onOpenNotebook = { openSavedWorks() },
                    onOpenPrayer = { open(NativePrayerActivity::class.java) },
                    onOpenAudio = { openAudio(NativeAudioActivity.MODE_QURAN) },
                    onOpenRadio = { open(NativeRadioQuickLaunchActivity::class.java) },
                    onOpenLessons = { openAudio(NativeAudioActivity.MODE_LESSONS) },
                    onOpenUpdates = { updateManager?.showUpdateDialog() },
                    showUpdateOption = updateManager?.isSupported == true,
                    onOpenTasbih = { open(NativeTasbihActivity::class.java) },
                    onOpenAdhkar = { open(NativeAdhkarActivity::class.java) },
                    onOpenArchive = { open(NativeAnouarXActivity::class.java) },
                    onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) },
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    onOpenNativeWriting = { openPrimaryWriting(openTools = false) },
                    onOpenWritingTools = { openWritingTools() }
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

    private fun openAudio(mode: String) {
        startActivity(
            Intent(this, NativeAudioActivity::class.java)
                .putExtra(NativeAudioActivity.EXTRA_MODE, mode)
        )
    }

    private fun openSavedWorks() {
        open(NativeNotebookActivity::class.java)
    }

    private fun openWritingTools() {
        openPrimaryWriting(openTools = true)
    }

    private fun openPrimaryWriting(openTools: Boolean) {
        startActivity(
            Intent(this, NativeNotebookActivity::class.java)
                .putExtra(NativeNotebookActivity.EXTRA_OPEN_WRITING_AFTER_AUTH, true)
                .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openTools)
        )
    }
}
