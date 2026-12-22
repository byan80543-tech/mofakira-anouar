package com.anwar.mofakira.playback

import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import com.anwar.mofakira.NativeNetworkPolicy
import com.anwar.mofakira.AnwarEncryptedStore
import com.anwar.mofakira.NativeSecurityLedger
import com.anwar.mofakira.NativeShadowLedger
import com.anwar.mofakira.NativeShadowSignal
import com.anwar.anwarx.AnwarShadowLedger
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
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
@UnstableApi
class NativeMediaService : MediaSessionService() {
    private var mediaSession: MediaSession? = null
    private var player: ExoPlayer? = null
    private val persistenceExecutor = Executors.newSingleThreadExecutor()
    @Volatile private var storageWriteDisabled = false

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

        val egressCheckedClient = OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .connectTimeout(8, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .addInterceptor { chain ->
                var request = chain.request()
                for (hop in 0..MAX_MEDIA_REDIRECTS) {
                    if (!NativeNetworkPolicy.isAllowedAudioMedia(request.url.toString())) {
                        recordRejectedAudioSource()
                        throw IOException("Blocked unapproved native audio destination.")
                    }
                    val response = chain.proceed(request)
                    if (!response.isRedirect) return@addInterceptor response
                    val location = response.header("Location")
                    val target = location?.let { request.url.resolve(it) }
                    response.close()
                    if (target == null || hop >= MAX_MEDIA_REDIRECTS ||
                        !NativeNetworkPolicy.isAllowedAudioMedia(target.toString())
                    ) {
                        recordRejectedAudioSource()
                        throw IOException("Blocked unapproved native audio redirect.")
                    }
                    request = request.newBuilder().url(target).build()
                }
                throw IOException("Native audio redirect limit exceeded.")
            }
            .build()
        val mediaHttpSources = OkHttpDataSource.Factory(egressCheckedClient)
            .setUserAgent("Mofakirat-AnwarAndroid/0.10.6")
        val guardedSources = DefaultDataSource.Factory(this, mediaHttpSources)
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
            .setCallback(object : MediaSession.Callback {
                override fun onAddMediaItems(
                    mediaSession: MediaSession,
                    controller: MediaSession.ControllerInfo,
                    mediaItems: MutableList<MediaItem>
                ): ListenableFuture<MutableList<MediaItem>> {
                    // The service boundary validates every controller request;
                    // a trusted MediaSession client cannot inject an arbitrary URL.
                    val allApproved = mediaItems.all { item ->
                        val uri = item.localConfiguration?.uri?.toString().orEmpty()
                        NativeNetworkPolicy.isAllowedAudioMedia(uri)
                    }
                    if (!allApproved) recordRejectedAudioSource()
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
        if (storageWriteDisabled) return
        val current = player ?: return
        val items = JSONArray()
        var rejectedItem = false
        for (index in 0 until current.mediaItemCount) {
            val item = current.getMediaItemAt(index)
            val uri = item.localConfiguration?.uri?.toString().orEmpty()
            if (!NativeNetworkPolicy.isAllowedAudioMedia(uri)) {
                recordRejectedAudioSource()
                rejectedItem = true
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
        // Never replace a prior verified queue with a partial queue if one
        // currently playing item fails the native egress allowlist.
        if (rejectedItem) return

        val snapshot = if (items.length() == 0) null else JSONObject()
            .put("queue", items)
            .put("index", current.currentMediaItemIndex.coerceIn(0, items.length() - 1))
            .put("position", current.currentPosition.coerceAtLeast(0L))
            .toString()

        persistenceExecutor.execute {
            if (storageWriteDisabled) return@execute
            runCatching {
                val existing = AnwarEncryptedStore.read(applicationContext, STORAGE_NAMESPACE)
                // A damaged or unsupported prior envelope is never treated as
                // an empty queue and is never overwritten by the next callback.
                if (existing != null) normalizeQueueSnapshot(existing)
                if (snapshot == null) {
                    if (existing != null) AnwarEncryptedStore.remove(applicationContext, STORAGE_NAMESPACE)
                } else {
                    val verifiedSnapshot = normalizeQueueSnapshot(snapshot)
                    AnwarEncryptedStore.write(
                        applicationContext,
                        STORAGE_NAMESPACE,
                        verifiedSnapshot.toString()
                    )
                }
            }.onFailure { error ->
                disableMediaStateWrites(error, "Unable to verify encrypted media session state")
            }
        }
    }

    private fun restorePlaybackState(target: ExoPlayer) {
        val raw = try {
            AnwarEncryptedStore.readPreferencesJson(
                applicationContext,
                STORAGE_NAMESPACE,
                LEGACY_PREFS
            )
        } catch (error: Exception) {
            disableMediaStateWrites(error, "Encrypted media session state could not be read")
            return
        } ?: return

        val normalized = try {
            normalizeQueueSnapshot(raw)
        } catch (error: Exception) {
            disableMediaStateWrites(error, "Encrypted media session queue failed validation")
            return
        }

        // This also migrates the previous queue_v1/current_index/position_ms
        // preference shape after readPreferencesJson has encrypted and verified it.
        if (runCatching { JSONObject(raw).optJSONArray("queue") == null }.getOrDefault(true)) {
            try {
                AnwarEncryptedStore.write(
                    applicationContext,
                    STORAGE_NAMESPACE,
                    normalized.toString()
                )
            } catch (error: Exception) {
                disableMediaStateWrites(error, "Unable to normalize encrypted legacy media state")
                return
            }
        }

        val savedItems = normalized.getJSONArray("queue")
        val items = ArrayList<MediaItem>(savedItems.length())
        for (index in 0 until savedItems.length()) {
            val saved = savedItems.getJSONObject(index)
            val uriText = saved.getString("uri")
            val uri = Uri.parse(uriText)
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

        val index = normalized.optInt("index", 0).coerceIn(0, items.lastIndex)
        val position = normalized.optLong("position", 0L).coerceAtLeast(0L)
        target.setMediaItems(items, index, position)
        // Deliberately do not call prepare() or play(): the user resumes explicitly.
    }

    /**
     * Validates both the current encrypted object and the former plaintext
     * preference payload before any restore, normalization or replacement.
     */
    private fun normalizeQueueSnapshot(raw: String): JSONObject {
        require(raw.toByteArray(Charsets.UTF_8).size <= MAX_SNAPSHOT_BYTES) {
            "Encrypted media session snapshot is too large."
        }
        val source = JSONObject(raw)
        val queue = source.optJSONArray("queue") ?: run {
            val legacyQueue = source.optString(KEY_QUEUE)
            require(legacyQueue.isNotBlank()) { "Media queue is missing." }
            JSONArray(legacyQueue)
        }
        require(queue.length() in 1..MAX_RESTORED_ITEMS) {
            "Media queue length is outside the supported range."
        }

        val validatedItems = JSONArray()
        for (index in 0 until queue.length()) {
            val saved = queue.optJSONObject(index)
                ?: throw IllegalArgumentException("Media queue contains an invalid entry.")
            val uriText = saved.optString("uri").trim()
            require(uriText.length in 9..2_000 &&
                NativeNetworkPolicy.isAllowedAudioMedia(uriText)
            ) { "Media queue contains an unapproved destination." }
            val id = saved.optString("id").take(200)
            val title = saved.optString("title").take(160)
            val artist = saved.optString("artist").take(160)
            val album = saved.optString("album").take(160)
            validatedItems.put(
                JSONObject()
                    .put("id", id)
                    .put("uri", uriText)
                    .put("title", title)
                    .put("artist", artist)
                    .put("album", album)
            )
        }

        val index = source.optInt("index", source.optInt(KEY_INDEX, 0))
            .coerceIn(0, validatedItems.length() - 1)
        val position = source.optLong("position", source.optLong(KEY_POSITION, 0L))
            .coerceAtLeast(0L)
        return JSONObject()
            .put("queue", validatedItems)
            .put("index", index)
            .put("position", position)
    }

    private fun disableMediaStateWrites(error: Throwable, message: String) {
        storageWriteDisabled = true
        runCatching {
            NativeShadowLedger.record(
                applicationContext,
                NativeShadowSignal.VAULT_INTEGRITY_REJECTED
            )
        }
        android.util.Log.e(TAG, message, error)
    }

    private fun recordRejectedAudioSource() {
        NativeSecurityLedger.recordIncident(
            applicationContext,
            AnwarShadowLedger.Event.NETWORK_EGRESS_REJECTED,
            AnwarShadowLedger.Component.NATIVE_NETWORK_EGRESS,
            AnwarShadowLedger.Outcome.REJECTED
        )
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
        private const val MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024
        private const val MAX_MEDIA_REDIRECTS = 4
    }
}
