package com.anwar.mofakira

import android.app.Activity
import android.content.ComponentName
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaService
import java.util.concurrent.Executor

/**
 * Invisible native launcher for the home-screen radio button.
 * It sends a play command to the shared MediaSession and immediately exits;
 * the radio continues in NativeMediaService without opening a radio screen.
 */
class NativeRadioQuickLaunchActivity : Activity() {
    private val mainExecutor = Executor { command -> runOnUiThread(command) }
    private var controller: MediaController? = null
    private var controllerFuture: com.google.common.util.concurrent.ListenableFuture<MediaController>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val station = NativeMediaCatalog.quickRadioStation()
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
                if (!NativeNetworkPolicy.isAllowedAudioMedia(station.url)) {
                    NativeSecurityLedger.recordIncident(
                        this,
                        com.anwar.anwarx.AnwarShadowLedger.Event.NETWORK_EGRESS_REJECTED,
                        com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_NETWORK_EGRESS,
                        com.anwar.anwarx.AnwarShadowLedger.Outcome.REJECTED
                    )
                    Toast.makeText(this, "حُجب مصدر إذاعي غير معتمد.", Toast.LENGTH_LONG).show()
                    finish()
                    return@addListener
                }
                val mediaId = "radio:${station.url}"
                if (!(player.isPlaying && player.currentMediaItem?.mediaId == mediaId)) {
                    val metadata = MediaMetadata.Builder()
                        .setTitle(station.name)
                        .setArtist("إذاعات مفكرة أنوار")
                        .setAlbumTitle("بث مباشر")
                        .build()
                    val item = MediaItem.Builder()
                        .setMediaId(mediaId)
                        .setUri(Uri.parse(station.url))
                        .setMediaMetadata(metadata)
                        .build()
                    player.setMediaItem(item)
                    player.prepare()
                    player.play()
                }
                finish()
            } catch (_: Exception) {
                Toast.makeText(
                    this,
                    "تعذّر تشغيل الإذاعة الآن. تحقق من اتصال الإنترنت.",
                    Toast.LENGTH_LONG
                ).show()
                finish()
            }
        }, mainExecutor)
    }

    override fun onDestroy() {
        controller?.release()
        controller = null
        controllerFuture?.cancel(false)
        controllerFuture = null
        super.onDestroy()
    }
}
