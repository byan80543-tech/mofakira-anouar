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
                    onOpenPrayer = { open(NativePrayerActivity::class.java) },
                    onOpenAudio = { openAudio(NativeAudioActivity.MODE_QURAN) },
                    onOpenRadio = { open(NativeRadioQuickLaunchActivity::class.java) },
                    onOpenLessons = { openAudio(NativeAudioActivity.MODE_LESSONS) },
                    onOpenUpdates = { updateManager?.showUpdateDialog() },
                    showUpdateOption = updateManager?.isSupported == true,
                    onOpenTasbih = { open(NativeTasbihActivity::class.java) },
                    onOpenAdhkar = { open(NativeAdhkarActivity::class.java) },
                    onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) },
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    onOpenNativeWriting = { openPrimaryWriting(openTools = false, createNewNote = true) },
                    onOpenNotebook = { openPrimaryWriting(openTools = false) },
                    onOpenWritingTools = { openWritingTools() },
                    onOpenPersonalKnowledge = { openWorkspace(NativePersonalWorkspaceActivity.PAGE_KNOWLEDGE) },
                    onOpenPersonalBackup = { openWorkspace(NativePersonalWorkspaceActivity.PAGE_BACKUP) },
                    onOpenPersonalSync = { openWorkspace(NativePersonalWorkspaceActivity.PAGE_SYNC) },
                    onOpenPersonalAutomation = { openWorkspace(NativePersonalWorkspaceActivity.PAGE_AUTOMATION) },
                    onOpenPersonalPublishing = { openWorkspace(NativePersonalWorkspaceActivity.PAGE_PUBLISHING) },
                    onLockApp = { lockApp() }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        updateManager?.onResume()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        updateManager?.onWindowFocusChanged(hasFocus)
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

    private fun lockApp() {
        startActivity(
            Intent(this, NativeNotebookActivity::class.java)
                .putExtra(NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME, true)
        )
        finish()
    }

    private fun openWritingTools() {
        openPrimaryWriting(openTools = true)
    }

    private fun openWorkspace(page: String) {
        startActivity(
            Intent(this, NativePersonalWorkspaceActivity::class.java)
                .putExtra(NativePersonalWorkspaceActivity.EXTRA_PAGE, page)
        )
    }

    /**
     * All writing entry points pass through the Android device-credential gate.
     * The normal writing destination is the encrypted multi-document notebook,
     * whose saved works are rendered as independent cards. The advanced native
     * editor remains available from the tools shortcut, but is never launched
     * directly from the unprotected home.
     */
    private fun openPrimaryWriting(openTools: Boolean, createNewNote: Boolean = false) {
        val destination = Intent(this, NativeNotebookActivity::class.java)
        if (createNewNote) {
            destination.putExtra(NativeNotebookActivity.EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, true)
        }
        if (openTools) {
            destination
                .putExtra(NativeNotebookActivity.EXTRA_OPEN_WRITING_AFTER_AUTH, true)
                .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, true)
        }
        startActivity(destination)
    }
}
