package com.anwar.mofakira

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.app.AlertDialog
import android.content.Context
import android.content.res.Configuration
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.LinearGradient
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.text.TextUtils
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.round
import kotlin.math.sin

internal data class NativeProsodyClockUiState(
    val meter: NativeClockMeter,
    val foot: NativeClockFoot,
    val tick: NativeClockTick,
    val activeSlot: Int,
    val motionStep: Int,
    val currentIndex: Int,
    val totalSteps: Int,
    val completedCycles: Int,
    val wantsToRun: Boolean,
    val autoJumpMeters: Boolean,
    val stepPauseMs: Int,
    val explanation: String
)

internal interface NativeProsodyClockActions {
    fun onBack()
    fun onSelectMeter(key: String)
    fun onSelectStation(station: Int)
    fun onNext()
    fun onPrevious()
    fun onPlayPause()
    fun onReset()
    fun onToggleAutoJump()
    fun onSelectPause(milliseconds: Int)
}

/**
 * Compact Android-native instrument.
 * The UI is made from platform Views. The dial is one custom Canvas view:
 * its hand, selected station and centre reading share one animation timeline.
 */
internal class NativeProsodyClockUi(
    context: Context,
    private val catalog: NativeProsodyClockCatalog,
    private val actions: NativeProsodyClockActions
) : FrameLayout(context) {

    internal val dialView = NativeProsodyDialView(
        context = context,
        onStationSelected = actions::onSelectStation,
        onAdvance = actions::onNext
    )

    private val meterButton = makePill("اختر البحر", 15f)
    private val cyclesLabel = makeText("الدورات ٠", 10f, MUTED, bold = true)
    private val footName = makeText("", 19f, INK, bold = true, serif = true)
    private val footPosition = makeText("", 10f, MUTED, bold = true)
    private val explanation = makeText("", 10f, MUTED)
    private val tokenRow = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutDirection = View.LAYOUT_DIRECTION_RTL
    }
    private val tokenViews = mutableListOf<TextView>()
    private val tokenNormalBackgrounds = mutableListOf<GradientDrawable>()
    private val tokenActiveBackgrounds = mutableListOf<GradientDrawable>()
    private val tokenSymbols = mutableListOf<String>()
    private var renderedFootSignature: String? = null
    private val tokenScroll = HorizontalScrollView(context).apply {
        isHorizontalScrollBarEnabled = false
        overScrollMode = View.OVER_SCROLL_NEVER
        addView(tokenRow, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ))
    }

    private val previousButton = makeAction("السابق", SECONDARY, 11f) { actions.onPrevious() }
    private val nextButton = makeAction("الخطوة التالية", PRIMARY, 11f) { actions.onNext() }
    private val playButton = makeAction("إيقاف مؤقت", ACCENT, 11f) { actions.onPlayPause() }
    private val speedButton = makeAction("السرعة ٢ ث", SECONDARY, 10f) { showPauseOptions() }
    private val autoButton = makeAction("تنقّل تلقائي", SECONDARY, 10f) { actions.onToggleAutoJump() }
    private val guideButton = makeAction("الدليل", SECONDARY, 10f) { showGuide() }
    private val resetButton = makeAction("إعادة", SECONDARY, 10f) { actions.onReset() }

    private var displayedState: NativeProsodyClockUiState? = null
    private val landscape = resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE

    init {
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        setBackgroundColor(PAPER)
        if (landscape) buildLandscape() else buildPortrait()
        meterButton.setOnClickListener { showMeters() }
    }

    fun render(state: NativeProsodyClockUiState, animate: Boolean) {
        cyclesLabel.text = "الدورات " + arabicNumber(state.completedCycles)
        playButton.text = if (state.wantsToRun) "إيقاف مؤقت" else "استئناف"
        autoButton.text = if (state.autoJumpMeters) "تلقائي ✓" else "تثبيت البحر"
        speedButton.text = "كل " + pauseLabel(state.stepPauseMs)

        val stations = catalog.window(state.currentIndex, state.activeSlot, state.autoJumpMeters)
        dialView.setReading(state.tick, state.motionStep, stations, animate) {
            applyReading(state)
        }
    }

    private fun applyReading(state: NativeProsodyClockUiState) {
        displayedState = state
        meterButton.text = "بحر " + state.meter.name + "   ▾"
        footName.text = state.foot.vocalized
        footPosition.text =
            "الحرف " + arabicNumber(state.tick.letterIndex + 1) + " من " +
                arabicNumber(state.tick.footLetterCount) + "   •   التفعيلة " +
                arabicNumber(state.tick.footIndex + 1) + " من " + arabicNumber(state.meter.feet.size)
        explanation.text = state.explanation
        renderFootTokens(state.foot, state.tick.letterIndex)
    }

    private fun renderFootTokens(foot: NativeClockFoot, activeLetter: Int) {
        val signature = foot.key + "|" + foot.pattern + "|" + foot.letters.joinToString("|")
        if (renderedFootSignature != signature || tokenViews.size != foot.letters.size) {
            renderedFootSignature = signature
            tokenRow.removeAllViews()
            tokenViews.clear()
            tokenNormalBackgrounds.clear()
            tokenActiveBackgrounds.clear()
            tokenSymbols.clear()

            foot.letters.forEachIndexed { index, letter ->
                val symbol = if (foot.pattern[index] == '1') "/" else "0"
                val token = TextView(context).apply {
                    text = letter + "\n" + symbol
                    gravity = Gravity.CENTER
                    textDirection = View.TEXT_DIRECTION_RTL
                    textSize = 12f
                    typeface = Typeface.create("serif", Typeface.BOLD)
                    setPadding(dp(8), dp(2), dp(8), dp(2))
                    minWidth = dp(38)
                }
                tokenViews += token
                tokenSymbols += symbol
                tokenNormalBackgrounds += rounded(SURFACE, BORDER, 11f)
                tokenActiveBackgrounds += rounded(GOLD_SOFT, GOLD, 11f)
                tokenRow.addView(token, LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    dp(if (landscape) 34 else 40)
                ).apply {
                    marginStart = dp(4)
                    marginEnd = dp(2)
                })
            }
        }

        tokenViews.forEachIndexed { index, token ->
            val active = index == activeLetter
            token.setTextColor(
                if (active) INK
                else if (tokenSymbols[index] == "/") GOLD_DARK else GREEN
            )
            token.background = if (active) tokenActiveBackgrounds[index] else tokenNormalBackgrounds[index]
        }
        tokenScroll.post { tokenScroll.fullScroll(View.FOCUS_RIGHT) }
    }

    private fun buildPortrait() {
        val column = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(12), dp(6), dp(12), dp(8))
        }
        addView(column, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))

        column.addView(buildHeader(false), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(46)
        ))
        column.addView(meterButton, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(42)
        ).apply { topMargin = dp(5) })
        column.addView(dialView, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ).apply {
            topMargin = dp(2)
            bottomMargin = dp(1)
        })
        column.addView(buildReadingPanel(false), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(3) })
        column.addView(buildControls(false), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(46)
        ).apply { topMargin = dp(5) })
        column.addView(buildSettings(false), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(38)
        ).apply { topMargin = dp(4) })
    }

    private fun buildLandscape() {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(dp(6), dp(5), dp(6), dp(5))
        }
        addView(row, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        row.addView(dialView, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1.04f))

        val controls = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(5), 0, dp(5), 0)
        }
        val scroll = ScrollView(context).apply {
            isVerticalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            addView(controls, FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
            ))
        }
        row.addView(scroll, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 0.96f))

        controls.addView(buildHeader(true), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(28)
        ))
        controls.addView(meterButton, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(32)
        ).apply { topMargin = dp(3) })
        controls.addView(buildReadingPanel(true), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(4) })
        controls.addView(buildControls(true), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(36)
        ).apply { topMargin = dp(4) })
        controls.addView(buildSettings(true), LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(30)
        ).apply { topMargin = dp(4) })
    }

    private fun buildHeader(compact: Boolean): View {
        val header = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(8), dp(4), dp(8), dp(4))
            background = GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                intArrayOf(AnwarAndroidPalette.PrimaryDark, AnwarAndroidPalette.Primary)
            ).apply { cornerRadius = dp(14).toFloat() }
        }
        val titles = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
        }
        titles.addView(makeText("ساعة العَروض", if (compact) 15f else 18f, Color.WHITE, bold = true))
        if (!compact) titles.addView(makeText("قراءة الإيقاع حرفًا بحرف", 10f, AnwarAndroidPalette.SurfaceVariant))
        header.addView(titles, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f))
        cyclesLabel.textSize = if (compact) 8f else 9f
        cyclesLabel.setTextColor(Color.WHITE)
        cyclesLabel.setPadding(dp(7), 0, dp(7), 0)
        cyclesLabel.background = rounded(AnwarAndroidPalette.Secondary, AnwarAndroidPalette.Outline, 10f)
        header.addView(cyclesLabel, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, if (compact) dp(23) else dp(28)
        ).apply { marginEnd = dp(5) })
        header.addView(makeAction("رجوع", AnwarAndroidPalette.Surface, if (compact) 9f else 10f) {
            actions.onBack()
        }.apply { minWidth = dp(if (compact) 42 else 58) },
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, if (compact) dp(26) else dp(34)))
        return header
    }

    private fun buildReadingPanel(compact: Boolean): View {
        val panel = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(
                dp(if (compact) 7 else 10),
                dp(if (compact) 5 else 8),
                dp(if (compact) 7 else 10),
                dp(if (compact) 5 else 8)
            )
            background = rounded(SURFACE, BORDER, 15f)
        }
        val top = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        top.addView(footName, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(footPosition, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
        ))
        panel.addView(top)
        explanation.maxLines = if (compact) 1 else 2
        explanation.ellipsize = TextUtils.TruncateAt.END
        panel.addView(explanation, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(2) })
        panel.addView(tokenScroll, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(if (compact) 35 else 42)
        ).apply { topMargin = dp(3) })
        return panel
    }

    private fun buildControls(compact: Boolean): View {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        row.addView(nextButton, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1.15f).apply {
            marginEnd = dp(4)
        })
        row.addView(playButton, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply {
            marginEnd = dp(4)
        })
        row.addView(previousButton, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 0.9f))
        nextButton.textSize = if (compact) 10f else 11f
        playButton.textSize = if (compact) 10f else 11f
        previousButton.textSize = if (compact) 9f else 10f
        return row
    }

    private fun buildSettings(compact: Boolean): View {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        val buttons = listOf(speedButton, autoButton, resetButton, guideButton)
        buttons.forEachIndexed { index, button ->
            button.textSize = if (compact) 8.5f else 9.5f
            row.addView(button, LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.MATCH_PARENT,
                1f
            ).apply {
                if (index != buttons.lastIndex) marginEnd = dp(4)
            })
        }
        return row
    }

    private fun showMeters() {
        val labels = catalog.meters.map { "بحر " + it.name }.toTypedArray()
        AlertDialog.Builder(context)
            .setTitle("اختر البحر")
            .setItems(labels) { _, which -> actions.onSelectMeter(catalog.meters[which].key) }
            .show()
    }

    private fun showPauseOptions() {
        val pauses = listOf(1000, 1500, 2000, 3000)
        val labels = pauses.map(::pauseLabel).toTypedArray()
        AlertDialog.Builder(context)
            .setTitle("الفاصل بين الخطوات")
            .setSingleChoiceItems(labels, pauses.indexOf(displayedState?.stepPauseMs ?: 2000)) { dialog, which ->
                actions.onSelectPause(pauses[which])
                dialog.dismiss()
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun showGuide() {
        val units = catalog.units
        val labels = units.map { it.title + "  ·  " + it.pattern }.toTypedArray()
        AlertDialog.Builder(context)
            .setTitle("الوحدات الإيقاعية")
            .setItems(labels) { _, which ->
                AlertDialog.Builder(context)
                    .setTitle(units[which].title)
                    .setMessage(
                        "النمط: " + units[which].pattern +
                            "\n\nتتكون التفعيلة من تعاقب المتحرك (/) والساكن (0)."
                    )
                    .setPositiveButton("تم", null)
                    .show()
            }
            .setNeutralButton("شرح المحطة الحالية") { _, _ ->
                val message = displayedState?.explanation ?: "اختر محطة لعرض شرحها."
                AlertDialog.Builder(context)
                    .setTitle("الحرف والرمز")
                    .setMessage(message)
                    .setPositiveButton("تم", null)
                    .show()
            }
            .show()
    }

    private fun makeText(
        value: String,
        size: Float,
        color: Int,
        bold: Boolean = false,
        serif: Boolean = false
    ): TextView = TextView(context).apply {
        text = value
        textSize = size
        setTextColor(color)
        gravity = Gravity.CENTER_VERTICAL
        if (bold) setTypeface(
            if (serif) Typeface.create("serif", Typeface.BOLD) else Typeface.DEFAULT,
            Typeface.BOLD
        ) else if (serif) {
            typeface = Typeface.create("serif", Typeface.NORMAL)
        }
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
        textDirection = View.TEXT_DIRECTION_RTL
    }

    private fun makePill(value: String, size: Float): TextView =
        makeText(value, size, INK, bold = true).apply {
            gravity = Gravity.CENTER
            setPadding(dp(8), dp(2), dp(8), dp(2))
            background = RippleDrawable(
                ColorStateList.valueOf(Color.argb(36, 24, 55, 47)),
                rounded(SURFACE, BORDER, 13f),
                null
            )
            isClickable = true
            isFocusable = true
        }

    private fun makeAction(
        value: String,
        fill: Int,
        size: Float,
        action: () -> Unit
    ): TextView = TextView(context).apply {
        text = value
        textSize = size
        setTextColor(if (fill == PRIMARY || fill == ACCENT) Color.WHITE else INK)
        gravity = Gravity.CENTER
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        setPadding(dp(7), dp(2), dp(7), dp(2))
        background = RippleDrawable(
            ColorStateList.valueOf(Color.argb(36, 24, 55, 47)),
            rounded(fill, if (fill == PRIMARY) PRIMARY else BORDER, 13f),
            null
        )
        isClickable = true
        isFocusable = true
        setOnClickListener {
            performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
            animate().cancel()
            scaleX = 0.97f
            scaleY = 0.97f
            animate().scaleX(1f).scaleY(1f)
                .setDuration(135)
                .setInterpolator(DecelerateInterpolator())
                .start()
            action()
        }
    }

    private fun rounded(fill: Int, stroke: Int, radius: Float): GradientDrawable =
        GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(radius).toFloat()
            setStroke(dp(1), stroke)
        }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density + 0.5f).toInt()
    private fun dp(value: Float): Int = (value * resources.displayMetrics.density + 0.5f).toInt()

    private fun pauseLabel(milliseconds: Int): String = when (milliseconds) {
        1000 -> "١ ث"
        1500 -> "١٫٥ ث"
        2000 -> "٢ ث"
        3000 -> "٣ ث"
        else -> "٢ ث"
    }

    companion object {
        private val PAPER = AnwarAndroidPalette.Background
        private val SURFACE = AnwarAndroidPalette.Surface
        private val INK = AnwarAndroidPalette.OnSurface
        private val MUTED = AnwarAndroidPalette.Muted
        private val GREEN = AnwarAndroidPalette.Secondary
        private val GOLD = AnwarAndroidPalette.Tertiary
        private val GOLD_DARK = AnwarAndroidPalette.PrimaryDark
        private val GOLD_SOFT = AnwarAndroidPalette.PrimaryContainer
        private val BORDER = AnwarAndroidPalette.Outline
        private val PRIMARY = AnwarAndroidPalette.Primary
        private val SECONDARY = AnwarAndroidPalette.SurfaceVariant
        private val ACCENT = AnwarAndroidPalette.Tertiary
    }
}

/**
 * The native clock face keeps its existing mechanical dial and pointer.
 * Each of the twelve stations pairs its prosody symbol with the Arabic letter
 * supplied by the canonical clock catalog.
 */
internal class NativeProsodyDialView(
    context: Context,
    private val onStationSelected: (Int) -> Unit,
    private val onAdvance: () -> Unit
) : View(context) {

    private val density = resources.displayMetrics.density
    private val rimPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val facePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val tickPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val stationSymbolPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    private val stationLetterPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create("serif", Typeface.NORMAL)
    }
    private val stationGuidePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val stationFillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val stationStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
    }
    // Individual gold medallions keep Arabic letters legible over the dial's
    // minute marks without moving the stations or changing the clock geometry.
    private val letterBadgeShadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0x26000000
        style = Paint.Style.FILL
    }
    private val letterBadgeFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val letterBadgeStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
    }
    private val handShapePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val handShadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0x30000000
        style = Paint.Style.FILL
    }
    private val handHighlightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xBFEAF3F5.toInt()
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val handPath = Path()
    private val hubPaint = Paint(Paint.ANTI_ALIAS_FLAG)

    private var rimShader: Shader? = null
    private var faceShader: Shader? = null
    private var handShader: Shader? = null
    private var displayedTick: NativeClockTick? = null
    private var displayedStations: List<NativeClockTick> = emptyList()
    private var rotationDegrees = 0f
    private var animator: ValueAnimator? = null
    private var touchRegion = TOUCH_NONE
    private var lastTouchAngle = 0f
    private var dragRotation = 0f
    private var dragMoved = false
    private var lastDragSlot = 0
    private var downX = 0f
    private var downY = 0f
    private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop.toFloat()

    init {
        isClickable = true
        isFocusable = true
        contentDescription = "ساعة العروض ذات اثنتي عشرة محطة. المس القرص لاختيار محطة، أو المركز للتقدم."
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        val side = minOf(w.toFloat(), h.toFloat())
        if (side <= 0f) return
        val cx = w / 2f
        val cy = h / 2f
        val radius = side * 0.465f
        rimShader = RadialGradient(
            cx - radius * 0.24f,
            cy - radius * 0.30f,
            radius * 1.52f,
            intArrayOf(AnwarAndroidPalette.PrimaryContainer, AnwarAndroidPalette.Primary, AnwarAndroidPalette.PrimaryDark, AnwarAndroidPalette.Tertiary),
            null,
            Shader.TileMode.CLAMP
        )
        faceShader = RadialGradient(
            cx - radius * 0.23f,
            cy - radius * 0.28f,
            radius * 1.42f,
            intArrayOf(AnwarAndroidPalette.Surface, AnwarAndroidPalette.Background, AnwarAndroidPalette.SurfaceVariant),
            null,
            Shader.TileMode.CLAMP
        )
        handShader = LinearGradient(
            cx - radius * 0.015f,
            cy + radius * 0.28f,
            cx + radius * 0.015f,
            cy - radius * 0.72f,
            intArrayOf(
                AnwarAndroidPalette.PrimaryDark,
                AnwarAndroidPalette.Primary,
                AnwarAndroidPalette.Tertiary,
                AnwarAndroidPalette.PrimaryDark
            ),
            floatArrayOf(0f, 0.32f, 0.78f, 1f),
            Shader.TileMode.CLAMP
        )
    }

    fun setReading(
        tick: NativeClockTick,
        motionStep: Int,
        stations: List<NativeClockTick>,
        animate: Boolean,
        onSettled: () -> Unit
    ) {
        require(stations.size == 12) { "يجب أن يعرض قرص العروض اثنتي عشرة محطة." }
        animator?.cancel()
        val targetSlot = NativeClockMotion.stationForStep(motionStep, 12)
        val baseTarget = targetSlot * 30f
        val target = baseTarget + 360f * round((rotationDegrees - baseTarget) / 360f)
        if (!animate || width <= 0 || height <= 0 || abs(target - rotationDegrees) < 0.5f) {
            rotationDegrees = target
            displayedTick = tick
            displayedStations = stations
            contentDescription = dialDescription(tick, targetSlot)
            invalidate()
            onSettled()
            return
        }

        var cancelled = false
        val runningAnimator = ValueAnimator.ofFloat(rotationDegrees, target).apply {
            duration = (190f + abs(target - rotationDegrees) * 1.5f).toLong().coerceIn(190L, 360L)
            interpolator = DecelerateInterpolator(1.35f)
            addUpdateListener {
                rotationDegrees = it.animatedValue as Float
                invalidate()
            }
            addListener(object : AnimatorListenerAdapter() {
                override fun onAnimationCancel(animation: Animator) {
                    cancelled = true
                }

                override fun onAnimationEnd(animation: Animator) {
                    if (cancelled) return
                    rotationDegrees = target
                    displayedTick = tick
                    displayedStations = stations
                    contentDescription = dialDescription(tick, targetSlot)
                    invalidate()
                    onSettled()
                }
            })
        }
        this.animator = runningAnimator
        runningAnimator.start()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val side = minOf(width.toFloat(), height.toFloat())
        if (side <= 0f) return
        val cx = width / 2f
        val cy = height / 2f
        val radius = side * 0.465f

        rimPaint.shader = rimShader
        canvas.drawCircle(cx, cy, radius, rimPaint)
        rimPaint.shader = null

        facePaint.shader = faceShader
        canvas.drawCircle(cx, cy, radius - dp(5f), facePaint)
        facePaint.shader = null

        ringPaint.color = AnwarAndroidPalette.Surface
        ringPaint.strokeWidth = dp(2f)
        canvas.drawCircle(cx, cy, radius - dp(8f), ringPaint)
        ringPaint.color = AnwarAndroidPalette.Outline
        ringPaint.strokeWidth = dp(1f)
        canvas.drawCircle(cx, cy, radius - dp(13f), ringPaint)
        ringPaint.color = AnwarAndroidPalette.PrimaryContainer
        ringPaint.strokeWidth = dp(1f)
        canvas.drawCircle(cx, cy, radius * 0.46f, ringPaint)

        for (index in 0 until 60) {
            val major = index % 5 == 0
            val angle = Math.toRadians(index * 6.0 - 90.0)
            val outer = radius * 0.93f
            val inner = outer - if (major) radius * 0.075f else radius * 0.03f
            val startX = cx + cos(angle).toFloat() * inner
            val startY = cy + sin(angle).toFloat() * inner
            val endX = cx + cos(angle).toFloat() * outer
            val endY = cy + sin(angle).toFloat() * outer
            tickPaint.color = if (major) GREEN else AnwarAndroidPalette.Outline
            tickPaint.strokeWidth = if (major) dp(2f) else dp(1f)
            canvas.drawLine(startX, startY, endX, endY, tickPaint)
        }

        val activeSlot = NativeClockMotion.stationForAngle(rotationDegrees, 12)
        val numberRadius = radius * 0.755f
        val bubbleRadius = radius * 0.083f
        stationSymbolPaint.textSize = (radius * 0.14f).coerceAtLeast(dp(10f))
        stationLetterPaint.textSize = (radius * 0.135f).coerceAtLeast(dp(12f))

        // A fine guide ring gives the Arabic station letters their own clear track.
        // It is a visual guide only: station centres, clock motion and hand geometry stay unchanged.
        val letterTrackRadius = radius * 0.90f
        stationGuidePaint.color = AnwarAndroidPalette.Outline
        stationGuidePaint.alpha = 150
        stationGuidePaint.strokeWidth = dp(0.8f)
        canvas.drawCircle(cx, cy, letterTrackRadius, stationGuidePaint)
        displayedStations.forEachIndexed { stationIndex, station ->
            val angle = Math.toRadians(stationIndex * 30.0 - 90.0)
            val directionX = cos(angle).toFloat()
            val directionY = sin(angle).toFloat()
            val x = cx + directionX * numberRadius
            val y = cy + directionY * numberRadius
            val active = stationIndex == activeSlot
            stationFillPaint.color = if (active) AnwarAndroidPalette.PrimaryContainer else AnwarAndroidPalette.Surface
            canvas.drawCircle(x, y, bubbleRadius, stationFillPaint)
            stationStrokePaint.color = if (active) AnwarAndroidPalette.Primary else AnwarAndroidPalette.Outline
            stationStrokePaint.strokeWidth = if (active) dp(1.8f) else dp(0.8f)
            canvas.drawCircle(x, y, bubbleRadius, stationStrokePaint)

            // The slash/zero belongs inside the same station the hand points to.
            stationSymbolPaint.color = if (active) {
                AnwarAndroidPalette.PrimaryDark
            } else if (station.symbol == "/") {
                AnwarAndroidPalette.Tertiary
            } else {
                AnwarAndroidPalette.Primary
            }
            val symbolY = y - (stationSymbolPaint.fontMetrics.ascent + stationSymbolPaint.fontMetrics.descent) / 2f
            canvas.drawText(station.symbol, x, symbolY, stationSymbolPaint)

            // Gold Android-native letter medallion: the soft warm face masks
            // minute marks beneath it, while a dark bronze glyph keeps strong contrast.
            // The station centre remains on the original outer track.
            val letterRadius = letterTrackRadius
            val letterX = cx + directionX * letterRadius
            val letterY = cy + directionY * letterRadius
            val badgeRadius = (radius * if (active) 0.086f else 0.078f).coerceAtLeast(dp(6f))

            canvas.drawCircle(
                letterX + dp(0.5f),
                letterY + dp(1.2f),
                badgeRadius + dp(0.4f),
                letterBadgeShadowPaint
            )

            letterBadgeFillPaint.color = if (active) GOLD_BADGE_ACTIVE else GOLD_BADGE_SURFACE
            canvas.drawCircle(letterX, letterY, badgeRadius, letterBadgeFillPaint)

            letterBadgeStrokePaint.color = if (active) GOLD_BADGE_ACTIVE_STROKE else GOLD_BADGE_STROKE
            letterBadgeStrokePaint.strokeWidth = if (active) dp(1.5f) else dp(1.1f)
            canvas.drawCircle(letterX, letterY, badgeRadius, letterBadgeStrokePaint)

            // A restrained inner highlight gives the gold surface a polished,
            // tactile finish without reducing the glyph's contrast.
            letterBadgeStrokePaint.color = if (active) GOLD_BADGE_HIGHLIGHT_ACTIVE else GOLD_BADGE_HIGHLIGHT
            letterBadgeStrokePaint.strokeWidth = dp(0.65f)
            canvas.drawArc(
                letterX - badgeRadius * 0.68f,
                letterY - badgeRadius * 0.68f,
                letterX + badgeRadius * 0.68f,
                letterY + badgeRadius * 0.68f,
                205f,
                125f,
                false,
                letterBadgeStrokePaint
            )

            stationLetterPaint.color = if (active) GOLD_BADGE_TEXT_ACTIVE else GOLD_BADGE_TEXT
            stationLetterPaint.textSize = (radius * 0.145f).coerceAtLeast(dp(11f))
            stationLetterPaint.typeface = Typeface.create(
                "serif",
                Typeface.BOLD
            )
            val letterBaseline = letterY -
                (stationLetterPaint.fontMetrics.ascent + stationLetterPaint.fontMetrics.descent) / 2f
            canvas.drawText(station.letter, letterX, letterBaseline, stationLetterPaint)
        }

        // A shaped, tapered pointer with a counterweight and metallic highlight.
        // Canvas rotation preserves the same twelve-station motion model.
        handPath.reset()
        handPath.moveTo(cx - dp(2.2f), cy + radius * 0.17f)
        handPath.quadTo(cx - dp(1.6f), cy + radius * 0.05f, cx - dp(1.5f), cy - radius * 0.49f)
        handPath.quadTo(cx - dp(0.7f), cy - radius * 0.64f, cx, cy - radius * 0.73f)
        handPath.quadTo(cx + dp(0.7f), cy - radius * 0.64f, cx + dp(1.5f), cy - radius * 0.49f)
        handPath.quadTo(cx + dp(1.6f), cy + radius * 0.05f, cx + dp(2.2f), cy + radius * 0.17f)
        handPath.quadTo(cx + dp(1.8f), cy + radius * 0.28f, cx, cy + radius * 0.34f)
        handPath.quadTo(cx - dp(1.8f), cy + radius * 0.28f, cx - dp(2.2f), cy + radius * 0.17f)
        handPath.close()

        canvas.save()
        canvas.rotate(rotationDegrees, cx, cy)
        canvas.save()
        canvas.translate(dp(1.4f), dp(2.2f))
        canvas.drawPath(handPath, handShadowPaint)
        canvas.restore()

        handShapePaint.shader = handShader
        canvas.drawPath(handPath, handShapePaint)
        handShapePaint.shader = null

        handHighlightPaint.strokeWidth = dp(0.8f)
        canvas.drawLine(
            cx - dp(0.35f),
            cy - radius * 0.43f,
            cx - dp(0.2f),
            cy + radius * 0.10f,
            handHighlightPaint
        )
        canvas.restore()

        // The full current-letter explanation remains in the reading strip below.
        // The dial labels stay paired with their own stations around the face.
        hubPaint.shader = RadialGradient(
            cx - dp(1f), cy - dp(1f), dp(6f),
            intArrayOf(AnwarAndroidPalette.Surface, GOLD, AnwarAndroidPalette.PrimaryDark),
            null,
            Shader.TileMode.CLAMP
        )
        canvas.drawCircle(cx, cy, dp(7f), hubPaint)
        hubPaint.shader = null
        ringPaint.color = AnwarAndroidPalette.Surface
        ringPaint.strokeWidth = dp(1.2f)
        canvas.drawCircle(cx, cy, dp(4f), ringPaint)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val cx = width / 2f
        val cy = height / 2f
        val radius = minOf(width.toFloat(), height.toFloat()) * 0.465f
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val distance = hypot(event.x - cx, event.y - cy)
                touchRegion = when {
                    distance <= radius * 0.47f -> TOUCH_CENTER
                    distance <= radius * 1.06f -> TOUCH_RING
                    else -> TOUCH_NONE
                }
                if (touchRegion == TOUCH_NONE) return false
                parent?.requestDisallowInterceptTouchEvent(true)
                downX = event.x
                downY = event.y
                dragMoved = false
                lastTouchAngle = angleFromPoint(event.x, event.y, cx, cy)
                dragRotation = rotationDegrees
                lastDragSlot = NativeClockMotion.stationForAngle(rotationDegrees, 12)
                if (touchRegion == TOUCH_RING) {
                    animator?.cancel()
                    isPressed = true
                }
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                if (touchRegion == TOUCH_RING) {
                    if (hypot(event.x - downX, event.y - downY) > touchSlop) dragMoved = true
                    if (dragMoved) {
                        val raw = angleFromPoint(event.x, event.y, cx, cy)
                        var delta = raw - lastTouchAngle
                        if (delta > 180f) delta -= 360f
                        if (delta < -180f) delta += 360f
                        dragRotation += delta
                        lastTouchAngle = raw
                        rotationDegrees = dragRotation
                        val nextSlot = NativeClockMotion.stationForAngle(dragRotation, 12)
                        if (nextSlot != lastDragSlot) {
                            performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                            lastDragSlot = nextSlot
                        }
                        invalidate()
                    }
                    return true
                }
                return touchRegion == TOUCH_CENTER
            }
            MotionEvent.ACTION_UP -> {
                val region = touchRegion
                touchRegion = TOUCH_NONE
                isPressed = false
                parent?.requestDisallowInterceptTouchEvent(false)
                if (region == TOUCH_CENTER) {
                    performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                    performClick()
                } else if (region == TOUCH_RING) {
                    val slot = if (dragMoved) {
                        NativeClockMotion.stationForAngle(dragRotation, 12)
                    } else {
                        NativeClockMotion.stationForAngle(angleFromPoint(event.x, event.y, cx, cy), 12)
                    }
                    performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    sendAccessibilityEvent(android.view.accessibility.AccessibilityEvent.TYPE_VIEW_CLICKED)
                    onStationSelected(slot)
                }
                return true
            }
            MotionEvent.ACTION_CANCEL -> {
                touchRegion = TOUCH_NONE
                isPressed = false
                parent?.requestDisallowInterceptTouchEvent(false)
                displayedTick?.let { tick ->
                    val station = NativeClockMotion.stationForAngle(rotationDegrees, 12)
                    setReading(
                        tick = tick,
                        motionStep = station,
                        stations = displayedStations,
                        animate = true
                    ) {}
                }
                return true
            }
        }
        return true
    }

    override fun performClick(): Boolean {
        super.performClick()
        onAdvance()
        return true
    }

    override fun onDetachedFromWindow() {
        animator?.cancel()
        animator = null
        super.onDetachedFromWindow()
    }

    private fun dialDescription(tick: NativeClockTick, slot: Int): String {
        val stationSummary = displayedStations.mapIndexed { index, station ->
            "المحطة " + arabicNumber(index + 1) + ": " + station.letter + " " + station.symbol
        }.joinToString("؛ ")
        return "ساعة العروض. المحطة النشطة " + arabicNumber(slot + 1) + ". الحرف " + tick.letter +
            " " + tick.state + " ورمزه " + tick.symbol + ". " + stationSummary +
            ". اضغط المركز للتقدم واسحب القرص لاختيار المحطة."
    }

    private fun angleFromPoint(x: Float, y: Float, cx: Float, cy: Float): Float {
        val degrees = Math.toDegrees(kotlin.math.atan2((y - cy).toDouble(), (x - cx).toDouble())).toFloat() + 90f
        return ((degrees % 360f) + 360f) % 360f
    }

    private fun dp(value: Float): Float = value * density

    companion object {
        private const val TOUCH_NONE = 0
        private const val TOUCH_CENTER = 1
        private const val TOUCH_RING = 2
        private val INK = AnwarAndroidPalette.OnSurface
        private val MUTED = AnwarAndroidPalette.Muted
        private val GREEN = AnwarAndroidPalette.Secondary
        private val GOLD = AnwarAndroidPalette.Tertiary
        private val GOLD_DARK = AnwarAndroidPalette.PrimaryDark

        // Warm, high-contrast gold tuned for the small Arabic letter badges.
        private val GOLD_BADGE_SURFACE = Color.rgb(255, 239, 199)
        private val GOLD_BADGE_STROKE = Color.rgb(190, 137, 43)
        private val GOLD_BADGE_TEXT = Color.rgb(91, 57, 13)
        private val GOLD_BADGE_ACTIVE = Color.rgb(222, 166, 65)
        private val GOLD_BADGE_ACTIVE_STROKE = Color.rgb(126, 78, 18)
        private val GOLD_BADGE_TEXT_ACTIVE = Color.rgb(59, 37, 9)
        private val GOLD_BADGE_HIGHLIGHT = Color.rgb(255, 250, 232)
        private val GOLD_BADGE_HIGHLIGHT_ACTIVE = Color.rgb(255, 222, 151)
    }
}
