package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.util.UUID
import java.util.concurrent.Executors

/**
 * The installed Android app opens one native home. Writing and app services
 * stay on Android screens; the former in-app PWA home is retired.
 */
class MainActivity : ComponentActivity() {
    private var updateManager: AppUpdateManager? = null
    private var writingCards by mutableStateOf<List<NativeWritingCard>>(emptyList())
    private var writingStorageError by mutableStateOf<String?>(null)
    private var writingCardsLoading by mutableStateOf(true)
    private val writingStoreExecutor = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        updateManager = AppUpdateManager(this).also { it.start() }

        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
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
                    onOpenAnouarX = { open(NativeAnouarXActivity::class.java) },
                    onOpenPrivateVault = { openPrivateVault() },
                    onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) },
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    writingCards = writingCards,
                    writingStorageError = writingStorageError,
                    writingCardsLoading = writingCardsLoading,
                    onOpenWritingWork = { openWritingWork(it) },
                    onMoveWorkToPrivateVault = { openPrivateVault(it) },
                    onOpenNativeWriting = { openPrimaryWriting(openTools = false) },
                    onOpenWritingTools = { openWritingTools() },
                    onLockApp = { lockApp() }
                )
            }
        }
    }


    override fun onResume() {
        super.onResume()
        updateManager?.onResume()
        refreshWritingCards()
    }

    private fun clearWritingCards() {
        writingCards = emptyList()
        writingCardsLoading = false
        writingStorageError = null
    }

    private fun refreshWritingCards() {
        if (isFinishing || isDestroyed) {
            clearWritingCards()
            return
        }
        writingCardsLoading = true
        writingStoreExecutor.execute {
            val result = runCatching {
                NativeWritingLibraryStore.listLockedCards(applicationContext)
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) {
                    clearWritingCards()
                    return@runOnUiThread
                }
                result.onSuccess {
                    writingCards = it
                    writingStorageError = null
                }.onFailure { error ->
                    writingStorageError = error.message ?: "تعذّر التحقق من سجل الأعمال المحفوظة."
                }
                writingCardsLoading = false
            }
        }
    }

    override fun onDestroy() {
        updateManager?.destroy()
        updateManager = null
        writingStoreExecutor.shutdown()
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
        NativeInnerLockSession.lockWritingSpace()
        clearWritingCards()
        refreshWritingCards()
        Toast.makeText(this, "مساحة الكتابة مقفلة؛ بطاقاتها لا تعرض أي نص.", Toast.LENGTH_SHORT).show()
    }

    private fun openPrivateVault(workId: String? = null) {
        startActivity(
            Intent(this, NativePrivateVaultActivity::class.java).apply {
                if (workId != null) putExtra(NativePrivateVaultActivity.EXTRA_MOVE_WORK_ID, workId)
            }
        )
    }

    private fun openWritingTools() {
        val latestWorkId = writingCards.firstOrNull()?.id
        if (latestWorkId != null) {
            openWritingWork(latestWorkId, openTools = true)
        } else {
            openPrimaryWriting(openTools = true)
        }
    }

    private fun openPrimaryWriting(openTools: Boolean) {
        openWritingWork(UUID.randomUUID().toString(), openTools)
    }

    private fun openWritingWork(id: String, openTools: Boolean = false) {
        NativeInnerLockSession.openGate(
            this,
            nextWorkId = id,
            returnToExisting = false,
            finishHost = false
        )
        if (openTools) {
            // The editor opens the selected work first, then opens the tools center.
        }
    }
}
