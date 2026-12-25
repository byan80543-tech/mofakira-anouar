package com.anwar.mofakira

import android.content.ComponentName
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.anwar.mofakira.playback.NativeMediaService
import com.google.common.util.concurrent.ListenableFuture
import java.util.Locale
import java.util.concurrent.Executor

/**
 * Offline Quran library. Every track is packaged in the Android APK and is
 * addressed only through Media3's asset:// data source. This screen does not
 * fetch a catalogue, open a web page, or request an internet connection.
 */
class NativeQuranActivity : ComponentActivity() {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val directExecutor = Executor { command -> command.run() }

    private var tracks by mutableStateOf<List<NativeQuranTrack>>(emptyList())
    private var activeTrackId by mutableStateOf<String?>(null)
    private var isPlaying by mutableStateOf(false)
    private var durationMs by mutableStateOf(0L)
    private var positionMs by mutableStateOf(0L)
    private var statusMessage by mutableStateOf("تُجهّز المكتبة المحلية…")
    private var controller: MediaController? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null

    private val playerListener = object : Player.Listener {
        override fun onIsPlayingChanged(playing: Boolean) = syncPlayerState()

        override fun onPlaybackStateChanged(playbackState: Int) {
            syncPlayerState()
            if (playbackState == Player.STATE_ENDED) statusMessage = "انتهت التلاوة المحفوظة."
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            activeTrackId = mediaItem?.mediaId?.removePrefix(MEDIA_ID_PREFIX)
            syncPlayerState()
        }

        override fun onPlayerError(error: PlaybackException) {
            statusMessage = "تعذّر تشغيل المقطع المحلي. تحقق من سلامة ملفات التلاوة."
            syncPlayerState()
        }
    }

    private val progressTicker = object : Runnable {
        override fun run() {
            syncPlayerState()
            mainHandler.postDelayed(this, 500L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        tracks = runCatching { NativeQuranCatalog.load(this) }
            .onFailure {
                android.util.Log.e(TAG, "Bundled Quran catalogue could not be read", it)
                statusMessage = "تعذّر قراءة مكتبة القرآن المضمّنة في هذه الحزمة."
            }
            .getOrDefault(emptyList())

        setContent {
            AnwarNativeTheme {
                QuranLibraryScreen(
                    tracks = tracks,
                    activeTrack = tracks.firstOrNull { it.id == activeTrackId },
                    isPlaying = isPlaying,
                    positionMs = positionMs,
                    durationMs = durationMs,
                    statusMessage = statusMessage,
                    onBack = { finish() },
                    onPlayTrack = { track, singleOnly -> playTrack(track, singleOnly) },
                    onTogglePlayback = { togglePlayback() },
                    onPrevious = { controller?.seekToPreviousMediaItem() },
                    onNext = { controller?.seekToNextMediaItem() },
                    onSeek = { fraction ->
                        val player = controller
                        if (player != null && durationMs > 0L && durationMs != C.TIME_UNSET) {
                            player.seekTo((durationMs * fraction).toLong().coerceIn(0L, durationMs))
                        }
                    }
                )
            }
        }
        connectPlaybackService()
    }

    override fun onResume() {
        super.onResume()
        mainHandler.removeCallbacks(progressTicker)
        mainHandler.post(progressTicker)
        syncPlayerState()
    }

    override fun onPause() {
        mainHandler.removeCallbacks(progressTicker)
        super.onPause()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(progressTicker)
        controller?.removeListener(playerListener)
        controller?.release()
        controller = null
        controllerFuture?.cancel(false)
        controllerFuture = null
        super.onDestroy()
    }

    private fun connectPlaybackService() {
        val token = SessionToken(this, ComponentName(this, NativeMediaService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        future.addListener({
            try {
                val connected = future.get()
                if (isFinishing || isDestroyed) {
                    connected.release()
                    return@addListener
                }
                controller = connected
                connected.addListener(playerListener)
                statusMessage = if (tracks.isEmpty()) {
                    "لا توجد ملفات تلاوة محلية في هذه الحزمة."
                } else {
                    "جميع المقاطع داخل التطبيق؛ لا يحتاج هذا القسم إلى Wi‑Fi."
                }
                syncPlayerState()
            } catch (error: Exception) {
                android.util.Log.e(TAG, "Native Quran playback service connection failed", error)
                statusMessage = "تعذّر تجهيز مشغل القرآن المحلي."
            }
        }, directExecutor)
    }

    private fun playTrack(track: NativeQuranTrack, singleOnly: Boolean) {
        val player = controller ?: run {
            statusMessage = "المشغل الأصلي ما زال يتهيأ. أعد المحاولة."
            return
        }
        val readerTracks = tracks.filter { it.reciterId == track.reciterId }.sortedBy { it.surahNumber }
        val startIndex = readerTracks.indexOfFirst { it.id == track.id }
        if (startIndex < 0) {
            statusMessage = "لم يُعثر على المقطع المحلي المطلوب."
            return
        }
        val queue = if (singleOnly) listOf(track) else readerTracks.drop(startIndex)
        val items = queue.map { selected ->
            MediaItem.Builder()
                .setMediaId(MEDIA_ID_PREFIX + selected.id)
                .setUri(Uri.parse(NativeQuranCatalog.assetUri(selected)))
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle("سورة " + selected.surahName)
                        .setArtist(selected.reciterLabel)
                        .setAlbumTitle("القرآن الكريم — مكتبة مفكرة أنوار المحلية")
                        .build()
                )
                .build()
        }
        player.setMediaItems(items, 0, 0L)
        player.prepare()
        player.play()
        activeTrackId = track.id
        statusMessage = if (singleOnly) {
            "تشغيل سورة " + track.surahName + " بصوت " + track.reciterLabel + "."
        } else {
            "تلاوة متتابعة للمقاطع المحلية بصوت " + track.reciterLabel + "."
        }
        syncPlayerState()
    }

    private fun togglePlayback() {
        val player = controller ?: return
        when {
            player.isPlaying -> player.pause()
            player.mediaItemCount > 0 -> {
                if (player.playbackState == Player.STATE_IDLE) player.prepare()
                player.play()
            }
            else -> statusMessage = "اختر مقطعاً محفوظاً داخل التطبيق."
        }
        syncPlayerState()
    }

    private fun syncPlayerState() {
        val player = controller ?: return
        activeTrackId = player.currentMediaItem?.mediaId?.removePrefix(MEDIA_ID_PREFIX)
        isPlaying = player.isPlaying
        positionMs = player.currentPosition.coerceAtLeast(0L)
        durationMs = player.duration.takeIf { it > 0L && it != C.TIME_UNSET } ?: 0L
    }

    companion object {
        private const val TAG = "AnwarLocalQuran"
        private const val MEDIA_ID_PREFIX = "quran:"
    }
}

@Composable
private fun QuranLibraryScreen(
    tracks: List<NativeQuranTrack>,
    activeTrack: NativeQuranTrack?,
    isPlaying: Boolean,
    positionMs: Long,
    durationMs: Long,
    statusMessage: String,
    onBack: () -> Unit,
    onPlayTrack: (NativeQuranTrack, Boolean) -> Unit,
    onTogglePlayback: () -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onSeek: (Float) -> Unit
) {
    var query by rememberSaveable { mutableStateOf("") }
    var selectedReader by rememberSaveable { mutableStateOf(ALL_READERS) }
    var singleOnly by rememberSaveable { mutableStateOf(false) }
    val readers = tracks.distinctBy { it.reciterId }
    val visibleTracks = tracks.filter { track ->
        (selectedReader == ALL_READERS || selectedReader == track.reciterId) &&
            (query.isBlank() ||
                track.surahName.contains(query.trim(), ignoreCase = true) ||
                track.reciterLabel.contains(query.trim(), ignoreCase = true))
    }

    Column(modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Row(
            modifier = Modifier.fillMaxWidth().background(AnwarPalette.PrimaryDark).padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("القرآن الكريم", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                Text("مكتبة التلاوات المحلية", color = Color.White.copy(alpha = 0.82f), fontSize = 12.sp)
            }
            TextButton(onClick = onBack) {
                Text("رجوع", color = Color.White, fontWeight = FontWeight.SemiBold)
            }
        }

        Column(modifier = Modifier.weight(1f).padding(horizontal = 15.dp, vertical = 12.dp)) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = AnwarPalette.PrimaryContainer,
                shape = RoundedCornerShape(15.dp)
            ) {
                Column(modifier = Modifier.padding(13.dp)) {
                    Text("يعمل دون اتصال", color = AnwarPalette.PrimaryDark, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Text(
                        "المقاطع الصوتية محفوظة داخل حزمة التطبيق، ولا يعتمد تشغيلها على البث أو اتصال Wi‑Fi.",
                        color = AnwarPalette.Ink,
                        fontSize = 12.sp,
                        lineHeight = 19.sp
                    )
                }
            }
            Spacer(Modifier.height(12.dp))

            BasicTextField(
                value = query,
                onValueChange = { query = it },
                singleLine = true,
                textStyle = MaterialTheme.typography.bodyMedium.copy(
                    color = MaterialTheme.colorScheme.onSurface,
                    textAlign = TextAlign.End
                ),
                modifier = Modifier.fillMaxWidth().background(Color.White, RoundedCornerShape(13.dp)).padding(horizontal = 14.dp, vertical = 13.dp),
                decorationBox = { innerTextField ->
                    Box {
                        if (query.isEmpty()) Text("ابحث عن السورة أو القارئ…", color = AnwarPalette.Muted, fontSize = 13.sp)
                        innerTextField()
                    }
                }
            )
            Spacer(Modifier.height(8.dp))

            LazyRow(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                item {
                    FilterChip(
                        selected = selectedReader == ALL_READERS,
                        onClick = { selectedReader = ALL_READERS },
                        label = { Text("الكل") }
                    )
                }
                items(readers) { reader ->
                    FilterChip(
                        selected = selectedReader == reader.reciterId,
                        onClick = { selectedReader = reader.reciterId },
                        label = { Text(reader.reciterShortName) }
                    )
                }
            }
            Spacer(Modifier.height(5.dp))

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = !singleOnly,
                    onClick = { singleOnly = false },
                    label = { Text("تلاوة متتابعة") }
                )
                FilterChip(
                    selected = singleOnly,
                    onClick = { singleOnly = true },
                    label = { Text("سورة واحدة") }
                )
            }
            Spacer(Modifier.height(6.dp))

            if (visibleTracks.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("لا توجد مقاطع مطابقة في المكتبة المحلية.", color = AnwarPalette.Muted, textAlign = TextAlign.Center)
                }
            } else {
                LazyColumn(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    items(visibleTracks, key = { it.id }) { track ->
                        QuranTrackCard(
                            track = track,
                            active = activeTrack?.id == track.id,
                            isPlaying = isPlaying && activeTrack?.id == track.id,
                            positionMs = if (activeTrack?.id == track.id) positionMs else 0L,
                            durationMs = if (activeTrack?.id == track.id) durationMs else 0L,
                            onPlay = { onPlayTrack(track, singleOnly) },
                            onSeek = onSeek
                        )
                    }
                }
            }
        }

        QuranPlayerPanel(
            activeTrack = activeTrack,
            isPlaying = isPlaying,
            positionMs = positionMs,
            durationMs = durationMs,
            statusMessage = statusMessage,
            onTogglePlayback = onTogglePlayback,
            onPrevious = onPrevious,
            onNext = onNext,
            onSeek = onSeek
        )
    }
}

@Composable
private fun QuranTrackCard(
    track: NativeQuranTrack,
    active: Boolean,
    isPlaying: Boolean,
    positionMs: Long,
    durationMs: Long,
    onPlay: () -> Unit,
    onSeek: (Float) -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(15.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (active) AnwarPalette.PrimaryContainer else MaterialTheme.colorScheme.surface
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("سورة " + track.surahName, color = AnwarPalette.Ink, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Text(track.reciterLabel, color = AnwarPalette.Primary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
                Button(
                    onClick = onPlay,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (active && isPlaying) AnwarPalette.Secondary else AnwarPalette.Primary
                    ),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(if (active && isPlaying) "يُشغّل" else "استمع")
                }
            }

            Spacer(Modifier.height(6.dp))
            if (active && durationMs > 0L) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(track.reciterShortName, color = AnwarPalette.PrimaryDark, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    Spacer(Modifier.weight(1f))
                    Text(formatQuranTime(positionMs) + " / " + formatQuranTime(durationMs), color = AnwarPalette.Muted, fontSize = 10.sp)
                }
                Slider(
                    value = (positionMs.toFloat() / durationMs.toFloat()).coerceIn(0f, 1f),
                    onValueChange = onSeek,
                    modifier = Modifier.fillMaxWidth()
                )
            } else {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(track.reciterShortName, color = AnwarPalette.Muted, fontSize = 11.sp)
                    Spacer(Modifier.weight(1f))
                    Text("محفوظ داخل التطبيق", color = AnwarPalette.Muted, fontSize = 10.sp)
                }
                LinearProgressIndicator(
                    progress = { 0f },
                    modifier = Modifier.fillMaxWidth(),
                    color = AnwarPalette.Tertiary,
                    trackColor = AnwarPalette.Border
                )
            }
        }
    }
}

@Composable
private fun QuranPlayerPanel(
    activeTrack: NativeQuranTrack?,
    isPlaying: Boolean,
    positionMs: Long,
    durationMs: Long,
    statusMessage: String,
    onTogglePlayback: () -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onSeek: (Float) -> Unit
) {
    Surface(modifier = Modifier.fillMaxWidth(), color = MaterialTheme.colorScheme.surface, shadowElevation = 7.dp) {
        Column(modifier = Modifier.padding(horizontal = 15.dp, vertical = 10.dp)) {
            Text(
                activeTrack?.let { "سورة " + it.surahName } ?: "لم يبدأ التشغيل بعد",
                color = AnwarPalette.Ink,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                activeTrack?.reciterLabel ?: "اختر قارئاً ومقطعاً من القائمة",
                color = AnwarPalette.Primary,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold
            )
            if (activeTrack != null && durationMs > 0L) {
                Slider(
                    value = (positionMs.toFloat() / durationMs.toFloat()).coerceIn(0f, 1f),
                    onValueChange = onSeek,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(formatQuranTime(positionMs), color = AnwarPalette.Muted, fontSize = 10.sp)
                    Text(formatQuranTime(durationMs), color = AnwarPalette.Muted, fontSize = 10.sp)
                }
            } else {
                Text(statusMessage, color = AnwarPalette.Muted, fontSize = 11.sp, lineHeight = 16.sp)
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = onPrevious) { Text("السابق") }
                Button(
                    onClick = onTogglePlayback,
                    enabled = activeTrack != null,
                    colors = ButtonDefaults.buttonColors(containerColor = AnwarPalette.Primary)
                ) {
                    Text(if (isPlaying) "إيقاف مؤقت" else "تشغيل")
                }
                TextButton(onClick = onNext) { Text("التالي") }
            }
            if (activeTrack != null && statusMessage.isNotBlank()) {
                Text(statusMessage, color = AnwarPalette.Muted, fontSize = 10.sp, maxLines = 1)
            }
        }
    }
}

private fun formatQuranTime(milliseconds: Long): String {
    val seconds = milliseconds.coerceAtLeast(0L) / 1_000L
    val hours = seconds / 3_600L
    val minutes = (seconds % 3_600L) / 60L
    val remainder = seconds % 60L
    return if (hours > 0L) {
        String.format(Locale.US, "%d:%02d:%02d", hours, minutes, remainder)
    } else {
        String.format(Locale.US, "%02d:%02d", minutes, remainder)
    }
}

private const val ALL_READERS = "all"
