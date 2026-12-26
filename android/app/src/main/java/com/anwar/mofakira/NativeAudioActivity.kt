package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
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
import androidx.lifecycle.LiveData
import androidx.lifecycle.Observer
import androidx.work.WorkInfo
import androidx.work.WorkManager
import com.anwar.mofakira.playback.DevotionalTrack
import com.anwar.mofakira.playback.LessonSeries
import com.anwar.mofakira.playback.LiveStation
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaService
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.NativeQuranDownloadManager
import com.anwar.mofakira.playback.NativeQuranSurahDownloadWorker
import com.anwar.mofakira.playback.Mp3QuranV4Catalog
import com.anwar.mofakira.playback.QuranEdition
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import com.anwar.mofakira.playback.RecordingRightsStatus
import com.google.common.util.concurrent.ListenableFuture
import java.util.Locale
import java.util.concurrent.Executor

/**
 * Unified native audio library:
 * Quran recitations, live radio, lessons and selected devotional recordings.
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
    private lateinit var playPauseButton: NativeRosePlayButton
    private lateinit var seekBar: SeekBar
    private lateinit var timeText: TextView
    private lateinit var volumeSeekBar: SeekBar
    private lateinit var volumePercentText: TextView
    private lateinit var tabButtons: Map<String, TextView>
    private val audioGridCardViews = mutableListOf<Pair<String, TextView>>()
    private var selectedOfflineReciterId: String? = null
    private var selectedDownloadEdition: QuranEdition? = null
    private var showingLessonTracks = false
    private val devotionalRoseButtons = mutableListOf<Pair<String, NativeRosePlayButton>>()
    private val pendingRoseBloomKeys = mutableSetOf<String>()
    private var lastRosePlaybackMediaId: String? = null
    private var lastRosePlaybackWasPlaying = false

    private var mode = MODE_QURAN
    private var radioAutoStartPending = false
    private var controller: MediaController? = null
    private val quranDownloadObservers = mutableListOf<Triple<String, LiveData<List<WorkInfo>>, Observer<List<WorkInfo>>>>()
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var isSeeking = false
    private var isAdjustingVolume = false
    private var stations: List<LiveStation> = emptyList()
    private var stationsCatalogRemoteLoaded = false
    private var stationsCatalogAttempted = false
    private var selectedStation: LiveStation? = null
    private var selectedLessonSeries: LessonSeries = NativeMediaCatalog.lessonSeries.first()
    private var selectedLessonIndex = 0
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
            statusText.text = "تعذّر تشغيل هذا المصدر الصوتي. تحقق من الاتصال أو اختر مصدراً آخر."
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
        radioAutoStartPending = mode == MODE_RADIO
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
        // Retry the active remote catalogue only after Android reports a
        // validated internet route; offline fallback must never recurse.
        if (hasValidatedInternet()) {
            when (mode) {
                MODE_QURAN -> Unit // No network retry for the local Quran library.
                MODE_RADIO -> if (!stationsCatalogRemoteLoaded && stationsCatalogAttempted) {
                    stationsCatalogAttempted = false
                    loadCatalogForMode(MODE_RADIO)
                }
            }
        }
    }

    override fun onPause() {
        handler.removeCallbacks(progressTicker)
        super.onPause()
    }

    override fun onDestroy() {
        handler.removeCallbacks(progressTicker)
        quranDownloadObservers.forEach { (_, liveData, observer) ->
            liveData.removeObserver(observer)
        }
        quranDownloadObservers.clear()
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
            MODE_RADIO to "الإذاعات",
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
            setPadding(dp(14), dp(10), dp(14), dp(11))
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadii = floatArrayOf(dp(16).toFloat(), dp(16).toFloat(), dp(16).toFloat(), dp(16).toFloat(), 0f, 0f, 0f, 0f)
                setStroke(dp(1), AnwarAndroidPalette.Outline)
            }
        }
        nowPlayingText = text("لا يوجد تشغيل نشط", 12f, navy, true)
        panel.addView(nowPlayingText)
        timeText = text("--:-- / --:--", 10f, muted, top = 2)
        panel.addView(timeText)
        seekBar = SeekBar(this).apply {
            max = 1_000
            progress = 0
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
        panel.addView(seekBar, LinearLayout.LayoutParams(-1, dp(48)))
        val volumeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        volumeRow.addView(text("الصوت", 10f, muted, true),
            LinearLayout.LayoutParams(dp(48), dp(48)))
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
        volumeRow.addView(volumeSeekBar, LinearLayout.LayoutParams(0, dp(48), 1f))
        volumePercentText = text("100٪", 10f, muted, true)
        volumeRow.addView(volumePercentText, LinearLayout.LayoutParams(dp(48), dp(48)))
        panel.addView(volumeRow)
        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
        }
        controls.addView(actionButton("السابق", AnwarAndroidPalette.SurfaceVariant, navy) {
            controller?.seekToPreviousMediaItem()
        }, LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginEnd = dp(3); marginStart = dp(3) })
        playPauseButton = NativeRosePlayButton(
            context = this,
            itemLabel = "المشغل الرئيسي",
            viewSizeDp = 48,
            artworkSizeDp = 31
        ) { togglePlayback() }
        controls.addView(playPauseButton, LinearLayout.LayoutParams(dp(48), dp(48)).apply {
            marginStart = dp(3); marginEnd = dp(3)
        })
        controls.addView(actionButton("التالي", AnwarAndroidPalette.SurfaceVariant, navy) {
            controller?.seekToNextMediaItem()
        }, LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginStart = dp(3); marginEnd = dp(3) })
        controls.addView(actionButton("إيقاف", AnwarAndroidPalette.ErrorContainer, AnwarAndroidPalette.Error) {
            controller?.stop()
            controller?.clearMediaItems()
            syncPlayerUi()
        }, LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginStart = dp(3); marginEnd = dp(3) })
        panel.addView(controls)
        return panel
    }

    private fun switchMode(next: String) {
        mode = normalizeMode(next)
        radioAutoStartPending = mode == MODE_RADIO
        renderMode()
        loadCatalogForMode(mode)
        startDefaultRadioIfReady()
    }

    private fun renderMode() {
        devotionalRoseButtons.clear()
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
        when {
            selectedOfflineReciterId != null -> renderOfflineQuranLibrary()
            selectedDownloadEdition != null -> renderDownloadableQuranCatalog()
            else -> {
                renderOfflineQuranLibrary()
                renderDownloadableQuranCatalog()
            }
        }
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
        if (playableReciters.isEmpty()) return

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
                        startPlaylist(player, listOf(item), 0, "${reciter.name} · $surahName")
                    }
                }
            }
        }, "Anwar-Offline-Quran-Asset").start()
    }

    /**
     * Offers stream-and-save playback only for recitations served by MP3Quran,
     * whose published rights policy permits visitors and developers to copy site material.
     * Moroccan archive recordings remain separate until their own rights are documented.
     */
    private fun renderDownloadableQuranCatalog() {
        val editions = NativeMediaCatalog.offlineReciters().filter {
            NativeQuranDownloadManager.isDownloadAllowed(it.surahUrl(1))
        }
        if (editions.isEmpty()) return

        val selected = selectedDownloadEdition
        if (selected == null) {
            contentArea.addView(sectionTitle("قراء متاحون للاستماع والحفظ"))
            addAudioCardGrid(
                items = editions,
                label = { it.reciterName },
                key = { "quran-edition:${it.serverUrl.trimEnd('/')}" }
            ) { edition ->
                selectedDownloadEdition = edition
                renderMode()
            }
            return
        }

        addAudioSelectionHeader(selected.reciterName) {
            selectedDownloadEdition = null
            renderMode()
        }
        val surahs = selected.availableSurahs.filter { it in 1..114 }
        addAudioCardGrid(
            items = surahs,
            label = { number -> NativeMediaCatalog.surahNames.getOrElse(number - 1) { "السورة $number" } },
            key = { number -> "quran-surah:${selected.serverUrl.trimEnd('/')}:${number}" }
        ) { number ->
            showQuranEditionSurahActions(selected, number)
        }
    }

    private fun showQuranEditionSurahActions(edition: QuranEdition, surah: Int) {
        val surahName = NativeMediaCatalog.surahNames.getOrElse(surah - 1) { "السورة $surah" }
        AlertDialog.Builder(this)
            .setTitle(surahName)
            .setItems(arrayOf("استماع", "حفظ دون إنترنت", "تشغيل المحفوظ")) { _, choice ->
                when (choice) {
                    0 -> playQuranEditionSurah(edition, surah)
                    1 -> downloadQuranEditionSurah(edition, surah)
                    2 -> playSavedQuranEditionSurah(edition, surah)
                }
            }
            .show()
    }

    private fun playQuranEditionSurah(edition: QuranEdition, surah: Int) {
        tryPlayDownloadedQuran(edition, surah) {
            statusText.text = "جارٍ تجهيز التلاوة…"
            Thread({
                val result = runCatching {
                    Mp3QuranV4Catalog.resolveSurah(
                        applicationContext,
                        edition.reciterName,
                        edition.narrationName,
                        surah
                    )
                }
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    result.onSuccess { source ->
                        val player = controller
                        if (player == null) {
                            notConnected()
                        } else {
                            val title = NativeMediaCatalog.surahNames[surah - 1]
                            val item = mediaItem(
                                id = "quran-v4:${source.recitationCode}:$surah",
                                url = source.url,
                                title = "سورة $title",
                                artist = edition.reciterName,
                                album = "القرآن الكريم · ${edition.narrationName}"
                            )
                            startPlaylist(player, listOf(item), 0, "${edition.displayName} · $title")
                        }
                    }.onFailure {
                        statusText.text = "تعذّر العثور على التسجيل."
                    }
                }
            }, "Anwar-Quran-V4-Resolve").start()
        }
    }

    private fun playSavedQuranEditionSurah(edition: QuranEdition, surah: Int) {
        tryPlayDownloadedQuran(edition, surah) {
            statusText.text = "هذه السورة غير محفوظة على الجهاز."
        }
    }

    private fun tryPlayDownloadedQuran(
        edition: QuranEdition,
        surah: Int,
        onMissing: () -> Unit
    ) {
        statusText.text = "جارٍ التحقق من النسخة المحفوظة…"
        Thread({
            val localUri = NativeQuranDownloadManager.findDownloaded(
                applicationContext, edition, surah
            )
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                if (localUri == null) {
                    onMissing()
                } else {
                    val player = controller
                    if (player == null) {
                        notConnected()
                    } else {
                        val title = NativeMediaCatalog.surahNames[surah - 1]
                        val item = mediaItem(
                            id = "offline-quran:${edition.reciterName}:${edition.narrationName}:$surah",
                            url = localUri.toString(),
                            title = "سورة $title",
                            artist = edition.reciterName,
                            album = "نسخة محفوظة محلياً · ${edition.narrationName}"
                        )
                        startPlaylist(player, listOf(item), 0, "${edition.displayName} · $title")
                    }
                }
            }
        }, "Anwar-Quran-Local-Verify").start()
    }

    private fun downloadQuranEditionSurah(edition: QuranEdition, surah: Int) {
        val workName = NativeQuranDownloadManager.enqueueSurahDownload(this, edition, surah)
        if (workName == null) {
            statusText.text = "تعذّر إنشاء مهمة التنزيل."
            return
        }
        statusText.text = "أُضيف التنزيل إلى مهام Android."
        quranDownloadObservers.filter { it.first == workName }.forEach { (_, liveData, observer) ->
            liveData.removeObserver(observer)
        }
        quranDownloadObservers.removeAll { it.first == workName }
        val workLiveData = WorkManager.getInstance(applicationContext)
            .getWorkInfosForUniqueWorkLiveData(workName)
        val workObserver = Observer<List<WorkInfo>> { infos ->
            if (isFinishing || isDestroyed) return@Observer
            val info = infos.lastOrNull() ?: return@Observer
            when (info.state) {
                WorkInfo.State.ENQUEUED, WorkInfo.State.BLOCKED -> {
                    statusText.text = "التنزيل ينتظر اتصالاً صالحاً."
                }
                WorkInfo.State.RUNNING -> {
                    val downloaded = info.progress.getLong(
                        NativeQuranSurahDownloadWorker.KEY_DOWNLOADED_BYTES, 0L
                    )
                    val total = info.progress.getLong(
                        NativeQuranSurahDownloadWorker.KEY_TOTAL_BYTES, 0L
                    )
                    statusText.text = if (total > 0L) {
                        "جارٍ حفظ السورة: ${downloaded / 1024} من ${total / 1024} كيلوبايت."
                    } else {
                        "جارٍ حفظ السورة على الجهاز…"
                    }
                }
                WorkInfo.State.SUCCEEDED -> {
                    tryPlayDownloadedQuran(edition, surah) {
                        statusText.text = "اكتمل التنزيل لكن تعذّر اعتماد الملف المحلي."
                    }
                }
                WorkInfo.State.FAILED -> {
                    statusText.text = info.outputData.getString(
                        NativeQuranSurahDownloadWorker.KEY_ERROR
                    ) ?: "تعذّر تنزيل السورة أو التحقق من سلامتها."
                }
                WorkInfo.State.CANCELLED -> {
                    statusText.text = "أُلغي تنزيل السورة."
                }
            }
        }
        quranDownloadObservers += Triple(workName, workLiveData, workObserver)
        workLiveData.observeForever(workObserver)
    }

    private fun renderRadio() {
        contentArea.addView(sectionTitle("الإذاعات المباشرة"))
        if (stations.isEmpty()) return
        addAudioCardGrid(
            items = stations,
            label = { it.name },
            key = { "radio:${it.url}" }
        ) { station ->
            selectedStation = station
            playStation(station)
            refreshAudioGridCardSelection()
        }
    }

    private fun renderLessons() {
        contentArea.addView(sectionTitle("الدروس والمحاضرات"))
        if (!showingLessonTracks) {
            addAudioCardGrid(
                items = NativeMediaCatalog.lessonSeries,
                label = { it.title },
                key = { "lesson-series:${it.id}" }
            ) { series ->
                selectedLessonSeries = series
                selectedLessonIndex = 0
                showingLessonTracks = true
                renderMode()
            }
            return
        }

        addAudioSelectionHeader(selectedLessonSeries.title) {
            showingLessonTracks = false
            renderMode()
        }
        val lessonIndices = (0 until selectedLessonSeries.count).toList()
        addAudioCardGrid(
            items = lessonIndices,
            label = { selectedLessonSeries.trackTitle(it) },
            key = { "lesson:${selectedLessonSeries.id}:$it" }
        ) { index ->
            selectedLessonIndex = index
            playLessons(selectedLessonSeries, index)
            refreshAudioGridCardSelection()
        }
    }

    private fun renderIbtihalat() {
        contentArea.addView(sectionTitle("ابتهالات الشيخ سيد النقشبندي"))
        contentArea.addView(text("المقطوعتان اللتان اخترناهما من المجموعة الصوتية المحفوظة في Internet Archive.", 11f, muted, bottom = 9))
        NativeMediaCatalog.devotionalTracks.forEachIndexed { index, track ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(12), dp(12), dp(12), dp(12))
                background = rounded(Color.WHITE, 13, AnwarAndroidPalette.Outline)
            }
            val copy = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            copy.addView(text(track.title, 13f, navy, true))
            copy.addView(text(track.sourceLabel, 10f, muted, top = 3))
            card.addView(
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
            card.addView(copy, LinearLayout.LayoutParams(0, -2, 1f))
            val roseButton = NativeRosePlayButton(
                context = this,
                itemLabel = track.title,
                viewSizeDp = 42,
                artworkSizeDp = 31
            ) { playDevotional(track, index) }
            devotionalRoseButtons += track.id to roseButton
            card.addView(
                roseButton,
                LinearLayout.LayoutParams(dp(48), dp(48)).apply { marginStart = dp(10) }
            )
            contentArea.addView(card, marginTop(dp(7)))
        }
    }

    private fun loadCatalogForMode(requestedMode: String) {
        when (requestedMode) {
            MODE_QURAN -> Unit // Quran catalogue is bundled locally; never fetch a web catalogue.
            MODE_RADIO -> if (!stationsCatalogRemoteLoaded && !stationsCatalogAttempted) {
                stationsCatalogAttempted = true
                if (!hasValidatedInternet()) {
                    stations = NativeMediaCatalog.offlineStations()
                    selectedStation = stations.firstOrNull()
                    if (mode == MODE_RADIO && !isFinishing && !isDestroyed) {
                        renderMode()
                        statusText.text = "محطة البث محفوظة في القائمة؛ تشغيل البث الحي يحتاج إلى اتصال بالإنترنت. بقية أدوات المفكرة تعمل محلياً."
                    }
                    return
                }
                statusText.text = "جارٍ تحميل محطات البث المباشر…"
                Thread({
                    val loaded = NativeMediaCatalog.loadStations()
                    runOnUiThread {
                        stations = loaded
                        stationsCatalogRemoteLoaded = true
                        if (mode == MODE_RADIO && !isFinishing && !isDestroyed) {
                            selectedStation = stations.firstOrNull()
                            renderMode()
                            statusText.text = if (loaded.isNotEmpty()) {
                                "تم تجهيز ${loaded.size} محطة بث."
                            } else {
                                "تعذّر تحميل المحطات. تحقق من الاتصال وأعد المحاولة."
                            }
                            startDefaultRadioIfReady()
                        }
                    }
                }, "Anwar-Native-Radio-Catalog").start()
            } else {
                if (selectedStation == null) selectedStation = stations.firstOrNull()
                startDefaultRadioIfReady()
            }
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
                statusText.text = if (mode == MODE_RADIO) "جارٍ تشغيل الإذاعة…" else "المشغل الأصلي جاهز. اختر مادة للاستماع."
                startDefaultRadioIfReady()
            } catch (_: Exception) {
                statusText.text = "تعذّر الاتصال بمحرك الصوت. أغلق الشاشة وافتحها مجدداً."
            }
        }, directExecutor)
    }

    private fun startDefaultRadioIfReady() {
        if (!radioAutoStartPending || mode != MODE_RADIO || isFinishing || isDestroyed) return
        val player = controller ?: return
        val station = selectedStation ?: stations.firstOrNull() ?: return
        selectedStation = station
        val mediaId = "radio:${station.url}"
        if (player.isPlaying && player.currentMediaItem?.mediaId == mediaId) {
            radioAutoStartPending = false
            return
        }
        radioAutoStartPending = false
        playStation(station)
    }

    private fun playStation(station: LiveStation) {
        if (!NativeMediaCatalog.isAllowedMediaUrl(station.url)) {
            statusText.text = "رُفض مصدر إذاعي خارج قائمة المصادر المعتمدة."
            return
        }
        val c = controller ?: return notConnected()
        val item = mediaItem(
            id = "radio:${station.url}",
            url = station.url,
            title = station.name,
            artist = "إذاعات مفكرة أنوار",
            album = "بث مباشر"
        )
        c.setMediaItem(item)
        c.prepare()
        c.play()
        statusText.text = "جارٍ الاتصال بمحطة «${station.name}»…"
    }

    private fun playLessons(series: LessonSeries, startIndex: Int) {
        val c = controller ?: return notConnected()
        if (series.count <= 0) {
            statusText.text = "لا توجد ملفات مباشرة لهذه السلسلة. افتح فهرس المصدر."
            statusText.text = "لا توجد ملفات صوتية مباشرة لهذه السلسلة داخل المكتبة."
            return
        }
        val items = (0 until series.count).map { index ->
            mediaItem(
                id = "lesson:${series.id}:$index",
                url = series.urlForIndex(index),
                title = series.trackTitle(index),
                artist = "الشيخ عبد الرزاق البدر",
                album = series.title
            )
        }
        startPlaylist(c, items, startIndex.coerceIn(0, items.lastIndex),
            "${series.title} · ${series.trackTitle(startIndex.coerceIn(0, items.lastIndex))}")
    }

    private fun playDevotional(track: DevotionalTrack, index: Int) {
        val c = controller ?: return notConnected()
        val items = NativeMediaCatalog.devotionalTracks.map { item ->
            mediaItem(
                id = "ibtihal:${item.id}",
                url = item.url,
                title = item.title,
                artist = "الشيخ سيد النقشبندي",
                album = "ابتهالات مختارة · مفكرة أنوار"
            )
        }
        startPlaylist(c, items, index.coerceIn(0, items.lastIndex), track.title)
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
                !OfflineQuranPlaybackPolicy.isAllowed(
                    item.localConfiguration?.uri?.toString().orEmpty(), this
                )
            }
        ) {
            statusText.text = "رُفضت قائمة تحتوي على مصدر صوتي غير معتمد."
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
        } else statusText.text = "اختر قارئاً أو محطة أو درساً أولا."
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
        val currentMediaId = c?.currentMediaItem?.mediaId.orEmpty()
        if (isPlaying && (!lastRosePlaybackWasPlaying || currentMediaId != lastRosePlaybackMediaId)) {
            pendingRoseBloomKeys.clear()
            pendingRoseBloomKeyFor(currentMediaId)?.let(pendingRoseBloomKeys::add)
        } else if (!isPlaying) {
            pendingRoseBloomKeys.clear()
        }
        lastRosePlaybackWasPlaying = isPlaying
        lastRosePlaybackMediaId = currentMediaId
        playPauseButton.setPlaybackActive(isPlaying)
        playPauseButton.alpha = if ((c?.mediaItemCount ?: 0) > 0) 1f else 0.55f
        updateVolumeUi()
        refreshAudioGridCardSelection()
        devotionalRoseButtons.forEach { (trackId, button) ->
            button.setPlaybackActive(isPlaying && currentMediaId == "ibtihal:$trackId")
        }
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
        statusText.text = if (hasValidatedInternet()) {
            "محرك الصوت ما زال يتصل. أعد المحاولة بعد لحظات."
        } else {
            "لا يوجد اتصال بالإنترنت حالياً. أدوات المفكرة المحلية تبقى متاحة دون اتصال."
        }
    }

    /**
     * Remote audio catalogs are optional. Detect a validated internet route
     * before starting background HTTP work so offline use stays quiet and
     * local notebook features are never presented as unavailable.
     */
    private fun hasValidatedInternet(): Boolean {
        val manager = getSystemService(CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return false
        val network = manager.activeNetwork ?: return false
        val capabilities = manager.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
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



    private fun consumePendingRoseBloom(key: String): Boolean =
        pendingRoseBloomKeys.remove(key)

    private fun pendingRoseBloomKeyFor(mediaId: String): String? = when {
        // Quran entries are now rendered as rights-gated local tracks, not reciter rose controls.
        mediaId.startsWith("offline-quran:") -> null
        mediaId.startsWith("radio:") -> mediaId
        mediaId.startsWith("lesson:") -> mediaId
        mediaId.startsWith("ibtihal:") -> mediaId
        else -> null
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
