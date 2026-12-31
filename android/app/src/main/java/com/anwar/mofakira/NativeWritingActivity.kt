package com.anwar.mofakira

import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Bundle
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.Html
import android.text.InputFilter
import android.text.InputType
import android.text.Spanned
import android.text.TextWatcher
import android.text.style.StyleSpan
import android.text.style.StrikethroughSpan
import android.text.style.SuperscriptSpan
import android.text.style.SubscriptSpan
import android.text.style.RelativeSizeSpan
import android.text.style.ForegroundColorSpan
import android.text.style.BackgroundColorSpan
import android.text.style.UnderlineSpan
import android.text.style.AlignmentSpan
import android.text.style.BulletSpan
import android.text.style.LeadingMarginSpan
import android.text.style.QuoteSpan
import android.text.style.LineBackgroundSpan
import android.text.Layout
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.TableLayout
import android.widget.TableRow
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.core.graphics.PathParser
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.Executors
import java.util.Locale
import java.util.Date
import java.util.UUID
import java.text.SimpleDateFormat
import java.security.MessageDigest
import java.security.SecureRandom
import java.net.URLEncoder
import java.net.URLDecoder
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import androidx.core.text.HtmlCompat
import kotlin.math.min

/**
 * Native full-page writing editor. The web editor's page-first arrangement,
 * inline title, formatting dock and optional insert tools are reproduced as
 * Android Views. The canonical prosody engine runs in AndroidX's isolated
 * JavaScript sandbox, without a browser runtime, HTML page or DOM.
 */
class NativeWritingActivity : ComponentActivity() {
    private val writingViewModel by lazy {
        ViewModelProvider(
            this,
            NativeWritingViewModelFactory(AndroidNativeWritingRepository(application))
        )[NativeWritingViewModel::class.java]
    }
    private val inAppKeyboard by lazy { AnwarInAppKeyboard(this) }
    private val storageExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())

    private lateinit var titleInput: EditText
    private lateinit var bodyInput: AnwarSystemEditText
    private lateinit var editorScroll: ScrollView
    private lateinit var bottomDock: View
    private lateinit var compactBottomDock: View
    private lateinit var tableContainer: LinearLayout
    private lateinit var analysisPanel: LinearLayout
    private lateinit var analysisHeading: TextView
    private lateinit var analysisDetails: TextView
    private lateinit var statusText: TextView
    private lateinit var learnButton: View
    private lateinit var editorShell: LinearLayout
    private lateinit var prosodyRuntime: NativeProsodyRuntime
    private var autoScrollController: NativeTextAutoScrollController? = null
    private lateinit var autoScrollControls: NativeTextAutoScrollControls

    private var loading = true
    private var saving = false
    private var analyzing = false
    private var analysisPinned = false
    private var openToolCenterAfterLoad = false
    private var dirty = false
    private var storageAvailable = true
    private var safeEvacuationAfterSave = false
    private var requireDeviceReauthOnResume = false
    private var lockWritingAfterSave = false
    private var sensitiveLock: NativeSensitiveLock? = null
    private var revision = 0L
    // Incremental UTF-16 piece-table mirror for the native Editable. Android
    // remains the IME/rendering surface; saves materialize the verified mirror.
    private var bodyPieceTable = NativePieceTable()
    private var bodyPieceTableReady = false
    private var saveAfterCurrent = false
    private var discardAfterCurrentSave = false
    private var originalSessionDraft = NativeWritingDraft("عمل جديد", "", 0L)
    private var fontSizeSp = 22
    private var fontFamily = "serif"
    private var paperStyle = "plain"
    private var workType = "auto"
    private var lastSaveError: String? = null
    private var pendingRecoveryNotice: String? = null
    private var toolSelectionStart = 0
    private var toolSelectionEnd = 0
    private val writingTables = mutableListOf<NativeWritingTable>()
    private var selectedTableId: String? = null
    private var pendingAnouarXExport: ByteArray? = null

    private val navy = AnwarAndroidPalette.PrimaryDark
    private val blue = AnwarAndroidPalette.Primary
    private val gold = AnwarAndroidPalette.Tertiary
    private val ink = AnwarAndroidPalette.OnSurface
    private val muted = AnwarAndroidPalette.Muted
    private val line = AnwarAndroidPalette.Outline

    private var secondaryEditorWorkDormant = false
    private var exitRequested = false

    private val prosodyAvailabilityRunnable = Runnable {
        if (!secondaryEditorWorkDormant && !exitRequested &&
            !loading && !isFinishing && !isDestroyed
        ) updateProsodyAvailability()
    }

    private val wakeSecondaryEditorWorkRunnable = Runnable {
        if (secondaryEditorWorkDormant && !exitRequested && !isFinishing && !isDestroyed) {
            secondaryEditorWorkDormant = false
            scheduleProsodyAvailabilityUpdate(0L)
            if (dirty && !saving) scheduleAutoSave()
        }
    }

    private val autoSaveRunnable = Runnable {
        if (!loading && dirty && !isFinishing && !isDestroyed) {
            when {
                secondaryEditorWorkDormant && !exitRequested -> scheduleAutoSave()
                saving -> scheduleAutoSave()
                else -> saveDraft()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        openToolCenterAfterLoad = intent.getBooleanExtra(EXTRA_OPEN_TOOL_CENTER, false)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

        val root = FrameLayout(this).apply { setBackgroundColor(Color.WHITE) }
        editorShell = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.WHITE)
        }
        editorShell.addView(buildTopToolbar(), LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(58)
        ))

        editorScroll = ScrollView(this).apply {
            isFillViewport = true
            clipToPadding = false
            overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
            setBackgroundColor(Color.WHITE)
        }
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(24), dp(24), dp(24), dp(36))
            setBackgroundColor(Color.WHITE)
            // ScrollView.isFillViewport keeps the page full-height without a
            // display-metric minimum that can waste space after the IME opens.
        }

        titleInput = AnwarSystemEditText(this).apply {
            hint = "عنوان اختياري"
            setTextColor(ink)
            setHintTextColor(Color.argb(
                135,
                Color.red(AnwarAndroidPalette.Muted),
                Color.green(AnwarAndroidPalette.Muted),
                Color.blue(AnwarAndroidPalette.Muted)
            ))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            gravity = Gravity.TOP or Gravity.START
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            filters = arrayOf(InputFilter.LengthFilter(NativeWritingStore.MAX_TITLE_CHARS))
            setPadding(0, dp(1), 0, dp(3))
            background = null
            maxLines = 1
            contentDescription = "عنوان اختياري داخل صفحة الكتابة"
        }
        page.addView(titleInput, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))

        bodyInput = AnwarSystemEditText(this).apply {
            hint = "ابدأ الكتابة هنا… استخدم زر «بيت» لإدراج مساحة بيت شعري"
            setTextColor(ink)
            setHintTextColor(AnwarAndroidPalette.Muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, fontSizeSp.toFloat())
            typeface = Typeface.create(fontFamily, Typeface.NORMAL)
            gravity = Gravity.TOP or Gravity.START
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or
                InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or
                InputType.TYPE_TEXT_FLAG_AUTO_CORRECT
            setPadding(0, dp(5), 0, dp(32))
            background = null
            minLines = 14
            setLineSpacing(dp(3).toFloat(), 1.35f)
            isVerticalScrollBarEnabled = false
            contentDescription = "مساحة الكتابة الحرة"
        }
        page.addView(bodyInput, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(6) })
        inAppKeyboard.attachManually(titleInput, bodyInput)
        titleInput.setOnClickListener { inAppKeyboard.toggleFor(titleInput) }
        bodyInput.setOnClickListener { inAppKeyboard.toggleFor(bodyInput) }

        tableContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        page.addView(tableContainer, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(8) })

        analysisPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(13), dp(11), dp(13), dp(11))
            background = outlinedBackground(AnwarAndroidPalette.SurfaceVariant, line, 14)
            visibility = View.GONE
        }
        analysisHeading = TextView(this).apply {
            text = "نتيجة ميزان الشعر"
            setTextColor(navy)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        }
        analysisDetails = TextView(this).apply {
            setTextColor(ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setLineSpacing(dp(2).toFloat(), 1.15f)
            textDirection = View.TEXT_DIRECTION_RTL
        }
        val analysisHeader = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        analysisHeader.addView(analysisHeading, LinearLayout.LayoutParams(
            0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f
        ))
        val dismissAnalysis = TextView(this).apply {
            text = "إخفاء التحليل  ×"
            contentDescription = "إخفاء نتيجة تحليل القصيدة"
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            gravity = Gravity.CENTER
            setPadding(dp(9), dp(7), dp(9), dp(7))
            background = ripple(AnwarAndroidPalette.PrimaryContainer, 9)
            isClickable = true
            isFocusable = true
            setOnClickListener { hideAnalysisResult() }
        }
        analysisHeader.addView(dismissAnalysis)
        analysisPanel.addView(analysisHeader)
        analysisPanel.addView(analysisDetails, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(7) })
        page.addView(analysisPanel, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = dp(12)
            bottomMargin = dp(14)
        })

        editorScroll.addView(page)
        editorShell.addView(editorScroll, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        var scrollSpeedDpPerSecond = 54f
        autoScrollController = NativeTextAutoScrollController(
            target = editorScroll,
            maxScrollY = {
                val pageHeight = editorScroll.getChildAt(0)?.height ?: 0
                (pageHeight - editorScroll.height).coerceAtLeast(0)
            },
            speedDpPerSecond = { scrollSpeedDpPerSecond }
        )
        autoScrollControls = NativeTextAutoScrollControls(
            context = this,
            controller = autoScrollController!!,
            accentColor = gold,
            contentColor = navy,
            surfaceColor = Color.WHITE,
            outlineColor = line,
            initialSpeedDpPerSecond = scrollSpeedDpPerSecond,
            onSpeedChanged = { scrollSpeedDpPerSecond = it }
        )

        statusText = TextView(this).apply {
            setTextColor(muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            gravity = Gravity.CENTER
            maxLines = 2
            visibility = View.GONE
            setPadding(dp(8), dp(2), dp(8), dp(2))
        }
        editorShell.addView(statusText, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(34)
        ))
        editorShell.addView(autoScrollControls.panel, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply {
            leftMargin = dp(12)
            rightMargin = dp(12)
            bottomMargin = dp(4)
        })
        bottomDock = buildBottomDock()
        editorShell.addView(bottomDock, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(102)
        ).apply {
            leftMargin = dp(12)
            rightMargin = dp(12)
            bottomMargin = dp(6)
        })
        compactBottomDock = buildCompactBottomDock().apply { visibility = View.GONE }
        editorShell.addView(compactBottomDock, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(56)
        ).apply {
            leftMargin = dp(12)
            rightMargin = dp(12)
            bottomMargin = dp(6)
        })
        root.addView(editorShell, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ))

        setContentView(root)
        installEditorImeInsets(root)

        // The visible editor is all-native; the canonical meter engine runs
        // in a separate AndroidX JavaScript sandbox process.
        prosodyRuntime = NativeProsodyRuntime(this).also { it.attach() }
        installTextWatchers()
        observeWritingViewModel()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = requestExit()
        })
        if (writingViewModel.uiState.value is NativeWritingUiState.Idle) {
            loadDraft()
        }
    }

    /**
     * Keep the full two-row tool dock when the editor is idle. While Android's
     * system IME is visible, replace it with a single horizontally scrollable
     * row so the writing viewport gets the reclaimed height and no tool row
     * sits over the text or caret.
     */
    private fun installEditorImeInsets(root: View) {
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
            bottomDock.visibility = if (imeVisible) View.GONE else View.VISIBLE
            compactBottomDock.visibility = if (imeVisible) View.VISIBLE else View.GONE
            if (imeVisible) autoScrollControls.onImeVisible()
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }

    private fun buildCompactBottomDock(): View {
        val dock = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(5), dp(4), dp(5), dp(4))
            background = outlinedBackground(Color.WHITE, line, 16)
            elevation = dp(2).toFloat()
            contentDescription = "أدوات الكتابة المختصرة، مرر أفقيًا للوصول إلى جميع الأدوات"
        }
        val scroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
            isFillViewport = true
            layoutDirection = View.LAYOUT_DIRECTION_LTR
        }
        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER_VERTICAL
        }
        fun add(view: View) {
            actions.addView(view, LinearLayout.LayoutParams(dp(48), dp(44)).apply {
                leftMargin = dp(2)
                rightMargin = dp(2)
            })
        }
        add(dockGlyphButton("list", "أدوات الفقرة") { showParagraphMenu() })
        add(dockTextButton("Aa", "الخط والتنسيق", 20f, Typeface.BOLD) { showTextSettingsMenu() })
        add(dockTextButton("U", "تسطير النص", 21f, Typeface.BOLD) {
            applyInlineFormat("underline")
        }.apply { paintFlags = paintFlags or Paint.UNDERLINE_TEXT_FLAG })
        add(dockTextButton("/", "تمييل النص", 22f, Typeface.ITALIC) {
            applyInlineFormat("italic")
        })
        add(dockTextButton("B", "تغليظ النص", 22f, Typeface.BOLD) {
            applyInlineFormat("bold")
        })
        add(dockGlyphButton("plus", "إدراج داخل الصفحة") { showInsertMenu() }.apply {
            // Keep the EditText caret alive when the insertion button is tapped.
            isFocusable = false
            isFocusableInTouchMode = false
        })
        add(dockGlyphButton("table", "إدراج جدول حقيقي") { promptForTable() })
        add(dockGlyphButton("file", "تصدير العمل إلى AnouarX") { exportCurrentWorkToAnouarX() })
        add(dockGlyphButton("more", "خيارات إضافية") { showMoreMenu() })
        add(autoScrollControls.createToggleButton())
        scroll.addView(actions, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT
        ))
        dock.addView(scroll, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ))
        return dock
    }

    private fun buildTopToolbar(): View {
        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(8), dp(6), dp(8), dp(6))
            setBackgroundColor(Color.WHITE)
        }
        toolbar.addView(iconButton("lock", "قفل مساحة الكتابة", 42) {
            requestWritingLock()
        }, LinearLayout.LayoutParams(dp(48), dp(48)))
        toolbar.addView(iconButton("tools", "مركز أدوات أنوار", 42) {
            showToolCenter()
        }, LinearLayout.LayoutParams(dp(48), dp(48)).apply { leftMargin = dp(5) })
        toolbar.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f))

        val meter = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(10), 0, dp(10), 0)
            background = ripple(AnwarAndroidPalette.PrimaryContainer, 13)
            contentDescription = "حلل قصيدتك لكشف بحر البيت أو القصيدة"
            isClickable = true
            isFocusable = true
            minimumWidth = dp(48)
            setOnClickListener { analyzeText() }
        }
        meter.addView(
            NativeEditorGlyphView(this, "balance", AnwarAndroidPalette.PrimaryDark),
            LinearLayout.LayoutParams(dp(22), dp(22))
        )
        meter.addView(TextView(this).apply {
            text = "حلل قصيدتك"
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setPadding(dp(6), 0, 0, 0)
        })
        learnButton = meter
        toolbar.addView(learnButton, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, dp(48)
        ))
        toolbar.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f))
        return toolbar
    }

    private fun buildBottomDock(): View {
        val dock = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(5), dp(5), dp(5), dp(5))
            background = outlinedBackground(Color.WHITE, line, 20)
            elevation = dp(3).toFloat()
        }
        fun actionRow(): LinearLayout = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER
        }
        fun addAction(row: LinearLayout, view: View, weight: Float = 1f) {
            row.addView(view, LinearLayout.LayoutParams(0, dp(48), weight).apply {
                leftMargin = dp(2)
                rightMargin = dp(2)
            })
        }

        val formatting = actionRow()
        addAction(formatting, dockGlyphButton("list", "أدوات الفقرة") { showParagraphMenu() })
        addAction(formatting, dockTextButton("Aa", "الخط والتنسيق", 20f, Typeface.BOLD) { showTextSettingsMenu() })
        addAction(formatting, dockTextButton("U", "تسطير النص", 21f, Typeface.BOLD) {
            applyInlineFormat("underline")
        }.apply { paintFlags = paintFlags or Paint.UNDERLINE_TEXT_FLAG })
        addAction(formatting, dockTextButton("/", "تمييل النص", 22f, Typeface.ITALIC) {
            applyInlineFormat("italic")
        })
        addAction(formatting, dockTextButton("B", "تغليظ النص", 22f, Typeface.BOLD) {
            applyInlineFormat("bold")
        })
        addAction(formatting, dockGlyphButton("plus", "إدراج داخل الصفحة") { showInsertMenu() }.apply {
            isFocusable = false
            isFocusableInTouchMode = false
        })
        dock.addView(formatting, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
        ))

        val documentTools = actionRow()
        addAction(documentTools, dockGlyphButton("table", "إدراج جدول حقيقي") { promptForTable() })
        addAction(documentTools, dockGlyphButton("file", "تصدير العمل إلى AnouarX") {
            exportCurrentWorkToAnouarX()
        })
        addAction(documentTools, dockGlyphButton("more", "خيارات إضافية") { showMoreMenu() })
        addAction(documentTools, autoScrollControls.createToggleButton())
        dock.addView(documentTools, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
        ).apply { topMargin = dp(3) })
        return dock
    }

    private fun synchronizeBodyPieceTable(text: CharSequence?) {
        bodyPieceTable = NativePieceTable(text?.toString().orEmpty())
        bodyPieceTableReady = true
    }

    private fun updateBodyPieceTable(
        text: CharSequence?,
        start: Int,
        before: Int,
        count: Int
    ) {
        if (text == null) {
            bodyPieceTableReady = false
            return
        }
        if (!bodyPieceTableReady) {
            synchronizeBodyPieceTable(text)
            return
        }
        try {
            require(start >= 0 && before >= 0 && count >= 0)
            val insertedEnd = Math.addExact(start, count)
            val removedEnd = Math.addExact(start, before)
            require(insertedEnd <= text.length)
            val inserted = text.subSequence(start, insertedEnd).toString()
            bodyPieceTable.replace(start, removedEnd, inserted)
            check(bodyPieceTable.length == text.length)
            if (bodyPieceTable.shouldCompact) {
                bodyPieceTable = bodyPieceTable.compact()
            }
        } catch (_: Exception) {
            // IMEs may temporarily deliver half of a surrogate pair while
            // composing. Rebase from the current Editable rather than letting
            // a transient boundary error desynchronize subsequent edits.
            runCatching { synchronizeBodyPieceTable(text) }
                .onFailure { bodyPieceTableReady = false }
        }
    }

    private fun materializeBodyTextForSave(): String {
        val currentLength = bodyInput.text?.length ?: 0
        if (!bodyPieceTableReady || bodyPieceTable.length != currentLength) {
            synchronizeBodyPieceTable(bodyInput.text)
        }
        return bodyPieceTable.materialize()
    }

    private fun installTextWatchers() {
        titleInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                if (!loading) markChanged()
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        bodyInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                if (!loading) {
                    // A single large insertion is treated as a bulk-paste transaction.
                    // Secondary full-document scans sleep while Android inserts the text.
                    if (count >= BULK_INSERT_DORMANCY_THRESHOLD && count > before) {
                        enterSecondaryEditorDormancy(reviveAfterPaste = true)
                    }
                    updateBodyPieceTable(s, start, before, count)
                    markChanged()
                    scheduleProsodyAvailabilityUpdate()
                }
            }
            override fun afterTextChanged(s: Editable?) {
                if (secondaryEditorWorkDormant && !exitRequested) {
                    mainHandler.removeCallbacks(wakeSecondaryEditorWorkRunnable)
                    mainHandler.postDelayed(wakeSecondaryEditorWorkRunnable, BULK_INSERT_QUIET_WINDOW_MS)
                } else {
                    scheduleProsodyAvailabilityUpdate()
                }
            }
        })
    }

    private fun observeWritingViewModel() {
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch {
                    writingViewModel.uiState.collect { state ->
                        when (state) {
                            NativeWritingUiState.Idle -> Unit
                            NativeWritingUiState.Loading -> {
                                loading = true
                                setStatus("جارٍ استعادة آخر صفحة كتابة…")
                            }
                            is NativeWritingUiState.Ready -> {
                                if (loading) renderLoadedDraft(state.draft)
                            }
                            is NativeWritingUiState.Saving -> saving = true
                            NativeWritingUiState.Restoring -> saving = true
                            is NativeWritingUiState.LoadFailed -> handleDraftLoadFailure(state.message)
                        }
                    }
                }
                launch {
                    writingViewModel.effects.collect { effect ->
                        when (effect) {
                            is NativeWritingEffect.SaveCompleted -> handleDraftSaveCompleted(effect.revision)
                            is NativeWritingEffect.SaveFailed -> handleDraftSaveFailed(effect.message)
                            NativeWritingEffect.RestoreCompleted -> handleDraftRestoreCompleted()
                            is NativeWritingEffect.RestoreFailed -> handleDraftRestoreFailed(effect.message)
                        }
                    }
                }
            }
        }
    }

    private fun loadDraft() {
        setStatus("جارٍ استعادة آخر صفحة كتابة…")
        val handoffDraft = if (isNotebookHandoff()) {
            NativeWritingDraft(
                title = intent.getStringExtra(EXTRA_NOTEBOOK_TITLE) ?: "عمل جديد",
                text = intent.getStringExtra(EXTRA_NOTEBOOK_TEXT).orEmpty(),
                updatedAt = 0L,
                workType = intent.getStringExtra(EXTRA_NOTEBOOK_TYPE)
                    ?.takeIf { it in NativeWritingClassifier.WORK_TYPES }
                    ?: "auto"
            )
        } else {
            null
        }
        writingViewModel.loadDraft(handoffDraft)
    }

    private fun renderLoadedDraft(draft: NativeWritingDraft) {
        fontSizeSp = draft.fontSizeSp
        fontFamily = draft.fontFamily
        paperStyle = draft.paperStyle
        workType = draft.workType
        bodyInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, fontSizeSp.toFloat())
        bodyInput.typeface = Typeface.create(fontFamily, Typeface.NORMAL)
        applyPaperStyle()
        val bodyFirstLine = firstBodyLine(draft.text)
        val showTitle = draft.title != bodyFirstLine &&
            !(draft.text.isBlank() && draft.title == "عمل جديد")
        titleInput.setText(if (showTitle) draft.title else "")
        val handoffHtml = if (isNotebookHandoff()) {
            intent.getStringExtra(EXTRA_NOTEBOOK_HTML).orEmpty()
        } else ""
        if (handoffHtml.isNotBlank()) {
            bodyInput.setText(HtmlCompat.fromHtml(handoffHtml, HtmlCompat.FROM_HTML_MODE_LEGACY))
        } else {
            bodyInput.setText(draft.text)
        }
        restoreFormats(draft.formats)
        synchronizeBodyPieceTable(bodyInput.text)
        writingTables.clear()
        writingTables.addAll(draft.tables)
        renderTables()
        originalSessionDraft = draft
        revision = writingViewModel.currentRevision()
        dirty = false
        storageAvailable = true
        lastSaveError = null
        loading = false
        saving = false
        val recoveryNotice = pendingRecoveryNotice
        pendingRecoveryNotice = null
        setStatus(
            recoveryNotice ?: if (isNotebookHandoff())
                "مركز الأدوات مرتبط بالعمل المفتوح؛ لن تُستبدل مسودة الكتابة العامة."
            else if (draft.updatedAt > 0L && draft.text.isNotBlank())
                "استُعيدت آخر كتابة محفوظة."
            else
                "صفحة بيضاء جاهزة للكتابة."
        )
        updateSensitiveLock()
        bodyInput.isEnabled = storageAvailable
        titleInput.isEnabled = storageAvailable
        updateProsodyAvailability()
        if (draftIsBlank()) bodyInput.requestFocus()
        hideStatusAfterDelay()
        if (storageAvailable && openToolCenterAfterLoad) {
            openToolCenterAfterLoad = false
            bodyInput.post {
                if (!isFinishing && !isDestroyed) showToolCenter()
            }
        }
    }

    private fun handleDraftLoadFailure(message: String) {
        if (!loading) return
        storageAvailable = false
        lastSaveError = message
        setStatus("تعذّر فتح الكتابة: " + message)
        statusText.setTextColor(Color.rgb(150, 64, 20))
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
        AlertDialog.Builder(this)
            .setTitle("تعذّر فتح مساحة الكتابة")
            .setMessage(
                message + "\n\nأبقينا ملفات التشفير الأصلية كما هي. يمكنك فتح مساحة مستقلة؛ " +
                    "سنحاول أولاً استعادة نسخة قديمة إضافية إن كانت قابلة للقراءة، ولن نكتب فوق الملفات السابقة."
            )
            .setPositiveButton("فتح مساحة مستقلة") { _, _ -> startSafeWritingRecovery() }
            .setNegativeButton("إغلاق", null)
            .show()
        loading = false
        saving = false
        updateSensitiveLock()
        bodyInput.isEnabled = false
        titleInput.isEnabled = false
        updateProsodyAvailability()
    }

    private fun startSafeWritingRecovery() {
        if (isFinishing || isDestroyed) return
        loading = true
        saving = false
        storageAvailable = false
        bodyInput.isEnabled = false
        titleInput.isEnabled = false
        setStatus("يجري تجهيز مساحة كتابة مستقلة مع إبقاء الملفات السابقة كما هي…")

        lifecycleScope.launch {
            try {
                val result = withContext(Dispatchers.IO) {
                    NativeWritingStore.beginSafeRecovery(applicationContext)
                }
                pendingRecoveryNotice = when {
                    result.restoredLegacySnapshot ->
                        "استُعيدت نسخة قديمة قابلة للقراءة في مساحة مستقلة؛ بقي الملف المشفر الأصلي محفوظاً."
                    result.legacySnapshotWasPresent ->
                        "فُتحت مساحة كتابة مستقلة. تعذّرت قراءة النسخة القديمة الإضافية؛ أبقيناها وملفات التشفير الأصلية دون تغيير."
                    else ->
                        "فُتحت مساحة كتابة مستقلة جديدة؛ بقيت ملفات المسودة المشفرة السابقة محفوظة دون تغيير."
                }
                writingViewModel.loadDraft()
            } catch (error: Exception) {
                loading = false
                storageAvailable = false
                val message = error.message ?: "تعذّر تجهيز مساحة الكتابة المستقلة."
                setStatus(message)
                Toast.makeText(this@NativeWritingActivity, message, Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun handleDraftSaveCompleted(savedRevision: Long) {
        if (isFinishing || isDestroyed) return
        saving = false
        updateProsodyAvailability()
        if (discardAfterCurrentSave) {
            discardAfterCurrentSave = false
            restoreOriginalDraftAndExit()
            return
        }
        storageAvailable = true
        lastSaveError = null
        if (!writingViewModel.hasUnsavedChangesSince(savedRevision)) {
            dirty = false
            setStatus("حُفظ العمل وتحققنا من قراءته.")
            if (lockWritingAfterSave) {
                lockWritingAfterSave = false
                saveAfterCurrent = false
                safeEvacuationAfterSave = false
                launchWritingDeviceGate()
                return
            }
            if (saveAfterCurrent) {
                saveAfterCurrent = false
                if (safeEvacuationAfterSave) launchSafeEvacuation()
                else finish()
            } else {
                hideStatusAfterDelay()
            }
        } else {
            dirty = true
            setStatus("وصلت تغييرات جديدة؛ سيُحفظ آخر تعديل.")
            scheduleAutoSave()
        }
    }

    private fun handleDraftSaveFailed(message: String) {
        if (isFinishing || isDestroyed) return
        saving = false
        // A rejected exit-save must return the editor to an operable state.
        // The original encrypted draft remains intact and the user can retry.
        if (exitRequested) {
            exitRequested = false
            secondaryEditorWorkDormant = false
            mainHandler.removeCallbacks(wakeSecondaryEditorWorkRunnable)
        }
        lastSaveError = message
        lockWritingAfterSave = false
        safeEvacuationAfterSave = false
        saveAfterCurrent = false
        setStatus("توقف الحفظ حمايةً للنسخة السابقة.")
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
        updateProsodyAvailability()
    }

    private fun handleDraftRestoreCompleted() {
        if (isFinishing || isDestroyed) return
        saving = false
        dirty = false
        saveAfterCurrent = false
        setStatus("استُعيدت المسودة الأصلية؛ لم تُحفظ تغييرات هذه الجلسة.")
        finish()
    }

    private fun handleDraftRestoreFailed(message: String) {
        if (isFinishing || isDestroyed) return
        saving = false
        lastSaveError = message
        setStatus("لم يكتمل التراجع الآمن؛ بقيت المسودة محفوظة.")
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
    }

    private fun draftIsBlank(): Boolean =
        titleInput.text.isNullOrBlank() && bodyInput.text.isNullOrBlank() && writingTables.isEmpty()

    private fun firstBodyLine(text: String): String =
        text.lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() }
            ?.take(80).orEmpty()

    private fun markChanged() {
        if (loading) return
        revision = writingViewModel.nextRevision()
        dirty = true
        lastSaveError = null
        setStatus("تغييرات غير محفوظة")
        if (!isNotebookHandoff()) scheduleAutoSave()
    }

    private fun scheduleAutoSave() {
        mainHandler.removeCallbacks(autoSaveRunnable)
        if (secondaryEditorWorkDormant || exitRequested) return
        mainHandler.postDelayed(autoSaveRunnable, 750L)
        scheduleProsodyAvailabilityUpdate()
    }

    private fun scheduleProsodyAvailabilityUpdate(delayMs: Long = PROSODY_REFRESH_DEBOUNCE_MS) {
        mainHandler.removeCallbacks(prosodyAvailabilityRunnable)
        if (!secondaryEditorWorkDormant && !exitRequested) {
            mainHandler.postDelayed(prosodyAvailabilityRunnable, delayMs)
        }
    }

    private fun enterSecondaryEditorDormancy(reviveAfterPaste: Boolean) {
        secondaryEditorWorkDormant = true
        mainHandler.removeCallbacks(autoSaveRunnable)
        mainHandler.removeCallbacks(prosodyAvailabilityRunnable)
        mainHandler.removeCallbacks(wakeSecondaryEditorWorkRunnable)
        if (reviveAfterPaste && !exitRequested) {
            mainHandler.postDelayed(wakeSecondaryEditorWorkRunnable, BULK_INSERT_QUIET_WINDOW_MS)
        }
    }

    private fun keepSecondaryEditorDormantForExit() {
        exitRequested = true
        secondaryEditorWorkDormant = true
        mainHandler.removeCallbacks(prosodyAvailabilityRunnable)
        mainHandler.removeCallbacks(wakeSecondaryEditorWorkRunnable)
    }

    private fun setStatus(message: String) {
        statusText.text = message
        statusText.visibility = View.VISIBLE
    }

    private fun hideStatusAfterDelay() {
        mainHandler.postDelayed({
            if (!dirty && lastSaveError == null && !isFinishing && !isDestroyed) {
                statusText.visibility = View.GONE
            }
        }, 2500L)
    }

    private fun currentTitle(): String {
        val explicitTitle = titleInput.text?.toString()?.trim().orEmpty()
        if (explicitTitle.isNotEmpty()) return explicitTitle.take(NativeWritingStore.MAX_TITLE_CHARS)
        return firstBodyLine(bodyInput.text?.toString().orEmpty())
            .ifBlank { "عمل جديد" }
            .take(NativeWritingStore.MAX_TITLE_CHARS)
    }

    private fun captureFormats(): List<NativeWritingFormatSpan> {
        val editable = bodyInput.text ?: return emptyList()
        if (editable.isEmpty()) return emptyList()
        val result = mutableListOf<NativeWritingFormatSpan>()

        fun add(start: Int, end: Int, kind: String, value: String? = null) {
            if (start >= 0 && end > start && end <= editable.length) {
                result += NativeWritingFormatSpan(start, end, kind, value)
            }
        }

        editable.getSpans(0, editable.length, StyleSpan::class.java).forEach { span ->
            val start = editable.getSpanStart(span)
            val end = editable.getSpanEnd(span)
            when (span.style) {
                Typeface.BOLD -> add(start, end, "bold")
                Typeface.ITALIC -> add(start, end, "italic")
                Typeface.BOLD_ITALIC -> {
                    add(start, end, "bold")
                    add(start, end, "italic")
                }
            }
        }
        editable.getSpans(0, editable.length, UnderlineSpan::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "underline")
        }
        editable.getSpans(0, editable.length, StrikethroughSpan::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "strike")
        }
        editable.getSpans(0, editable.length, SuperscriptSpan::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "superscript")
        }
        editable.getSpans(0, editable.length, SubscriptSpan::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "subscript")
        }
        editable.getSpans(0, editable.length, ForegroundColorSpan::class.java).forEach { span ->
            val value = String.format(Locale.US, "#%06X", 0xFFFFFF and span.foregroundColor)
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "foreground", value)
        }
        editable.getSpans(0, editable.length, BackgroundColorSpan::class.java).forEach { span ->
            val value = String.format(Locale.US, "#%06X", 0xFFFFFF and span.backgroundColor)
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "background", value)
        }
        editable.getSpans(0, editable.length, RelativeSizeSpan::class.java).forEach { span ->
            add(
                editable.getSpanStart(span),
                editable.getSpanEnd(span),
                "relative-size",
                span.sizeChange.toString()
            )
        }
        editable.getSpans(0, editable.length, AlignmentSpan.Standard::class.java).forEach { span ->
            val value = when (span.alignment) {
                Layout.Alignment.ALIGN_CENTER -> "center"
                Layout.Alignment.ALIGN_OPPOSITE -> "opposite"
                else -> "normal"
            }
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "alignment", value)
        }
        editable.getSpans(0, editable.length, BulletSpan::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "bullet")
        }
        editable.getSpans(0, editable.length, LeadingMarginSpan.Standard::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "indent")
        }
        editable.getSpans(0, editable.length, QuoteSpan::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "quote")
        }
        editable.getSpans(0, editable.length, NativeDividerSpan::class.java).forEach { span ->
            add(editable.getSpanStart(span), editable.getSpanEnd(span), "divider")
        }
        return result.distinct()
    }

    private fun restoreFormats(formats: List<NativeWritingFormatSpan>) {
        val editable = bodyInput.text ?: return
        formats.forEach { item ->
            if (item.start < 0 || item.end > editable.length || item.end <= item.start) return@forEach
            val restored = runCatching {
                when (item.kind) {
                    "bold" -> StyleSpan(Typeface.BOLD)
                    "italic" -> StyleSpan(Typeface.ITALIC)
                    "underline" -> UnderlineSpan()
                    "strike" -> StrikethroughSpan()
                    "superscript" -> SuperscriptSpan()
                    "subscript" -> SubscriptSpan()
                    "foreground" -> ForegroundColorSpan(Color.parseColor(item.value ?: return@runCatching null))
                    "background" -> BackgroundColorSpan(Color.parseColor(item.value ?: return@runCatching null))
                    "relative-size" -> RelativeSizeSpan((item.value ?: return@runCatching null).toFloat())
                    "alignment" -> AlignmentSpan.Standard(
                        when (item.value) {
                            "center" -> Layout.Alignment.ALIGN_CENTER
                            "opposite" -> Layout.Alignment.ALIGN_OPPOSITE
                            else -> Layout.Alignment.ALIGN_NORMAL
                        }
                    )
                    "bullet" -> BulletSpan(dp(10), blue)
                    "indent" -> LeadingMarginSpan.Standard(dp(22), dp(22))
                    "quote" -> QuoteSpan(blue)
                    "divider" -> NativeDividerSpan(gold, dp(1).toFloat())
                    else -> null
                }
            }.getOrNull() ?: return@forEach
            val spanFlags = if (item.kind in setOf("alignment", "bullet", "indent", "quote", "divider")) {
                Spanned.SPAN_PARAGRAPH
            } else {
                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
            }
            editable.setSpan(restored, item.start, item.end, spanFlags)
        }
    }

    private fun saveDraft(exitAfterSave: Boolean = false) {
        if (isNotebookHandoff()) {
            if (exitAfterSave || saveAfterCurrent) finishNotebookHandoff()
            return
        }
        mainHandler.removeCallbacks(autoSaveRunnable)
        if (loading || saving) {
            if (exitAfterSave) saveAfterCurrent = true
            return
        }
        if (!storageAvailable) {
            setStatus("الحفظ متوقف لأن المسودة السابقة لم تُقرأ بنجاح.")
            return
        }
        if (!hasPersistableContent()) {
            dirty = false
            setStatus("الصفحة فارغة؛ لم يُنشأ عمل جديد.")
            if (lockWritingAfterSave) {
                lockWritingAfterSave = false
                launchWritingDeviceGate()
            } else if (exitAfterSave || saveAfterCurrent) {
                saveAfterCurrent = false
                if (safeEvacuationAfterSave) launchSafeEvacuation()
                else finish()
            }
            return
        }
        if (!dirty && !exitAfterSave) return

        saving = true
        val saveRevision = revision
        val title = currentTitle()
        val text = materializeBodyTextForSave()
        val formats = captureFormats()
        val size = fontSizeSp
        val family = fontFamily
        val paper = paperStyle
        val selectedWorkType = workType
        val tables = writingTables.toList()
        setStatus("جارٍ حفظ العمل على هذا الجهاز…")

        if (exitAfterSave) saveAfterCurrent = true
        writingViewModel.saveDraft(
            NativeWritingDraft(
                title = title,
                text = text,
                updatedAt = 0L,
                formats = formats,
                fontSizeSp = size,
                fontFamily = family,
                paperStyle = paper,
                workType = selectedWorkType,
                tables = tables
            ),
            revision = saveRevision
        )
    }

    /**
     * Persist and verify pending edits before invoking Android's own lock gate.
     * Failed saves keep the editor visible and do not discard the user's text.
     */
    private fun requestWritingLock() {
        if (loading || isFinishing || isDestroyed) return
        if (isNotebookHandoff()) {
            finishNotebookHandoff()
            return
        }
        if (!storageAvailable) {
            Toast.makeText(
                this,
                "تعذّر التحقق من المسودة؛ أبقينا مساحة الكتابة مفتوحة حتى لا نفقد محتواها.",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        if (saving) {
            lockWritingAfterSave = true
            saveAfterCurrent = true
            return
        }
        if (!hasPersistableContent() || !dirty) {
            launchWritingDeviceGate()
            return
        }
        lockWritingAfterSave = true
        saveDraft()
    }

    private fun launchWritingDeviceGate() {
        if (isFinishing || isDestroyed) return
        startActivity(
            Intent(this, NativeNotebookActivity::class.java)
                .putExtra(NativeNotebookActivity.EXTRA_OPEN_WRITING_AFTER_AUTH, true)
                .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openToolCenterAfterLoad)
        )
        finish()
    }

    private fun hasPersistableContent(): Boolean =
        !bodyInput.text.isNullOrBlank() || writingTables.isNotEmpty()

    private fun requestExit() {
        if (loading) return
        if (isNotebookHandoff()) {
            finishNotebookHandoff()
            return
        }
        keepSecondaryEditorDormantForExit()
        mainHandler.removeCallbacks(autoSaveRunnable)
        if (saving) {
            saveAfterCurrent = true
            return
        }
        if (!hasPersistableContent()) {
            dirty = false
            finish()
            return
        }
        if (!dirty) {
            finish()
            return
        }
        saveDraft(exitAfterSave = true)
    }

    private fun confirmDiscardAndExit() {
        if (loading || isFinishing || isDestroyed) return
        AlertDialog.Builder(this)
            .setTitle("التراجع عن الكتابة")
            .setMessage("ستُستعاد المسودة المشفّرة التي كانت موجودة عند فتح الصفحة، ولن تبقى تغييرات هذه الجلسة.")
            .setNegativeButton("متابعة الكتابة", null)
            .setPositiveButton("تراجع واخرج") { _, _ -> discardAndExit() }
            .show()
    }

    private fun discardAndExit() {
        if (isNotebookHandoff()) {
            setResult(RESULT_CANCELED)
            finish()
            return
        }
        mainHandler.removeCallbacks(autoSaveRunnable)
        saveAfterCurrent = false
        if (saving) {
            discardAfterCurrentSave = true
            setStatus("سيُستعاد الأصل بعد إيقاف الحفظ الجاري…")
            return
        }
        restoreOriginalDraftAndExit()
    }

    private fun restoreOriginalDraftAndExit() {
        if (isFinishing || isDestroyed) return
        saving = true
        setStatus("جارٍ استعادة المسودة الأصلية المشفّرة…")
        val snapshot = originalSessionDraft
        writingViewModel.restoreDraft(snapshot)
    }

    private fun isNotebookHandoff(): Boolean =
        intent.getBooleanExtra(EXTRA_NOTEBOOK_HANDOFF, false)

    private fun finishNotebookHandoff(requireDeviceReauth: Boolean = false) {
        if (!isNotebookHandoff() || isFinishing || isDestroyed || loading) return
        keepSecondaryEditorDormantForExit()
        val result = Intent()
            .putExtra(EXTRA_NOTEBOOK_RESULT_TITLE, currentTitle())
            .putExtra(EXTRA_NOTEBOOK_RESULT_TEXT, bodyInput.text?.toString().orEmpty())
            .putExtra(
                EXTRA_NOTEBOOK_RESULT_HTML,
                Html.toHtml(bodyInput.text, Html.TO_HTML_PARAGRAPH_LINES_INDIVIDUAL)
            )
            .putExtra(EXTRA_NOTEBOOK_REQUIRE_REAUTH, requireDeviceReauth)
        setResult(RESULT_OK, result)
        finish()
    }

    private fun hideAnalysisResult() {
        if (analyzing) return
        analysisPinned = false
        analysisPanel.visibility = View.GONE
        updateProsodyAvailability()
    }

    private fun updateProsodyAvailability() {
        if (secondaryEditorWorkDormant || exitRequested) return
        if (!::learnButton.isInitialized || !::bodyInput.isInitialized) return
        val context = NativeWritingClassifier.resolve(
            bodyInput.text?.toString().orEmpty(),
            workType
        )
        val enabled = storageAvailable && !loading && !saving && !analyzing &&
            (context.canAnalyzeProsody || analysisPinned)
        learnButton.isEnabled = enabled
        learnButton.alpha = if (enabled) 1f else 0.42f
        learnButton.contentDescription = when {
            analysisPinned -> "حلل قصيدتك — النتيجة ثابتة؛ استخدم زر إخفاء التحليل لإزالتها"
            enabled -> "حلل قصيدتك لكشف بحر البيت أو القصيدة"
            else -> context.explanation + " زر ميزان الشعر يتفعّل عند كتابة قصيدة."
        }
    }

    private fun showWorkTypeMenu() {
        val labels = arrayOf("تلقائي — تتعرف المفكرة إلى نوع الكتابة", "قصيدة", "نص", "فكرة")
        val values = arrayOf("auto", "poem", "text", "idea")
        AlertDialog.Builder(this)
            .setTitle("نوع العمل")
            .setSingleChoiceItems(labels, values.indexOf(workType).coerceAtLeast(0)) { dialog, which ->
                workType = values[which]
                updateProsodyAvailability()
                dialog.dismiss()
                markChanged()
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun renderAnalysisResult(result: NativeProsodyResult) {
        analysisPanel.visibility = View.VISIBLE
        analysisHeading.text = if (result.isSingleHemistich) "قراءة الشطر" else "نتيجة ميزان الشعر"
        analysisDetails.text = if (!result.success) {
            result.error ?: "تعذّر إكمال التحليل."
        } else {
            buildString {
                append("البحر: ")
                append(result.meterName.ifBlank { "غير محسوم" })
                append("\n")
                append(result.meterMessage)
                append("\n\nالروي: ")
                append(result.rawiLetter ?: "غير محسوم من النص الحالي")
                append("\n")
                append(result.qafiyaMessage)
                if (result.verseCount > 0 && !result.isSingleHemistich) {
                    append("\n\nالأبيات المتوافقة: ")
                    append(result.compatibleVerses)
                    append(" من ")
                    append(result.verseCount)
                }
            }
        }
        // Keep the heading and first analysis line in view. Scrolling to the
        // panel bottom can push the start of a long result above the viewport.
        editorScroll.post {
            if (!isFinishing && !isDestroyed && analysisPanel.visibility == View.VISIBLE) {
                editorScroll.smoothScrollTo(0, (analysisPanel.top - dp(8)).coerceAtLeast(0))
            }
        }
    }

    private fun analyzeText() {
        if (analyzing) return
        if (loading) return
        val text = bodyInput.text?.toString().orEmpty()
        if (text.isBlank()) {
            Toast.makeText(this, "اكتب بيتاً أو قصيدة قبل الفحص.", Toast.LENGTH_SHORT).show()
            bodyInput.requestFocus()
            return
        }
        val context = NativeWritingClassifier.resolve(text, workType)
        if (!context.canAnalyzeProsody) {
            setStatus(context.explanation)
            updateProsodyAvailability()
            return
        }

        analysisPinned = true
        analyzing = true
        learnButton.isEnabled = false
        learnButton.alpha = 0.55f
        analysisPanel.visibility = View.VISIBLE
        learnButton.contentDescription = "يجري تحليل القصيدة؛ ستبقى النتيجة ظاهرة حتى تختار إخفاء التحليل"
        analysisHeading.text = "يجري تحليل القصيدة…"
        analysisDetails.text = "يُفحص الوزن والقافية محلياً. ستبقى داخل صفحة الكتابة."
        setStatus("يجري تحليل القصيدة بمحرك ميزان أنوار…")
        prosodyRuntime.analyze(text) { result ->
            if (isFinishing || isDestroyed) return@analyze
            analyzing = false
            renderAnalysisResult(result)
            updateProsodyAvailability()
            setStatus(if (result.success) "اكتمل التحليل داخل صفحة الكتابة." else "تعذّر إكمال التحليل.")
            hideStatusAfterDelay()
        }
    }

    private fun applyInlineFormat(kind: String) {
        val editable = bodyInput.text ?: return
        val start = min(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtLeast(0)
        val end = maxOf(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtMost(editable.length)
        if (end <= start) {
            Toast.makeText(this, "حدد النص الذي تريد تنسيقه أولاً.", Toast.LENGTH_SHORT).show()
            bodyInput.requestFocus()
            return
        }
        when (kind) {
            "bold" -> toggleStyleSpan(editable, start, end, Typeface.BOLD)
            "italic" -> toggleStyleSpan(editable, start, end, Typeface.ITALIC)
            "underline" -> {
                val spans = editable.getSpans(start, end, UnderlineSpan::class.java)
                val applied = spans.any {
                    editable.getSpanStart(it) <= start && editable.getSpanEnd(it) >= end
                }
                if (applied) spans.forEach { editable.removeSpan(it) }
                else editable.setSpan(UnderlineSpan(), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
        }
        bodyInput.setSelection(end.coerceAtMost(editable.length))
        bodyInput.requestFocus()
        markChanged()
    }

    private fun toggleStyleSpan(editable: Editable, start: Int, end: Int, style: Int) {
        val spans = editable.getSpans(start, end, StyleSpan::class.java)
        val applied = spans.any { span ->
            val hasStyle = when (style) {
                Typeface.BOLD -> span.style == Typeface.BOLD || span.style == Typeface.BOLD_ITALIC
                Typeface.ITALIC -> span.style == Typeface.ITALIC || span.style == Typeface.BOLD_ITALIC
                else -> false
            }
            hasStyle && editable.getSpanStart(span) <= start && editable.getSpanEnd(span) >= end
        }
        if (applied) {
            spans.filter { it.style == style || it.style == Typeface.BOLD_ITALIC }
                .forEach { editable.removeSpan(it) }
        } else {
            editable.setSpan(StyleSpan(style), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
    }

    private fun currentPoetryInsertionSelection(): Pair<Int, Int> =
        NativePoetryInsertion.captureSelection(bodyInput)

    private fun showInsertMenu() {
        // AlertDialog steals focus from EditText. Preserve the writer's exact
        // caret/selection before opening it so insertion cannot jump to index 0.
        val insertionSelection = currentPoetryInsertionSelection()
        val items = arrayOf(
            "بيت شعري منسق",
            "قائمة نقطية",
            "قائمة مرقمة",
            "عنوان فرعي"
        )
        AlertDialog.Builder(this)
            .setTitle("إدراج داخل الصفحة")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> insertPoetryVerse(insertionSelection)
                    1 -> insertTextAtCursor("\n• ")
                    2 -> insertTextAtCursor("\n1. ")
                    3 -> applyTextBlock("H2")
                }
            }
            .show()
    }

    private fun insertPoetryVerse(selection: Pair<Int, Int>? = null) {
        NativePoetryInsertion.showInlineComposer(
            activity = this,
            editor = bodyInput,
            keyboard = inAppKeyboard,
            selection = selection ?: currentPoetryInsertionSelection(),
            labelColor = navy,
            onInserted = { markChanged() }
        )
    }
    private fun insertDividerBlock() {
        val editable = bodyInput.text ?: return
        val start = min(bodyInput.selectionStart, bodyInput.selectionEnd).coerceIn(0, editable.length)
        val end = maxOf(bodyInput.selectionStart, bodyInput.selectionEnd).coerceIn(start, editable.length)
        val prefix = if (start > 0 && editable[start - 1] != '\n') "\n" else ""
        val suffix = if (end < editable.length && editable[end] != '\n') "\n" else ""
        val marker = "\u2063"
        editable.replace(start, end, prefix + marker + suffix)
        val markerStart = start + prefix.length
        val markerEnd = markerStart + marker.length
        val spanEnd = if (markerEnd < editable.length && editable[markerEnd] == '\n') markerEnd + 1 else markerEnd
        editable.setSpan(
            NativeDividerSpan(gold, dp(1).toFloat()),
            markerStart, spanEnd, Spanned.SPAN_PARAGRAPH
        )
        bodyInput.setSelection(spanEnd.coerceAtMost(editable.length))
        bodyInput.requestFocus()
        inAppKeyboard.showFor(bodyInput)
        markChanged()
    }

    private fun insertTextAtCursor(value: String) {
        val editable = bodyInput.text ?: return
        val start = bodyInput.selectionStart.coerceIn(0, editable.length)
        val end = bodyInput.selectionEnd.coerceIn(start, editable.length)
        editable.replace(start, end, value)
        bodyInput.setSelection((start + value.length).coerceAtMost(editable.length))
        bodyInput.requestFocus()
        markChanged()
    }

    private fun showTextSettingsMenu() {
        AlertDialog.Builder(this)
            .setTitle("الخط وشكل الصفحة")
            .setItems(arrayOf(
                "حجم الخط",
                "نوع الخط",
                "شكل الورقة",
                "لون النص المحدد",
                "تمييز النص المحدد"
            )) { _, which ->
                when (which) {
                    0 -> showFontSizeMenu()
                    1 -> showFontFamilyMenu()
                    2 -> showPaperStyleMenu()
                    3 -> showSpanColorPicker(background = false)
                    4 -> showSpanColorPicker(background = true)
                }
            }
            .show()
    }

    private fun showSpanColorPicker(background: Boolean) {
        val editable = bodyInput.text ?: return
        val start = min(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtLeast(0)
        val end = maxOf(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtMost(editable.length)
        if (end <= start) {
            Toast.makeText(this, "حدد النص أولاً لتطبيق اللون.", Toast.LENGTH_SHORT).show()
            return
        }
        val colors = intArrayOf(
            Color.rgb(35, 49, 62),
            Color.BLACK,
            Color.rgb(43, 87, 154),
            Color.rgb(32, 115, 78),
            Color.rgb(150, 73, 56),
            Color.rgb(130, 82, 150),
            Color.rgb(181, 132, 44),
            Color.rgb(255, 242, 168)
        )
        val labels = arrayOf(
            "فحمي", "أسود", "أزرق", "أخضر", "قرميدي", "بنفسجي", "ذهبي", "أصفر فاتح"
        )
        AlertDialog.Builder(this)
            .setTitle(if (background) "تمييز النص" else "لون النص")
            .setItems(labels) { _, which ->
                val selected = colors[which]
                val target = bodyInput.text ?: return@setItems
                val span: Any = if (background) BackgroundColorSpan(selected) else ForegroundColorSpan(selected)
                target.setSpan(span, start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                bodyInput.setSelection(end)
                markChanged()
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun showFontSizeMenu() {
        val values = intArrayOf(14, 16, 18, 20, 22, 24, 28, 32, 40, 56)
        AlertDialog.Builder(this)
            .setTitle("حجم الخط")
            .setSingleChoiceItems(values.map { it.toString() }.toTypedArray(), values.indexOf(fontSizeSp)) { dialog, which ->
                fontSizeSp = values[which]
                bodyInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, fontSizeSp.toFloat())
                dialog.dismiss()
                markChanged()
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun showFontFamilyMenu() {
        val labels = arrayOf("نسخي", "حديث")
        val values = arrayOf("serif", "sans-serif")
        AlertDialog.Builder(this)
            .setTitle("نوع الخط")
            .setSingleChoiceItems(labels, values.indexOf(fontFamily).coerceAtLeast(0)) { dialog, which ->
                fontFamily = values[which]
                bodyInput.typeface = Typeface.create(fontFamily, Typeface.NORMAL)
                dialog.dismiss()
                markChanged()
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun showPaperStyleMenu() {
        val labels = arrayOf("بيضاء", "كريمية", "مخططة", "مؤطرة")
        val values = arrayOf("plain", "cream", "ruled", "framed")
        AlertDialog.Builder(this)
            .setTitle("شكل صفحة الكتابة")
            .setSingleChoiceItems(labels, values.indexOf(paperStyle).coerceAtLeast(0)) { dialog, which ->
                paperStyle = values[which]
                applyPaperStyle()
                dialog.dismiss()
                markChanged()
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun applyPaperStyle() {
        val background = when (paperStyle) {
            "cream" -> Color.rgb(255, 251, 239)
            "ruled", "framed", "plain" -> Color.WHITE
            else -> Color.WHITE
        }
        titleInput.setBackgroundColor(Color.TRANSPARENT)
        bodyInput.background = if (paperStyle == "framed") {
            outlinedBackground(background, Color.rgb(225, 218, 201), 8)
        } else {
            null
        }
        bodyInput.setPadding(
            if (paperStyle == "framed") dp(5) else 0,
            dp(5),
            if (paperStyle == "framed") dp(5) else 0,
            dp(32)
        )
        editorShell.setBackgroundColor(background)
    }

    private fun showParagraphMenu() {
        val items = arrayOf(
            "محاذاة إلى اليمين",
            "توسيط الفقرة",
            "محاذاة إلى اليسار",
            "نسخ النص",
            "تحديد الكل"
        )
        AlertDialog.Builder(this)
            .setTitle("الفقرة وأدوات النص")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> setParagraphGravity(Gravity.START)
                    1 -> setParagraphGravity(Gravity.CENTER_HORIZONTAL)
                    2 -> setParagraphGravity(Gravity.END)
                    3 -> copyText()
                    4 -> {
                        bodyInput.requestFocus()
                        bodyInput.selectAll()
                    }
                }
            }
            .show()
    }

    private fun runNativeCommand(tool: NativeWritingTool) {
        when (tool.command) {
            "bold" -> applyInlineFormat("bold")
            "italic" -> applyInlineFormat("italic")
            "underline" -> applyInlineFormat("underline")
            "strikeThrough" -> applySelectedSpan(StrikethroughSpan())
            "superscript" -> applySelectedSpan(SuperscriptSpan())
            "subscript" -> applySelectedSpan(SubscriptSpan())
            "justifyRight" -> applyParagraphAlignment(Layout.Alignment.ALIGN_NORMAL)
            "justifyCenter" -> applyParagraphAlignment(Layout.Alignment.ALIGN_CENTER)
            "justifyLeft" -> applyParagraphAlignment(Layout.Alignment.ALIGN_OPPOSITE)
            "justifyFull" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    bodyInput.justificationMode = Layout.JUSTIFICATION_MODE_INTER_WORD
                }
                applyParagraphAlignment(Layout.Alignment.ALIGN_NORMAL)
            }
            "insertUnorderedList" -> applyParagraphSpan(BulletSpan(dp(10), blue), "bullet")
            "insertOrderedList" -> insertOrderedParagraph()
            "indent" -> applyParagraphSpan(LeadingMarginSpan.Standard(dp(22), dp(22)), "indent")
            "outdent" -> removeParagraphIndent()
            "formatBlock" -> applyTextBlock(tool.value ?: "P")
            "removeFormat" -> removeSelectedFormatting()
            else -> Toast.makeText(this, "هذا الأمر غير متاح في نمط الكتابة الحالي.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun applySelectedSpan(span: Any) {
        val editable = bodyInput.text ?: return
        val start = min(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtLeast(0)
        val end = maxOf(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtMost(editable.length)
        if (end <= start) {
            Toast.makeText(this, "حدد النص أولاً.", Toast.LENGTH_SHORT).show()
            return
        }
        editable.setSpan(span, start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        bodyInput.setSelection(end)
        markChanged()
    }

    private fun selectedParagraphRange(): Pair<Int, Int> {
        val editable = bodyInput.text ?: return 0 to 0
        if (editable.isEmpty()) return 0 to 0
        val text = editable.toString()
        val cursor = bodyInput.selectionStart.coerceIn(0, text.length)
        val start = (text.lastIndexOf('\n', cursor - 1) + 1).coerceAtLeast(0)
        val nextBreak = text.indexOf('\n', cursor)
        val end = if (nextBreak < 0) text.length else nextBreak + 1
        return start to end.coerceAtLeast(start)
    }

    private fun applyParagraphAlignment(alignment: Layout.Alignment) {
        val editable = bodyInput.text ?: return
        val (start, end) = selectedParagraphRange()
        if (end <= start) return
        editable.getSpans(start, end, AlignmentSpan.Standard::class.java)
            .forEach { editable.removeSpan(it) }
        editable.setSpan(
            AlignmentSpan.Standard(alignment),
            start, end, Spanned.SPAN_PARAGRAPH
        )
        bodyInput.setSelection(end.coerceAtMost(editable.length))
        markChanged()
    }

    private fun applyParagraphSpan(span: Any, kind: String) {
        val editable = bodyInput.text ?: return
        val (start, end) = selectedParagraphRange()
        if (end <= start) {
            Toast.makeText(this, "اكتب السطر أولاً ثم طبّق تنسيق الفقرة.", Toast.LENGTH_SHORT).show()
            return
        }
        val existing: Array<out Any> = when (kind) {
            "bullet" -> editable.getSpans(start, end, BulletSpan::class.java)
            "indent" -> editable.getSpans(start, end, LeadingMarginSpan.Standard::class.java)
            "quote" -> editable.getSpans(start, end, QuoteSpan::class.java)
            else -> emptyArray()
        }
        existing.forEach { editable.removeSpan(it) }
        editable.setSpan(span, start, end, Spanned.SPAN_PARAGRAPH)
        bodyInput.setSelection(end.coerceAtMost(editable.length))
        markChanged()
    }

    private fun insertOrderedParagraph() {
        val editable = bodyInput.text ?: return
        val (start, end) = selectedParagraphRange()
        if (end <= start) {
            insertTextAtCursor("١. ")
            return
        }
        val original = editable.subSequence(start, end).toString()
        val prefix = if (original.startsWith("١. ") || original.startsWith("1. ")) "" else "١. "
        if (prefix.isNotEmpty()) editable.insert(start, prefix)
        bodyInput.setSelection((end + prefix.length).coerceAtMost(editable.length))
        markChanged()
    }

    private fun removeParagraphIndent() {
        val editable = bodyInput.text ?: return
        val (start, end) = selectedParagraphRange()
        if (end <= start) return
        editable.getSpans(start, end, LeadingMarginSpan.Standard::class.java)
            .forEach { editable.removeSpan(it) }
        markChanged()
    }

    private fun setParagraphGravity(gravity: Int) {
        val alignment = when (gravity) {
            Gravity.CENTER_HORIZONTAL -> Layout.Alignment.ALIGN_CENTER
            Gravity.END -> Layout.Alignment.ALIGN_OPPOSITE
            else -> Layout.Alignment.ALIGN_NORMAL
        }
        applyParagraphAlignment(alignment)
    }

    private fun applyTextBlock(block: String) {
        val editable = bodyInput.text ?: return
        var start = min(bodyInput.selectionStart, bodyInput.selectionEnd).coerceIn(0, editable.length)
        var end = maxOf(bodyInput.selectionStart, bodyInput.selectionEnd).coerceIn(start, editable.length)
        if (start == end) {
            val text = editable.toString()
            val paragraphStart = (text.lastIndexOf('\n', (start - 1).coerceAtLeast(0)) + 1).coerceAtLeast(0)
            val lineBreak = text.indexOf('\n', paragraphStart)
            val paragraphEnd = if (lineBreak < 0) text.length else lineBreak
            if (paragraphEnd == paragraphStart) {
                val flags = Spanned.SPAN_INCLUSIVE_INCLUSIVE
                when (block.uppercase(Locale.ROOT)) {
                    "H1" -> {
                        editable.setSpan(StyleSpan(Typeface.BOLD), start, end, flags)
                        editable.setSpan(RelativeSizeSpan(1.55f), start, end, flags)
                    }
                    "H2" -> {
                        editable.setSpan(StyleSpan(Typeface.BOLD), start, end, flags)
                        editable.setSpan(RelativeSizeSpan(1.3f), start, end, flags)
                    }
                    "H3" -> {
                        editable.setSpan(StyleSpan(Typeface.BOLD), start, end, flags)
                        editable.setSpan(RelativeSizeSpan(1.15f), start, end, flags)
                    }
                    "BLOCKQUOTE" -> {
                        editable.setSpan(StyleSpan(Typeface.ITALIC), start, end, flags)
                        editable.setSpan(RelativeSizeSpan(0.96f), start, end, flags)
                        editable.setSpan(QuoteSpan(blue), start, end, Spanned.SPAN_PARAGRAPH)
                    }
                    else -> return
                }
                bodyInput.setSelection(start)
                bodyInput.requestFocus()
                inAppKeyboard.showFor(bodyInput)
                markChanged()
                return
            }
            start = paragraphStart
            end = paragraphEnd
        }
        end = end.coerceAtMost(editable.length)
        if (end <= start) return
        when (block.uppercase(Locale.ROOT)) {
            "H1" -> {
                editable.setSpan(StyleSpan(Typeface.BOLD), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                editable.setSpan(RelativeSizeSpan(1.55f), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            "H2" -> {
                editable.setSpan(StyleSpan(Typeface.BOLD), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                editable.setSpan(RelativeSizeSpan(1.3f), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            "H3" -> {
                editable.setSpan(StyleSpan(Typeface.BOLD), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                editable.setSpan(RelativeSizeSpan(1.15f), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            "BLOCKQUOTE" -> {
                editable.setSpan(StyleSpan(Typeface.ITALIC), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                editable.setSpan(RelativeSizeSpan(0.96f), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                val (paragraphStart, paragraphEnd) = selectedParagraphRange()
                if (paragraphEnd > paragraphStart) {
                    editable.setSpan(QuoteSpan(blue), paragraphStart, paragraphEnd, Spanned.SPAN_PARAGRAPH)
                }
            }
            else -> removeSelectedFormatting()
        }
        bodyInput.setSelection(end)
        markChanged()
    }

    private fun removeSelectedFormatting() {
        val editable = bodyInput.text ?: return
        val start = min(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtLeast(0)
        val end = maxOf(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtMost(editable.length)
        if (end <= start) return
        editable.getSpans(start, end, Any::class.java).forEach { span ->
            if (span is StyleSpan || span is UnderlineSpan || span is StrikethroughSpan ||
                span is SuperscriptSpan || span is SubscriptSpan || span is RelativeSizeSpan ||
                span is AlignmentSpan.Standard || span is BulletSpan ||
                span is LeadingMarginSpan.Standard || span is QuoteSpan
            ) editable.removeSpan(span)
        }
        markChanged()
    }

    private fun removeIndentAtCursor() {
        val editable = bodyInput.text ?: return
        val cursor = bodyInput.selectionStart.coerceIn(0, editable.length)
        val text = editable.toString()
        val lineStart = (text.lastIndexOf('\n', (cursor - 1).coerceAtLeast(0)) + 1).coerceAtLeast(0)
        val count = (0..3).takeWhile {
            lineStart + it < editable.length && editable[lineStart + it] == ' '
        }.count()
        if (count > 0) {
            editable.delete(lineStart, lineStart + count)
            bodyInput.setSelection((cursor - count).coerceAtLeast(lineStart))
            markChanged()
        }
    }

    private fun showNativeTextTool(tool: NativeWritingTool) {
        val editable = bodyInput.text ?: return
        val start = toolSelectionStart.coerceIn(0, editable.length)
        val end = toolSelectionEnd.coerceIn(start, editable.length)
        val initial = if (end > start) editable.subSequence(start, end).toString() else editable.toString()
        val input = AnwarSystemEditText(this).apply {
            setText(initial)
            minLines = 5
            maxLines = 9
            gravity = Gravity.TOP or Gravity.START
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
            setTextColor(ink)
            setPadding(dp(10), dp(9), dp(10), dp(9))
            background = outlinedBackground(Color.WHITE, line, 9)
        }
        inAppKeyboard.attach(input)
        val output = TextView(this).apply {
            text = "تظهر المعاينة هنا دون تغيير النص الأصلي."
            minHeight = dp(90)
            setTextColor(ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dp(10), dp(9), dp(10), dp(9))
            background = outlinedBackground(AnwarAndroidPalette.SurfaceVariant, line, 9)
        }
        val status = TextView(this).apply {
            setTextColor(muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
        }
        var resultValue: String? = null
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(5), dp(14), dp(5))
        }
        content.addView(TextView(this).apply {
            text = "النص المدخل"
            setTextColor(muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        })
        content.addView(input, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(115)
        ))
        content.addView(TextView(this).apply {
            text = "المعاينة — لن يتغير الأصل حتى تعتمد النتيجة"
            setTextColor(muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(0, dp(8), 0, dp(3))
        })
        content.addView(output, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))
        content.addView(status)
        val dialog = AlertDialog.Builder(this)
            .setTitle(tool.title)
            .setView(content)
            .setNegativeButton("إغلاق", null)
            .setNeutralButton("نسخ", null)
            .setPositiveButton("إدراج النتيجة", null)
            .create()
        input.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                runCatching { processNativeText(tool.id, s?.toString().orEmpty()) }
                    .onSuccess {
                        resultValue = it
                        output.text = it
                        status.text = "المعاينة محدثة محلياً."
                    }
                    .onFailure {
                        resultValue = null
                        output.text = ""
                        status.text = it.message ?: "تعذّر تنفيذ التحويل."
                    }
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        runCatching { processNativeText(tool.id, initial) }
            .onSuccess { resultValue = it; output.text = it }
            .onFailure { status.text = it.message ?: "تعذّر تنفيذ التحويل." }
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener {
                val value = resultValue
                if (!value.isNullOrBlank()) {
                    AnwarClipboardGuard.copy(this, value)
                    status.text = "نُسخت النتيجة."
                }
            }
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val value = resultValue
                if (value.isNullOrBlank()) {
                    status.text = "لا توجد نتيجة صالحة لإدراجها."
                } else {
                    replaceToolSelection(value)
                    dialog.dismiss()
                }
            }
        }
        dialog.show()
    }

    private fun processNativeText(id: String, source: String): String {
        require(source.length <= 100_000) { "تجاوز النص الحد الآمن لهذه الأداة." }
        return when (id) {
            "clean-spacing" -> source.replace('\u00A0', ' ')
                .lineSequence().map { it.replace(Regex("[ \\t]+"), " ").trim() }
                .joinToString("\n").replace(Regex("\n{3,}"), "\n\n")
            "punctuation" -> source.replace(Regex("\\.{3,}"), "…")
                .replace(Regex(",\\s*"), "، ")
                .replace(Regex(";\\s*"), "؛ ")
                .replace(Regex("\\?\\s*"), "؟ ")
                .replace(Regex("[ \\t]+([،؛؟!…])"), "$1")
            "digits-ar" -> source.map { ch ->
                if (ch in '0'..'9') "٠١٢٣٤٥٦٧٨٩"[ch - '0'] else ch
            }.joinToString("")
            "digits-latin" -> source.map { ch ->
                when (ch) {
                    in '٠'..'٩' -> ('0'.code + (ch.code - '٠'.code)).toChar()
                    in '۰'..'۹' -> ('0'.code + (ch.code - '۰'.code)).toChar()
                    else -> ch
                }
            }.joinToString("")
            "strip-diacritics" -> source.replace(Regex("[\\u064B-\\u065F\\u0670]"), "")
            "strip-tatweel" -> source.replace("ـ", "")
            "normalize-alif" -> source.replace(Regex("[أإآٱ]"), "ا")
            "unique-lines" -> source.lineSequence().distinctBy { it.trim() }.joinToString("\n")
            "sort-lines" -> source.lines().sortedWith(compareBy { it }).joinToString("\n")
            "reverse-lines" -> source.lines().reversed().joinToString("\n")
            "remove-empty-lines" -> source.lineSequence().filter { it.isNotBlank() }.joinToString("\n")
            "split-sentences" -> source.replace(Regex("([.!؟?؛…])\\s*"), "$1\n")
            "extract-links" -> Regex(
                """(?:https?://|www\.)[^\s<>()]+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}""",
                RegexOption.IGNORE_CASE
            ).findAll(source).map { it.value }.distinct().joinToString("\n")
            "slug" -> source.trim().lowercase(Locale.ROOT)
                .replace(Regex("[^\\p{L}\\p{N}]+"), "-").trim('-')
            "reverse-text" -> NativeWritingTextTransforms.reverseCharacters(source)
            "json-format", "json-minify" -> {
                val parsed = JSONTokener(source).nextValue()
                val indent = if (id == "json-format") 2 else 0
                when (parsed) {
                    is JSONObject -> parsed.toString(indent)
                    is JSONArray -> parsed.toString(indent)
                    else -> parsed.toString()
                }
            }
            "url-encode" -> URLEncoder.encode(source, "UTF-8")
            "url-decode" -> URLDecoder.decode(source, "UTF-8")
            "base64-encode" -> Base64.encodeToString(source.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
            "base64-decode" -> String(Base64.decode(source.trim(), Base64.DEFAULT), Charsets.UTF_8)
            "html-escape" -> source.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;")
            "html-unescape" -> Html.fromHtml(source).toString()
            "csv-to-json" -> NativeWritingCsv.csvToJson(source)
            "json-to-csv" -> {
                val array = JSONTokener(source).nextValue() as? JSONArray
                    ?: throw IllegalArgumentException("يجب إدخال مصفوفة كائنات JSON.")
                val objects = (0 until array.length()).mapNotNull { array.optJSONObject(it) }
                val keys = objects.flatMap { it.keys().asSequence().toList() }.distinct()
                require(keys.isNotEmpty()) { "لا توجد حقول قابلة للتصدير في مصفوفة JSON." }
                NativeWritingCsv.encodeRows(
                    listOf(keys) + objects.map { obj -> keys.map { key ->
                        if (obj.isNull(key)) "" else obj.optString(key)
                    } }
                )
            }
            "poem-number-lines" -> {
                var verseNumber = 0
                val digits = "٠١٢٣٤٥٦٧٨٩"
                source.lineSequence().map { line ->
                    if (line.isBlank()) line else {
                        verseNumber++
                        val number = verseNumber.toString().map { digits[it - '0'] }.joinToString("")
                        "$number ـ $line"
                    }
                }.joinToString("\n")
            }
            "poem-rhyme-ends" -> {
                val endings = source.lineSequence().mapIndexedNotNull { index, line ->
                    if (line.isBlank()) null else {
                        val lastWord = line.trim()
                            .split(Regex("\\s+"))
                            .lastOrNull()
                            .orEmpty()
                            .trimEnd('،', '؛', '؟', '!', '.', '…', '»', '”', '"', ')', ']', '}', 'ـ')
                        if (lastWord.isBlank()) null else (index + 1) to lastWord
                    }
                }.toList()
                require(endings.isNotEmpty()) { "أدخل أبياتاً للمقارنة." }
                buildString {
                    append("أواخر الأسطر الشعرية\n")
                    endings.forEach { (line, word) -> append("السطر $line: $word\n") }
                    val repeated = endings.groupBy { it.second.replace(Regex("[\\u064B-\\u065F\\u0670]"), "") }
                        .filterValues { it.size > 1 }
                    append("\nالكلمات الختامية المتكررة: ")
                    append(if (repeated.isEmpty()) "لا يوجد تكرار مطابق" else repeated.keys.joinToString("، "))
                    append("\nهذه مقارنة لفظية للأواخر وليست حكماً مستقلاً على الروي أو القافية.")
                }
            }
            "poem-stanzas" -> {
                val verses = source.lineSequence().map { it.trim() }.filter { it.isNotBlank() }.toList()
                require(verses.isNotEmpty()) { "أدخل أبياتاً لتنظيمها في مقاطع." }
                verses.chunked(4).joinToString("\n\n") { stanza -> stanza.joinToString("\n") }
            }
            "duplicate-lines-report" -> {
                val lines = source.lines()
                val groups = lines.mapIndexedNotNull { index, line ->
                    val key = line.trim().replace(Regex("\\s+"), " ")
                    if (key.isBlank()) null else key to (index + 1)
                }.groupBy({ it.first }, { it.second })
                    .filterValues { it.size > 1 }
                if (groups.isEmpty()) "لم يُعثر على أسطر مكررة."
                else buildString {
                    append("الأسطر المكررة\n")
                    groups.forEach { (line, positions) ->
                        append("«$line»\n")
                        append("مواضع الظهور: ")
                        append(positions.joinToString("، "))
                        append("\n\n")
                    }
                }
            }
            "word-frequency" -> {
                val words = Regex("[\\p{L}\\p{M}]+").findAll(source)
                    .map { it.value.replace(Regex("[\\u064B-\\u065F\\u0670]"), "").lowercase(Locale("ar")) }
                    .filter { it.isNotBlank() }
                    .toList()
                require(words.isNotEmpty()) { "لا توجد كلمات لتحليل تكرارها." }
                val ranked = words.groupingBy { it }.eachCount().entries
                    .sortedWith(compareByDescending<Map.Entry<String, Int>> { it.value }.thenBy { it.key })
                    .take(30)
                buildString {
                    append("الكلمة\tالتكرار\n")
                    ranked.forEach { append(it.key).append('\t').append(it.value).append('\n') }
                    append("\nعدد الكلمات الفريدة: ").append(ranked.size)
                }
            }
            "poem-structure-report" -> {
                val lines = source.lines()
                val verses = lines.filter { it.isNotBlank() }
                require(verses.isNotEmpty()) { "أدخل القصيدة قبل إنشاء تقرير بنيتها." }
                val words = Regex("\\S+").findAll(source).count()
                val longest = verses.maxByOrNull { it.length }.orEmpty()
                val endings = verses.map { it.trim().split(Regex("\\s+")).lastOrNull().orEmpty() }
                    .filter { it.isNotBlank() }
                val repeatedEnds = endings.groupBy { it }.filterValues { it.size > 1 }.keys
                buildString {
                    append("تقرير بنية النص الشعري\n")
                    append("الأسطر غير الفارغة: ").append(verses.size).append('\n')
                    append("الكلمات: ").append(words).append('\n')
                    append("الأحرف: ").append(source.length).append('\n')
                    append("متوسط الكلمات في السطر: ")
                        .append(String.format(Locale.US, "%.2f", words.toDouble() / verses.size)).append('\n')
                    append("أطول سطر: ").append(longest.length).append(" حرفاً\n")
                    append("النهايات اللفظية المتكررة: ")
                        .append(if (repeatedEnds.isEmpty()) "لا يوجد تكرار مطابق" else repeatedEnds.joinToString("، "))
                    append("\nالتقرير وصفي لبنية النص ولا يقرر الوزن أو الروي.")
                }
            }
            else -> throw IllegalArgumentException("لم تُنقل هذه المعالجة بعد إلى محرك Android.")
        }
    }

    private fun replaceToolSelection(value: String) {
        val editable = bodyInput.text ?: return
        val start = toolSelectionStart.coerceIn(0, editable.length)
        val end = toolSelectionEnd.coerceIn(start, editable.length)
        editable.replace(start, end, value)
        bodyInput.setSelection((start + value.length).coerceAtMost(editable.length))
        bodyInput.requestFocus()
        markChanged()
    }

    private fun showToolCenter() {
        toolSelectionStart = min(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtLeast(0)
        toolSelectionEnd = maxOf(bodyInput.selectionStart, bodyInput.selectionEnd).coerceAtMost(bodyInput.length())

        val shell = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(7), dp(12), dp(7))
        }
        val search = AnwarSystemEditText(this).apply {
            hint = "ابحث عن أداة أو وظيفة…"
            setSingleLine(true)
            textSize = 14f
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.START
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            setPadding(dp(11), dp(9), dp(11), dp(9))
            background = outlinedBackground(Color.WHITE, line, 10)
        }
        inAppKeyboard.attachCompact(search)
        shell.addView(search, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(45)
        ))

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(2), dp(6), dp(2), dp(3))
        }
        val sectionTitle = TextView(this).apply {
            text = "شبكات أدوات أنوار"
            setTextColor(navy)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        }
        header.addView(sectionTitle, LinearLayout.LayoutParams(0, dp(36), 1f))
        val backToCategories = TextView(this).apply {
            text = "كل الأقسام  ‹"
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            gravity = Gravity.CENTER
            setPadding(dp(9), dp(7), dp(9), dp(7))
            background = ripple(AnwarAndroidPalette.PrimaryContainer, 9)
            isClickable = true
            isFocusable = true
            visibility = View.GONE
        }
        header.addView(backToCategories)
        val closeCenter = TextView(this).apply {
            text = "إغلاق  ×"
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            gravity = Gravity.CENTER
            setPadding(dp(10), dp(7), dp(10), dp(7))
            background = ripple(AnwarAndroidPalette.PrimaryContainer, 9)
            isClickable = true
            isFocusable = true
            contentDescription = "إغلاق مركز الأدوات والعودة إلى صفحة الكتابة"
        }
        header.addView(closeCenter)
        shell.addView(header)

        val count = TextView(this).apply {
            setTextColor(muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            setPadding(dp(3), 0, dp(3), dp(5))
        }
        shell.addView(count)
        val gridContent = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val scroll = ScrollView(this).apply {
            isFillViewport = false
            clipToPadding = false
            addView(gridContent)
        }
        shell.addView(scroll, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        var selectedCategory: String? = null
        var dialog: AlertDialog? = null
        val categoryIcons = mapOf(
            "writing" to "text",
            "documents" to "page",
            "arabic" to "language",
            "poetry" to "scale",
            "planning" to "checklist",
            "math" to "calculator",
            "convert" to "convert",
            "design" to "research",
            "developer" to "code",
            "privacy" to "lock",
            "files" to "file"
        )

        fun addGrid(items: List<View>) {
            gridContent.removeAllViews()
            items.chunked(3).forEach { group ->
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutDirection = View.LAYOUT_DIRECTION_LTR
                    gravity = Gravity.CENTER
                }
                group.forEach { tile ->
                    row.addView(tile, LinearLayout.LayoutParams(0, dp(98), 1f).apply {
                        leftMargin = dp(3)
                        rightMargin = dp(3)
                        bottomMargin = dp(6)
                    })
                }
                repeat(3 - group.size) {
                    row.addView(View(this), LinearLayout.LayoutParams(0, dp(98), 1f))
                }
                gridContent.addView(row, LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(98)
                ))
            }
        }

        fun makeTile(
            title: String,
            icon: String,
            description: String,
            onClick: () -> Unit
        ): View = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(5), dp(6), dp(5), dp(5))
            background = ripple(AnwarAndroidPalette.SurfaceVariant, 12)
            isClickable = true
            isFocusable = true
            contentDescription = "$title. $description"
            addView(
                NativeEditorGlyphView(this@NativeWritingActivity, icon, AnwarAndroidPalette.Primary),
                LinearLayout.LayoutParams(dp(27), dp(27))
            )
            addView(TextView(this@NativeWritingActivity).apply {
                text = title
                setTextColor(ink)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                gravity = Gravity.CENTER
                textAlignment = View.TEXT_ALIGNMENT_CENTER
                maxLines = 2
                ellipsize = android.text.TextUtils.TruncateAt.END
                setPadding(0, dp(5), 0, 0)
            }, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ))
            setOnClickListener { onClick() }
        }

        fun render() {
            gridContent.removeAllViews()
            val term = search.text?.toString()?.trim()?.lowercase(Locale.ROOT).orEmpty()
            val currentCategory = selectedCategory
            backToCategories.visibility = if (currentCategory == null || term.isNotBlank()) View.GONE else View.VISIBLE

            if (currentCategory == null && term.isBlank()) {
                sectionTitle.text = "اختر شبكة الأدوات"
                val categories = NativeWritingToolCatalog.categories.filter { it.id != "all" }
                count.text = categories.size.toString() + " شبكة متخصصة · اختر القسم لعرض أدواته"
                val categoryTiles = categories.map { category ->
                    val amount = NativeWritingToolCatalog.tools.count { it.category == category.id }
                    makeTile(
                        category.title,
                        categoryIcons[category.id] ?: "page",
                        "$amount أداة داخل هذا القسم"
                    ) {
                        selectedCategory = category.id
                        render()
                        scroll.smoothScrollTo(0, 0)
                    }
                }
                addGrid(categoryTiles)
                return
            }

            val matching = NativeWritingToolCatalog.tools.filter { tool ->
                (currentCategory == null || tool.category == currentCategory) &&
                    (term.isBlank() ||
                        (tool.title + " " + tool.description).lowercase(Locale.ROOT).contains(term))
            }
            val currentTitle = NativeWritingToolCatalog.categories
                .firstOrNull { it.id == currentCategory }?.title ?: "نتائج البحث"
            sectionTitle.text = currentTitle
            count.text = "يعرض " + matching.size + " أداة وظيفية"
            if (matching.isEmpty()) {
                gridContent.addView(TextView(this).apply {
                    text = "لا توجد أدوات مطابقة لهذا البحث."
                    setTextColor(muted)
                    gravity = Gravity.CENTER
                    setPadding(dp(10), dp(26), dp(10), dp(26))
                })
                return
            }
            addGrid(matching.map { tool ->
                makeTile(tool.title, tool.icon, tool.description) {
                    dialog?.dismiss()
                    runNativeTool(tool)
                }
            })
        }

        backToCategories.setOnClickListener {
            selectedCategory = null
            search.setText("")
            render()
            scroll.smoothScrollTo(0, 0)
        }
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = render()
            override fun afterTextChanged(s: Editable?) = Unit
        })
        dialog = AlertDialog.Builder(this)
            .setTitle("مركز أدوات أنوار")
            .setView(shell)
            .setNegativeButton("إغلاق", null)
            .create()
        render()
        dialog?.show()
        dialog?.window?.apply {
            setLayout(
                (resources.displayMetrics.widthPixels * 0.96f).toInt(),
                (resources.displayMetrics.heightPixels * 0.82f).toInt()
            )
            // The tool-center dialog owns a separate window. Resize that window
            // for Android's IME and explicitly open the system keyboard for search.
            setSoftInputMode(
                WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE or
                    WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
            )
        }
        dialog?.setCancelable(true)
        dialog?.setOnDismissListener { inAppKeyboard.dismiss() }
        closeCenter.setOnClickListener { dialog?.dismiss() }
        search.requestFocus()
        search.post {
            if (dialog?.isShowing == true && !isFinishing && !isDestroyed) {
                inAppKeyboard.showFor(search)
            }
        }
    }

    private fun runNativeTool(tool: NativeWritingTool) {
        val editable = bodyInput.text
        toolSelectionStart = toolSelectionStart.coerceIn(0, editable.length)
        toolSelectionEnd = toolSelectionEnd.coerceIn(toolSelectionStart, editable.length)
        bodyInput.requestFocus()
        bodyInput.setSelection(toolSelectionStart, toolSelectionEnd)
        when (tool.mode) {
            "insert" -> insertNativeTemplate(tool.id)
            "command" -> runNativeCommand(tool)
            "text" -> showNativeTextTool(tool)
            "page" -> if (tool.id == "prosody-meter") analyzeText() else showNativeToolInfo(tool)
            "custom" -> runNativeCustomTool(tool)
            else -> showNativeToolInfo(tool)
        }
    }

    private fun insertNativeTemplate(id: String) {
        val date = SimpleDateFormat("d MMMM yyyy", Locale("ar")).format(Date())
        val time = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
        val value = when (id) {
            "date" -> date
            "time" -> time
            "divider" -> null
            "quote" -> null
            "checklist" -> "\n☐ بند أول\n☐ بند ثانٍ\n"
            "bullets" -> "\n• بند أول\n• بند ثانٍ\n"
            "numbered" -> "\n1. بند أول\n2. بند ثانٍ\n"
            "footnote" -> " [١]"
            "pagebreak" -> "\n\n"
            "poem-couplet" -> null
            else -> null
        }
        if (id == "divider") {
            insertDividerBlock()
        } else if (id == "poem-couplet") {
            insertPoetryVerse()
        } else if (id == "heading") {
            applyTextBlock("H2")
        } else if (id == "quote") {
            applyTextBlock("BLOCKQUOTE")
        } else if (value != null) {
            insertTextAtCursor(value)
        } else if (id == "symbols") {
            runNativeCustomTool(NativeWritingTool(id, "الرموز", "arabic", "punctuation", "", "custom"))
        } else {
            Toast.makeText(this, "لم يُضبط قالب الإدراج لهذه الأداة بعد.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun runNativeCustomTool(tool: NativeWritingTool) {
        when (tool.id) {
            "format-panel" -> showTextSettingsMenu()
            "document-statistics" -> {
                val text = bodyInput.text?.toString().orEmpty()
                val words = Regex("\\S+").findAll(text).count()
                val lines = text.lineSequence().count()
                val minutes = if (words == 0) 0 else (words + 179) / 180
                AlertDialog.Builder(this)
                    .setTitle("إحصاءات المستند")
                    .setMessage(
                        "الكلمات: " + words + "\nالأحرف: " + text.length +
                            "\nالأسطر: " + lines + "\nمدة القراءة التقريبية: " + minutes + " دقيقة"
                    )
                    .setPositiveButton("إغلاق", null).show()
            }
            "uuid" -> insertTextAtCursor(UUID.randomUUID().toString())
            "sha256" -> {
                val bytes = MessageDigest.getInstance("SHA-256")
                    .digest(bodyInput.text?.toString().orEmpty().toByteArray(Charsets.UTF_8))
                val digest = bytes.joinToString("") { "%02x".format(it) }
                AlertDialog.Builder(this).setTitle("بصمة SHA-256").setMessage(digest)
                    .setPositiveButton("إغلاق", null)
                    .setNeutralButton("إدراج") { _, _ -> insertTextAtCursor(digest) }.show()
            }
            "password" -> {
                val chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%_-"
                val random = java.security.SecureRandom()
                val value = (1..20).map { chars[random.nextInt(chars.length)] }.joinToString("")
                AlertDialog.Builder(this).setTitle("كلمة مرور محلية").setMessage(value)
                    .setPositiveButton("إغلاق", null)
                    .setNeutralButton("إدراج") { _, _ -> insertTextAtCursor(value) }.show()
            }
            "symbols" -> {
                val values = arrayOf("،", "؛", "؟", "…", "—", "ـ", "«", "»", "٪", "°", "§", "※", "✓", "☐", "•")
                AlertDialog.Builder(this).setTitle("الرموز وعلامات الترقيم")
                    .setItems(values) { _, which -> insertTextAtCursor(values[which]) }.show()
            }
            "search-replace" -> showSearchReplaceDialog()
            "table" -> promptForTable()
            "table-add-row", "table-add-column", "table-delete" -> updateSelectedTable(tool.id, tool)
            "link" -> promptForLink()
            "export-text" -> shareCurrentText()
            "calculator", "percentage", "proportion", "average", "unit-converter" ->
                showNumericTool(tool)
            "date-difference", "age-calculator" -> showDateTool(tool)
            "export-anwarx" -> exportCurrentWorkToAnouarX()
            else -> showNativeToolInfo(tool)
        }
    }

    private fun updateSelectedTable(action: String, tool: NativeWritingTool) {
        val tableIndex = writingTables.indexOfFirst { it.id == selectedTableId }
        if (tableIndex < 0) {
            showNativeToolInfo(tool, "حدد إحدى خلايا الجدول أولاً.")
            return
        }

        val table = writingTables[tableIndex]
        when (action) {
            "table-add-row" -> {
                if (table.rows >= 20) {
                    showNativeToolInfo(tool, "بلغ الجدول الحد الأعلى للصفوف.")
                    return
                }
                writingTables[tableIndex] = table.copy(
                    rows = table.rows + 1,
                    cells = table.cells + List(table.columns) { "" }
                )
            }
            "table-add-column" -> {
                if (table.columns >= 8) {
                    showNativeToolInfo(tool, "بلغ الجدول الحد الأعلى للأعمدة.")
                    return
                }
                val expanded = buildList {
                    repeat(table.rows) { row ->
                        val offset = row * table.columns
                        addAll(table.cells.subList(offset, offset + table.columns))
                        add("")
                    }
                }
                writingTables[tableIndex] = table.copy(
                    columns = table.columns + 1,
                    cells = expanded
                )
            }
            "table-delete" -> {
                writingTables.removeAt(tableIndex)
                selectedTableId = writingTables.lastOrNull()?.id
            }
            else -> return
        }
        renderTables()
        markChanged()
        Toast.makeText(this, "تم تحديث بنية الجدول.", Toast.LENGTH_SHORT).show()
    }

    private fun showNativeToolInfo(tool: NativeWritingTool, message: String? = null) {
        AlertDialog.Builder(this)
            .setTitle(tool.title)
            .setMessage(message ?: tool.description)
            .setPositiveButton("إغلاق", null)
            .show()
    }

    private fun showSearchReplaceDialog() {
        val fields = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(5), dp(14), dp(5))
        }
        val find = AnwarSystemEditText(this).apply { hint = "ابحث عن العبارة"; setSingleLine(true) }
        val replace = AnwarSystemEditText(this).apply { hint = "استبدلها بـ"; setSingleLine(true) }
        inAppKeyboard.attachCompact(find, replace)
        fields.addView(find)
        fields.addView(replace)
        AlertDialog.Builder(this)
            .setTitle("بحث واستبدال")
            .setView(fields)
            .setPositiveButton("استبدال الكل") { _, _ ->
                val needle = find.text.toString()
                if (needle.isNotEmpty()) {
                    val value = bodyInput.text.toString().replace(needle, replace.text.toString())
                    bodyInput.setText(value)
                    bodyInput.setSelection(value.length)
                    markChanged()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun promptForTable() {
        val fields = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(5), dp(14), dp(5))
        }
        val rows = AnwarSystemEditText(this).apply {
            hint = "عدد الصفوف"
            setText("3")
            inputType = InputType.TYPE_CLASS_NUMBER
        }
        val columns = AnwarSystemEditText(this).apply {
            hint = "عدد الأعمدة"
            setText("3")
            inputType = InputType.TYPE_CLASS_NUMBER
        }
        inAppKeyboard.attachCompact(rows, columns)
        fields.addView(rows)
        fields.addView(columns)
        AlertDialog.Builder(this).setTitle("جدول قابل للتحرير").setView(fields)
            .setPositiveButton("إدراج الجدول") { _, _ ->
                val rowCount = rows.text.toString().toIntOrNull()?.coerceIn(1, 20) ?: 3
                val columnCount = columns.text.toString().toIntOrNull()?.coerceIn(1, 8) ?: 3
                val cells = MutableList(rowCount * columnCount) { index ->
                    if (index < columnCount) "عنوان ${index + 1}" else ""
                }
                val table = NativeWritingTable(
                    id = UUID.randomUUID().toString(),
                    rows = rowCount,
                    columns = columnCount,
                    cells = cells
                )
                writingTables += table
                selectedTableId = table.id
                renderTables()
                markChanged()
                tableContainer.post {
                    editorScroll.smoothScrollTo(0, tableContainer.bottom.coerceAtLeast(0))
                }
                Toast.makeText(this, "أُدرج جدول حقيقي بخلايا قابلة للتحرير.", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun renderTables() {
        if (!::tableContainer.isInitialized) return
        tableContainer.removeAllViews()
        writingTables.forEachIndexed { tableIndex, table ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(7), dp(7), dp(7), dp(7))
                background = outlinedBackground(Color.WHITE, line, 9)
            }
            val heading = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                gravity = Gravity.CENTER_VERTICAL
            }
            heading.addView(TextView(this).apply {
                text = "جدول ${tableIndex + 1}"
                setTextColor(navy)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            }, LinearLayout.LayoutParams(0, dp(34), 1f))
            heading.addView(TextView(this).apply {
                text = "×"
                setTextColor(AnwarAndroidPalette.Error)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
                gravity = Gravity.CENTER
                contentDescription = "حذف الجدول ${tableIndex + 1}"
                isClickable = true
                isFocusable = true
                background = ripple(AnwarAndroidPalette.ErrorContainer, 18)
                setOnClickListener {
                    writingTables.removeAll { it.id == table.id }
                    if (selectedTableId == table.id) selectedTableId = writingTables.lastOrNull()?.id
                    renderTables()
                    markChanged()
                }
            }, LinearLayout.LayoutParams(dp(40), dp(36)))
            card.addView(heading)

            val grid = TableLayout(this).apply {
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setStretchAllColumns(true)
            }
            repeat(table.rows) { rowIndex ->
                val tableRow = TableRow(this).apply {
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    gravity = Gravity.CENTER_VERTICAL
                }
                repeat(table.columns) { columnIndex ->
                    val cellIndex = rowIndex * table.columns + columnIndex
                    val cell = AnwarSystemEditText(this).apply {
                        setText(table.cells.getOrElse(cellIndex) { "" })
                        hint = if (rowIndex == 0) "عنوان" else ""
                        setTextColor(ink)
                        setHintTextColor(muted)
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                        minLines = 1
                        maxLines = 4
                        minWidth = dp(54)
                        minHeight = dp(46)
                        gravity = Gravity.CENTER_VERTICAL or Gravity.START
                        textAlignment = View.TEXT_ALIGNMENT_VIEW_START
                        layoutDirection = View.LAYOUT_DIRECTION_RTL
                        textDirection = View.TEXT_DIRECTION_RTL
                        inputType = InputType.TYPE_CLASS_TEXT or
                            InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                            InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                        setPadding(dp(7), dp(5), dp(7), dp(5))
                        background = outlinedBackground(
                            if (rowIndex == 0) AnwarAndroidPalette.SurfaceVariant else Color.WHITE,
                            line,
                            3
                        )
                        contentDescription = "الصف ${rowIndex + 1}، العمود ${columnIndex + 1}"
                    }
                    inAppKeyboard.attach(cell) { hasFocus ->
                        if (hasFocus) selectedTableId = table.id
                    }
                    cell.addTextChangedListener(object : TextWatcher {
                        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                            val currentIndex = writingTables.indexOfFirst { it.id == table.id }
                            if (currentIndex < 0) return
                            val updatedCells = writingTables[currentIndex].cells.toMutableList()
                            if (cellIndex in updatedCells.indices) {
                                updatedCells[cellIndex] = s?.toString().orEmpty().take(1_200)
                                writingTables[currentIndex] = writingTables[currentIndex].copy(cells = updatedCells)
                                markChanged()
                            }
                        }
                        override fun afterTextChanged(s: Editable?) = Unit
                    })
                    tableRow.addView(cell, TableRow.LayoutParams(
                        0,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        1f
                    ).apply { setMargins(dp(1), dp(1), dp(1), dp(1)) })
                }
                grid.addView(tableRow, TableLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ))
            }
            card.addView(grid, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ))
            tableContainer.addView(card, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dp(if (tableIndex == 0) 2 else 10) })
        }
    }

    private fun promptForLink() {
        val input = AnwarSystemEditText(this).apply {
            hint = "https://"
            setSingleLine(true)
            inputType = InputType.TYPE_TEXT_VARIATION_URI
            setText("https://")
        }
        inAppKeyboard.attachCompact(input)
        AlertDialog.Builder(this).setTitle("إدراج رابط آمن").setView(input)
            .setPositiveButton("إدراج") { _, _ ->
                val value = input.text.toString().trim()
                if (value.startsWith("https://") || value.contains('@')) {
                    insertTextAtCursor(value)
                } else {
                    Toast.makeText(this, "أدخل رابط HTTPS أو بريداً إلكترونياً.", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun shareCurrentText() {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, currentTitle())
            putExtra(Intent.EXTRA_TEXT, bodyInput.text?.toString().orEmpty())
        }
        startActivity(Intent.createChooser(intent, "تصدير النص"))
    }

    private fun showNumericTool(tool: NativeWritingTool) {
        val input = AnwarSystemEditText(this).apply {
            hint = "أدخل الأرقام مفصولة بفواصل"
            setSingleLine(false)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_NUMBER_FLAG_DECIMAL
        }
        inAppKeyboard.attachCompact(input)
        AlertDialog.Builder(this).setTitle(tool.title).setView(input)
            .setPositiveButton("حساب") { _, _ ->
                val values = Regex("-?\\d+(?:\\.\\d+)?").findAll(input.text.toString())
                    .map { it.value.toDouble() }.toList()
                val result = when (tool.id) {
                    "calculator" -> values.sum().takeIf { values.isNotEmpty() }
                    "percentage" -> if (values.size >= 2) values[0] * values[1] / 100.0 else null
                    "average" -> values.takeIf { it.isNotEmpty() }?.average()
                    "proportion" -> if (values.size >= 3 && values[0] != 0.0) values[1] * values[2] / values[0] else null
                    "unit-converter" -> convertSimpleUnit(input.text.toString())
                    else -> null
                }
                if (result != null && result.isFinite()) {
                    val value = result.toString()
                    AlertDialog.Builder(this).setTitle("النتيجة").setMessage(value)
                        .setPositiveButton("إغلاق", null)
                        .setNeutralButton("إدراج") { _, _ -> insertTextAtCursor(value) }.show()
                } else {
                    Toast.makeText(this, "أدخل أرقاماً ووحدة مدعومة لهذه العملية.", Toast.LENGTH_LONG).show()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun convertSimpleUnit(source: String): Double? {
        val match = Regex("""^\s*(-?\d+(?:\.\d+)?)\s*(km|m|cm|mm|kg|g|c|f)\s*$""", RegexOption.IGNORE_CASE)
            .matchEntire(source) ?: return null
        val number = match.groupValues[1].toDoubleOrNull() ?: return null
        return when (match.groupValues[2].lowercase(Locale.ROOT)) {
            "km" -> number * 1000.0
            "m" -> number
            "cm" -> number / 100.0
            "mm" -> number / 1000.0
            "kg" -> number * 1000.0
            "g" -> number
            "c" -> (number * 9.0 / 5.0) + 32.0
            "f" -> (number - 32.0) * 5.0 / 9.0
            else -> null
        }
    }

    private fun showDateTool(tool: NativeWritingTool) {
        val input = AnwarSystemEditText(this).apply {
            hint = "YYYY-MM-DD, YYYY-MM-DD"
            setSingleLine(true)
        }
        inAppKeyboard.attachCompact(input)
        AlertDialog.Builder(this).setTitle(tool.title)
            .setMessage("أدخل التاريخين بصيغة سنة-شهر-يوم.")
            .setView(input)
            .setPositiveButton("حساب") { _, _ ->
                runCatching {
                    val parts = input.text.toString().split(',').map {
                        SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).apply { isLenient = false }.parse(it.trim())
                            ?: throw IllegalArgumentException()
                    }
                    require(parts.size == 2)
                    kotlin.math.abs((parts[1].time - parts[0].time) / 86_400_000L)
                }.onSuccess { days ->
                    val value = days.toString() + " يوماً"
                    AlertDialog.Builder(this).setTitle("الفارق").setMessage(value)
                        .setPositiveButton("إغلاق", null)
                        .setNeutralButton("إدراج") { _, _ -> insertTextAtCursor(value) }.show()
                }.onFailure {
                    Toast.makeText(this, "تحقق من التاريخين.", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun showMoreMenu() {
        AlertDialog.Builder(this)
            .setTitle("أدوات أنوار")
            .setItems(arrayOf("نوع العمل", "نسخ النص", "تحديد كل النص", "تراجع عن الكتابة والخروج", "الخروج مع الحفظ التلقائي", "الإخلاء الآمن إلى AnouarX")) { _, which ->
                when (which) {
                    0 -> showWorkTypeMenu()
                    1 -> copyText()
                    2 -> {
                        bodyInput.requestFocus()
                        bodyInput.selectAll()
                    }
                    3 -> confirmDiscardAndExit()
                    4 -> requestExit()
                    5 -> requestSafeEvacuation()
                }
            }
            .show()
    }

    private fun exportCurrentWorkToAnouarX() {
        if (loading || saving || (bodyInput.text.isNullOrBlank() && writingTables.isEmpty())) {
            Toast.makeText(this, "اكتب عملاً أو أدرج جدولاً قبل تصديره إلى AnouarX.", Toast.LENGTH_SHORT).show()
            return
        }
        val context = NativeWritingClassifier.resolve(bodyInput.text.toString(), workType)
        val title = currentTitle()
        val bodyText = bodyInput.text?.toString().orEmpty()
        val tableText = writingTables.joinToString("\n\n") { table ->
            (0 until table.rows).joinToString("\n") { row ->
                (0 until table.columns).joinToString("\t") { column ->
                    table.cells.getOrElse(row * table.columns + column) { "" }
                }
            }
        }
        val text = listOf(bodyText, tableText).filter { it.isNotBlank() }.joinToString("\n\n")
        val bodyHtml = runCatching {
            HtmlCompat.toHtml(bodyInput.text, HtmlCompat.TO_HTML_PARAGRAPH_LINES_CONSECUTIVE)
        }.getOrElse {
            bodyText.lineSequence().joinToString("") { line ->
                "<p>" + escapeHtmlForAnouarX(line) + "</p>"
            }
        }
        val tablesHtml = writingTables.joinToString("") { table ->
            buildString {
                append("<table><tbody>")
                repeat(table.rows) { row ->
                    append("<tr>")
                    repeat(table.columns) { column ->
                        val value = table.cells.getOrElse(row * table.columns + column) { "" }
                        val tag = if (row == 0) "th" else "td"
                        append("<").append(tag).append(">")
                        append(escapeHtmlForAnouarX(value))
                        append("</").append(tag).append(">")
                    }
                    append("</tr>")
                }
                append("</tbody></table>")
            }
        }
        val html = bodyHtml + tablesHtml
        val kind = if (context.canAnalyzeProsody) "poem" else "document"
        val createdAt = java.text.SimpleDateFormat(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            Locale.US
        ).apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }.format(Date())
        val payload = JSONObject()
            .put("format", "anouarx-document-content")
            .put("version", 1)
            .put("title", title)
            .put("text", text)
            .put("createdAt", createdAt)
            .put("html", html)
            .put("fontFamily", fontFamily)
            .put("fontSizeSp", fontSizeSp)
            .put("paperStyle", paperStyle)
            .toString()
        if (payload.toByteArray(Charsets.UTF_8).size > 8 * 1024 * 1024) {
            Toast.makeText(this, "حجم العمل أكبر من الحد المسموح لتصدير AnouarX.", Toast.LENGTH_LONG).show()
            return
        }

        val password = AnwarSystemEditText(this).apply {
            hint = "عبارة مرور ملف AnouarX (12 محرفاً على الأقل)"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setSingleLine(true)
            setTextColor(ink)
            setHintTextColor(muted)
        }
        inAppKeyboard.attachCompact(password)
        val message = TextView(this).apply {
            this.text = "سيُنشأ ملف AnouarX مستقل ومشفّر بهذه العبارة. لا تُحفظ العبارة داخل المفكرة؛ ستحتاجها عند فتح الملف في مكتبة AnouarX."
            setTextColor(muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, dp(4), 0, dp(8))
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(6), dp(18), dp(4))
            addView(message)
            addView(password, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(50)
            ))
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle("تصدير العمل إلى AnouarX")
            .setView(content)
            .setNegativeButton("إلغاء", null)
            .setPositiveButton("تشفير وحفظ الملف", null)
            .create()
        dialog.setOnDismissListener { password.text?.clear() }
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val enteredPassword = password.text
                val pass = CharArray(enteredPassword.length) { index -> enteredPassword[index] }
                val passBytes = encodeAnouarXPassword(pass)
                val charCount = Character.codePointCount(pass, 0, pass.size)
                if (charCount !in 12..128 || passBytes.size > 512) {
                    pass.fill('\u0000')
                    passBytes.fill(0)
                    password.error = "استخدم 12 إلى 128 محرفاً (بحد أقصى 512 بايت)."
                    return@setOnClickListener
                }
                password.text?.clear()
                dialog.dismiss()
                setStatus("يجري تشفير ملف AnouarX المستقل…")
                storageExecutor.execute {
                    val result = runCatching {
                        createAnouarXDocument(pass, payload, title, kind, createdAt)
                    }
                    pass.fill('\u0000')
                    passBytes.fill(0)
                    runOnUiThread {
                        if (isFinishing || isDestroyed) {
                            result.getOrNull()?.fill(0)
                            return@runOnUiThread
                        }
                        result.onSuccess { encrypted ->
                            pendingAnouarXExport?.fill(0)
                            pendingAnouarXExport = encrypted
                            val safeName = title.ifBlank { "AnouarX-document" }
                                .replace(Regex("[\\\\/:*?\"<>|]"), "_")
                                .take(80) + ".anouarx"
                            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                                addCategory(Intent.CATEGORY_OPENABLE)
                                type = NativeDocumentMimeTypes.ANOUARX_DOCUMENT
                                putExtra(Intent.EXTRA_TITLE, safeName)
                            }
                            runCatching { startActivityForResult(intent, REQUEST_ANOUARX_EXPORT) }
                                .onFailure {
                                    pendingAnouarXExport?.fill(0)
                                    pendingAnouarXExport = null
                                    setStatus("تعذّر فتح اختيار مكان حفظ ملف AnouarX.")
                                    Toast.makeText(this, "تعذّر فتح اختيار مكان الحفظ.", Toast.LENGTH_LONG).show()
                                }
                        }.onFailure { error ->
                            val errorMessage = error.message ?: "تعذّر تشفير ملف AnouarX."
                            setStatus(errorMessage)
                            Toast.makeText(this, errorMessage, Toast.LENGTH_LONG).show()
                        }
                    }
                }
            }
        }
        dialog.show()
    }

    private fun encodeAnouarXPassword(password: CharArray): ByteArray {
        val encoded = Charsets.UTF_8.newEncoder().encode(java.nio.CharBuffer.wrap(password))
        val bytes = ByteArray(encoded.remaining())
        encoded.get(bytes)
        if (encoded.hasArray()) encoded.array().fill(0)
        return bytes
    }

    private fun createAnouarXDocument(
        password: CharArray,
        plaintext: String,
        title: String,
        kind: String,
        createdAt: String
    ): ByteArray {
        val passwordBytes = encodeAnouarXPassword(password)
        try {
            require(Character.codePointCount(password, 0, password.size) in 12..128 && passwordBytes.size <= 512) {
                "عبارة مرور AnouarX يجب أن تكون من 12 إلى 128 محرفاً."
            }
            val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
            val iterations = 600_000
            val blockInput = ByteArray(salt.size + 4)
            System.arraycopy(salt, 0, blockInput, 0, salt.size)
            blockInput[blockInput.lastIndex] = 1

            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(passwordBytes, "HmacSHA256"))
            var u = mac.doFinal(blockInput)
            val derived = u.copyOf()
            try {
                for (iteration in 2..iterations) {
                    val next = mac.doFinal(u)
                    for (index in derived.indices) {
                        derived[index] = (derived[index].toInt() xor next[index].toInt()).toByte()
                    }
                    u.fill(0)
                    u = next
                }
            } finally {
                u.fill(0)
                blockInput.fill(0)
            }

            val salt64 = Base64.encodeToString(salt, Base64.NO_WRAP)
            val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
            val aad = listOf(
                "anwar-vault",
                "1",
                "PBKDF2-HMAC-SHA-256",
                "AES-256-GCM",
                iterations.toString(),
                salt64
            ).joinToString("|").toByteArray(Charsets.UTF_8)
            val plaintextBytes = plaintext.toByteArray(Charsets.UTF_8)
            try {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(derived, "AES"), GCMParameterSpec(128, iv))
                cipher.updateAAD(aad)
                val ciphertext = cipher.doFinal(plaintextBytes)
                try {
                    val envelope = JSONObject()
                        .put("format", "anwar-vault")
                        .put("version", 1)
                        .put("kdf", "PBKDF2-HMAC-SHA-256")
                        .put("iterations", iterations)
                        .put("cipher", "AES-256-GCM")
                        .put("salt", salt64)
                        .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                        .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))

                    val wrapper = JSONObject()
                        .put("format", "anouarx-document")
                        .put("version", 1)
                        .put("id", UUID.randomUUID().toString())
                        .put("title", title.take(200))
                        .put("kind", kind)
                        .put("createdAt", createdAt)
                        .put("updatedAt", createdAt)
                        .put("envelope", envelope)
                    return wrapper.toString().toByteArray(Charsets.UTF_8)
                } finally {
                    ciphertext.fill(0)
                }
            } finally {
                plaintextBytes.fill(0)
                derived.fill(0)
                aad.fill(0)
                iv.fill(0)
                salt.fill(0)
            }
        } finally {
            passwordBytes.fill(0)
            password.fill('\u0000')
        }
    }

    @Deprecated("Uses Android's Storage Access Framework for portable encrypted document export.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_ANOUARX_EXPORT) return
        val bytes = pendingAnouarXExport
        pendingAnouarXExport = null
        val uri = data?.data
        if (resultCode != RESULT_OK || uri == null || bytes == null) {
            bytes?.fill(0)
            Toast.makeText(this, "أُلغي حفظ ملف AnouarX؛ بقي العمل الأصلي كما هو.", Toast.LENGTH_SHORT).show()
            return
        }
        storageExecutor.execute {
            val result = runCatching {
                contentResolver.openOutputStream(uri, "wt")?.use { output ->
                    output.write(bytes)
                    output.flush()
                } ?: throw IllegalStateException("تعذّر فتح ملف الحفظ للكتابة.")
                val readBack = ByteArray(bytes.size + 1)
                try {
                    val input = contentResolver.openInputStream(uri)
                        ?: throw IllegalStateException("تعذّرت إعادة قراءة ملف AnouarX بعد حفظه.")
                    var total = 0
                    input.use { stream ->
                        while (total < readBack.size) {
                            val count = stream.read(readBack, total, readBack.size - total)
                            if (count < 0) break
                            if (count == 0) continue
                            total += count
                        }
                    }
                    require(total == bytes.size && bytes.indices.all { readBack[it] == bytes[it] }) {
                        "لم تتطابق مراجعة ملف AnouarX المحفوظ مع النسخة المشفرة."
                    }
                } finally {
                    readBack.fill(0)
                }
                uri
            }
            bytes.fill(0)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                result.onSuccess { savedUri ->
                    setStatus("حُفظ ملف AnouarX المشفر وتم التحقق من تطابقه.")
                    Toast.makeText(
                        this,
                        "حُفظ ملف AnouarX المشفر. افتحه يدويًا من مدير الملفات في التطبيق المستقل.",
                        Toast.LENGTH_LONG
                    ).show()
                }.onFailure { error ->
                    setStatus(error.message ?: "تعذّر حفظ ملف AnouarX.")
                    Toast.makeText(this, error.message ?: "تعذّر حفظ ملف AnouarX.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun escapeHtmlForAnouarX(value: String): String =
        value.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;")

    private fun copyText() {
        val title = titleInput.text?.toString()?.trim().orEmpty()
        val body = bodyInput.text?.toString().orEmpty()
        val tables = writingTables.joinToString("\n\n") { table ->
            (0 until table.rows).joinToString("\n") { row ->
                (0 until table.columns).joinToString("\t") { column ->
                    table.cells.getOrElse(row * table.columns + column) { "" }
                }
            }
        }
        val text = listOf(title, body, tables).filter { it.isNotEmpty() }.joinToString("\n\n")
        if (text.isBlank()) {
            Toast.makeText(this, "لا يوجد نص لنسخه بعد.", Toast.LENGTH_SHORT).show()
            return
        }
        AnwarClipboardGuard.copy(this, text)
        Toast.makeText(this, "نُسخ النص.", Toast.LENGTH_SHORT).show()
    }

    private fun iconButton(glyph: String, label: String, sizeDp: Int, action: () -> Unit): View =
        FrameLayout(this).apply {
            contentDescription = label
            isClickable = true
            isFocusable = true
            background = ripple(AnwarAndroidPalette.SurfaceVariant, 11)
            addView(
                NativeEditorGlyphView(this@NativeWritingActivity, glyph, AnwarAndroidPalette.Primary),
                FrameLayout.LayoutParams(dp(23), dp(23), Gravity.CENTER)
            )
            setOnClickListener { action() }
            minimumWidth = dp(sizeDp)
            minimumHeight = dp(sizeDp)
        }

    private fun dockGlyphButton(glyph: String, label: String, action: () -> Unit): View =
        FrameLayout(this).apply {
            isClickable = true
            isFocusable = true
            contentDescription = label
            background = ripple(AnwarAndroidPalette.SurfaceVariant, 10)
            addView(
                NativeEditorGlyphView(this@NativeWritingActivity, glyph, AnwarAndroidPalette.Primary),
                FrameLayout.LayoutParams(dp(23), dp(23), Gravity.CENTER)
            )
            setOnClickListener { action() }
        }

    private fun dockTextButton(
        label: String,
        description: String,
        textSize: Float,
        style: Int,
        action: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        gravity = Gravity.CENTER
        contentDescription = description
        setTextColor(AnwarAndroidPalette.OnSurface)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, textSize)
        typeface = Typeface.create("sans-serif", style)
        isClickable = true
        isFocusable = true
        background = ripple(AnwarAndroidPalette.SurfaceVariant, 10)
        setOnClickListener { action() }
    }

    private fun dockDivider(): View = View(this).apply { setBackgroundColor(line) }

    private fun ripple(color: Int, radius: Int = 10): RippleDrawable {
        val mask = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radius).toFloat()
            setColor(Color.WHITE)
        }
        return RippleDrawable(
            android.content.res.ColorStateList.valueOf(color),
            GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = dp(radius).toFloat()
                setColor(Color.TRANSPARENT)
            },
            mask
        )
    }

    private fun outlinedBackground(fill: Int, stroke: Int, radius: Int): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radius).toFloat()
            setColor(fill)
            setStroke(dp(1), stroke)
        }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private fun requestSafeEvacuation() {
        if (loading || isFinishing || isDestroyed || !storageAvailable) {
            Toast.makeText(this, "لا يمكن بدء الإخلاء قبل اكتمال قراءة المسودة والتحقق منها.", Toast.LENGTH_LONG).show()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("الإخلاء الآمن إلى AnouarX")
            .setMessage(
                "سيُحفظ العمل الحالي أولاً، ثم تُجمع المسودة وسجلات المفكرة في أرشيف AnouarX مشفّر. " +
                    "لن تُزال النسخ المحلية إلا بعد مراجعة الأرشيف والتحقق من محتواه، وستستطيع استعادته لاحقاً."
            )
            .setNegativeButton("إلغاء", null)
            .setPositiveButton("حفظ وبدء الإخلاء") { _, _ ->
                safeEvacuationAfterSave = true
                if (saving) {
                    saveAfterCurrent = true
                } else {
                    saveDraft(exitAfterSave = true)
                }
            }
            .show()
    }

    private fun launchSafeEvacuation() {
        if (isFinishing || isDestroyed) return
        safeEvacuationAfterSave = false
        startActivity(
            Intent(this, NativeNotebookActivity::class.java)
                .putExtra(NativeNotebookActivity.EXTRA_START_SAFE_EVACUATION, true)
        )
        finish()
    }

    private fun updateSensitiveLock() {
        if (loading || !storageAvailable || isFinishing || isDestroyed) {
            sensitiveLock?.stop()
            return
        }
        if (sensitiveLock == null) {
            sensitiveLock = NativeSensitiveLock(this) {
                if (!loading && !isFinishing && !isDestroyed) {
                    Toast.makeText(this, "قُفلت صفحة الكتابة استجابةً لوضع الخصوصية.", Toast.LENGTH_SHORT).show()
                    saveDraft(exitAfterSave = true)
                }
            }
        }
        sensitiveLock?.start()
    }


    override fun onResume() {
        super.onResume()
        if (requireDeviceReauthOnResume) {
            requireDeviceReauthOnResume = false
            if (saving) {
                lockWritingAfterSave = true
                saveAfterCurrent = true
                return
            }
            if (dirty && ::bodyInput.isInitialized && hasPersistableContent()) {
                lockWritingAfterSave = true
                saveDraft()
                return
            }
            launchWritingDeviceGate()
            return
        }
        if (secondaryEditorWorkDormant && !exitRequested) {
            secondaryEditorWorkDormant = false
            scheduleProsodyAvailabilityUpdate(0L)
            if (dirty && !saving) scheduleAutoSave()
        }
        updateSensitiveLock()
    }

    override fun onPause() {
        autoScrollController?.stop()
        sensitiveLock?.stop()
        enterSecondaryEditorDormancy(reviveAfterPaste = false)
        super.onPause()
        if (::bodyInput.isInitialized && !loading && dirty && !saving && hasPersistableContent()) {
            saveDraft()
        }
    }

    override fun onStop() {
        super.onStop()
        if (!isFinishing && !isChangingConfigurations && !isDestroyed) {
            if (isNotebookHandoff()) {
                // Return the active card before the parent asks Android to lock it.
                finishNotebookHandoff(requireDeviceReauth = true)
            } else {
                requireDeviceReauthOnResume = true
            }
        }
    }

    companion object {
        private const val BULK_INSERT_DORMANCY_THRESHOLD = 2_048
        private const val BULK_INSERT_QUIET_WINDOW_MS = 900L
        private const val PROSODY_REFRESH_DEBOUNCE_MS = 280L
        const val EXTRA_OPEN_TOOL_CENTER = "com.anwar.mofakira.extra.OPEN_TOOL_CENTER"
        private const val REQUEST_ANOUARX_EXPORT = 7390
        const val EXTRA_NOTEBOOK_HANDOFF = "com.anwar.mofakira.extra.NOTEBOOK_HANDOFF"
        const val EXTRA_NOTEBOOK_TITLE = "com.anwar.mofakira.extra.NOTEBOOK_TITLE"
        const val EXTRA_NOTEBOOK_TEXT = "com.anwar.mofakira.extra.NOTEBOOK_TEXT"
        const val EXTRA_NOTEBOOK_HTML = "com.anwar.mofakira.extra.NOTEBOOK_HTML"
        const val EXTRA_NOTEBOOK_TYPE = "com.anwar.mofakira.extra.NOTEBOOK_TYPE"
        const val EXTRA_NOTEBOOK_RESULT_TITLE = "com.anwar.mofakira.extra.NOTEBOOK_RESULT_TITLE"
        const val EXTRA_NOTEBOOK_RESULT_TEXT = "com.anwar.mofakira.extra.NOTEBOOK_RESULT_TEXT"
        const val EXTRA_NOTEBOOK_RESULT_HTML = "com.anwar.mofakira.extra.NOTEBOOK_RESULT_HTML"
        const val EXTRA_NOTEBOOK_REQUIRE_REAUTH = "com.anwar.mofakira.extra.NOTEBOOK_REQUIRE_REAUTH"
    }

    override fun onDestroy() {
        autoScrollController?.dispose()
        autoScrollController = null
        pendingAnouarXExport?.fill(0)
        pendingAnouarXExport = null
        sensitiveLock?.stop()
        mainHandler.removeCallbacks(autoSaveRunnable)
        mainHandler.removeCallbacks(prosodyAvailabilityRunnable)
        mainHandler.removeCallbacks(wakeSecondaryEditorWorkRunnable)
        if (::prosodyRuntime.isInitialized) prosodyRuntime.destroy()
        inAppKeyboard.dispose()
        storageExecutor.shutdown()
        super.onDestroy()
    }
}

/** Path-drawn Android glyphs; these are vector-like native icons, not emoji. */
private class NativeEditorGlyphView(
    context: Context,
    private val glyph: String,
    private val tint: Int
) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = tint
        style = Paint.Style.STROKE
        strokeWidth = 1.8f
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val unit = min(width, height).toFloat() * 0.76f / 24f
        if (unit <= 0f) return
        canvas.save()
        canvas.translate((width - 24f * unit) / 2f, (height - 24f * unit) / 2f)
        canvas.scale(unit, unit)
        paint.color = tint
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 1.8f
        val customGlyphs = setOf("back", "save", "balance", "analyze", "more", "list", "plus", "keyboard", "tools")
        val canonicalPaths = NativeWritingToolCatalog.iconPaths[glyph]
            ?: if (glyph in customGlyphs) null else NativeWritingToolCatalog.iconPaths["page"]
        if (!canonicalPaths.isNullOrEmpty()) {
            canonicalPaths.forEach { pathData ->
                runCatching { PathParser.createPathFromPathData(pathData) }
                    .getOrNull()
                    ?.let { canvas.drawPath(it, paint) }
            }
            canvas.restore()
            return
        }
        val path = Path()
        when (glyph) {
            "back" -> {
                path.moveTo(15.5f, 4.5f); path.lineTo(8f, 12f); path.lineTo(15.5f, 19.5f)
                path.moveTo(8.5f, 12f); path.lineTo(21f, 12f)
            }
            "save" -> {
                canvas.drawRoundRect(RectF(3.5f, 3f, 20.5f, 21f), 2f, 2f, paint)
                path.moveTo(7f, 3.5f); path.lineTo(7f, 9.5f); path.lineTo(17f, 9.5f); path.lineTo(17f, 3.5f)
                path.moveTo(7.5f, 21f); path.lineTo(7.5f, 14f); path.lineTo(16.5f, 14f); path.lineTo(16.5f, 21f)
            }
            "balance" -> {
                path.moveTo(12f, 3f); path.lineTo(12f, 20f)
                path.moveTo(4f, 7f); path.lineTo(20f, 7f)
                path.moveTo(12f, 5f); path.lineTo(5f, 7f); path.lineTo(2.8f, 13f)
                path.moveTo(5f, 7f); path.lineTo(7.2f, 13f)
                path.moveTo(2.5f, 13f); path.quadTo(5f, 16f, 7.5f, 13f)
                path.moveTo(12f, 5f); path.lineTo(19f, 7f); path.lineTo(16.8f, 13f)
                path.moveTo(19f, 7f); path.lineTo(21.2f, 13f)
                path.moveTo(16.5f, 13f); path.quadTo(19f, 16f, 21.5f, 13f)
                path.moveTo(8.5f, 21f); path.lineTo(15.5f, 21f)
            }
            "export" -> {
                canvas.drawRoundRect(RectF(3f, 14f, 21f, 21f), 2f, 2f, paint)
                path.moveTo(12f, 3f); path.lineTo(12f, 15f)
                path.moveTo(7.5f, 10f); path.lineTo(12f, 15f); path.lineTo(16.5f, 10f)
            }
            "analyze" -> {
                canvas.drawCircle(10f, 10f, 6f, paint)
                path.moveTo(14.5f, 14.5f); path.lineTo(21f, 21f)
            }
            "more" -> {
                canvas.drawCircle(5f, 12f, 1f, paint)
                canvas.drawCircle(12f, 12f, 1f, paint)
                canvas.drawCircle(19f, 12f, 1f, paint)
            }
            "list" -> {
                path.moveTo(8f, 6f); path.lineTo(21f, 6f)
                path.moveTo(8f, 12f); path.lineTo(21f, 12f)
                path.moveTo(8f, 18f); path.lineTo(21f, 18f)
                canvas.drawCircle(4f, 6f, 0.9f, paint)
                canvas.drawCircle(4f, 12f, 0.9f, paint)
                canvas.drawCircle(4f, 18f, 0.9f, paint)
            }
            "plus" -> {
                path.moveTo(12f, 4f); path.lineTo(12f, 20f)
                path.moveTo(4f, 12f); path.lineTo(20f, 12f)
            }
            "keyboard" -> {
                canvas.drawRoundRect(RectF(2.5f, 5f, 21.5f, 19f), 2.3f, 2.3f, paint)
                for (y in listOf(9f, 12.5f)) {
                    for (x in listOf(6f, 10f, 14f, 18f)) {
                        canvas.drawCircle(x, y, 0.65f, paint)
                    }
                }
                path.moveTo(8f, 16.5f); path.lineTo(16f, 16.5f)
            }
            "tools" -> {
                canvas.drawRoundRect(RectF(3f, 4f, 10f, 11f), 1.2f, 1.2f, paint)
                canvas.drawRoundRect(RectF(14f, 4f, 21f, 11f), 1.2f, 1.2f, paint)
                canvas.drawRoundRect(RectF(3f, 14f, 10f, 21f), 1.2f, 1.2f, paint)
                canvas.drawRoundRect(RectF(14f, 14f, 21f, 21f), 1.2f, 1.2f, paint)
            }
        }
        canvas.drawPath(path, paint)
        canvas.restore()
    }
}


private class NativeDividerSpan(
    private val color: Int,
    private val thicknessPx: Float
) : LineBackgroundSpan {
    override fun drawBackground(
        canvas: Canvas,
        paint: Paint,
        left: Int,
        right: Int,
        top: Int,
        baseline: Int,
        bottom: Int,
        text: CharSequence,
        start: Int,
        end: Int,
        lineNumber: Int
    ) {
        val oldColor = paint.color
        val oldStyle = paint.style
        val oldStrokeWidth = paint.strokeWidth
        val oldCap = paint.strokeCap
        paint.color = color
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = thicknessPx.coerceAtLeast(1f)
        paint.strokeCap = Paint.Cap.ROUND
        val inset = ((right - left) * 0.12f).coerceAtLeast(18f)
        val y = (top + bottom) / 2f
        canvas.drawLine(left + inset, y, right - inset, y, paint)
        paint.color = oldColor
        paint.style = oldStyle
        paint.strokeWidth = oldStrokeWidth
        paint.strokeCap = oldCap
    }
}
