package com.anwar.mofakira

import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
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
import android.os.PersistableBundle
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
import android.text.Layout
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.TableLayout
import android.widget.TableRow
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.graphics.PathParser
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
import com.anwar.anwarx.AnouarXLibraryStore
import kotlin.math.min


/** Marks explicitly copied private writing as sensitive to suppress OS clipboard previews. */
internal object NativeClipboardPrivacy {
    fun createClip(label: String, text: CharSequence): ClipData {
        val clip = ClipData.newPlainText(label, text)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val sensitiveKey = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ClipDescription.EXTRA_IS_SENSITIVE
            } else {
                "android.content.extra.IS_SENSITIVE"
            }
            clip.description.extras = PersistableBundle().apply {
                putBoolean(sensitiveKey, true)
            }
        }
        return clip
    }

    fun copy(context: Context, label: String, text: CharSequence) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(createClip(label, text))
    }
}

/**
 * Native full-page writing editor. The web editor's page-first arrangement,
 * inline title, formatting dock and optional insert tools are reproduced as
 * Android Views. The canonical prosody engine runs in AndroidX's isolated
 * JavaScript sandbox, without a browser runtime, HTML page or DOM.
 */
class NativeWritingActivity : ComponentActivity(), NativeInnerLockHost {
    private val storageExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())

    private lateinit var titleInput: EditText
    private lateinit var bodyInput: EditText
    private lateinit var editorScroll: ScrollView
    private lateinit var tableContainer: LinearLayout
    private lateinit var analysisPanel: LinearLayout
    private lateinit var analysisHeading: TextView
    private lateinit var analysisDetails: TextView
    private lateinit var statusText: TextView
    private lateinit var privacyCurtain: View
    private lateinit var learnButton: View
    private lateinit var editorShell: LinearLayout
    private lateinit var prosodyRuntime: NativeProsodyRuntime
    private lateinit var inAppKeyboard: AnwarInAppKeyboard

    private var loading = true
    private var saving = false
    private var analyzing = false
    private var analysisPinned = false
    private var openToolCenterAfterLoad = false
    private var dirty = false
    private var storageAvailable = true
    private var safeEvacuationAfterSave = false
    private var lockOnExit = false
    private var sensitiveLock: NativeSensitiveLock? = null
    private var innerLockAfterSave = false
    private var innerLockBackgroundPending = false
    private var reloadAfterInnerUnlock = false
    private var activityResumed = false
    private var reauthenticationRequiredForStorage = false
    private var retrySaveAfterStorageAuthentication = false
    private var pendingExitAfterStorageAuthentication = false
    private var storageReauthSaveInProgress = false
    private var revision = 0
    private var saveAfterCurrent = false
    private var discardAfterCurrentSave = false
    private var originalSessionDraft = NativeWritingDraft("عمل جديد", "", 0L)
    private var workId: String = UUID.randomUUID().toString()
    private var fontSizeSp = 22
    private var fontFamily = "serif"
    private var paperStyle = "plain"
    private var workType = "auto"
    private var lastSaveError: String? = null
    private var toolSelectionStart = 0
    private var toolSelectionEnd = 0
    private val writingTables = mutableListOf<NativeWritingTable>()
    private var selectedTableId: String? = null

    private val navy = AnwarAndroidPalette.PrimaryDark
    private val blue = AnwarAndroidPalette.Primary
    private val gold = AnwarAndroidPalette.Tertiary
    private val ink = AnwarAndroidPalette.OnSurface
    private val muted = AnwarAndroidPalette.Muted
    private val line = AnwarAndroidPalette.Outline

    private val autoSaveRunnable = Runnable {
        if (!loading && dirty && !isFinishing && !isDestroyed) {
            if (saving) scheduleAutoSave() else saveDraft()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        inAppKeyboard = AnwarInAppKeyboard(this)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        openToolCenterAfterLoad = intent.getBooleanExtra(EXTRA_OPEN_TOOL_CENTER, false)
        workId = intent.getStringExtra(EXTRA_WORK_ID)
            ?.takeIf { it.matches(Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) }
            ?: UUID.randomUUID().toString()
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
            minimumHeight = (resources.displayMetrics.heightPixels - dp(190)).coerceAtLeast(dp(420))
        }

        titleInput = EditText(this).apply {
            hint = "عنوان العمل"
            setTextColor(ink)
            setHintTextColor(AnwarAndroidPalette.Muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 27f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            gravity = Gravity.TOP or Gravity.START
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            filters = arrayOf(InputFilter.LengthFilter(NativeWritingStore.MAX_TITLE_CHARS))
            setPadding(0, dp(4), 0, dp(8))
            background = null
            maxLines = 2
            contentDescription = "عنوان العمل داخل صفحة الكتابة"
        }
        page.addView(titleInput, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))

        bodyInput = EditText(this).apply {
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
        inAppKeyboard.attach(titleInput, bodyInput)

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

        statusText = TextView(this).apply {
            setTextColor(muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            gravity = Gravity.CENTER
            visibility = View.GONE
            setPadding(dp(8), 0, dp(8), dp(2))
        }
        editorShell.addView(statusText, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(19)
        ))
        editorShell.addView(buildBottomDock(), LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(102)
        ).apply {
            leftMargin = dp(12)
            rightMargin = dp(12)
            bottomMargin = dp(6)
        })
        root.addView(editorShell, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ))
        privacyCurtain = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.WHITE)
            isClickable = true
            isFocusable = true
            visibility = View.GONE
            addView(
                NativeEditorGlyphView(this@NativeWritingActivity, "shield", AnwarAndroidPalette.Primary),
                LinearLayout.LayoutParams(dp(54), dp(54))
            )
            addView(TextView(this@NativeWritingActivity).apply {
                text = "مساحة الكتابة مقفلة"
                setTextColor(navy)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
                gravity = Gravity.CENTER
                setPadding(0, dp(14), 0, 0)
            })
        }
        root.addView(privacyCurtain, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ))

        setContentView(root)

        // The visible editor is all-native; the canonical meter engine runs
        // in a separate AndroidX JavaScript sandbox process.
        prosodyRuntime = NativeProsodyRuntime(this).also { it.attach() }
        installTextWatchers()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = requestExit()
        })
        if (NativeInnerLockSession.isUnlocked()) {
            loadDraft()
        } else {
            reloadAfterInnerUnlock = true
            showPrivacyCurtain()
            if (!NativeInnerLockSession.isGateInProgress()) {
                NativeInnerLockSession.openGate(
                    this,
                    returnToExisting = true,
                    finishHost = false
                )
            }
        }
    }

    private fun buildTopToolbar(): View {
        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(8), dp(6), dp(8), dp(6))
            setBackgroundColor(Color.WHITE)
        }
        toolbar.addView(iconButton("back", "العودة", 42) {
            requestExit()
        }, LinearLayout.LayoutParams(dp(42), dp(42)))
        toolbar.addView(iconButton("shield", "قفل الكتابة وإخفاء الصفحة", 42) {
            lockWritingNow()
        }, LinearLayout.LayoutParams(dp(42), dp(42)).apply {
            leftMargin = dp(6)
        })
        toolbar.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f))

        val meter = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(10), 0, dp(10), 0)
            background = outlinedBackground(AnwarAndroidPalette.PrimaryContainer, line, 13)
            contentDescription = "حلل قصيدتك لكشف بحر البيت أو القصيدة"
            isClickable = true
            isFocusable = true
            foreground = ripple(AnwarAndroidPalette.Primary, 13)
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
            ViewGroup.LayoutParams.WRAP_CONTENT, dp(40)
        ))
        toolbar.addView(iconButton("more", "فتح ساعة العقارب العروضية", 38) {
            startActivity(Intent(this, NativeProsodyClockActivity::class.java))
        }, LinearLayout.LayoutParams(dp(38), dp(40)))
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
            row.addView(view, LinearLayout.LayoutParams(0, dp(40), weight).apply {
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
        addAction(formatting, dockGlyphButton("plus", "إدراج داخل الصفحة") { showInsertMenu() })
        dock.addView(formatting, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(40)
        ))

        val documentTools = actionRow()
        addAction(documentTools, dockGlyphButton("table", "إدراج جدول حقيقي") { promptForTable() })
        addAction(documentTools, dockGlyphButton("clipboard", "فتح مركز أدوات أنوار") { showToolCenter() })
        addAction(documentTools, dockGlyphButton("file", "تصدير العمل إلى AnouarX") {
            exportCurrentWorkToAnouarX()
        })
        addAction(documentTools, dockGlyphButton("more", "خيارات إضافية") { showMoreMenu() })
        dock.addView(documentTools, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(40)
        ).apply { topMargin = dp(3) })
        return dock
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
                    markChanged()
                    updateProsodyAvailability()
                }
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
    }

    private fun loadDraft() {
        if (!NativeInnerLockSession.isUnlocked() || isFinishing || isDestroyed) {
            reloadAfterInnerUnlock = true
            return
        }
        loading = true
        setStatus("جارٍ استعادة آخر صفحة كتابة…")
        storageExecutor.execute {
            val result = runCatching { NativeWritingLibraryStore.loadWork(this, workId) }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                if (!NativeInnerLockSession.isUnlocked()) {
                    reloadAfterInnerUnlock = true
                    return@runOnUiThread
                }
                result.onSuccess { draft ->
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
                    bodyInput.setText(draft.text)
                    restoreFormats(draft.formats)
                    writingTables.clear()
                    writingTables.addAll(draft.tables)
                    renderTables()
                    originalSessionDraft = draft
                    dirty = false
                    reloadAfterInnerUnlock = false
                    storageAvailable = true
                    lastSaveError = null
                    setStatus(
                        if (draft.updatedAt > 0L && draft.text.isNotBlank())
                            "استُعيدت آخر كتابة محفوظة."
                        else
                            "صفحة بيضاء جاهزة للكتابة."
                    )
                }.onFailure { error ->
                    storageAvailable = false
                    lastSaveError = error.message ?: "تعذّرت قراءة المسودة المشفرة."
                    setStatus("توقف الحفظ حمايةً للمسودة السابقة؛ لم نغيّر بياناتها.")
                    Toast.makeText(this, lastSaveError, Toast.LENGTH_LONG).show()
                }
                loading = false
                updateSensitiveLock()
                bodyInput.isEnabled = storageAvailable
                titleInput.isEnabled = storageAvailable
                updateProsodyAvailability()
                if (storageAvailable) hidePrivacyCurtain()
                if (draftIsBlank()) bodyInput.requestFocus()
                hideStatusAfterDelay()
                if (storageAvailable && openToolCenterAfterLoad) {
                    openToolCenterAfterLoad = false
                    bodyInput.post {
                        if (!isFinishing && !isDestroyed) showToolCenter()
                    }
                }
            }
        }
    }

    private fun draftIsBlank(): Boolean =
        titleInput.text.isNullOrBlank() && bodyInput.text.isNullOrBlank() && writingTables.isEmpty()

    private fun firstBodyLine(text: String): String =
        text.lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() }
            ?.take(80).orEmpty()

    private fun markChanged() {
        if (loading) return
        revision++
        dirty = true
        lastSaveError = null
        setStatus("تغييرات غير محفوظة")
        scheduleAutoSave()
    }

    private fun scheduleAutoSave() {
        mainHandler.removeCallbacks(autoSaveRunnable)
        mainHandler.postDelayed(autoSaveRunnable, 750L)
        updateProsodyAvailability()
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

    private fun showPrivacyCurtain() {
        if (::privacyCurtain.isInitialized && !isFinishing && !isDestroyed) {
            privacyCurtain.visibility = View.VISIBLE
            titleInput.clearFocus()
            bodyInput.clearFocus()
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN)
        }
    }

    private fun hidePrivacyCurtain() {
        if (::privacyCurtain.isInitialized && !isFinishing && !isDestroyed) {
            privacyCurtain.visibility = View.GONE
        }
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
                    else -> null
                }
            }.getOrNull() ?: return@forEach
            val spanFlags = if (item.kind in setOf("alignment", "bullet", "indent", "quote")) {
                Spanned.SPAN_PARAGRAPH
            } else {
                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
            }
            editable.setSpan(restored, item.start, item.end, spanFlags)
        }
    }

    private fun saveDraft(exitAfterSave: Boolean = false) {
        mainHandler.removeCallbacks(autoSaveRunnable)
        if (loading || saving) {
            if (exitAfterSave) saveAfterCurrent = true
            return
        }
        if (!storageAvailable) {
            if (lockOnExit) {
                lockOnExit = false
                saveAfterCurrent = false
                hidePrivacyCurtain()
            }
            setStatus("الحفظ متوقف لأن المسودة السابقة لم تُقرأ بنجاح.")
            return
        }
        if (!hasPersistableContent()) {
            dirty = false
            setStatus("الصفحة فارغة؛ لم يُنشأ عمل جديد.")
            if (innerLockAfterSave) {
                completeForegroundInnerLock()
                return
            }
            if (innerLockBackgroundPending) {
                scrubEditorForInnerLock()
                innerLockBackgroundPending = false
                return
            }
            if (exitAfterSave || saveAfterCurrent) {
                saveAfterCurrent = false
                if (safeEvacuationAfterSave) launchSafeEvacuation()
                else if (lockOnExit) finishWritingSpace()
                else finish()
            }
            return
        }
        if (!dirty && !exitAfterSave) {
            if (innerLockAfterSave) completeForegroundInnerLock()
            else if (innerLockBackgroundPending) {
                scrubEditorForInnerLock()
                innerLockBackgroundPending = false
            }
            return
        }

        saving = true
        val saveRevision = revision
        val title = currentTitle()
        val text = bodyInput.text?.toString().orEmpty()
        val formats = captureFormats()
        val size = fontSizeSp
        val family = fontFamily
        val paper = paperStyle
        val selectedWorkType = workType
        val tables = writingTables.toList()
        setStatus("جارٍ حفظ العمل على هذا الجهاز…")

        storageExecutor.execute {
            val result = runCatching {
                NativeWritingLibraryStore.saveWork(this, workId, title, text, formats, size, family, paper, selectedWorkType, tables)
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                saving = false
                updateProsodyAvailability()
                if (discardAfterCurrentSave) {
                    discardAfterCurrentSave = false
                    restoreOriginalDraftAndExit()
                    return@runOnUiThread
                }
                result.onSuccess {
                    storageAvailable = true
                    lastSaveError = null
                    if (storageReauthSaveInProgress) {
                        storageReauthSaveInProgress = false
                        hidePrivacyCurtain()
                    }
                    if (revision == saveRevision) {
                        dirty = false
                        setStatus("حُفظ العمل وتحققنا من قراءته.")
                        if (innerLockAfterSave) {
                            completeForegroundInnerLock()
                            return@onSuccess
                        }
                        if (innerLockBackgroundPending) {
                            innerLockBackgroundPending = false
                            scrubEditorForInnerLock()
                            return@onSuccess
                        }
                        if (exitAfterSave || saveAfterCurrent) {
                            saveAfterCurrent = false
                            if (safeEvacuationAfterSave) launchSafeEvacuation()
                            else if (lockOnExit) finishWritingSpace()
                            else finish()
                        } else {
                            hideStatusAfterDelay()
                        }
                    } else {
                        dirty = true
                        setStatus("وصلت تغييرات جديدة؛ سيُحفظ آخر تعديل.")
                        scheduleAutoSave()
                    }
                }.onFailure { error ->
                    if (NativeWritingEncryptedStore.isAuthenticationExpired(error)) {
                        innerLockAfterSave = false
                        innerLockBackgroundPending = false
                        retrySaveAfterStorageAuthentication = true
                        pendingExitAfterStorageAuthentication =
                            exitAfterSave || saveAfterCurrent || lockOnExit
                        if (pendingExitAfterStorageAuthentication) saveAfterCurrent = true
                        storageReauthSaveInProgress = true
                        lastSaveError = "انتهت مهلة مفتاح الكتابة. بقيت المسودة الحالية في الذاكرة المحمية حتى إعادة التحقق."
                        setStatus("يلزم التحقق بقفل الهاتف لإكمال الحفظ.")
                        requestStorageKeyAuthentication()
                        return@onFailure
                    }
                    if (innerLockAfterSave) {
                        innerLockAfterSave = false
                        NativeInnerLockSession.cancelIdleLockRequest(this)
                        hidePrivacyCurtain()
                    }
                    if (lockOnExit) {
                        lockOnExit = false
                        hidePrivacyCurtain()
                    }
                    if (storageReauthSaveInProgress) {
                        storageReauthSaveInProgress = false
                        hidePrivacyCurtain()
                    }
                    // On an I/O failure retain the in-memory draft; never clear
                    // the only remaining copy merely to display the lock gate.
                    innerLockBackgroundPending = false
                    lastSaveError = error.message ?: "تعذّر حفظ العمل."
                    safeEvacuationAfterSave = false
                    saveAfterCurrent = false
                    setStatus("توقف الحفظ حمايةً للنسخة السابقة.")
                    Toast.makeText(this, lastSaveError, Toast.LENGTH_LONG).show()
                    if (exitAfterSave || saveAfterCurrent) saveAfterCurrent = false
                }
            }
        }
    }

    private fun hasPersistableContent(): Boolean =
        !bodyInput.text.isNullOrBlank() || writingTables.isNotEmpty()

    private fun requestExit() {
        if (loading || isFinishing || isDestroyed) return
        lockOnExit = true
        showPrivacyCurtain()
        mainHandler.removeCallbacks(autoSaveRunnable)
        if (saving) {
            saveAfterCurrent = true
            return
        }
        saveAfterCurrent = true
        if (!hasPersistableContent()) {
            dirty = false
            finishWritingSpace()
            return
        }
        if (!dirty) {
            finishWritingSpace()
            return
        }
        saveDraft(exitAfterSave = true)
    }

    /** One-tap shield: persist first, then clear decrypted controls and lock the space. */
    private fun lockWritingNow() {
        if (loading || isFinishing || isDestroyed) return
        if (!storageAvailable) {
            Toast.makeText(this, "تعذّر التحقق من الحفظ؛ أبقينا النص الحالي دون حذفه.", Toast.LENGTH_LONG).show()
            return
        }
        lockOnExit = true
        showPrivacyCurtain()
        mainHandler.removeCallbacks(autoSaveRunnable)
        sensitiveLock?.stop()
        if (saving) {
            saveAfterCurrent = true
            return
        }
        if (!hasPersistableContent()) {
            dirty = false
            finishWritingSpace()
            return
        }
        if (!dirty) {
            finishWritingSpace()
            return
        }
        saveDraft(exitAfterSave = true)
    }

    private fun finishWritingSpace() {
        if (isFinishing || isDestroyed) return
        lockOnExit = false
        mainHandler.removeCallbacks(autoSaveRunnable)
        scrubEditorForInnerLock()
        sensitiveLock?.stop()
        NativeInnerLockSession.lockWritingSpace()
        finish()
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
        lockOnExit = true
        showPrivacyCurtain()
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
        storageExecutor.execute {
            val result = runCatching { NativeWritingLibraryStore.restoreWork(this, workId, snapshot) }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                saving = false
                result.onSuccess {
                    dirty = false
                    saveAfterCurrent = false
                    setStatus("استُعيدت المسودة الأصلية؛ لم تُحفظ تغييرات هذه الجلسة.")
                    finishWritingSpace()
                }.onFailure { error ->
                    lockOnExit = false
                    hidePrivacyCurtain()
                    lastSaveError = error.message ?: "تعذّرت استعادة المسودة الأصلية."
                    setStatus("لم يكتمل التراجع الآمن؛ بقيت المسودة محفوظة.")
                    Toast.makeText(this, lastSaveError, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun hideAnalysisResult() {
        if (analyzing) return
        analysisPinned = false
        analysisPanel.visibility = View.GONE
        updateProsodyAvailability()
    }

    private fun updateProsodyAvailability() {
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
            analysisPinned -> "حلل قصيدتك — اضغط لإخفاء التحليل"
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
        editorScroll.post {
            if (!isFinishing && !isDestroyed) {
                val bottom = analysisPanel.bottom + dp(18)
                editorScroll.smoothScrollTo(0, (bottom - editorScroll.height).coerceAtLeast(0))
            }
        }
    }

    private fun analyzeText() {
        if (analyzing) return
        if (analysisPinned) {
            hideAnalysisResult()
            return
        }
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
        learnButton.contentDescription = "حلل قصيدتك — اضغط لإخفاء التحليل"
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

    private fun showInsertMenu() {
        val items = arrayOf(
            "بيت شعري (إدراج سطر جديد)",
            "قائمة نقطية",
            "قائمة مرقمة",
            "عنوان فرعي"
        )
        AlertDialog.Builder(this)
            .setTitle("إدراج داخل الصفحة")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> insertPoetryVerse()
                    1 -> insertTextAtCursor("\n• ")
                    2 -> insertTextAtCursor("\n1. ")
                    3 -> {
                        insertTextAtCursor("\n")
                        val length = bodyInput.text?.length ?: 0
                        if (length > 0) {
                            bodyInput.text?.setSpan(
                                StyleSpan(Typeface.BOLD), length - 1, length,
                                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                            )
                            markChanged()
                        }
                    }
                }
            }
            .show()
    }

    private fun insertPoetryVerse() {
        // A verse slot is optional. The blank page remains ordinary free writing.
        insertTextAtCursor("\n\n")
        Toast.makeText(
            this,
            "أُدرجت مساحة للبيت. اكتب الصدر والعجز بالطريقة التي تناسبك.",
            Toast.LENGTH_SHORT
        ).show()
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
        var start = bodyInput.selectionStart.coerceAtLeast(0)
        var end = bodyInput.selectionEnd.coerceAtLeast(0)
        if (start == end) {
            val text = editable.toString()
            start = (text.lastIndexOf('\n', (start - 1).coerceAtLeast(0)) + 1).coerceAtLeast(0)
            val lineEnd = text.indexOf('\n', start)
            end = if (lineEnd < 0) text.length else lineEnd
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
        val input = EditText(this).apply {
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
                    NativeClipboardPrivacy.copy(this, tool.title, value)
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
            "reverse-text" -> source.reversed()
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
            "csv-to-json" -> {
                val rows = source.lines().filter { it.isNotBlank() }.map { it.split(',').map(String::trim) }
                require(rows.size >= 2) { "أدخل صف عناوين وصف بيانات واحداً على الأقل." }
                val keys = rows.first()
                JSONArray().apply {
                    rows.drop(1).forEach { row ->
                        put(JSONObject().apply {
                            keys.forEachIndexed { index, key -> put(key, row.getOrNull(index).orEmpty()) }
                        })
                    }
                }.toString(2)
            }
            "json-to-csv" -> {
                val array = JSONTokener(source).nextValue() as? JSONArray
                    ?: throw IllegalArgumentException("يجب إدخال مصفوفة كائنات JSON.")
                val objects = (0 until array.length()).mapNotNull { array.optJSONObject(it) }
                val keys = objects.flatMap { it.keys().asSequence().toList() }.distinct()
                (listOf(keys.joinToString(",")) + objects.map { obj ->
                    keys.joinToString(",") { key ->
                        "\"" + obj.optString(key).replace("\"", "\"\"") + "\""
                    }
                }).joinToString("\n")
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
        val search = EditText(this).apply {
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
        shell.addView(search, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(45)
        ))
        inAppKeyboard.attach(search)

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
        dialog?.window?.setLayout(
            (resources.displayMetrics.widthPixels * 0.96f).toInt(),
            (resources.displayMetrics.heightPixels * 0.82f).toInt()
        )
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
            "divider" -> "\n────────────────────\n"
            "quote" -> "\n«  »\n"
            "checklist" -> "\n☐ بند أول\n☐ بند ثانٍ\n"
            "bullets" -> "\n• بند أول\n• بند ثانٍ\n"
            "numbered" -> "\n1. بند أول\n2. بند ثانٍ\n"
            "footnote" -> " [١]"
            "pagebreak" -> "\n\n──────── فاصل صفحة ────────\n\n"
            "poem-couplet" -> "\n\n"
            else -> null
        }
        if (value != null) {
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
        val find = EditText(this).apply { hint = "ابحث عن العبارة"; setSingleLine(true) }
        val replace = EditText(this).apply { hint = "استبدلها بـ"; setSingleLine(true) }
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
        val rows = EditText(this).apply {
            hint = "عدد الصفوف"
            setText("3")
            inputType = InputType.TYPE_CLASS_NUMBER
        }
        val columns = EditText(this).apply {
            hint = "عدد الأعمدة"
            setText("3")
            inputType = InputType.TYPE_CLASS_NUMBER
        }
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
                    val cell = EditText(this).apply {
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
                    cell.setOnFocusChangeListener { _, hasFocus ->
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
        val input = EditText(this).apply {
            hint = "https://"
            setSingleLine(true)
            inputType = InputType.TYPE_TEXT_VARIATION_URI
            setText("https://")
        }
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
        val input = EditText(this).apply {
            hint = "أدخل الأرقام مفصولة بفواصل"
            setSingleLine(false)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_NUMBER_FLAG_DECIMAL
        }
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
        val input = EditText(this).apply {
            hint = "YYYY-MM-DD, YYYY-MM-DD"
            setSingleLine(true)
        }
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
            .setItems(arrayOf("مركز أدوات أنوار", "نوع العمل", "نسخ النص", "تحديد كل النص", "تراجع عن الكتابة والخروج", "الخروج مع الحفظ التلقائي", "الإخلاء الآمن إلى AnouarX")) { _, which ->
                when (which) {
                    0 -> showToolCenter()
                    1 -> showWorkTypeMenu()
                    2 -> copyText()
                    3 -> {
                        bodyInput.requestFocus()
                        bodyInput.selectAll()
                    }
                    4 -> confirmDiscardAndExit()
                    5 -> requestExit()
                    6 -> requestSafeEvacuation()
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

        val password = EditText(this).apply {
            hint = "عبارة مرور ملف AnouarX (12 محرفاً على الأقل)"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setSingleLine(true)
            setTextColor(ink)
            setHintTextColor(muted)
        }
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
            .setPositiveButton("تشفير وإضافة إلى المكتبة", null)
            .create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val pass = password.text?.toString().orEmpty()
                val charCount = pass.codePointCount(0, pass.length)
                if (charCount !in 12..128 || pass.toByteArray(Charsets.UTF_8).size > 512) {
                    password.error = "استخدم 12 إلى 128 محرفاً (بحد أقصى 512 بايت)."
                    return@setOnClickListener
                }
                password.text?.clear()
                dialog.dismiss()
                setStatus("يجري تشفير وثيقة AnouarX وإضافتها إلى المكتبة المحلية…")
                storageExecutor.execute {
                    val result = runCatching {
                        val encrypted = createAnouarXDocument(
                            pass, payload, title, kind, createdAt
                        )
                        try {
                            AnouarXLibraryStore.getInstance(this)
                                .importDocument(encrypted, "AnouarX-" + UUID.randomUUID().toString().take(8) + ".anouarx")
                        } finally {
                            encrypted.fill(0)
                        }
                    }
                    runOnUiThread {
                        if (isFinishing || isDestroyed) return@runOnUiThread
                        result.onSuccess { imported ->
                            val itemId = imported.optString("id")
                            setStatus("أُضيف العمل المشفّر إلى مكتبة AnouarX.")
                            Toast.makeText(this, "تمت إضافة العمل إلى AnouarX.", Toast.LENGTH_SHORT).show()
                            startActivity(Intent(this, NativeAnouarXActivity::class.java).apply {
                                putExtra(NativeAnouarXActivity.EXTRA_OPEN_LIBRARY_ITEM_ID, itemId)
                            })
                        }.onFailure { error ->
                            val errorMessage = error.message ?: "تعذّر تصدير وثيقة AnouarX."
                            setStatus(errorMessage)
                            Toast.makeText(this, errorMessage, Toast.LENGTH_LONG).show()
                        }
                    }
                }
            }
        }
        dialog.show()
    }

    private fun createAnouarXDocument(
        password: String,
        plaintext: String,
        title: String,
        kind: String,
        createdAt: String
    ): ByteArray {
        val passwordBytes = password.toByteArray(Charsets.UTF_8)
        require(password.codePointCount(0, password.length) in 12..128 && passwordBytes.size <= 512) {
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
            passwordBytes.fill(0)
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
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(derived, "AES"), GCMParameterSpec(128, iv))
        cipher.updateAAD(aad)
        val ciphertext = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8))
        derived.fill(0)
        aad.fill(0)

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
        ciphertext.fill(0)
        salt.fill(0)
        iv.fill(0)
        return wrapper.toString().toByteArray(Charsets.UTF_8)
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
        NativeClipboardPrivacy.copy(this, "مفكرة أنوار", text)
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
        NativeInnerLockSession.lockWritingSpace()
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


    override fun onInnerLockTimeout() {
        if (loading || !storageAvailable || isFinishing || isDestroyed) {
            NativeInnerLockSession.cancelIdleLockRequest(this)
            return
        }
        mainHandler.removeCallbacks(autoSaveRunnable)
        innerLockAfterSave = true
        showPrivacyCurtain()
        if (saving) return
        if (dirty) saveDraft() else completeForegroundInnerLock()
    }

    override fun onInnerLockBackground() {
        showPrivacyCurtain()
        mainHandler.removeCallbacks(autoSaveRunnable)
        if (!::bodyInput.isInitialized || loading) {
            reloadAfterInnerUnlock = true
            return
        }
        if (saving) {
            innerLockBackgroundPending = true
            return
        }
        if (dirty && storageAvailable) {
            innerLockBackgroundPending = true
            saveDraft()
            return
        }
        if (!dirty) scrubEditorForInnerLock()
        // If the encrypted store rejected a dirty draft, retain it in memory
        // behind FLAG_SECURE rather than discard the only unsaved copy.
    }

    private fun requestStorageKeyAuthentication() {
        reauthenticationRequiredForStorage = true
        showPrivacyCurtain()
        if (activityResumed && !NativeInnerLockSession.isGateInProgress()) {
            NativeInnerLockSession.openGate(
                this,
                returnToExisting = true,
                finishHost = false
            )
        }
    }

    override fun onInnerLockAuthenticated() {
        if (reauthenticationRequiredForStorage && !isFinishing && !isDestroyed) {
            reauthenticationRequiredForStorage = false
            if (retrySaveAfterStorageAuthentication) {
                retrySaveAfterStorageAuthentication = false
                val shouldExitAfterSave = pendingExitAfterStorageAuthentication
                pendingExitAfterStorageAuthentication = false
                innerLockAfterSave = false
                innerLockBackgroundPending = false
                if (shouldExitAfterSave) saveAfterCurrent = true
                if (dirty && storageAvailable) {
                    saveDraft(exitAfterSave = shouldExitAfterSave)
                } else if (reloadAfterInnerUnlock) {
                    loadDraft()
                } else {
                    storageReauthSaveInProgress = false
                    hidePrivacyCurtain()
                }
                return
            }
            if (reloadAfterInnerUnlock) {
                loadDraft()
                return
            }
        }
        if (reloadAfterInnerUnlock && !isFinishing && !isDestroyed) loadDraft()
    }

    override fun onResume() {
        super.onResume()
        activityResumed = true
        if (reauthenticationRequiredForStorage) {
            if (!NativeInnerLockSession.isGateInProgress()) {
                NativeInnerLockSession.openGate(
                    this,
                    returnToExisting = true,
                    finishHost = false
                )
            }
            return
        }
        if (!NativeInnerLockSession.isUnlocked()) {
            if (!NativeInnerLockSession.isGateInProgress()) {
                NativeInnerLockSession.openGate(
                    this,
                    returnToExisting = true,
                    finishHost = false
                )
            }
            return
        }
        NativeInnerLockSession.attachHost(this)
        updateSensitiveLock()
    }

    override fun onUserInteraction() {
        super.onUserInteraction()
        if (innerLockAfterSave && NativeInnerLockSession.isLockRequestPending()) {
            innerLockAfterSave = false
        }
        NativeInnerLockSession.recordUserActivity(this)
    }

    override fun onPause() {
        activityResumed = false
        sensitiveLock?.stop()
        super.onPause()
        if (::bodyInput.isInitialized && !loading && dirty && !saving && hasPersistableContent()) {
            saveDraft()
        }
    }

    private fun completeForegroundInnerLock() {
        innerLockAfterSave = false
        showPrivacyCurtain()
        scrubEditorForInnerLock()
        NativeInnerLockSession.openGate(
            this,
            returnToExisting = true,
            finishHost = false
        )
    }

    /** Clear decrypted editor controls only after the encrypted draft is verified. */
    private fun scrubEditorForInnerLock() {
        if (!::bodyInput.isInitialized || isFinishing || isDestroyed) return
        mainHandler.removeCallbacks(autoSaveRunnable)
        loading = true
        titleInput.text?.clear()
        bodyInput.text?.clear()
        writingTables.clear()
        selectedTableId = null
        renderTables()
        analysisDetails.text = ""
        analysisPanel.visibility = View.GONE
        analysisPinned = false
        dirty = false
        loading = false
        reloadAfterInnerUnlock = true
        statusText.visibility = View.GONE
    }

    companion object {
        const val EXTRA_OPEN_TOOL_CENTER = "com.anwar.mofakira.extra.OPEN_TOOL_CENTER"
        const val EXTRA_WORK_ID = "com.anwar.mofakira.extra.WRITING_WORK_ID"
    }

    override fun onDestroy() {
        NativeInnerLockSession.detachHost(this)
        sensitiveLock?.stop()
        mainHandler.removeCallbacks(autoSaveRunnable)
        if (::prosodyRuntime.isInitialized) prosodyRuntime.destroy()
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
        val customGlyphs = setOf("back", "save", "balance", "analyze", "more", "list", "plus", "shield")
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
            "shield" -> {
                path.moveTo(12f, 2.5f); path.lineTo(20f, 5.5f)
                path.lineTo(19f, 12.2f); path.quadTo(18f, 18f, 12f, 21.5f)
                path.quadTo(6f, 18f, 5f, 12.2f); path.lineTo(4f, 5.5f)
                path.close()
                path.moveTo(8.3f, 11.8f); path.lineTo(11f, 14.5f); path.lineTo(16f, 9.2f)
            }
            "plus" -> {
                path.moveTo(12f, 4f); path.lineTo(12f, 20f)
                path.moveTo(4f, 12f); path.lineTo(20f, 12f)
            }
        }
        canvas.drawPath(path, paint)
        canvas.restore()
    }
}
