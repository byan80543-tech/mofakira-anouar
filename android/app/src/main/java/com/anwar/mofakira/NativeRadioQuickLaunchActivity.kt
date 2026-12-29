package com.anwar.mofakira

import android.app.Activity
import android.content.ComponentName
import android.os.Bundle
import android.widget.Toast
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.anwar.mofakira.playback.NativeMediaService
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import com.google.common.util.concurrent.ListenableFuture
import java.util.concurrent.Executor

/**
 * Invisible one-tap launcher for the local Anwar radio.
 * Only the bundled Baqarah recording for the selected Moroccan reciter is
 * eligible; no network or user-file fallback is allowed.
 */
class NativeRadioQuickLaunchActivity : Activity() {
    private val directExecutor = Executor { command -> command.run() }
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        connectAndPlay()
    }

    private fun connectAndPlay() {
        val token = SessionToken(this, ComponentName(this, NativeMediaService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        future.addListener({
            val connected = runCatching { future.get() }.getOrElse {
                showUnavailable("تعذّر بدء مشغل إذاعة أنوار.")
                return@addListener
            }
            if (isFinishing || isDestroyed) {
                connected.release()
                return@addListener
            }
            controller = connected
            Thread({
                val target = runCatching {
                    val reciter = OfflineQuranCatalog.load(applicationContext)
                        .firstOrNull { it.id == RECITER_ID }
                    val track = reciter?.tracks?.firstOrNull { it.surahNumber == BAQARAH_SURAH }
                    if (reciter == null || track == null ||
                        !OfflineQuranCatalog.isValidBundledTrack(reciter, track)
                    ) {
                        null
                    } else {
                        val uri = OfflineQuranCatalog.installBundledTrack(
                            applicationContext, reciter, track
                        ) ?: error("Bundled Baqarah audio is unavailable")
                        val item = MediaItem.Builder()
                            .setMediaId("offline-quran:${reciter.id}:${track.id}")
                            .setUri(uri)
                            .setMediaMetadata(
                                MediaMetadata.Builder()
                                    .setTitle("سورة البقرة")
                                    .setArtist(reciter.name)
                                    .setAlbumTitle("إذاعة أنوار المحلية")
                                    .build()
                            )
                            .build()
                        check(OfflineQuranPlaybackPolicy.isAllowedMediaItem(item, applicationContext))
                        item
                    }
                }.getOrNull()

                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    if (target == null) {
                        showUnavailable("تسجيل سورة البقرة لعبد الرحمن بنموسى غير مضمّن محليًا في هذا الإصدار.")
                        return@runOnUiThread
                    }
                    val player = controller
                    if (player == null) {
                        showUnavailable("تعذّر الاتصال بمشغل إذاعة أنوار.")
                        return@runOnUiThread
                    }
                    player.repeatMode = Player.REPEAT_MODE_ONE
                    player.setMediaItem(target)
                    player.prepare()
                    player.play()
                    Toast.makeText(this, "بدأت إذاعة أنوار · سورة البقرة", Toast.LENGTH_SHORT).show()
                    finish()
                }
            }, "Anwar-Baqara-QuickRadio").start()
        }, directExecutor)
    }

    private fun showUnavailable(message: String) {
        if (!isFinishing && !isDestroyed) {
            Toast.makeText(this, message, Toast.LENGTH_LONG).show()
            finish()
        }
    }

    override fun onDestroy() {
        controller?.release()
        controller = null
        controllerFuture?.cancel(false)
        controllerFuture = null
        super.onDestroy()
    }

    private companion object {
        const val RECITER_ID = "abdelrahman-benmoussa"
        const val BAQARAH_SURAH = 2
    }
}
