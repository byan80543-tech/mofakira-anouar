package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.anwar.mofakira.AnwarEncryptedStore
import com.anwar.mofakira.NativeShadowLedger
import com.anwar.mofakira.NativeShadowSignal
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.Executors
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/**
 * Shared native playback engine for locally bundled Quran recitations and
 * other explicitly approved local devotional recordings.
 *
 * Playback and MediaSession live in this service rather than an Activity.
 * The current queue and position are persisted locally; a restored queue is
 * prepared for the user but is never started automatically.
 */
@OptIn(UnstableApi::class)
class NativeMediaService : MediaSessionService() {
    private var mediaSession: MediaSession? = null
    private var player: ExoPlayer? = null
    private val persistenceExecutor = Executors.newSingleThreadExecutor()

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

        val mediaDataSourceFactory = LocalOnlyMediaDataSourceFactory(this)
        val mediaSourceFactory = DefaultMediaSourceFactory(mediaDataSourceFactory)
        val exoPlayer = ExoPlayer.Builder(this)
            .setMediaSourceFactory(mediaSourceFactory)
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
            .setCallback(object : MediaSession.Callback {
                override fun onAddMediaItems(
                    mediaSession: MediaSession,
                    controller: MediaSession.ControllerInfo,
                    mediaItems: MutableList<MediaItem>
                ): ListenableFuture<MutableList<MediaItem>> {
                    // Validate at the service boundary as well as in the UI.
                    // A trusted controller cannot use the MediaSession as a
                    // route to play a network or non-catalogued media URL.
                    val allApproved = mediaItems.all { item ->
                        OfflineQuranPlaybackPolicy.isAllowedMediaItem(item, this@NativeMediaService)
                    }
                    return Futures.immediateFuture(
                        if (allApproved) mediaItems else mutableListOf()
                    )
                }
            })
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
        persistenceExecutor.shutdown()
        super.onDestroy()
    }

    private fun persistPlaybackState() {
        val current = player ?: return
        val items = JSONArray()
        for (index in 0 until current.mediaItemCount) {
            val item = current.getMediaItemAt(index)
            val uri = item.localConfiguration?.uri?.toString().orEmpty()
            if (!OfflineQuranPlaybackPolicy.isAllowedMediaItem(item, this)) continue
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

        val snapshot = if (items.length() == 0) null else JSONObject()
            .put("queue", items)
            .put("index", current.currentMediaItemIndex.coerceIn(0, items.length() - 1))
            .put("position", current.currentPosition.coerceAtLeast(0L))
            .toString()

        persistenceExecutor.execute {
            runCatching {
                val existing = AnwarEncryptedStore.read(this, STORAGE_NAMESPACE)
                if (snapshot == null) {
                    if (existing != null) AnwarEncryptedStore.remove(this, STORAGE_NAMESPACE)
                } else {
                    // Preserve a damaged prior snapshot rather than replacing
                    // it with a freshly serialized queue.
                    AnwarEncryptedStore.write(this, STORAGE_NAMESPACE, snapshot)
                }
            }.onFailure {
                NativeShadowLedger.record(this, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
                android.util.Log.e(TAG, "Unable to persist encrypted media session state", it)
            }
        }
    }

    private fun restorePlaybackState(target: ExoPlayer) {
        val raw = try {
            AnwarEncryptedStore.readPreferencesJson(this, STORAGE_NAMESPACE, LEGACY_PREFS)
        } catch (error: Exception) {
            NativeShadowLedger.record(this, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            android.util.Log.e(TAG, "Encrypted media session state could not be read", error)
            return
        } ?: return
        var snapshot = runCatching { JSONObject(raw) }.getOrNull() ?: return
        // Convert the former plain-preference keys only after the legacy values
        // have been encrypted by readPreferencesJson().
        if (snapshot.optJSONArray("queue") == null && !snapshot.optString(KEY_QUEUE).isNullOrBlank()) {
            val migrated = runCatching { JSONArray(snapshot.getString(KEY_QUEUE)) }.getOrNull() ?: return
            snapshot = JSONObject()
                .put("queue", migrated)
                .put("index", snapshot.optInt(KEY_INDEX, 0))
                .put("position", snapshot.optLong(KEY_POSITION, 0L))
            runCatching {
                AnwarEncryptedStore.read(this, STORAGE_NAMESPACE)
                AnwarEncryptedStore.write(this, STORAGE_NAMESPACE, snapshot.toString())
            }.onFailure {
                NativeShadowLedger.record(this, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
                android.util.Log.e(TAG, "Unable to normalize the encrypted legacy media state", it)
                return
            }
        }
        val savedItems = snapshot.optJSONArray("queue") ?: return
        if (savedItems.length() !in 1..MAX_RESTORED_ITEMS) return

        val items = ArrayList<MediaItem>(savedItems.length())
        for (index in 0 until savedItems.length()) {
            val saved = savedItems.optJSONObject(index) ?: continue
            val uriText = saved.optString("uri")
            val uri = runCatching { Uri.parse(uriText) }.getOrNull() ?: continue
            val metadata = MediaMetadata.Builder()
                .setTitle(saved.optString("title").take(160))
                .setArtist(saved.optString("artist").take(160))
                .setAlbumTitle(saved.optString("album").take(160))
                .build()
            val restoredItem = MediaItem.Builder()
                .setMediaId(saved.optString("id").take(200))
                .setUri(uri)
                .setMediaMetadata(metadata)
                .build()
            if (!OfflineQuranPlaybackPolicy.isAllowedMediaItem(restoredItem, this)) continue
            items.add(restoredItem)
        }
        if (items.isEmpty()) return

        val index = snapshot.optInt("index", 0).coerceIn(0, items.lastIndex)
        val position = snapshot.optLong("position", 0L).coerceAtLeast(0L)
        target.setMediaItems(items, index, position)
        // Deliberately do not call prepare() or play(): the user resumes explicitly.
    }

    companion object {
        private const val TAG = "AnwarNativeMedia"
        private const val LEGACY_PREFS = "anwar_native_media"
        private const val STORAGE_NAMESPACE = "native-media-session-v1"
        // Former plaintext preference keys are retained only for verified migration.
        private const val KEY_QUEUE = "queue_v1"
        private const val KEY_INDEX = "current_index"
        private const val KEY_POSITION = "position_ms"
        private const val PERSIST_INTERVAL_MS = 15_000L
        private const val MAX_RESTORED_ITEMS = 600
    }
}


/**
 * Defence in depth for Media3: even if a URL is injected through another
 * controller path, the data-source boundary refuses everything except
 * verified app-private Quran audio files. There is no HTTP source here.
 */
@OptIn(UnstableApi::class)
private class LocalOnlyMediaDataSourceFactory(
    context: Context
) : DataSource.Factory {
    private val appContext = context.applicationContext
    private val delegateFactory = DefaultDataSource.Factory(appContext)

    override fun createDataSource(): DataSource {
        val delegate = delegateFactory.createDataSource()
        return object : DataSource by delegate {
            override fun open(dataSpec: DataSpec): Long {
                if (!OfflineQuranPlaybackPolicy.isAllowed(
                        dataSpec.uri.toString(),
                        appContext
                    )
                ) {
                    throw IOException("Network or non-catalogued media source rejected")
                }
                return delegate.open(dataSpec)
            }
        }
    }
}
