package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.widget.Toast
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
class MainActivity : ComponentActivity(), NativeInnerLockHost {
    private var updateManager: AppUpdateManager? = null
    private var writingCards by mutableStateOf<List<NativeWritingCard>>(emptyList())
    private var writingStorageError by mutableStateOf<String?>(null)
    private var writingCardsLoading by mutableStateOf(true)
    private var writingSpaceLocked by mutableStateOf(true)
    private val writingStoreExecutor = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Backfill the latest saved writing cards whenever Memo starts, so
        // installing AnouarX later does not require re-editing every work.
        runCatching { AnouarXRecoveryClient.scheduleBackup(applicationContext) }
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
                    onOpenAnouarX = { openAnouarX() },
                    onOpenPrivateVault = { openPrivateVault() },
                    onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) },
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    writingCards = writingCards,
                    writingStorageError = writingStorageError,
                    writingCardsLoading = writingCardsLoading,
                    writingSpaceLocked = writingSpaceLocked,
                    onOpenWritingWork = { openWritingWork(it) },
                    onUnlockWritingSpace = { unlockWritingSpace() },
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
        // Detect a companion installed while Memo remained in the background.
        runCatching { AnouarXRecoveryClient.scheduleBackup(applicationContext) }
        updateManager?.onResume()
        if (!NativeInnerLockSession.isUnlocked()) {
            maskWritingCards()
            return
        }
        writingSpaceLocked = false
        NativeInnerLockSession.attachHost(this)
        refreshWritingCards()
    }

    override fun onUserInteraction() {
        super.onUserInteraction()
        NativeInnerLockSession.recordUserActivity(this)
    }

    override fun onInnerLockTimeout() {
        NativeInnerLockSession.lockWritingSpace()
    }

    override fun onInnerLockBackground() {
        maskWritingCards()
    }

    override fun onInnerLockAuthenticated() {
        writingSpaceLocked = false
        refreshWritingCards()
    }

    private fun maskWritingCards() {
        writingSpaceLocked = true
        writingCards = writingCards.map { card ->
            card.copy(title = "", preview = "", updatedAt = 0L)
        }
        writingCardsLoading = false
        writingStorageError = null
    }

    private fun refreshWritingCards() {
        if (isFinishing || isDestroyed || !NativeInnerLockSession.isUnlocked()) {
            maskWritingCards()
            return
        }
        writingSpaceLocked = false
        writingCardsLoading = true
        writingStoreExecutor.execute {
            val result = runCatching {
                NativeWritingLibraryStore.listWorks(applicationContext)
            }
            runOnUiThread {
                if (isFinishing || isDestroyed || !NativeInnerLockSession.isUnlocked()) {
                    maskWritingCards()
                    return@runOnUiThread
                }
                result.onSuccess {
                    writingCards = it
                    writingSpaceLocked = false
                    writingStorageError = null
                }.onFailure { error ->
                    writingStorageError = error.message ?: "تعذّر التحقق من سجل الأعمال المحفوظة."
                }
                writingCardsLoading = false
            }
        }
    }

    override fun onDestroy() {
        NativeInnerLockSession.detachHost(this)
        updateManager?.destroy()
        updateManager = null
        writingStoreExecutor.shutdown()
        super.onDestroy()
    }

    private fun openAnouarX() {
        val launchIntent = packageManager.getLaunchIntentForPackage("com.anwar.anouarx")
        if (launchIntent != null) {
            val matchingSigner = packageManager.checkSignatures(
                packageName,
                "com.anwar.anouarx"
            ) == android.content.pm.PackageManager.SIGNATURE_MATCH
            if (matchingSigner) {
                runCatching { startActivity(launchIntent) }
                    .onSuccess { return }
            } else {
                Toast.makeText(
                    this,
                    "نسخة AnouarX المثبتة لا تحمل توقيع مفكرة أنوار؛ افتح المكتبة المدمجة أو ثبّت النسخة المطابقة.",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
        open(NativeAnouarXActivity::class.java)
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
        maskWritingCards()
    }

    private fun unlockWritingSpace() {
        if (NativeInnerLockSession.isUnlocked()) {
            writingSpaceLocked = false
            refreshWritingCards()
            return
        }
        NativeInnerLockSession.openGate(
            this,
            returnToExisting = true,
            finishHost = false
        )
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
        if (!NativeInnerLockSession.isUnlocked()) {
            writingSpaceLocked = true
            if (writingCards.none { it.id == id }) {
                writingCards = writingCards + NativeWritingCard(
                    id = id,
                    title = "",
                    preview = "",
                    updatedAt = 0L,
                    kind = NativeWritingKind.FREE
                )
            }
            NativeInnerLockSession.openGate(
                this,
                nextWorkId = id,
                returnToExisting = false,
                finishHost = false
            )
            return
        }
        startActivity(
            Intent(this, NativeWritingActivity::class.java)
                .putExtra(NativeWritingActivity.EXTRA_WORK_ID, id)
                .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openTools)
        )
    }
}
