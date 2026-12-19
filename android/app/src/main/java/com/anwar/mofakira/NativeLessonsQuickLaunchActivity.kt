package com.anwar.mofakira

import android.app.Activity
import android.content.ComponentName
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaService
import java.util.concurrent.Executor

/**
 * Invisible one-tap lesson launcher.
 *
 * It queues the selected series in the shared native MediaSession, starts from
 * its first track, and immediately exits. Media playback then continues in the
 * foreground service without keeping a lesson screen open.
 */
class NativeLessonsQuickLaunchActivity : Activity() {
    private val mainExecutor = Executor { command -> runOnUiThread(command) }
    private var controller: MediaController? = null
    private var controllerFuture: com.google.common.util.concurrent.ListenableFuture<MediaController>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val requestedSeriesId = intent.getStringExtra(EXTRA_LESSON_SERIES_ID)
        val series = NativeMediaCatalog.lessonSeries.firstOrNull { it.id == requestedSeriesId }
            ?: NativeMediaCatalog.lessonSeries.firstOrNull()
        if (series == null || series.count !in 1..600) {
            finishWithError("لا توجد سلسلة دروس جاهزة للتشغيل الآن.")
            return
        }

        val items = runCatching {
            (0 until series.count).map { index ->
                val rawUrl = series.urlForIndex(index)
                val uri = Uri.parse(rawUrl)
                require(uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank()) {
                    "Invalid lesson source"
                }
                val metadata = MediaMetadata.Builder()
                    .setTitle(series.trackTitle(index))
                    .setArtist("الشيخ عبد الرزاق البدر")
                    .setAlbumTitle(series.title)
                    .build()
                MediaItem.Builder()
                    .setMediaId("lesson:${series.id}:$index")
                    .setUri(uri)
                    .setMediaMetadata(metadata)
                    .build()
            }
        }.getOrElse {
            finishWithError("تعذّر التحقق من ملفات السلسلة الصوتية.")
            return
        }

        val token = SessionToken(this, ComponentName(this, NativeMediaService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        future.addListener({
            try {
                val player = future.get()
                if (isFinishing || isDestroyed) {
                    player.release()
                    return@addListener
                }
                controller = player

                val currentId = player.currentMediaItem?.mediaId.orEmpty()
                val sameSeries = currentId.startsWith("lesson:${series.id}:")
                if (sameSeries) {
                    // Resume a paused lesson; restart the series cleanly after
                    // its last track has ended; never interrupt active playback.
                    when {
                        player.isPlaying -> Unit
                        player.playbackState == Player.STATE_ENDED -> {
                            player.seekTo(0, 0L)
                            player.prepare()
                            player.play()
                        }
                        else -> player.play()
                    }
                } else {
                    player.setMediaItems(items, 0, 0L)
                    player.prepare()
                    player.play()
                }
                finish()
            } catch (_: Exception) {
                finishWithError("تعذّر تشغيل الدروس الآن. تحقق من اتصال الإنترنت.")
            }
        }, mainExecutor)
    }

    private fun finishWithError(message: String) {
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

    companion object {
        const val EXTRA_LESSON_SERIES_ID = "com.anwar.mofakira.extra.LESSON_SERIES_ID"
    }
}
