package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.AbsListView
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.anwar.mofakira.playback.DevotionalTrack
import com.anwar.mofakira.playback.LessonSeries
import com.anwar.mofakira.playback.LiveStation
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaService
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import com.anwar.mofakira.playback.RecordingRightsStatus
import com.anwar.mofakira.playback.QuranEdition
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
    private var reciterListView: ListView? = null
    private var stationListView: ListView? = null
    private var lessonListView: ListView? = null
    private val devotionalRoseButtons = mutableListOf<Pair<String, NativeRosePlayButton>>()
    private val pendingRoseBloomKeys = mutableSetOf<String>()
    private var lastRosePlaybackMediaId: String? = null
    private var lastRosePlaybackWasPlaying = false

    private var mode = MODE_QURAN
    private var radioAutoStartPending = false
    private var controller: MediaController? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var isSeeking = false
    private var isAdjustingVolume = false
    private var reciters: List<QuranEdition> = emptyList()
    private var visibleReciters: List<QuranEdition> = emptyList()
    private var stations: List<LiveStation> = emptyList()
    private var recitersCatalogRemoteLoaded = false
    private var stationsCatalogRemoteLoaded = false
    private var recitersCatalogAttempted = false
    private var stationsCatalogAttempted = false
    private var selectedEdition: QuranEdition? = null
    private var selectedSurah = 1
    private var selectedStation: LiveStation? = null
    private var selectedLessonSeries: LessonSeries = NativeMediaCatalog.lessonSeries.first()
    private var selectedLessonIndex = 0
    private var quranPlaybackMode = QURAN_PLAY_MODE_CONTINUOUS
    private var quranContinuousButton: TextView? = null
    private var quranSingleButton: TextView? = null
    private var quranPlayButton: TextView? = null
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
                MODE_QURAN -> if (!recitersCatalogRemoteLoaded && recitersCatalogAttempted) {
                    recitersCatalogAttempted = false
                    loadCatalogForMode(MODE_QURAN)
                }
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
        val title = text("المكتبة الصوتية", 20f, navy, true)
        header.addView(title, LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginEnd = dp(10) })
        root.addView(header)
        root.addView(text(
            "مشغل واحد للقرآن والدروس والإذاعات والابتهالات، ويستمر عند الانتقال إلى شاشة أخرى.",
            11f, muted, top = 4, bottom = 12
        ))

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
        reciterListView = null
        stationListView = null
        lessonListView = null
        devotionalRoseButtons.clear()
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

    private fun renderQuran() {
        contentArea.addView(sectionTitle("القرآن الكريم"))
        contentArea.addView(text("ابحث عن القارئ، ثم اختر الرواية والسورة. تشغيل التلاوة يبقى مستمراً مع الانتقال بين السور المتاحة.", 11f, muted, bottom = 8))
        renderOfflineQuranLibrary()
        val search = AnwarLockedEditText(this).apply {
            hint = "ابحث عن قارئ أو رواية…"
            textSize = 13f
            setSingleLine(true)
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(6), dp(12), dp(6))
            background = rounded(Color.WHITE, 11, AnwarAndroidPalette.Outline)
        }
        contentArea.addView(search, matchWrap(dp(46)))
        inAppKeyboard.attach(search)
        val reciterList = ListView(this).apply {
            divider = ColorDrawable(Color.TRANSPARENT)
            dividerHeight = dp(9)
            setBackgroundColor(Color.TRANSPARENT)
            isNestedScrollingEnabled = false
        }
        reciterListView = reciterList
        contentArea.addView(reciterList, matchWrap(dp(190)))
        val selectedReader = text("القارئ: لم يُحدد بعد", 11f, green, true, top = 6, bottom = 8)
        contentArea.addView(selectedReader)

        val surahLabel = fieldLabel("السورة")
        contentArea.addView(surahLabel)
        val surahPicker = actionButton(surahSelectionLabel(), Color.WHITE, navy) {}
        surahPicker.setOnClickListener {
            showSurahPickerDialog(surahPicker)
        }
        contentArea.addView(surahPicker, matchWrap(dp(48)))

        contentArea.addView(fieldLabel("طريقة التشغيل"), marginTop(dp(8)))
        val playbackModeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
        }
        quranContinuousButton = actionButton("تلاوة متتابعة", Color.WHITE, navy) {
            setQuranPlaybackMode(QURAN_PLAY_MODE_CONTINUOUS)
        }
        quranSingleButton = actionButton("سورة واحدة", Color.WHITE, navy) {
            setQuranPlaybackMode(QURAN_PLAY_MODE_SINGLE)
        }
        playbackModeRow.addView(quranContinuousButton, LinearLayout.LayoutParams(0, dp(48), 1f).apply {
            marginStart = dp(4)
            marginEnd = dp(4)
        })
        playbackModeRow.addView(quranSingleButton, LinearLayout.LayoutParams(0, dp(48), 1f).apply {
            marginStart = dp(4)
            marginEnd = dp(4)
        })
        contentArea.addView(playbackModeRow, marginTop(dp(4)))

        quranPlayButton = actionButton(quranPlayButtonLabel(), gold, navy) {
            val edition = selectedEdition
            if (edition == null) {
                statusText.text = "اختر قارئاً أولا."
            } else {
                playQuran(
                    edition,
                    selectedSurah,
                    quranPlaybackMode == QURAN_PLAY_MODE_SINGLE
                )
            }
        }
        contentArea.addView(quranPlayButton, marginTop(dp(10)))
        updateQuranPlaybackModeControls()

        if (reciters.isEmpty()) {
            reciterList.adapter = ArrayAdapter(this, android.R.layout.simple_list_item_1, listOf("جارٍ تحميل القراء…"))
        } else {
            selectedEdition = selectedEdition ?: reciters.first()
            applyReciterFilter("", reciterList, selectedReader, surahPicker, search)
        }
        reciterList.setOnItemClickListener { _, _, position, _ ->
            val edition = visibleReciters.getOrNull(position) ?: return@setOnItemClickListener
            selectedEdition = edition
            selectedSurah = edition.availableSurahs.firstOrNull() ?: 1
            selectedReader.text = "القارئ: ${edition.displayName}"
            surahPicker.text = surahSelectionLabel()
            applyReciterFilter(search.text?.toString().orEmpty(), reciterList, selectedReader, surahPicker, search)
        }
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                applyReciterFilter(s?.toString().orEmpty(), reciterList, selectedReader, surahPicker, search)
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
    }

    /** The bundled Quran catalogue is read locally and never needs a network request. */
    private fun renderOfflineQuranLibrary() {
        contentArea.addView(sectionTitle("المكتبة المحلية · المغرب أولاً"))
        val reciters = runCatching { OfflineQuranCatalog.load(this) }.getOrDefault(emptyList())
        if (reciters.isEmpty()) {
            contentArea.addView(text("تعذّر قراءة فهرس المكتبة المحلية.", 11f, muted, bottom = 8))
            return
        }
        reciters.forEach { reciter ->
            contentArea.addView(text(
                reciter.priority.toString() + ". " + reciter.name + " · " + reciter.narration,
                13f, navy, true, top = 4
            ))
            val approved = reciter.tracks.filter {
                reciter.rightsStatus == RecordingRightsStatus.APPROVED &&
                    it.license.isNotBlank() && it.rightsEvidence.isNotBlank() &&
                    reciter.rightsEvidence.isNotBlank()
            }
            if (approved.isEmpty()) {
                contentArea.addView(text(
                    "التسجيلات قيد توثيق الحقوق؛ لا يوجد صوت محلي معتمد للتشغيل بعد.",
                    10f, muted, bottom = 4
                ))
            } else {
                approved.forEach { track ->
                    val surahName = NativeMediaCatalog.surahNames.getOrNull(track.surahNumber - 1)
                        ?: ("السورة " + track.surahNumber)
                    contentArea.addView(actionButton(
                        "تشغيل محلي · " + surahName, Color.WHITE, navy
                    ) {
                        statusText.text = "جارٍ التحقق من الملف المحلي وتجهيزه…"
                        Thread({
                            val uri = OfflineQuranCatalog.installApprovedTrack(this, reciter, track)
                            runOnUiThread {
                                if (isFinishing || isDestroyed) return@runOnUiThread
                                if (uri == null) {
                                    statusText.text = "تعذّر التحقق من الملف الصوتي المحلي أو تثبيته."
                                } else {
                                    val c = controller
                                    if (c == null) {
                                        notConnected()
                                    } else {
                                        val item = mediaItem(
                                            id = "offline-quran:" + reciter.id + ":" + track.id,
                                            url = uri.toString(),
                                            title = "سورة " + surahName,
                                            artist = reciter.name,
                                            album = "القرآن الكريم · المكتبة المحلية"
                                        )
                                        startPlaylist(c, listOf(item), 0, reciter.name + " · " + surahName)
                                    }
                                }
                            }
                        }, "Anwar-Offline-Quran-Asset").start()
                    }, marginTop(dp(4)))
                }
            }
        }
        contentArea.addView(text(
            "تعمل الملفات المعتمدة من ذاكرة الجهاز دون إنترنت. لا يُحتسب أي تسجيل قبل إرفاق ملفه وإثبات حق إعادة توزيعه.",
            10f, muted, top = 5, bottom = 8
        ))
    }

    private fun surahSelectionLabel(): String {
        val surahName = NativeMediaCatalog.surahNames.getOrNull(selectedSurah - 1) ?: "الفاتحة"
        return "السورة المختارة · $selectedSurah. $surahName"
    }

    private fun showSurahPickerDialog(target: TextView) {
        val pickerContent = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(8), dp(18), dp(8))
        }
        val search = AnwarLockedEditText(this).apply {
            hint = "ابحث عن سورة أو رقمها…"
            textSize = 14f
            setSingleLine(true)
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(6), dp(12), dp(6))
            background = rounded(Color.WHITE, 11, AnwarAndroidPalette.Outline)
        }
        pickerContent.addView(search, LinearLayout.LayoutParams(-1, dp(46)))
        inAppKeyboard.attach(search)

        val surahList = ListView(this).apply {
            divider = ColorDrawable(AnwarAndroidPalette.SurfaceVariant)
            dividerHeight = dp(1)
            setBackgroundColor(Color.WHITE)
            isNestedScrollingEnabled = true
        }
        pickerContent.addView(surahList, LinearLayout.LayoutParams(-1, dp(390)))

        val availableSurahNumbers = selectedEdition?.availableSurahs
            ?.takeIf { it.isNotEmpty() } ?: (1..NativeMediaCatalog.surahNames.size).toList()
        val allSurahs = availableSurahNumbers.mapNotNull { number ->
            NativeMediaCatalog.surahNames.getOrNull(number - 1)?.let { name ->
                number to "$number. $name"
            }
        }
        val visibleSurahNumbers = mutableListOf<Int>()
        val adapter = object : ArrayAdapter<String>(
            this,
            android.R.layout.simple_list_item_1,
            mutableListOf()
        ) {
            override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
                val item = super.getView(position, convertView, parent) as TextView
                item.textSize = 15f
                item.setTextColor(navy)
                item.gravity = Gravity.END or Gravity.CENTER_VERTICAL
                item.layoutDirection = View.LAYOUT_DIRECTION_RTL
                item.setPadding(dp(12), dp(5), dp(12), dp(5))
                return item
            }
        }
        surahList.adapter = adapter

        val dialog = AlertDialog.Builder(this)
            .setTitle("اختيار السورة")
            .setView(pickerContent)
            .setNegativeButton("إغلاق", null)
            .create()

        fun filterSurahs(query: String) {
            val normalized = query.trim().lowercase(Locale.forLanguageTag("ar"))
            val latinDigits = normalized.map { digit ->
                when (digit) {
                    '٠' -> '0'
                    '١' -> '1'
                    '٢' -> '2'
                    '٣' -> '3'
                    '٤' -> '4'
                    '٥' -> '5'
                    '٦' -> '6'
                    '٧' -> '7'
                    '٨' -> '8'
                    '٩' -> '9'
                    else -> digit
                }
            }.joinToString("")
            adapter.clear()
            visibleSurahNumbers.clear()
            allSurahs.forEach { (number, label) ->
                if (normalized.isBlank() ||
                    label.lowercase(Locale.forLanguageTag("ar")).contains(normalized) ||
                    number.toString().contains(latinDigits)
                ) {
                    visibleSurahNumbers += number
                    adapter.add(label)
                }
            }
            val selectedPosition = visibleSurahNumbers.indexOf(selectedSurah)
            if (selectedPosition >= 0) surahList.setSelection(selectedPosition)
        }

        surahList.setOnItemClickListener { _, _, position, _ ->
            selectedSurah = visibleSurahNumbers.getOrNull(position) ?: return@setOnItemClickListener
            target.text = surahSelectionLabel()
            dialog.dismiss()
        }
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                filterSurahs(s?.toString().orEmpty())
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        filterSurahs("")
        dialog.show()
        dialog.window?.setLayout((resources.displayMetrics.widthPixels * 0.9f).toInt(), dp(520))
    }

    private fun applyReciterFilter(
        query: String,
        list: ListView,
        selectedReader: TextView,
        surahPicker: TextView,
        search: EditText
    ) {
        val q = query.trim().lowercase(Locale.forLanguageTag("ar"))
        visibleReciters = reciters.filter { q.isBlank() || it.displayName.lowercase(Locale.forLanguageTag("ar")).contains(q) }
        list.adapter = tulipArrayAdapter(
            labels = visibleReciters.map { it.displayName },
            style = TulipRowStyle.RECITER,
            selectedPosition = visibleReciters.indexOf(selectedEdition),
            onRoseClick = { position ->
                val edition = visibleReciters.getOrNull(position)
                if (edition != null) {
                    selectedEdition = edition
                    if (selectedSurah !in edition.availableSurahs) {
                        selectedSurah = edition.availableSurahs.firstOrNull() ?: 1
                    }
                    surahPicker.text = surahSelectionLabel()
                    selectedReader.text = "القارئ: ${edition.displayName}"
                    applyReciterFilter(search.text?.toString().orEmpty(), list, selectedReader, surahPicker, search)
                    playQuran(
                        edition,
                        selectedSurah,
                        quranPlaybackMode == QURAN_PLAY_MODE_SINGLE
                    )
                }
            },
            isRosePlaying = { position ->
                val edition = visibleReciters.getOrNull(position)
                val currentId = controller?.currentMediaItem?.mediaId.orEmpty()
                edition != null && controller?.isPlaying == true &&
                    currentId.startsWith("quran:${edition.serverUrl}:")
            },
            shouldAnimateRose = { position ->
                val edition = visibleReciters.getOrNull(position)
                edition != null && consumePendingRoseBloom("quran:${edition.serverUrl}")
            }
        )
        val selected = selectedEdition
        selectedReader.text = selected?.let { "القارئ: ${it.displayName}" } ?: "القارئ: لم يُحدد بعد"
    }

    private fun renderRadio() {
        contentArea.addView(sectionTitle("الإذاعات المباشرة"))
        contentArea.addView(text("اختر محطة بث مباشر. يظل البث في الخدمة الصوتية الأصلية عند مغادرة الشاشة.", 11f, muted, bottom = 8))
        val stationList = ListView(this).apply {
            divider = ColorDrawable(Color.TRANSPARENT)
            dividerHeight = dp(8)
            setBackgroundColor(Color.TRANSPARENT)
            isNestedScrollingEnabled = false
        }
        stationListView = stationList
        contentArea.addView(stationList, matchWrap(dp(250)))
        val selected = text("لم تُحدد محطة بعد.", 11f, green, true, top = 5)
        contentArea.addView(selected)
        contentArea.addView(actionButton("تشغيل المحطة المختارة", gold, navy) {
            selectedStation?.let { playStation(it) } ?: run { statusText.text = "اختر محطة من القائمة أولا." }
        }, marginTop(dp(8)))

        fun showStationRows(selectedPosition: Int = stations.indexOf(selectedStation)) {
            stationList.adapter = tulipArrayAdapter(
                labels = stations.map { it.name },
                style = TulipRowStyle.STATION,
                selectedPosition = selectedPosition,
                onRoseClick = { position ->
                    val station = stations.getOrNull(position)
                    if (station != null) {
                        selectedStation = station
                        selected.text = "المحطة المختارة: ${station.name}"
                        showStationRows(position)
                        playStation(station)
                    }
                },
                isRosePlaying = { position ->
                    val station = stations.getOrNull(position)
                    station != null && controller?.isPlaying == true &&
                        controller?.currentMediaItem?.mediaId == "radio:${station.url}"
                },
                shouldAnimateRose = { position ->
                    val station = stations.getOrNull(position)
                    station != null && consumePendingRoseBloom("radio:${station.url}")
                }
            )
        }
        if (stations.isEmpty()) {
            stationList.adapter = ArrayAdapter(this, android.R.layout.simple_list_item_1, listOf("جارٍ تحميل المحطات…"))
        } else {
            showStationRows()
        }
        stationList.setOnItemClickListener { _, _, position, _ ->
            selectedStation = stations.getOrNull(position)
            selected.text = selectedStation?.let { "المحطة المختارة: ${it.name}" } ?: "اختر محطة صالحة."
            showStationRows(position)
        }
    }

    private fun renderLessons() {
        contentArea.addView(sectionTitle("الدروس والمحاضرات"))
        contentArea.addView(text("سلاسل الشيخ عبد الرزاق البدر المتاحة بروابط صوتية مباشرة. اختر السلسلة ثم المس الدرس للتشغيل.", 11f, muted, bottom = 8))
        val seriesSpinner = Spinner(this)
        val seriesAdapter = ArrayAdapter(this, android.R.layout.simple_spinner_item,
            NativeMediaCatalog.lessonSeries.map { "${it.title} · ${it.count} درسًا" })
        seriesAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        seriesSpinner.adapter = seriesAdapter
        val initialIndex = NativeMediaCatalog.lessonSeries.indexOfFirst { it.id == selectedLessonSeries.id }.coerceAtLeast(0)
        seriesSpinner.setSelection(initialIndex)
        contentArea.addView(seriesSpinner, matchWrap(dp(50)))
        val lessonList = ListView(this).apply {
            divider = ColorDrawable(Color.TRANSPARENT)
            dividerHeight = dp(8)
            setBackgroundColor(Color.TRANSPARENT)
            isNestedScrollingEnabled = false
        }
        lessonListView = lessonList
        contentArea.addView(lessonList, matchWrap(dp(250)))
        val playSeries = actionButton("تشغيل السلسلة من الدرس الأول", gold, navy) {
            playLessons(selectedLessonSeries, selectedLessonIndex)
        }
        contentArea.addView(playSeries, marginTop(dp(8)))
        fun showLessonRows(selectedPosition: Int = selectedLessonIndex) {
            val series = selectedLessonSeries
            val labels = (0 until series.count).map { index ->
                "${(index + 1).toString().padStart(2, '0')} · ${series.trackTitle(index)}"
            }
            lessonList.adapter = tulipArrayAdapter(
                labels = labels,
                style = TulipRowStyle.LESSON,
                selectedPosition = selectedPosition,
                onRoseClick = { position ->
                    selectedLessonIndex = position
                    showLessonRows(position)
                    playLessons(series, position)
                },
                isRosePlaying = { position ->
                    controller?.isPlaying == true &&
                        controller?.currentMediaItem?.mediaId == "lesson:${series.id}:$position"
                },
                shouldAnimateRose = { position ->
                    consumePendingRoseBloom("lesson:${series.id}:$position")
                }
            )
        }

        fun populateLessons(series: LessonSeries) {
            selectedLessonSeries = series
            selectedLessonIndex = 0
            showLessonRows()
        }
        populateLessons(selectedLessonSeries)
        seriesSpinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                NativeMediaCatalog.lessonSeries.getOrNull(position)?.let(::populateLessons)
            }
            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }
        lessonList.setOnItemClickListener { _, _, position, _ ->
            selectedLessonIndex = position
            showLessonRows(position)
            playLessons(selectedLessonSeries, position)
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
            MODE_QURAN -> if (!recitersCatalogRemoteLoaded && !recitersCatalogAttempted) {
                recitersCatalogAttempted = true
                if (!hasValidatedInternet()) {
                    reciters = NativeMediaCatalog.offlineReciters()
                    if (mode == MODE_QURAN && !isFinishing && !isDestroyed) {
                        renderMode()
                        statusText.text = "هذه قائمة القراء المحفوظة داخل التطبيق. تشغيل التلاوات يحتاج إلى اتصال بالإنترنت."
                    }
                    return
                }
                statusText.text = "جارٍ تحميل موسوعة القراء والروايات…"
                Thread({
                    val loaded = NativeMediaCatalog.loadReciters()
                    runOnUiThread {
                        reciters = loaded
                        recitersCatalogRemoteLoaded = true
                        if (mode == MODE_QURAN && !isFinishing && !isDestroyed) {
                            renderMode()
                            statusText.text = if (loaded.isNotEmpty()) {
                                "تم تجهيز ${loaded.size} خياراً من القراء والروايات."
                            } else {
                                "تعذّر تحميل الفهرس. تحقق من الاتصال وأعد الدخول."
                            }
                        }
                    }
                }, "Anwar-Native-Quran-Catalog").start()
            }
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

    private fun setQuranPlaybackMode(nextMode: String) {
        if (nextMode != QURAN_PLAY_MODE_CONTINUOUS && nextMode != QURAN_PLAY_MODE_SINGLE) return
        quranPlaybackMode = nextMode
        updateQuranPlaybackModeControls()
    }

    private fun quranPlayButtonLabel(): String =
        if (quranPlaybackMode == QURAN_PLAY_MODE_SINGLE) "تشغيل سورة واحدة"
        else "تشغيل التلاوة المتتابعة"

    private fun updateQuranPlaybackModeControls() {
        val continuousSelected = quranPlaybackMode == QURAN_PLAY_MODE_CONTINUOUS
        quranContinuousButton?.apply {
            background = rounded(
                if (continuousSelected) gold else Color.WHITE,
                11,
                if (continuousSelected) navy else AnwarAndroidPalette.Outline
            )
            setTextColor(navy)
        }
        quranSingleButton?.apply {
            background = rounded(
                if (continuousSelected) Color.WHITE else gold,
                11,
                if (continuousSelected) AnwarAndroidPalette.Outline else navy
            )
            setTextColor(navy)
        }
        quranPlayButton?.text = quranPlayButtonLabel()
    }

    private fun playQuran(edition: QuranEdition, startSurah: Int, singleSurahOnly: Boolean) {
        val c = controller ?: return notConnected()
        val available = edition.availableSurahs.ifEmpty { (1..114).toList() }
        val startIndex = available.indexOf(startSurah).coerceAtLeast(0)
        val queueSurahs = if (singleSurahOnly) listOf(available[startIndex]) else available
        val items = queueSurahs.map { number ->
            mediaItem(
                id = "quran:${edition.serverUrl}:$number",
                url = edition.surahUrl(number),
                title = "سورة ${NativeMediaCatalog.surahNames[number - 1]}",
                artist = edition.displayName,
                album = "القرآن الكريم · مفكرة أنوار"
            )
        }
        val queueStartIndex = if (singleSurahOnly) 0 else startIndex
        val selectedSurahName = NativeMediaCatalog.surahNames[available[startIndex] - 1]
        val modeLabel = if (singleSurahOnly) "سورة واحدة" else "تلاوة متتابعة"
        startPlaylist(
            c,
            items,
            queueStartIndex,
            "$modeLabel · ${edition.displayName} · سورة $selectedSurahName"
        )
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
        reciterListView?.invalidateViews()
        stationListView?.invalidateViews()
        lessonListView?.invalidateViews()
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


    private enum class TulipRowStyle {
        RECITER,
        STATION,
        LESSON
    }

    /**
     * Native list row that preserves the notebook's original tulip placement
     * while keeping list selection and playback behavior in Android views.
     */
    private fun tulipArrayAdapter(
        labels: List<String>,
        style: TulipRowStyle,
        selectedPosition: Int = -1,
        onRoseClick: ((Int) -> Unit)? = null,
        isRosePlaying: (Int) -> Boolean = { false },
        shouldAnimateRose: (Int) -> Boolean = { false }
    ): ArrayAdapter<String> = object : ArrayAdapter<String>(this, 0, labels) {
        override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
            val label = getItem(position).orEmpty()
            val click = onRoseClick?.let { action -> { action(position) } }
            val playing = isRosePlaying(position)
            return tulipRow(
                label = label,
                style = style,
                selected = position == selectedPosition,
                roseClick = click,
                rosePlaying = playing,
                animateRose = playing && shouldAnimateRose(position)
            )
        }
    }

    private fun tulipRow(
        label: String,
        style: TulipRowStyle,
        selected: Boolean,
        roseClick: (() -> Unit)?,
        rosePlaying: Boolean,
        animateRose: Boolean
    ): View {
        val rowHeight: Int
        val badgeWidth: Int
        val badgeHeight: Int
        val badgeRadius: Int
        val badgeBorder: Int
        val badgeBackground: Int
        val badgeCircle: Boolean
        val cardRadius: Int
        val normalStart: Int
        val normalEnd: Int
        val selectedStart: Int
        val selectedEnd: Int
        val normalBorder: Int
        val selectedBorder: Int
        val normalText: Int
        val selectedText: Int
        val textSize: Float
        val roseViewSize: Int
        val roseArtworkSize: Int

        when (style) {
            TulipRowStyle.RECITER -> {
                rowHeight = 74
                badgeWidth = 48
                badgeHeight = 48
                badgeRadius = 24
                badgeBorder = AnwarAndroidPalette.Tertiary
                badgeBackground = AnwarAndroidPalette.Surface
                badgeCircle = true
                cardRadius = 17
                normalStart = AnwarAndroidPalette.SurfaceVariant
                normalEnd = AnwarAndroidPalette.SurfaceVariant
                selectedStart = AnwarAndroidPalette.SurfaceVariant
                selectedEnd = AnwarAndroidPalette.SurfaceVariant
                normalBorder = AnwarAndroidPalette.Outline
                selectedBorder = gold
                normalText = AnwarAndroidPalette.OnSurface
                selectedText = AnwarAndroidPalette.OnSurface
                textSize = 16f
                roseViewSize = 42
                roseArtworkSize = 31
            }
            TulipRowStyle.STATION -> {
                rowHeight = 66
                badgeWidth = 39
                badgeHeight = 43
                badgeRadius = 10
                badgeBorder = AnwarAndroidPalette.Outline
                badgeBackground = AnwarAndroidPalette.SurfaceVariant
                badgeCircle = false
                cardRadius = 13
                normalStart = AnwarAndroidPalette.SurfaceVariant
                normalEnd = AnwarAndroidPalette.PrimaryContainer
                selectedStart = AnwarAndroidPalette.Primary
                selectedEnd = AnwarAndroidPalette.PrimaryDark
                normalBorder = AnwarAndroidPalette.Outline
                selectedBorder = AnwarAndroidPalette.PrimaryDark
                normalText = AnwarAndroidPalette.OnSurface
                selectedText = Color.WHITE
                textSize = 14f
                roseViewSize = 42
                roseArtworkSize = 31
            }
            TulipRowStyle.LESSON -> {
                rowHeight = 60
                badgeWidth = 36
                badgeHeight = 38
                badgeRadius = 9
                badgeBorder = AnwarAndroidPalette.Outline
                badgeBackground = AnwarAndroidPalette.SurfaceVariant
                badgeCircle = false
                cardRadius = 12
                normalStart = AnwarAndroidPalette.SurfaceVariant
                normalEnd = AnwarAndroidPalette.PrimaryContainer
                selectedStart = AnwarAndroidPalette.Primary
                selectedEnd = AnwarAndroidPalette.PrimaryDark
                normalBorder = AnwarAndroidPalette.Outline
                selectedBorder = AnwarAndroidPalette.PrimaryDark
                normalText = AnwarAndroidPalette.OnSurface
                selectedText = Color.WHITE
                textSize = 13f
                roseViewSize = 36
                roseArtworkSize = 28
            }
        }

        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(11), dp(7), dp(11), dp(7))
            background = GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                intArrayOf(
                    if (selected) selectedStart else normalStart,
                    if (selected) selectedEnd else normalEnd
                )
            ).apply {
                cornerRadius = dp(cardRadius).toFloat()
                setStroke(dp(1), if (selected) selectedBorder else normalBorder)
            }
        }
        row.layoutParams = AbsListView.LayoutParams(
            AbsListView.LayoutParams.MATCH_PARENT,
            dp(rowHeight)
        )
        row.addView(
            NativeAudioArtwork.badge(
                this,
                widthDp = badgeWidth,
                heightDp = badgeHeight,
                radiusDp = badgeRadius,
                borderColor = badgeBorder,
                backgroundColor = badgeBackground,
                circular = badgeCircle
            ),
            LinearLayout.LayoutParams(dp(badgeWidth), dp(badgeHeight))
        )
        val name = text(label, textSize, if (selected) selectedText else normalText, true).apply {
            gravity = Gravity.CENTER_VERTICAL
            maxLines = 2
        }
        row.addView(
            name,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply {
                marginStart = dp(10)
                marginEnd = dp(6)
            }
        )
        if (roseClick != null) {
            val rose = NativeRosePlayButton(
                context = this,
                itemLabel = label,
                viewSizeDp = roseViewSize,
                artworkSizeDp = roseArtworkSize,
                onClick = roseClick
            )
            rose.setPlaybackActive(rosePlaying, animate = animateRose)
            row.addView(
                rose,
                LinearLayout.LayoutParams(dp(roseViewSize), dp(roseViewSize)).apply {
                    marginStart = dp(2)
                    marginEnd = dp(2)
                }
            )
        }
        return row
    }

    private fun consumePendingRoseBloom(key: String): Boolean =
        pendingRoseBloomKeys.remove(key)

    private fun pendingRoseBloomKeyFor(mediaId: String): String? = when {
        mediaId.startsWith("quran:") -> {
            val edition = reciters.firstOrNull { mediaId.startsWith("quran:${it.serverUrl}:") }
            edition?.let { "quran:${it.serverUrl}" }
        }
        mediaId.startsWith("radio:") -> mediaId
        mediaId.startsWith("lesson:") -> mediaId
        mediaId.startsWith("ibtihal:") -> mediaId
        else -> null
    }

    private fun sectionTitle(value: String) = text(value, 17f, green, true, top = 12, bottom = 5)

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
        const val QURAN_PLAY_MODE_CONTINUOUS = "continuous"
        const val QURAN_PLAY_MODE_SINGLE = "single"
    }
}
