package com.anwar.mofakira.playback

import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import com.anwar.mofakira.NativeNetworkPolicy
import com.anwar.mofakira.NativeSecurityLedger
import com.anwar.anwarx.AnwarShadowLedger
import java.io.IOException
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import org.json.JSONArray
import org.json.JSONObject

/**
 * Shared native playback engine for Quran recitations, live radio, lessons,
 * and devotional recordings.
 *
 * Playback and MediaSession live in this service rather than an Activity.
 * The current queue and position are persisted locally; a restored queue is
 * prepared for the user but is never started automatically.
 */
class NativeMediaService : MediaSessionService() {
    private var mediaSession: MediaSession? = null
    private var player: ExoPlayer? = null

    private val handler = Handler(Looper.getMainLooper())
    private val persistTicker = object : Runnable {
        override fun run() {
            val current = player
            if (current?.isPlaying == true) {
                persistPlaybackState()
                handler.postDelayed(this, PERSIST_INTERVAL_MS)
            }
        }
    }

    private val playerListener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) {
            handler.removeCallbacks(persistTicker)
            if (isPlaying) handler.postDelayed(persistTicker, PERSIST_INTERVAL_MS)
            else persistPlaybackState()
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            persistPlaybackState()
        }

        override fun onTimelineChanged(timeline: androidx.media3.common.Timeline, reason: Int) {
            persistPlaybackState()
        }

        override fun onPlaybackStateChanged(playbackState: Int) {
            persistPlaybackState()
        }

        override fun onPositionDiscontinuity(
            oldPosition: Player.PositionInfo,
            newPosition: Player.PositionInfo,
            reason: Int
        ) {
            persistPlaybackState()
        }
    }

    override fun onCreate() {
        super.onCreate()

        val approvedSources = DefaultDataSource.Factory(
            this,
            DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(false)
        )
        val guardedSources = DataSource.Factory {
            AllowlistedAudioDataSource(approvedSources.createDataSource()) {
                recordRejectedAudioSource()
            }
        }
        val exoPlayer = ExoPlayer.Builder(this)
            .setMediaSourceFactory(DefaultMediaSourceFactory(guardedSources))
            .build()
        exoPlayer.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
                .build(),
            true
        )
        exoPlayer.setHandleAudioBecomingNoisy(true)
        exoPlayer.repeatMode = Player.REPEAT_MODE_OFF
        restorePlaybackState(exoPlayer)
        exoPlayer.addListener(playerListener)

        player = exoPlayer
        mediaSession = MediaSession.Builder(this, exoPlayer)
            .setId("anwar-native-audio")
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? =
        if (controllerInfo.isTrusted) mediaSession else null

    override fun onTaskRemoved(rootIntent: android.content.Intent?) {
        persistPlaybackState()
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        handler.removeCallbacks(persistTicker)
        persistPlaybackState()
        player?.removeListener(playerListener)
        mediaSession?.release()
        mediaSession = null
        player?.release()
        player = null
        super.onDestroy()
    }

    private fun persistPlaybackState() {
        val current = player ?: return
        val items = JSONArray()
        for (index in 0 until current.mediaItemCount) {
            val item = current.getMediaItemAt(index)
            val uri = item.localConfiguration?.uri?.toString().orEmpty()
            if (!NativeNetworkPolicy.isAllowedAudioMedia(uri)) {
                recordRejectedAudioSource()
                continue
            }
            val metadata = item.mediaMetadata
            items.put(
                JSONObject()
                    .put("id", item.mediaId.take(200))
                    .put("uri", uri.take(2_000))
                    .put("title", metadata.title?.toString().orEmpty().take(160))
                    .put("artist", metadata.artist?.toString().orEmpty().take(160))
                    .put("album", metadata.albumTitle?.toString().orEmpty().take(160))
            )
        }

        val preferences = getSharedPreferences(PREFS, MODE_PRIVATE)
        if (items.length() == 0) {
            preferences.edit()
                .remove(KEY_QUEUE)
                .remove(KEY_INDEX)
                .remove(KEY_POSITION)
                .apply()
            return
        }

        preferences.edit()
            .putString(KEY_QUEUE, items.toString())
            .putInt(KEY_INDEX, current.currentMediaItemIndex.coerceIn(0, items.length() - 1))
            .putLong(KEY_POSITION, current.currentPosition.coerceAtLeast(0L))
            .apply()
    }

    private fun restorePlaybackState(target: ExoPlayer) {
        val preferences = getSharedPreferences(PREFS, MODE_PRIVATE)
        val raw = preferences.getString(KEY_QUEUE, null) ?: return
        val savedItems = runCatching { JSONArray(raw) }.getOrNull() ?: return
        if (savedItems.length() !in 1..MAX_RESTORED_ITEMS) return

        val items = ArrayList<MediaItem>(savedItems.length())
        for (index in 0 until savedItems.length()) {
            val saved = savedItems.optJSONObject(index) ?: continue
            val uriText = saved.optString("uri")
            val uri = runCatching { Uri.parse(uriText) }.getOrNull() ?: continue
            if (!NativeNetworkPolicy.isAllowedAudioMedia(uriText)) {
                recordRejectedAudioSource()
                continue
            }

            val metadata = MediaMetadata.Builder()
                .setTitle(saved.optString("title").take(160))
                .setArtist(saved.optString("artist").take(160))
                .setAlbumTitle(saved.optString("album").take(160))
                .build()
            items.add(
                MediaItem.Builder()
                    .setMediaId(saved.optString("id").take(200))
                    .setUri(uri)
                    .setMediaMetadata(metadata)
                    .build()
            )
        }
        if (items.isEmpty()) return

        val index = preferences.getInt(KEY_INDEX, 0).coerceIn(0, items.lastIndex)
        val position = preferences.getLong(KEY_POSITION, 0L).coerceAtLeast(0L)
        target.setMediaItems(items, index, position)
        // Deliberately do not call prepare() or play(): the user resumes explicitly.
    }

    private fun recordRejectedAudioSource() {
        NativeSecurityLedger.recordIncident(
            applicationContext,
            AnwarShadowLedger.Event.NETWORK_EGRESS_REJECTED,
            AnwarShadowLedger.Component.NATIVE_NETWORK_EGRESS,
            AnwarShadowLedger.Outcome.REJECTED
        )
    }

    /**
     * Validates both the requested source and the resolved URI after the
     * platform HTTP data source finishes opening. The source never receives
     * bytes from a redirect target outside the approved audio host set.
     */
    private inner class AllowlistedAudioDataSource(
        private val delegate: DataSource,
        private val onRejected: () -> Unit
    ) : DataSource by delegate {
        override fun open(dataSpec: DataSpec): Long {
            val initialUri = dataSpec.uri
            val initialScheme = initialUri.scheme.orEmpty().lowercase()
            val initialAllowed = when (initialScheme) {
                "https" -> NativeNetworkPolicy.isAllowedAudioMedia(initialUri.toString())
                "content", "file", "asset", "android.resource" -> true
                else -> false
            }
            if (!initialAllowed) {
                onRejected()
                throw IOException("Blocked unapproved native audio source.")
            }

            val length = delegate.open(dataSpec)
            val resolved = delegate.uri
            if (resolved != null && resolved.scheme.equals("https", ignoreCase = true) &&
                !NativeNetworkPolicy.isAllowedAudioMedia(resolved.toString())
            ) {
                runCatching { delegate.close() }
                onRejected()
                throw IOException("Blocked an unapproved audio redirect target.")
            }
            if (resolved != null &&
                resolved.scheme.orEmpty().lowercase() !in
                    setOf("https", "content", "file", "asset", "android.resource")
            ) {
                runCatching { delegate.close() }
                onRejected()
                throw IOException("Blocked an unsupported native audio scheme.")
            }
            return length
        }
    }

    companion object {
        private const val PREFS = "anwar_native_media"
        private const val KEY_QUEUE = "queue_v1"
        private const val KEY_INDEX = "current_index"
        private const val KEY_POSITION = "position_ms"
        private const val PERSIST_INTERVAL_MS = 15_000L
        private const val MAX_RESTORED_ITEMS = 600
    }
}
