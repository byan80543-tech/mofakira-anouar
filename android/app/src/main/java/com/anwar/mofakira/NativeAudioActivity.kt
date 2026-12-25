package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Intent
import android.widget.Button
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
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
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaService
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import com.anwar.mofakira.playback.NativeLocalAudioLibrary
import com.anwar.mofakira.playback.LocalAudioTrack
import com.anwar.mofakira.playback.NativeQuranLocalArchive
import com.anwar.mofakira.playback.LocalQuranReciter
import com.anwar.mofakira.playback.LocalQuranTrack
import com.anwar.mofakira.playback.RecordingRightsStatus
import com.google.common.util.concurrent.ListenableFuture
import java.util.Locale
import java.util.concurrent.Executor

/**
 * Unified native audio library:
 * Quran recitations, local Zain Biladi recordings, Tawhid lessons and selected devotional recordings.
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
    private var stationListView: ListView? = null
    private var lessonListView: ListView? = null
    private val devotionalRoseButtons = mutableListOf<Pair<String, NativeRosePlayButton>>()
    private val pendingRoseBloomKeys = mutableSetOf<String>()
    private var lastRosePlaybackMediaId: String? = null
    private var lastRosePlaybackWasPlaying = false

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
            statusText.text = "تعذّر تشغيل الملف المحلي أو التحقق من سلامته. اختر تسجيلاً آخر."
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
        val title = text("المكتبة الصوتية", 20f, navy, true)
        header.addView(title, LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginEnd = dp(10) })
        root.addView(header)
        root.addView(text(
            "مكتبة صوتية محلية موحدة للقرآن ودروس التوحيد وتسجيلات زين بلادي والابتهالات.",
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
        renderMode()
    }

    private fun renderMode() {
        stationListView = null
        lessonListView = null
        devotionalRoseButtons.clear()
        contentArea.removeAllViews()
        tabButtons.forEach { (key, button) ->
            val selected = key == mode
            button.backgroundTintList = android.content.res.ColorStateList.valueOf(
                if (selected) navy else AnwarAndroidPalette.SurfaceVariant
            )
            button.setTextColor(if (selected) Color.WHITE else navy)
        }
        when (mode) {
            MODE_QURAN -> renderQuran()
            MODE_RADIO -> renderRadio()
            MODE_LESSONS -> renderLessons()
            MODE_IBTIHALAT -> renderIbtihalat()
        }
    }

    /** Quran is a native, offline-first screen. No legacy web catalogue or stream controls. */
    private fun renderQuran() {
        contentArea.addView(sectionTitle("القرآن الكريم"))
        contentArea.addView(text("مكتبة التلاوات المحلية · المغرب أولاً", 12f, muted, bottom = 8))
        renderOfflineQuranLibrary()
        renderExistingQuranDownloads()
        renderLocalAudioCollection(
            category = "quran",
            heading = "التلاوات المحفوظة على الجهاز",
            importLabel = "إضافة تلاوة من ملفات الجهاز",
            emptyMessage = "أضف تسجيلًا صوتيًا محفوظًا على جهازك ليظهر هنا ويعمل دون اتصال."
        )
    }

    /** Shows only recordings that are actually bundled and rights-approved. */
    private fun renderOfflineQuranLibrary() {
        val reciters = runCatching { OfflineQuranCatalog.load(this) }.getOrElse {
            contentArea.addView(text(
                "تعذّر قراءة فهرس المكتبة المحلية.",
                12f, muted, bottom = 8
            ))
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

        contentArea.addView(text("المحفوظ محلياً داخل التطبيق", 14f, navy, true, top = 4, bottom = 7))
        if (playableReciters.isEmpty()) {
            contentArea.addView(text(
                "لا توجد تسجيلات مغربية معتمدة مضمّنة في هذه النسخة.",
                11f, muted, bottom = 8
            ))
            return
        }

        playableReciters.forEach { (reciter, approved) ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(14), dp(12), dp(14), dp(12))
                background = rounded(Color.WHITE, 14, AnwarAndroidPalette.Outline)
            }
            val heading = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            val name = text(reciter.name, 15f, navy, true)
            heading.addView(name, LinearLayout.LayoutParams(0, -2, 1f))
            card.addView(heading)
            card.addView(text(reciter.narration, 12f, green, true, top = 7))
            if (reciter.style.isNotBlank()) {
                card.addView(text(reciter.style, 11f, muted, top = 3))
            }
            card.addView(text(
                "تسجيلات محلية معتمدة: ${approved.size}",
                10f, muted, top = 8, bottom = 6
            ))
            approved.forEach { track ->
                val surahName = NativeMediaCatalog.surahNames.getOrNull(track.surahNumber - 1)
                    ?: ("السورة " + track.surahNumber)
                card.addView(actionButton("تشغيل محلي · " + surahName, Color.WHITE, navy) {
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
                }, marginTop(dp(6)))
            }
            contentArea.addView(card, marginTop(dp(8)))
        }
    }

    private fun renderRadio() {
        contentArea.addView(sectionTitle("إذاعة زين بلادي"))
        contentArea.addView(text(
            "مكتبة تسجيلات صوتية محلية باسم إذاعة زين بلادي. التشغيل من ملفات الجهاز فقط، دون بث أو اتصال شبكي.",
            12f, muted, bottom = 8
        ))
        renderLocalAudioCollection(
            category = "zain-biladi",
            heading = "التسجيلات المحلية",
            importLabel = "إضافة تسجيل صوتي من الجهاز",
            emptyMessage = "أضف ملفًا صوتيًا من جهازك لتشغيله هنا."
        )
    }

    private fun renderLessons() {
        contentArea.addView(sectionTitle("دروس التوحيد والمحاضرات"))
        contentArea.addView(text(
            "دروس علمية عامة مرتبة بحسب الشارح. تُحفظ الملفات داخل التطبيق وتعمل دون اتصال.",
            12f, muted, bottom = 8
        ))
        renderLocalAudioCollection(
            category = "tawhid",
            heading = "الدروس المحفوظة",
            importLabel = "إضافة درس صوتي من الجهاز",
            emptyMessage = "أضف ملفات الدروس الصوتية من جهازك، مع كتابة اسم الشارح وعنوان الدرس."
        )
    }

    private fun renderIbtihalat() {
        contentArea.addView(sectionTitle("الابتهالات"))
        contentArea.addView(text("تسجيلات محلية محفوظة داخل مفكرة أنوار.", 12f, muted, bottom = 8))
        renderLocalAudioCollection(
            category = "devotional",
            heading = "المحفوظ محلياً",
            importLabel = "إضافة ابتهال صوتي من الجهاز",
            emptyMessage = "أضف ملفات الابتهالات الصوتية من جهازك لتشغيلها محلياً."
        )
    }

    private fun renderExistingQuranDownloads() {
        val loading = text("جارٍ فحص التلاوات المحفوظة محلياً…", 11f, muted, top = 8)
        contentArea.addView(loading)
        Thread({
            val reciters = NativeQuranLocalArchive.load(applicationContext)
            runOnUiThread {
                if (isFinishing || isDestroyed || loading.parent !== contentArea) return@runOnUiThread
                val insertionIndex = contentArea.indexOfChild(loading)
                contentArea.removeView(loading)
                if (reciters.isEmpty()) return@runOnUiThread
                var index = insertionIndex
                contentArea.addView(sectionTitle("تلاوات سبق حفظها على الجهاز"), index++)
                reciters.forEach { reciter ->
                    val card = LinearLayout(this).apply {
                        orientation = LinearLayout.VERTICAL
                        layoutDirection = View.LAYOUT_DIRECTION_RTL
                        setPadding(dp(14), dp(12), dp(14), dp(12))
                        background = rounded(Color.WHITE, 14, AnwarAndroidPalette.Outline)
                    }
                    card.addView(text("${reciter.displayName} — ${reciter.narration}", 15f, navy, true, bottom = 7))
                    reciter.tracks.forEach { track ->
                        val surahName = NativeMediaCatalog.surahNames
                            .getOrNull(track.surahNumber - 1) ?: "السورة ${track.surahNumber}"
                        val row = LinearLayout(this).apply {
                            orientation = LinearLayout.HORIZONTAL
                            layoutDirection = View.LAYOUT_DIRECTION_RTL
                            gravity = Gravity.CENTER_VERTICAL
                        }
                        row.addView(text("${track.surahNumber.toString().padStart(3, '0')} · $surahName", 13f, navy, true),
                            LinearLayout.LayoutParams(0, -2, 1f))
                        row.addView(actionButton("تشغيل", AnwarAndroidPalette.SurfaceVariant, navy) {
                            playLocalQuranTrack(reciter, track, surahName)
                        }, LinearLayout.LayoutParams(dp(88), dp(48)).apply { marginStart = dp(6) })
                        card.addView(row, marginTop(dp(6)))
                    }
                    contentArea.addView(card, index++, marginTop(dp(8)))
                }
            }
        }, "Anwar-Quran-Local-Archive").start()
    }

    private fun playLocalQuranTrack(
        reciter: LocalQuranReciter,
        track: LocalQuranTrack,
        surahName: String
    ) {
        val player = controller ?: return notConnected()
        val title = "${track.surahNumber.toString().padStart(3, '0')} · $surahName"
        val item = mediaItem(
            id = "local-quran:${reciter.displayName}:${track.surahNumber}",
            url = Uri.fromFile(track.file).toString(),
            title = title,
            artist = "${reciter.displayName} — ${reciter.narration}",
            album = "تلاوات القرآن المحفوظة محلياً"
        )
        startPlaylist(player, listOf(item), 0, title)
    }

    private fun renderLocalAudioCollection(
        category: String,
        heading: String,
        importLabel: String,
        emptyMessage: String
    ) {
        contentArea.addView(sectionTitle(heading))
        contentArea.addView(actionButton(importLabel, gold, navy) {
            promptLocalAudioImport(category)
        }, marginTop(dp(4)))
        val loading = text("جارٍ التحقق من التسجيلات المحلية…", 11f, muted, top = 8)
        contentArea.addView(loading)
        Thread({
            val tracks = NativeLocalAudioLibrary.list(applicationContext, category)
            runOnUiThread {
                if (isFinishing || isDestroyed || loading.parent !== contentArea) return@runOnUiThread
                contentArea.removeView(loading)
                renderLocalTrackRows(tracks, emptyMessage)
            }
        }, "Anwar-Local-Audio-Index").start()
    }

    private fun renderLocalTrackRows(
        tracks: List<LocalAudioTrack>,
        emptyMessage: String
    ) {
        if (tracks.isEmpty()) {
            contentArea.addView(text(emptyMessage, 12f, muted, top = 10, bottom = 10))
            return
        }
        tracks.groupBy { it.author }.forEach { (author, authorTracks) ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(14), dp(12), dp(14), dp(12))
                background = rounded(Color.WHITE, 14, AnwarAndroidPalette.Outline)
            }
            card.addView(text(author, 15f, navy, true, bottom = 7))
            authorTracks.forEach { track ->
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    gravity = Gravity.CENTER_VERTICAL
                }
                val copy = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                }
                copy.addView(text(track.title, 13f, navy, true))
                copy.addView(text("${track.sizeBytes / (1024 * 1024)} م.ب", 10f, muted, top = 2))
                row.addView(copy, LinearLayout.LayoutParams(0, -2, 1f))
                row.addView(actionButton("تشغيل", AnwarAndroidPalette.SurfaceVariant, navy) {
                    playLocalTrack(track)
                }, LinearLayout.LayoutParams(dp(88), dp(48)).apply { marginStart = dp(6) })
                card.addView(row, marginTop(dp(6)))
            }
            contentArea.addView(card, marginTop(dp(8)))
        }
    }

    private fun promptLocalAudioImport(category: String) {
        val titleInput = EditText(this).apply {
            hint = "عنوان التسجيل (اختياري، يُستخرج من اسم الملف)"
            setSingleLine(true)
            textSize = 15f
        }
        val authorInput = EditText(this).apply {
            hint = when (category) {
                "quran" -> "اسم القارئ والرواية"
                "tawhid" -> "اسم الشارح"
                "zain-biladi" -> "اسم الإذاعة أو مصدر التسجيل"
                else -> "اسم المنشد أو صاحب التسجيل"
            }
            setSingleLine(true)
            textSize = 15f
        }
        val fields = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(20), dp(8), dp(20), dp(4))
            addView(titleInput, matchWrap(dp(54)))
            addView(authorInput, marginTop(dp(8)))
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle("إضافة ملف صوتي محلي")
            .setView(fields)
            .setNegativeButton("إلغاء", null)
            .setPositiveButton("اختيار الملف", null)
            .create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val title = titleInput.text.toString().trim()
                val author = authorInput.text.toString().trim()
                if (author.isBlank()) {
                    statusText.text = "أدخل اسم القارئ أو الشارح أو صاحب التسجيل."
                    return@setOnClickListener
                }
                pendingImportCategory = category
                pendingImportTitle = title
                pendingImportAuthor = author
                dialog.dismiss()
                val picker = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "audio/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, arrayOf(
                        "audio/mpeg", "audio/mp4", "audio/aac", "audio/wav",
                        "audio/ogg", "audio/opus", "audio/flac"
                    ))
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivityForResult(picker, REQUEST_LOCAL_AUDIO)
            }
        }
        dialog.show()
    }

    private var pendingImportCategory: String? = null
    private var pendingImportTitle: String = ""
    private var pendingImportAuthor: String = ""

    @Deprecated("Use the Android document picker result for local audio import.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_LOCAL_AUDIO || resultCode != RESULT_OK) return
        val clip = data?.clipData
        val selectedUris = if (clip != null) {
            (0 until clip.itemCount).map { clip.getItemAt(it).uri }
        } else {
            listOfNotNull(data?.data)
        }
        if (selectedUris.isEmpty()) return
        val category = pendingImportCategory ?: return
        val title = pendingImportTitle
        val author = pendingImportAuthor
        pendingImportCategory = null
        statusText.text = "جارٍ التحقق من الملفات المحلية وحفظها داخل المكتبة…"
        Thread({
            val importedCount = selectedUris.count { uri ->
                NativeLocalAudioLibrary.importTrack(
                    applicationContext,
                    uri,
                    category,
                    if (selectedUris.size > 1) "" else title,
                    author
                ) != null
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                if (importedCount == 0) {
                    statusText.text = "لم يُستورد أي ملف. اختر ملفات صوتية محفوظة محلياً بصيغة مدعومة."
                    Toast.makeText(this, "تعذر استيراد الملفات المحددة", Toast.LENGTH_LONG).show()
                } else {
                    renderMode()
                    statusText.text = "حُفظ ${importedCount} ملف صوتي داخل التطبيق دون اتصال."
                    Toast.makeText(this, "أُضيف ${importedCount} ملف صوتي محلي", Toast.LENGTH_SHORT).show()
                }
            }
        }, "Anwar-Local-Audio-Import").start()
    }

    private fun playLocalTrack(track: LocalAudioTrack) {
        val player = controller ?: return notConnected()
        val item = mediaItem(
            id = "local-audio:${track.id}",
            url = track.uri.toString(),
            title = track.title,
            artist = track.author,
            album = "مكتبة مفكرة أنوار المحلية"
        )
        startPlaylist(player, listOf(item), 0, "${track.title} · ${track.author}")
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
                statusText.text = "المشغل الأصلي جاهز. اختر تسجيلاً محفوظاً على الجهاز."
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
        timeText.text = "${formatTime(position)} / ${if (knownDuration) formatTime(duration) else "مدة غير متاحة"}"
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
        statusText.text = "محرك الصوت المحلي غير جاهز بعد. أعد المحاولة بعد لحظات."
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
        // Quran entries are now rendered as rights-gated local tracks, not reciter rose controls.
        mediaId.startsWith("offline-quran:") -> null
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
    ): TextView = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 13f
        setTextColor(textColor)
        gravity = Gravity.CENTER
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        minimumHeight = dp(48)
        setPadding(dp(12), dp(8), dp(12), dp(8))
        backgroundTintList = android.content.res.ColorStateList.valueOf(backgroundColor)
        layoutDirection = View.LAYOUT_DIRECTION_RTL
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
        private const val REQUEST_LOCAL_AUDIO = 7104
    }
}
