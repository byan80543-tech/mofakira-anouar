package com.anwar.mofakira

import android.app.Activity
import android.content.ComponentName
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaService
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import com.anwar.mofakira.playback.RecordingRightsStatus
import com.google.common.util.concurrent.ListenableFuture
import java.util.Locale
import java.util.concurrent.Executor

/**
 * Unified native audio library:
 * Quran recitations, offline Quran radio, lessons and selected devotional recordings.
 * The playback engine lives in NativeMediaService and is not tied to this screen.
 */
class NativeAudioActivity : Activity() {
    private val inAppKeyboard by lazy { AnwarInAppKeyboard(this) }
    private val cairoHeadingTypeface: Typeface by lazy(LazyThreadSafetyMode.NONE) {
        runCatching {
            val fontFile = java.io.File(cacheDir, "anwar-cairo-variable.ttf")
            if (!fontFile.isFile || fontFile.length() == 0L) {
                val encoded = assets.open("fonts/cairo-variable.ttf.b64")
                    .bufferedReader(Charsets.US_ASCII).use { it.readText() }
                val fontBytes = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT)
                fontFile.writeBytes(fontBytes)
            }
            Typeface.createFromFile(fontFile)
        }.getOrElse { Typeface.create("sans-serif", Typeface.BOLD) }
    }
    private val navy = AnwarAndroidPalette.PrimaryDark
    private val blue = AnwarAndroidPalette.Primary
    private val green = AnwarAndroidPalette.Secondary
    private val gold = AnwarAndroidPalette.Tertiary
    private val cream = AnwarAndroidPalette.Background
    private val ink = AnwarAndroidPalette.OnSurface
    private val muted = AnwarAndroidPalette.Muted
    private val handler = Handler(Looper.getMainLooper())
    private val directExecutor = Executor { it.run() }

    private lateinit var contentArea: LinearLayout
    private lateinit var statusText: TextView
    private lateinit var nowPlayingText: TextView
    private lateinit var playPauseButton: NativeAudioPlayButton
    private lateinit var seekBar: SeekBar
    private lateinit var timeText: TextView
    private lateinit var volumeSeekBar: SeekBar
    private lateinit var volumePercentText: TextView
    private lateinit var tabButtons: Map<String, TextView>
    private val audioGridCardViews = mutableListOf<Pair<String, TextView>>()
    private var selectedOfflineReciterId: String? = null

    private var mode = MODE_QURAN
    private var controller: MediaController? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var isSeeking = false
    private var isAdjustingVolume = false
    private val playerListener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) = syncPlayerUi()

        override fun onPlaybackStateChanged(playbackState: Int) {
            syncPlayerUi()
            if (playbackState == Player.STATE_ENDED) {
                statusText.text = "انتهت قائمة التشغيل."
            }
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            val title = mediaItem?.mediaMetadata?.title?.toString().orEmpty()
            if (title.isNotBlank()) statusText.text = "يُشغّل الآن: $title"
            syncPlayerUi()
        }

        override fun onPlayerError(error: PlaybackException) {
            statusText.text = "تعذّر تشغيل التسجيل المحلي. تحقق من سلامة الملف الصوتي."
            Toast.makeText(this@NativeAudioActivity, "تعذّر تشغيل الملف الصوتي", Toast.LENGTH_LONG).show()
            syncPlayerUi()
        }
    }

    private val progressTicker = object : Runnable {
        override fun run() {
            updateProgress()
            handler.postDelayed(this, 1_000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        mode = normalizeMode(intent.getStringExtra(EXTRA_MODE))
        window.statusBarColor = navy
        window.navigationBarColor = cream
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        setContentView(buildScreen())
        connectPlaybackService()
        renderMode()
        loadCatalogForMode(mode)
    }

    override fun onResume() {
        super.onResume()
        handler.removeCallbacks(progressTicker)
        handler.post(progressTicker)
        syncPlayerUi()
    }

    override fun onPause() {
        handler.removeCallbacks(progressTicker)
        super.onPause()
    }

    override fun onDestroy() {
        handler.removeCallbacks(progressTicker)
        controller?.removeListener(playerListener)
        controller?.release()
        controller = null
        controllerFuture?.cancel(false)
        controllerFuture = null
        inAppKeyboard.dispose()
        super.onDestroy()
    }

    private fun buildScreen(): View {
        val outer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(cream)
        }
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            clipToPadding = false
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(15), dp(14), dp(15), dp(16))
        }
        scroll.addView(root)

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        header.addView(actionButton("رجوع", Color.WHITE, navy) { finish() },
            LinearLayout.LayoutParams(dp(76), dp(48)))
        val title = text("المكتبة الصوتية", 20f, navy, true).apply {
            typeface = Typeface.create(cairoHeadingTypeface, Typeface.BOLD)
        }
        header.addView(title, LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginEnd = dp(10) })
        root.addView(header)

        val tabs = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
        }
        val tabMap = linkedMapOf<String, TextView>()
        listOf(
            MODE_QURAN to "القرآن",
            MODE_RADIO to "إذاعة أنوار",
            MODE_LESSONS to "الدروس",
            MODE_IBTIHALAT to "الابتهالات"
        ).forEach { (key, label) ->
            val button = actionButton(label, Color.WHITE, navy) { switchMode(key) }
            tabs.addView(button, LinearLayout.LayoutParams(0, dp(48), 1f).apply {
                marginStart = dp(3)
                marginEnd = dp(3)
            })
            tabMap[key] = button
        }
        tabButtons = tabMap
        root.addView(tabs)
        contentArea = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(0, dp(7), 0, dp(12))
        }
        root.addView(contentArea)

        statusText = text("جارٍ تجهيز المشغل…", 11f, muted, top = 6, bottom = 4)
        root.addView(statusText)
        outer.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        outer.addView(buildPlayerPanel())
        return outer
    }

    private fun buildPlayerPanel(): View {
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(7), dp(12), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadii = floatArrayOf(
                    dp(16).toFloat(), dp(16).toFloat(), dp(16).toFloat(), dp(16).toFloat(),
                    0f, 0f, 0f, 0f
                )
                setStroke(dp(1), AnwarAndroidPalette.Outline)
            }
        }
        val playbackHeader = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        nowPlayingText = text("لا يوجد تشغيل نشط", 12f, navy, true)
        playbackHeader.addView(nowPlayingText, LinearLayout.LayoutParams(0, dp(26), 1f))
        timeText = text("--:-- / --:--", 10f, muted)
        playbackHeader.addView(timeText, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, dp(26)
        ))
        panel.addView(playbackHeader)

        seekBar = SeekBar(this).apply {
            max = 1_000
            progress = 0
            contentDescription = "موضع التشغيل"
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(bar: SeekBar?, progress: Int, fromUser: Boolean) = Unit
                override fun onStartTrackingTouch(bar: SeekBar?) { isSeeking = true }
                override fun onStopTrackingTouch(bar: SeekBar?) {
                    isSeeking = false
                    val player = controller ?: return
                    val duration = player.duration
                    if (duration > 0L && duration != C.TIME_UNSET) {
                        player.seekTo((duration * ((bar?.progress ?: 0) / 1_000.0)).toLong())
                    }
                }
            })
        }
        panel.addView(seekBar, LinearLayout.LayoutParams(-1, dp(34)))

        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        playPauseButton = NativeAudioPlayButton(
            context = this,
            itemLabel = "المشغل الرئيسي",
            viewSizeDp = 44
        ) { togglePlayback() }
        controls.addView(playPauseButton, LinearLayout.LayoutParams(dp(44), dp(44)))

        val volumeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        volumeRow.addView(text("الصوت", 10f, muted, true),
            LinearLayout.LayoutParams(dp(40), dp(44)))
        volumeSeekBar = SeekBar(this).apply {
            max = 100
            progress = 100
            contentDescription = "مستوى صوت المشغل"
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(bar: SeekBar?, progress: Int, fromUser: Boolean) {
                    val safePercent = progress.coerceIn(0, 100)
                    volumePercentText.text = "$safePercent٪"
                    if (fromUser) controller?.volume = safePercent / 100f
                }
                override fun onStartTrackingTouch(bar: SeekBar?) {
                    isAdjustingVolume = true
                }
                override fun onStopTrackingTouch(bar: SeekBar?) {
                    isAdjustingVolume = false
                    updateVolumeUi()
                }
            })
        }
        volumeRow.addView(volumeSeekBar, LinearLayout.LayoutParams(0, dp(44), 1f))
        volumePercentText = text("100٪", 10f, muted, true)
        volumeRow.addView(volumePercentText, LinearLayout.LayoutParams(dp(40), dp(44)))
        controls.addView(volumeRow, LinearLayout.LayoutParams(0, dp(44), 1f).apply {
            marginStart = dp(8)
        })
        panel.addView(controls)
        return panel
    }

    private fun switchMode(next: String) {
        mode = normalizeMode(next)
        renderMode()
        loadCatalogForMode(mode)
    }

    private fun renderMode() {
        audioGridCardViews.clear()
        contentArea.removeAllViews()
        tabButtons.forEach { (key, button) ->
            val selected = key == mode
            button.background = rounded(if (selected) navy else Color.WHITE, 11,
                if (selected) gold else AnwarAndroidPalette.Outline)
            button.setTextColor(if (selected) Color.WHITE else navy)
        }
        when (mode) {
            MODE_QURAN -> renderQuran()
            MODE_RADIO -> renderRadio()
            MODE_LESSONS -> renderLessons()
            MODE_IBTIHALAT -> renderIbtihalat()
        }
    }

    /** Native Quran library: readers and surahs are presented as Android card grids. */
    private fun renderQuran() {
        contentArea.addView(sectionTitle("القرآن الكريم"))
        renderOfflineQuranLibrary()
    }

    /** Only bundled recordings with verified redistribution rights are shown. */
    private fun renderOfflineQuranLibrary() {
        val reciters = runCatching { OfflineQuranCatalog.load(this) }.getOrElse {
            statusText.text = "تعذّر فتح المكتبة المحلية."
            return
        }
        val playableReciters = reciters.mapNotNull { reciter ->
            val approved = reciter.tracks.filter {
                reciter.rightsStatus == RecordingRightsStatus.APPROVED &&
                    it.license.isNotBlank() &&
                    it.rightsEvidence.isNotBlank() &&
                    reciter.rightsEvidence.isNotBlank()
            }
            if (approved.isEmpty()) null else reciter to approved
        }
        if (playableReciters.isEmpty()) {
            contentArea.addView(text(
                "ستظهر التلاوات هنا عند تضمين التسجيلات المعتمدة داخل حزمة المفكرة.",
                12f, muted, top = 10, bottom = 10
            ))
            return
        }

        val selectedId = selectedOfflineReciterId
        if (selectedId == null) {
            contentArea.addView(sectionTitle("المحفوظ محلياً داخل التطبيق"))
            addAudioCardGrid(
                items = playableReciters,
                label = { it.first.name },
                key = { "offline-reciter:${it.first.id}" }
            ) { selected ->
                selectedOfflineReciterId = selected.first.id
                renderMode()
            }
            return
        }

        val selected = playableReciters.firstOrNull { it.first.id == selectedId }
        if (selected == null) {
            selectedOfflineReciterId = null
            renderOfflineQuranLibrary()
            return
        }

        val reciter = selected.first
        val tracks = selected.second
        addAudioSelectionHeader(reciter.name) {
            selectedOfflineReciterId = null
            renderMode()
        }
        addAudioCardGrid(
            items = tracks,
            label = { track ->
                NativeMediaCatalog.surahNames.getOrNull(track.surahNumber - 1)
                    ?: "السورة ${track.surahNumber}"
            },
            key = { track -> "offline-quran:${reciter.id}:${track.id}" }
        ) { track ->
            playApprovedOfflineTrack(reciter, track)
        }
    }

    private fun playApprovedOfflineTrack(
        reciter: com.anwar.mofakira.playback.OfflineQuranReciter,
        track: com.anwar.mofakira.playback.OfflineQuranTrack
    ) {
        statusText.text = "جارٍ تجهيز التلاوة…"
        Thread({
            val uri = OfflineQuranCatalog.installApprovedTrack(this, reciter, track)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                if (uri == null) {
                    statusText.text = "تعذّر التحقق من الملف الصوتي المحلي."
                } else {
                    val player = controller
                    if (player == null) {
                        notConnected()
                    } else {
                        val surahName = NativeMediaCatalog.surahNames.getOrNull(track.surahNumber - 1)
                            ?: "السورة ${track.surahNumber}"
                        val item = mediaItem(
                            id = "offline-quran:${reciter.id}:${track.id}",
                            url = uri.toString(),
                            title = "سورة $surahName",
                            artist = reciter.name,
                            album = "القرآن الكريم"
                        )
                        player.repeatMode = Player.REPEAT_MODE_OFF
                        startPlaylist(player, listOf(item), 0, "${reciter.name} · $surahName")
                    }
                }
            }
        }, "Anwar-Offline-Quran-Asset").start()
    }

    /**
     * Local radio starts with whatever individually verified Moroccan
     * surahs are available. The queue may combine several reciters.
     */
    private fun renderRadio() {
        contentArea.addView(sectionTitle("إذاعة أنوار المحلية للقرآن الكريم"))
        contentArea.addView(text(
            "يُتلى آناء الليل وأطراف النهار",
            15f, navy, true, top = 2, bottom = 5
        ))
        contentArea.addView(text(
            "تلاوات مغربية محفوظة داخل المفكرة، تعمل دون إنترنت.",
            12f, muted, top = 2, bottom = 8
        ))
        val reciters = runCatching { OfflineQuranCatalog.load(this) }
            .getOrElse {
                statusText.text = "تعذّر فتح فهرس الإذاعة المحلية."
                return
            }
        val broadcast = OfflineQuranCatalog.approvedBroadcastTracks(reciters)
        if (broadcast.isEmpty()) {
            contentArea.addView(text(
                "ستبدأ الإذاعة فور توفر أول تلاوة محلية، ثم تتسع السور المتاحة تدريجيًا.",
                12f, muted, top = 8, bottom = 8
            ))
            statusText.text = "إذاعة أنوار المحلية في انتظار أول تلاوة."
            return
        }

        val covered = broadcast.map { it.track.surahNumber }.toSet()
        contentArea.addView(sectionTitle("التلاوات المتاحة"))
        contentArea.addView(text(
            "المتوفر الآن: ${broadcast.size} من 114 سورة، من ${broadcast.map { it.reciter.id }.distinct().size} قراء مغاربة. ستُضاف بقية السور تدريجيًا.",
            12f, muted, top = 2, bottom = 8
        ))
        contentArea.addView(
            actionButton(
                "ابدأ إذاعة أنوار · ${broadcast.size} سورة",
                blue,
                Color.WHITE
            ) { playAvailableQuranBroadcast(broadcast) },
            marginTop(dp(5))
        )
        addAudioCardGrid(
            items = broadcast,
            label = { entry ->
                val name = NativeMediaCatalog.surahNames
                    .getOrNull(entry.track.surahNumber - 1) ?: "السورة ${entry.track.surahNumber}"
                "سورة $name\n${entry.reciter.name}"
            },
            key = { entry -> "offline-quran:${entry.reciter.id}:${entry.track.id}" }
        ) { entry ->
            playApprovedOfflineTrack(entry.reciter, entry.track)
        }
        val missing = (1..114).filterNot(covered::contains)
        if (missing.isNotEmpty()) {
            contentArea.addView(text(
                "السور التي لم تُضمّن بعد: ${missing.size} سورة.",
                11f, muted, top = 8, bottom = 2
            ))
        }
    }

    private fun playAvailableQuranBroadcast(
        entries: List<com.anwar.mofakira.playback.OfflineQuranBroadcastEntry>
    ) {
        if (entries.isEmpty() || entries.any { entry ->
                !OfflineQuranCatalog.isApprovedTrack(entry.reciter, entry.track)
            }
        ) {
            statusText.text = "رُفض تشغيل قائمة لا تجتاز التحقق من التسجيلات."
            return
        }
        statusText.text = "جارٍ التحقق من التلاوات المحلية وتجهيز الإذاعة…"
        val appContext = applicationContext
        Thread({
            val items = ArrayList<MediaItem>(entries.size)
            var failed = false
            entries.forEach { entry ->
                if (failed) return@forEach
                val uri = OfflineQuranCatalog.installApprovedTrack(
                    appContext, entry.reciter, entry.track
                )
                if (uri == null) {
                    failed = true
                } else {
                    val surahName = NativeMediaCatalog.surahNames
                        .getOrNull(entry.track.surahNumber - 1)
                        ?: "السورة ${entry.track.surahNumber}"
                    items += mediaItem(
                        id = "offline-quran:${entry.reciter.id}:${entry.track.id}",
                        url = uri.toString(),
                        title = "سورة $surahName",
                        artist = entry.reciter.name,
                        album = "إذاعة أنوار المحلية · ${entry.reciter.narration}"
                    )
                }
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                val player = controller
                when {
                    failed || items.size != entries.size ->
                        statusText.text = "توقف تجهيز الإذاعة: تعذّر التحقق من أحد التسجيلات."
                    player == null -> notConnected()
                    else -> {
                        player.repeatMode = Player.REPEAT_MODE_ALL
                        startPlaylist(
                            player,
                            items,
                            0,
                            "إذاعة أنوار المحلية · ${entries.size} سورة"
                        )
                    }
                }
            }
        }, "Anwar-Local-Quran-Radio").start()
    }

    private fun renderLessons() {
        contentArea.addView(sectionTitle("الدروس والمحاضرات"))
        contentArea.addView(text(
            "ستظهر الدروس عند تضمين تسجيلاتها المعتمدة داخل حزمة المفكرة.",
            12f, muted, top = 8, bottom = 8
        ))
    }

    private fun renderIbtihalat() {
        contentArea.addView(sectionTitle("الابتهالات"))
        val localLibraryNotice = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(12), dp(12), dp(12))
            background = rounded(Color.WHITE, 13, AnwarAndroidPalette.Outline)
        }
        localLibraryNotice.addView(
            NativeAudioArtwork.badge(
                this,
                widthDp = 36,
                heightDp = 38,
                radiusDp = 9,
                borderColor = AnwarAndroidPalette.Outline,
                backgroundColor = AnwarAndroidPalette.SurfaceVariant
            ),
            LinearLayout.LayoutParams(dp(36), dp(38)).apply { marginEnd = dp(9) }
        )
        localLibraryNotice.addView(text(
            "ستظهر الابتهالات عند تضمين تسجيلاتها المعتمدة داخل حزمة المفكرة.",
            12f, muted
        ), LinearLayout.LayoutParams(0, -2, 1f))
        contentArea.addView(localLibraryNotice, marginTop(dp(7)))
    }

    private fun loadCatalogForMode(requestedMode: String) {
        when (requestedMode) {
            MODE_QURAN -> Unit
            MODE_RADIO -> Unit
            else -> Unit
        }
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
                syncPlayerUi()
                statusText.text = if (mode == MODE_RADIO) {
                    "إذاعة أنوار المحلية جاهزة؛ اختر التلاوات المتاحة."
                } else "جاهز"
            } catch (_: Exception) {
                statusText.text = "تعذّر الاتصال بمحرك الصوت. أغلق الشاشة وافتحها مجدداً."
            }
        }, directExecutor)
    }

    private fun mediaItem(id: String, url: String, title: String, artist: String, album: String): MediaItem =
        MediaItem.Builder()
            .setMediaId(id)
            .setUri(Uri.parse(url))
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(title)
                    .setArtist(artist)
                    .setAlbumTitle(album)
                    .build()
            )
            .build()

    private fun startPlaylist(c: MediaController, items: List<MediaItem>, index: Int, description: String) {
        if (items.isEmpty()) {
            statusText.text = "لا توجد ملفات صالحة للتشغيل."
            return
        }
        if (items.any { item ->
                !OfflineQuranPlaybackPolicy.isAllowedMediaItem(item, this)
            }
        ) {
            statusText.text = "رُفضت قائمة تحتوي على ملف صوتي غير معتمد."
            return
        }
        c.setMediaItems(items, index, 0L)
        c.prepare()
        c.play()
        statusText.text = "جارٍ بدء «$description»…"
    }

    private fun togglePlayback() {
        val c = controller ?: return notConnected()
        if (c.isPlaying) c.pause()
        else if (c.mediaItemCount > 0) {
            if (c.playbackState == Player.STATE_IDLE) c.prepare()
            c.play()
        } else statusText.text = "اختر قارئاً أو مصحفاً كاملاً أو درساً أولاً."
        syncPlayerUi()
    }

    private fun syncPlayerUi() {
        val c = controller
        val item = c?.currentMediaItem
        val title = item?.mediaMetadata?.title?.toString().orEmpty()
        val artist = item?.mediaMetadata?.artist?.toString().orEmpty()
        nowPlayingText.text = when {
            item == null -> "لا يوجد تشغيل نشط"
            artist.isBlank() -> title
            else -> "$title · $artist"
        }
        val isPlaying = c?.isPlaying == true
        playPauseButton.setPlaybackActive(isPlaying)
        playPauseButton.alpha = if ((c?.mediaItemCount ?: 0) > 0) 1f else 0.55f
        updateVolumeUi()
        refreshAudioGridCardSelection()
        updateProgress()
    }

    private fun updateVolumeUi() {
        if (!::volumeSeekBar.isInitialized || !::volumePercentText.isInitialized) return
        val percent = (((controller?.volume ?: 1f).coerceIn(0f, 1f) * 100f) + 0.5f)
            .toInt()
            .coerceIn(0, 100)
        if (!isAdjustingVolume) volumeSeekBar.progress = percent
        volumePercentText.text = "$percent٪"
    }

    private fun updateProgress() {
        val c = controller
        if (c == null) {
            timeText.text = "--:-- / --:--"
            seekBar.isEnabled = false
            return
        }
        val duration = c.duration
        val position = c.currentPosition.coerceAtLeast(0L)
        val knownDuration = duration > 0L && duration != C.TIME_UNSET
        seekBar.isEnabled = knownDuration
        if (!isSeeking) {
            seekBar.progress = if (knownDuration) {
                ((position.toDouble() / duration.toDouble()) * 1_000).toInt().coerceIn(0, 1_000)
            } else 0
        }
        timeText.text = "${formatTime(position)} / ${if (knownDuration) formatTime(duration) else "بث مباشر"}"
    }

    private fun formatTime(milliseconds: Long): String {
        val seconds = (milliseconds.coerceAtLeast(0L) / 1_000L)
        val hours = seconds / 3_600L
        val minutes = (seconds % 3_600L) / 60L
        val remainder = seconds % 60L
        return if (hours > 0) String.format(Locale.US, "%d:%02d:%02d", hours, minutes, remainder)
        else String.format(Locale.US, "%02d:%02d", minutes, remainder)
    }

    private fun notConnected() {
        statusText.text = "محرك الصوت المحلي ما زال يتصل. أعد المحاولة بعد لحظات."
    }

    private fun normalizeMode(value: String?): String =
        when (value) {
            MODE_RADIO, MODE_LESSONS, MODE_IBTIHALAT -> value
            else -> MODE_QURAN
        }


    private fun <T> addAudioCardGrid(
        items: List<T>,
        label: (T) -> String,
        key: (T) -> String,
        onClick: (T) -> Unit
    ) {
        items.chunked(2).forEachIndexed { rowIndex, rowItems ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                gravity = Gravity.CENTER_VERTICAL
            }
            rowItems.forEach { item ->
                val itemKey = key(item)
                val card = audioGridCard(
                    label = label(item),
                    key = itemKey,
                    selected = controller?.currentMediaItem?.mediaId == itemKey
                ) { onClick(item) }
                row.addView(
                    card,
                    LinearLayout.LayoutParams(0, dp(92), 1f).apply {
                        marginStart = dp(4)
                        marginEnd = dp(4)
                    }
                )
            }
            if (rowItems.size == 1) {
                row.addView(View(this), LinearLayout.LayoutParams(0, dp(92), 1f))
            }
            contentArea.addView(
                row,
                LinearLayout.LayoutParams(-1, dp(92)).apply {
                    if (rowIndex > 0) topMargin = dp(8)
                }
            )
        }
    }

    private fun audioGridCard(
        label: String,
        key: String,
        selected: Boolean,
        onClick: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        textSize = 14f
        setTextColor(if (selected) navy else ink)
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        gravity = Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        maxLines = 3
        ellipsize = android.text.TextUtils.TruncateAt.END
        contentDescription = label
        setPadding(dp(9), dp(8), dp(9), dp(8))
        background = audioCardBackground(selected)
        foreground = android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(Color.argb(34, 48, 91, 108)),
            null,
            rounded(Color.WHITE, 16)
        )
        isClickable = true
        isFocusable = true
        tag = key
        audioGridCardViews += key to this
        setOnClickListener { onClick() }
    }

    private fun audioCardBackground(selected: Boolean) = GradientDrawable(
        GradientDrawable.Orientation.TL_BR,
        if (selected) {
            intArrayOf(AnwarAndroidPalette.PrimaryContainer, AnwarAndroidPalette.SurfaceVariant)
        } else {
            intArrayOf(Color.WHITE, Color.WHITE)
        }
    ).apply {
        cornerRadius = dp(16).toFloat()
        setStroke(
            dp(if (selected) 2 else 1),
            if (selected) gold else AnwarAndroidPalette.Outline
        )
    }

    private fun refreshAudioGridCardSelection() {
        val activeMediaId = controller?.currentMediaItem?.mediaId
        audioGridCardViews.forEach { (key, card) ->
            val selected = activeMediaId == key
            card.background = audioCardBackground(selected)
            card.setTextColor(if (selected) navy else ink)
        }
    }

    private fun addAudioSelectionHeader(title: String, onBack: () -> Unit) {
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        val heading = sectionTitle(title)
        header.addView(heading, LinearLayout.LayoutParams(0, -2, 1f))
        header.addView(
            actionButton("رجوع", AnwarAndroidPalette.SurfaceVariant, navy, onBack),
            LinearLayout.LayoutParams(dp(76), dp(44))
        )
        contentArea.addView(header, marginTop(dp(2)))
    }




    private fun sectionTitle(value: String) = text(value, 17f, green, true, top = 12, bottom = 5).apply {
        typeface = Typeface.create(cairoHeadingTypeface, Typeface.BOLD)
    }

    private fun fieldLabel(value: String) = text(value, 12f, muted, true, top = 10, bottom = 4)

    private fun text(
        value: String,
        size: Float,
        color: Int,
        bold: Boolean = false,
        top: Int = 0,
        bottom: Int = 0
    ): TextView = TextView(this).apply {
        text = value
        textSize = size
        setTextColor(color)
        gravity = Gravity.END
        textAlignment = View.TEXT_ALIGNMENT_VIEW_END
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        if (bold) typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(0, dp(top), 0, dp(bottom))
    }

    private fun actionButton(
        label: String,
        backgroundColor: Int,
        textColor: Int,
        action: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        textSize = 12f
        setTextColor(textColor)
        gravity = Gravity.CENTER
        typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(dp(8), dp(8), dp(8), dp(8))
        minimumHeight = dp(48)
        background = rounded(backgroundColor, 11, if (backgroundColor == Color.WHITE) AnwarAndroidPalette.Outline else null)
        foreground = android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(Color.argb(38, 27, 57, 49)),
            null,
            rounded(Color.WHITE, 11)
        )
        isClickable = true
        isFocusable = true
        setOnClickListener { action() }
    }

    private fun rounded(color: Int, radius: Int, stroke: Int? = null) =
        GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(radius).toFloat()
            if (stroke != null) setStroke(dp(1), stroke)
        }

    private fun matchWrap(height: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, height
    )

    private fun marginTop(top: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = top }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    companion object {
        const val EXTRA_MODE = "audio_mode"
        const val MODE_QURAN = "quran"
        const val MODE_RADIO = "radio"
        const val MODE_LESSONS = "lessons"
        const val MODE_IBTIHALAT = "ibtihalat"
    }
}
