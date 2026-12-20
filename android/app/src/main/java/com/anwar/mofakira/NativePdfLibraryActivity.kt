package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import java.util.concurrent.Executors
import kotlin.math.sqrt

/**
 * Native, local-only PDF reader for books selected by the user.
 *
 * User-selected books are opened from Android document-provider URIs.
 * Bookmarks are stored with the Android Keystore-backed encrypted store.
 */
class NativePdfLibraryActivity : Activity(), NativeInnerLockHost {
    private val navy = AnwarAndroidPalette.PrimaryDark
    private val green = AnwarAndroidPalette.Secondary
    private val gold = AnwarAndroidPalette.Tertiary
    private val cream = AnwarAndroidPalette.Background
    private val muted = AnwarAndroidPalette.Muted
    private val border = AnwarAndroidPalette.Outline

    private val renderExecutor = Executors.newSingleThreadExecutor()
    private val renderLock = Any()
    private var pdfRenderer: PdfRenderer? = null
    private var fileDescriptor: ParcelFileDescriptor? = null
    private var currentUri: Uri? = null
    private var currentName = ""
    private var currentPage = 0
    private var zoomFactor = 1f
    private var renderGeneration = 0
    private var contentRevealed = false
    private var pendingDocumentUri: Uri? = null
    private var pendingDocumentName: String? = null
    private var pendingRestoreLastPage = false
    private var externalPickerPending = false
    private var pendingPickerResult: Intent? = null

    private lateinit var pageImage: ImageView
    private lateinit var pageLabel: TextView
    private lateinit var statusLabel: TextView
    private lateinit var previousButton: TextView
    private lateinit var nextButton: TextView
    private lateinit var zoomLabel: TextView
    private lateinit var zoomSeekBar: SeekBar
    private lateinit var pageScroll: ScrollView
    private lateinit var pageHorizontalScroll: HorizontalScrollView
    private lateinit var openLastButton: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = navy
        window.navigationBarColor = cream
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        setContentView(buildScreen())
        pendingDocumentUri = runCatching {
            intent.getStringExtra(EXTRA_DOCUMENT_URI)?.let(Uri::parse)
        }.getOrNull()
        pendingDocumentName = intent.getStringExtra(EXTRA_DOCUMENT_NAME)
    }

    override fun onResume() {
        super.onResume()
        if (NativeInnerLockSession.isUnlocked()) {
            NativeInnerLockSession.attachHost(this)
            revealPdfContent()
        } else {
            requireInnerPattern()
        }
    }

    override fun onStop() {
        concealPdfContent()
        if (externalPickerPending) NativeInnerLockSession.lockWritingSpace()
        super.onStop()
    }

    override fun onDestroy() {
        NativeInnerLockSession.detachHost(this)
        pendingPickerResult = null
        renderGeneration += 1
        closeDocument()
        renderExecutor.shutdownNow()
        super.onDestroy()
    }

    override fun dispatchTouchEvent(event: android.view.MotionEvent): Boolean {
        if (event.actionMasked == android.view.MotionEvent.ACTION_DOWN &&
            NativeInnerLockSession.isUnlocked()
        ) NativeInnerLockSession.recordUserActivity(this)
        return super.dispatchTouchEvent(event)
    }

    override fun onInnerLockTimeout() {
        concealPdfContent()
        requireInnerPattern()
    }

    override fun onInnerLockBackground() {
        concealPdfContent()
    }

    override fun onInnerLockAuthenticated() {
        revealPdfContent()
    }

    override fun onInnerLockGateCancelled() {
        pendingPickerResult = null
        concealPdfContent()
        finish()
    }

    private fun requireInnerPattern() {
        if (!isFinishing && !NativeInnerLockSession.isUnlocked() &&
            !NativeInnerLockSession.isGateInProgress()
        ) NativeInnerLockSession.openGate(this, returnToExisting = true)
    }

    private fun revealPdfContent() {
        if (isFinishing || !NativeInnerLockSession.isUnlocked() || contentRevealed) return
        contentRevealed = true
        val pickerResult = pendingPickerResult
        if (pickerResult != null) {
            pendingPickerResult = null
            processPickerResult(pickerResult)
            return
        }
        val uri = pendingDocumentUri
        if (uri != null) {
            openPdf(
                uri,
                restoreLastPage = pendingRestoreLastPage,
                preferredName = pendingDocumentName
            )
        } else if (pendingRestoreLastPage) {
            pendingRestoreLastPage = false
            val bookmark = readBookmark()
            val savedUri = runCatching { bookmark?.uri?.let(Uri::parse) }.getOrNull()
            if (savedUri != null) openPdf(savedUri, restoreLastPage = true, preferredName = bookmark?.name)
            else updateLastBookAction()
        } else {
            updateLastBookAction()
        }
    }

    private fun concealPdfContent() {
        if (currentUri != null) {
            persistCurrentBookmark()
            pendingDocumentUri = currentUri
            pendingDocumentName = currentName
            pendingRestoreLastPage = true
        }
        contentRevealed = false
        renderGeneration += 1
        closeDocument()
        if (::statusLabel.isInitialized) statusLabel.text = "قارئ PDF مقفل. تحقق للمتابعة."
        if (::pageLabel.isInitialized) pageLabel.text = "—"
        if (::pageImage.isInitialized) pageImage.setImageDrawable(null)
        if (::previousButton.isInitialized && ::nextButton.isInitialized) updatePageControls(false)
    }

    private fun buildScreen(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(cream)
            setPadding(dp(13), dp(12), dp(13), dp(10))
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        header.addView(actionButton("رجوع", Color.WHITE, navy) { finish() },
            LinearLayout.LayoutParams(dp(66), dp(42)))
        header.addView(text("قارئ الكتب PDF", 19f, navy, true),
            LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginEnd = dp(10) })
        root.addView(header)

        root.addView(text(
            "افتح ملف PDF من جهازك. تتم القراءة على الهاتف دون رفع الملف إلى خادم.",
            11f, muted, top = 5, bottom = 10
        ))

        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        actions.addView(actionButton("اختيار كتاب PDF", gold, navy) {
            openDocumentPicker()
        }, LinearLayout.LayoutParams(0, dp(44), 1f).apply {
            marginStart = dp(4)
            marginEnd = dp(4)
        })
        openLastButton = actionButton("آخر كتاب", Color.WHITE, navy) {
            openLastDocument()
        }
        actions.addView(openLastButton, LinearLayout.LayoutParams(0, dp(44), 1f).apply {
            marginStart = dp(4)
            marginEnd = dp(4)
        })
        root.addView(actions)

        statusLabel = text("لم يُفتح كتاب بعد.", 10f, muted, top = 8, bottom = 5)
        root.addView(statusLabel)
        pageLabel = text("—", 11f, green, true, bottom = 4)
        root.addView(pageLabel)

        val zoomRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        zoomRow.addView(text("تكبير", 10f, muted, true),
            LinearLayout.LayoutParams(dp(48), dp(35)))
        zoomSeekBar = SeekBar(this).apply {
            max = 100
            progress = DEFAULT_ZOOM_PROGRESS
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                    zoomFactor = zoomForProgress(progress)
                    zoomLabel.text = (zoomFactor * 100).toInt().toString() + "٪"
                }
                override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
                override fun onStopTrackingTouch(seekBar: SeekBar?) {
                    if (currentUri != null) renderCurrentPage()
                }
            })
        }
        zoomRow.addView(zoomSeekBar, LinearLayout.LayoutParams(0, dp(35), 1f))
        zoomLabel = text("100٪", 10f, navy, true)
        zoomRow.addView(zoomLabel, LinearLayout.LayoutParams(dp(52), dp(35)))
        root.addView(zoomRow)

        pageImage = ImageView(this).apply {
            adjustViewBounds = true
            scaleType = ImageView.ScaleType.FIT_CENTER
            setBackgroundColor(Color.WHITE)
            contentDescription = "صفحة كتاب PDF"
        }
        pageHorizontalScroll = HorizontalScrollView(this).apply {
            isFillViewport = true
            isHorizontalScrollBarEnabled = true
            addView(pageImage, FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
            ))
        }
        pageScroll = ScrollView(this).apply {
            isFillViewport = true
            clipToPadding = false
            setPadding(dp(3), dp(3), dp(3), dp(3))
            setBackgroundColor(AnwarAndroidPalette.SurfaceVariant)
            addView(pageHorizontalScroll, FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            ))
        }
        root.addView(pageScroll, LinearLayout.LayoutParams(0, 0, 1f).apply {
            topMargin = dp(7)
            bottomMargin = dp(8)
        })

        val pageControls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
        }
        previousButton = actionButton("الصفحة السابقة", Color.WHITE, navy) {
            changePage(-1)
        }
        nextButton = actionButton("الصفحة التالية", Color.WHITE, navy) {
            changePage(1)
        }
        pageControls.addView(previousButton, LinearLayout.LayoutParams(0, dp(42), 1f).apply {
            marginStart = dp(4)
            marginEnd = dp(4)
        })
        pageControls.addView(nextButton, LinearLayout.LayoutParams(0, dp(42), 1f).apply {
            marginStart = dp(4)
            marginEnd = dp(4)
        })
        root.addView(pageControls)
        updatePageControls(enabled = false)
        return root
    }

    private fun openDocumentPicker() {
        if (!contentRevealed || !NativeInnerLockSession.isUnlocked()) {
            requireInnerPattern()
            return
        }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = PDF_MIME
        }
        externalPickerPending = true
        runCatching { startActivityForResult(intent, REQUEST_OPEN_PDF) }
            .onFailure { error ->
                externalPickerPending = false
                statusLabel.text = error.message ?: "تعذّر فتح منتقي الملفات."
            }
    }

    private fun openLastDocument() {
        if (!contentRevealed || !NativeInnerLockSession.isUnlocked()) {
            requireInnerPattern()
            return
        }
        val bookmark = readBookmark()
        val uri = runCatching { bookmark?.uri?.let(Uri::parse) }.getOrNull()
        if (uri == null) {
            Toast.makeText(this, "لم تفتح كتاباً من قبل.", Toast.LENGTH_SHORT).show()
            return
        }
        openPdf(uri, restoreLastPage = true, preferredName = bookmark?.name)
    }

    @Deprecated("Uses Android document picker for broad device compatibility.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_OPEN_PDF) return
        externalPickerPending = false
        if (resultCode != RESULT_OK) {
            if (NativeInnerLockSession.isUnlocked()) revealPdfContent()
            else requireInnerPattern()
            return
        }
        val uri = data?.data
        if (uri == null) {
            if (NativeInnerLockSession.isUnlocked()) revealPdfContent()
            else requireInnerPattern()
            return
        }
        if (!NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri) ||
            uri.toString().length > MAX_BOOKMARK_URI_LENGTH
        ) {
            NativeSecurityLedger.recordIncident(
                this,
                com.anwar.anouarx.AnwarShadowLedger.Event.URI_POLICY_REJECTED,
                com.anwar.anouarx.AnwarShadowLedger.Component.NATIVE_PDF_LIBRARY,
                com.anwar.anouarx.AnwarShadowLedger.Outcome.REJECTED
            )
            statusLabel.text = "نقبل مراجع PDF من منتقي مستندات Android فقط."
            if (!NativeInnerLockSession.isUnlocked()) requireInnerPattern()
            return
        }
        pendingPickerResult = data
        if (NativeInnerLockSession.isUnlocked()) {
            if (!contentRevealed) revealPdfContent()
            else {
                pendingPickerResult = null
                processPickerResult(data)
            }
        } else {
            requireInnerPattern()
        }
    }

    private fun processPickerResult(data: Intent) {
        if (!NativeInnerLockSession.isUnlocked()) {
            pendingPickerResult = data
            requireInnerPattern()
            return
        }
        val uri = data.data ?: return
        if (!NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri) ||
            uri.toString().length > MAX_BOOKMARK_URI_LENGTH
        ) {
            NativeSecurityLedger.recordIncident(
                this,
                com.anwar.anouarx.AnwarShadowLedger.Event.URI_POLICY_REJECTED,
                com.anwar.anouarx.AnwarShadowLedger.Component.NATIVE_PDF_LIBRARY,
                com.anwar.anouarx.AnwarShadowLedger.Outcome.REJECTED
            )
            statusLabel.text = "نقبل مراجع PDF من منتقي مستندات Android فقط."
            return
        }
        val grantedFlags = data.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION
        if (grantedFlags != 0) {
            runCatching { contentResolver.takePersistableUriPermission(uri, grantedFlags) }
        }
        pendingDocumentUri = uri
        pendingDocumentName = null
        pendingRestoreLastPage = false
        openPdf(uri, restoreLastPage = false)
    }

    private fun openPdf(uri: Uri, restoreLastPage: Boolean, preferredName: String? = null) {
        if (!contentRevealed || !NativeInnerLockSession.isUnlocked()) {
            pendingDocumentUri = uri
            pendingDocumentName = preferredName
            pendingRestoreLastPage = restoreLastPage
            requireInnerPattern()
            return
        }
        closeDocument()
        statusLabel.text = "جارٍ فتح ملف PDF…"
        try {
            require(
                uri.toString().length <= MAX_BOOKMARK_URI_LENGTH &&
                    NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)
            ) { "لا نفتح إلا مراجع PDF الممنوحة من منتقي مستندات Android." }
            val descriptor = contentResolver.openFileDescriptor(uri, "r")
                ?: throw IllegalStateException("تعذّر فتح الملف للقراءة.")
            val fileSize = descriptor.statSize
            if (fileSize <= 0L) {
                descriptor.close()
                throw IllegalArgumentException(
                    "تعذّر التحقق من حجم ملف PDF. احفظ نسخة محلية معروفة الحجم ثم أعد اختيارها."
                )
            }
            if (fileSize > MAX_PDF_FILE_BYTES) {
                descriptor.close()
                throw IllegalArgumentException("حجم الكتاب يتجاوز 100 ميغابايت. اختر نسخة أصغر.")
            }
            val renderer = try {
                PdfRenderer(descriptor)
            } catch (error: Exception) {
                descriptor.close()
                throw error
            }
            if (renderer.pageCount <= 0) {
                renderer.close()
                descriptor.close()
                throw IllegalStateException("هذا الملف لا يحتوي صفحات PDF قابلة للعرض.")
            }
            if (renderer.pageCount > MAX_PDF_PAGES) {
                val count = renderer.pageCount
                renderer.close()
                descriptor.close()
                throw IllegalArgumentException("الكتاب يحتوي على $count صفحة، والحد الحالي $MAX_PDF_PAGES صفحة.")
            }
            synchronized(renderLock) {
                fileDescriptor = descriptor
                pdfRenderer = renderer
            }
            currentUri = uri
            pendingDocumentUri = null
            pendingDocumentName = null
            pendingRestoreLastPage = false
            currentName = queryDisplayName(uri) ?: preferredName ?: uri.lastPathSegment ?: "كتاب PDF"
            val storedBookmark = readBookmark()
            currentPage = if (restoreLastPage && storedBookmark?.uri == uri.toString()) {
                storedBookmark.page.coerceIn(0, renderer.pageCount - 1)
            } else {
                0
            }
            val bookmarkSaved = persistCurrentBookmark()
            statusLabel.text = if (bookmarkSaved) {
                "كتاب محلي: " + currentName
            } else {
                "تم فتح الكتاب، لكن تعذّر حفظ علامة الصفحة المشفرة."
            }
            updatePageControls(enabled = true)
            renderCurrentPage()
        } catch (error: Exception) {
            closeDocument()
            currentUri = null
            statusLabel.text = error.message ?: "تعذّر قراءة ملف PDF. قد يكون محمياً بكلمة مرور أو تالفاً."
            updatePageControls(enabled = false)
        }
        updateLastBookAction()
    }

    private fun queryDisplayName(uri: Uri): String? =
        runCatching {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val column = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (column >= 0) cursor.getString(column) else null
                } else null
            }
        }.getOrNull()

    private fun changePage(delta: Int) {
        val renderer = pdfRenderer ?: return
        val next = (currentPage + delta).coerceIn(0, renderer.pageCount - 1)
        if (next == currentPage) return
        currentPage = next
        persistCurrentBookmark()
        renderCurrentPage()
    }

    private fun renderCurrentPage() {
        val renderer = pdfRenderer ?: return
        val index = currentPage
        val generation = ++renderGeneration
        val targetWidth = (resources.displayMetrics.widthPixels * 0.92f * zoomFactor)
            .toInt()
            .coerceIn(MIN_RENDER_WIDTH, MAX_RENDER_WIDTH)
        statusLabel.text = "جارٍ تجهيز الصفحة " + (index + 1) + "…"

        renderExecutor.execute {
            val result = runCatching {
                synchronized(renderLock) {
                    require(pdfRenderer === renderer) { "تم تغيير الكتاب المفتوح." }
                    renderer.openPage(index).use { page ->
                        var width = targetWidth
                        var height = (width.toDouble() * page.height / page.width).toInt().coerceAtLeast(1)
                        val pixels = width.toLong() * height.toLong()
                        if (pixels > MAX_BITMAP_PIXELS) {
                            val shrink = sqrt(MAX_BITMAP_PIXELS.toDouble() / pixels.toDouble())
                            width = (width * shrink).toInt().coerceAtLeast(1)
                            height = (height * shrink).toInt().coerceAtLeast(1)
                        }
                        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                        bitmap.eraseColor(Color.WHITE)
                        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        bitmap
                    }
                }
            }
            runOnUiThread {
                if (generation != renderGeneration || isFinishing || isDestroyed) {
                    result.getOrNull()?.recycle()
                    return@runOnUiThread
                }
                result.onSuccess { bitmap ->
                    pageImage.setImageBitmap(bitmap)
                    pageImage.layoutParams = pageImage.layoutParams.apply {
                        width = bitmap.width
                        height = bitmap.height
                    }
                    pageLabel.text = "الصفحة " + (currentPage + 1) + " من " + renderer.pageCount
                    statusLabel.text = currentName
                    updatePageControls(enabled = true)
                    pageScroll.post { pageScroll.scrollTo(0, 0) }
                }.onFailure { error ->
                    statusLabel.text = error.message ?: "تعذّر عرض الصفحة."
                }
            }
        }
    }

    private fun updatePageControls(enabled: Boolean) {
        val count = pdfRenderer?.pageCount ?: 0
        pageLabel.text = if (count > 0) "الصفحة " + (currentPage + 1) + " من " + count else "—"
        previousButton.isEnabled = enabled && currentPage > 0
        previousButton.alpha = if (previousButton.isEnabled) 1f else 0.45f
        nextButton.isEnabled = enabled && currentPage < count - 1
        nextButton.alpha = if (nextButton.isEnabled) 1f else 0.45f
    }

    private fun updateLastBookAction() {
        val bookmark = readBookmark()
        openLastButton.isEnabled = !bookmark?.uri.isNullOrBlank()
        openLastButton.alpha = if (openLastButton.isEnabled) 1f else 0.45f
        if (!bookmark?.name.isNullOrBlank() && statusLabel.text == "لم يُفتح كتاب بعد.") {
            statusLabel.text = "آخر كتاب: " + bookmark?.name
        }
    }

    /**
     * Reads the encrypted bookmark. The legacy plaintext record is migrated only
     * after AES-GCM write and read-back verification both succeed.
     */
    private fun readBookmark(): ReaderBookmark? {
        val encrypted = try {
            NativeSecurityLedger.assertHealthy(this)
            AnwarEncryptedStore.read(this, BOOKMARK_STORE_NAMESPACE)
        } catch (error: Exception) {
            statusLabel.text = "تعذّر فتح سجل آخر كتاب المشفر. لم نغيّر النسخة القديمة."
            return null
        }
        if (encrypted != null) {
            return try {
                decodeBookmark(encrypted)
            } catch (error: Exception) {
                statusLabel.text = "سجل آخر كتاب المشفر غير صالح. احتُفظ به دون استبدال."
                null
            }
        }
        return migrateLegacyBookmark()
    }

    private fun decodeBookmark(raw: String): ReaderBookmark {
        val json = org.json.JSONObject(raw)
        require(json.optString("format") == BOOKMARK_FORMAT && json.optInt("version", -1) == BOOKMARK_VERSION) {
            "صيغة سجل آخر كتاب غير مدعومة."
        }
        val uri = json.getString("uri")
        val name = json.getString("name")
        val page = json.getInt("page")
        require(
            uri.startsWith("content://") &&
                uri.length <= MAX_BOOKMARK_URI_LENGTH &&
                NativeAnouarXIntentPolicy.isSupportedDocumentUri(Uri.parse(uri))
        )
        require(name.isNotBlank() && name.length <= MAX_BOOKMARK_NAME_LENGTH)
        require(page in 0 until MAX_PDF_PAGES)
        return ReaderBookmark(uri, name, page)
    }

    private fun migrateLegacyBookmark(): ReaderBookmark? {
        val legacy = legacyPreferences
        val uri = legacy.getString(LEGACY_KEY_LAST_URI, null) ?: return null
        val name = legacy.getString(LEGACY_KEY_LAST_NAME, null) ?: uri.substringAfterLast('/')
        val page = legacy.getInt(LEGACY_KEY_LAST_PAGE, 0)
        val bookmark = try {
            require(
                uri.startsWith("content://") &&
                    uri.length <= MAX_BOOKMARK_URI_LENGTH &&
                    NativeAnouarXIntentPolicy.isSupportedDocumentUri(Uri.parse(uri))
            )
            require(name.isNotBlank() && name.length <= MAX_BOOKMARK_NAME_LENGTH)
            require(page in 0 until MAX_PDF_PAGES)
            ReaderBookmark(uri, name, page)
        } catch (error: Exception) {
            statusLabel.text = "سجل آخر كتاب القديم غير صالح. لم نحذفه."
            return null
        }
        return try {
            persistEncryptedBookmark(bookmark)
            check(decodeBookmark(AnwarEncryptedStore.read(this, BOOKMARK_STORE_NAMESPACE) ?: "") == bookmark) {
                "لم يُتحقق من ترحيل سجل آخر كتاب إلى التخزين المشفر."
            }
            val removed = legacy.edit()
                .remove(LEGACY_KEY_LAST_URI)
                .remove(LEGACY_KEY_LAST_NAME)
                .remove(LEGACY_KEY_LAST_PAGE)
                .commit()
            if (!removed) statusLabel.text = "نُقل سجل آخر كتاب إلى التشفير، وتعذّر حذف نسخته القديمة."
            bookmark
        } catch (error: Exception) {
            statusLabel.text = "تعذّر تشفير سجل آخر كتاب؛ احتفظنا بالنسخة القديمة دون تعديل."
            bookmark
        }
    }

    private fun persistCurrentBookmark(): Boolean {
        val uri = currentUri ?: return false
        val bookmark = ReaderBookmark(
            uri.toString(),
            currentName.take(MAX_BOOKMARK_NAME_LENGTH).ifBlank { "كتاب PDF" },
            currentPage.coerceIn(0, MAX_PDF_PAGES - 1)
        )
        return try {
            persistEncryptedBookmark(bookmark)
            true
        } catch (error: Exception) {
            statusLabel.text = "تعذّر حفظ علامة الصفحة المشفرة."
            false
        }
    }

    private fun persistEncryptedBookmark(bookmark: ReaderBookmark) {
        val json = org.json.JSONObject()
            .put("format", BOOKMARK_FORMAT)
            .put("version", BOOKMARK_VERSION)
            .put("uri", bookmark.uri)
            .put("name", bookmark.name)
            .put("page", bookmark.page)
            .toString()
        NativeSecurityLedger.assertHealthy(this)
        AnwarEncryptedStore.write(this, BOOKMARK_STORE_NAMESPACE, json)
        check(AnwarEncryptedStore.read(this, BOOKMARK_STORE_NAMESPACE) == json) {
            "تعذّر التحقق من علامة آخر كتاب المشفرة."
        }
        NativeSecurityLedger.record(
            this,
            com.anwar.anwarx.AnwarShadowLedger.Event.PDF_REFERENCE_SAVED,
            com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_PDF_LIBRARY,
            com.anwar.anwarx.AnwarShadowLedger.Outcome.SAVED
        )
    }

    private fun closeDocument() {
        synchronized(renderLock) {
            runCatching { pdfRenderer?.close() }
            pdfRenderer = null
            runCatching { fileDescriptor?.close() }
            fileDescriptor = null
        }
        currentUri = null
        currentName = ""
        pageImage.setImageDrawable(null)
        pageLabel.text = "—"
    }

    private fun zoomForProgress(progress: Int): Float =
        MIN_ZOOM + (MAX_ZOOM - MIN_ZOOM) * progress.coerceIn(0, 100) / 100f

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
        gravity = Gravity.END or Gravity.CENTER_VERTICAL
        textAlignment = View.TEXT_ALIGNMENT_VIEW_END
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        if (bold) typeface = android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD)
        setPadding(0, dp(top), 0, dp(bottom))
    }

    private fun actionButton(label: String, backgroundColor: Int, textColor: Int, onClick: () -> Unit): TextView =
        TextView(this).apply {
            text = label
            textSize = 12f
            setTextColor(textColor)
            gravity = Gravity.CENTER
            textAlignment = View.TEXT_ALIGNMENT_CENTER
            typeface = android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD)
            setPadding(dp(8), dp(8), dp(8), dp(8))
            background = android.graphics.drawable.GradientDrawable().apply {
                setColor(backgroundColor)
                cornerRadius = dp(11).toFloat()
                setStroke(dp(1), border)
            }
            isClickable = true
            isFocusable = true
            setOnClickListener { onClick() }
        }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    private data class ReaderBookmark(val uri: String, val name: String, val page: Int)

    private val legacyPreferences by lazy {
        getSharedPreferences(LEGACY_PREFERENCES_NAME, MODE_PRIVATE)
    }

    companion object {
        const val EXTRA_DOCUMENT_URI = "com.anwar.mofakira.extra.PDF_DOCUMENT_URI"
        const val EXTRA_DOCUMENT_NAME = "com.anwar.mofakira.extra.PDF_DOCUMENT_NAME"
        private const val BOOKMARK_STORE_NAMESPACE = "native_pdf_reader_bookmark_v2"
        private const val BOOKMARK_FORMAT = "anwar-native-pdf-reader-bookmark"
        private const val BOOKMARK_VERSION = 1
        private const val LEGACY_PREFERENCES_NAME = "anwar_native_pdf_library_v1"
        private const val LEGACY_KEY_LAST_URI = "last_pdf_uri"
        private const val LEGACY_KEY_LAST_NAME = "last_pdf_name"
        private const val LEGACY_KEY_LAST_PAGE = "last_pdf_page"
        private const val MAX_BOOKMARK_URI_LENGTH = 4096
        private const val MAX_BOOKMARK_NAME_LENGTH = 180
        private const val PDF_MIME = "application/pdf"
        private const val REQUEST_OPEN_PDF = 8121
        private const val DEFAULT_ZOOM_PROGRESS = 17
        private const val MIN_ZOOM = 0.75f
        private const val MAX_ZOOM = 2.25f
        private const val MIN_RENDER_WIDTH = 480
        private const val MAX_RENDER_WIDTH = 2400
        private const val MAX_BITMAP_PIXELS = 8_000_000L
        private const val MAX_PDF_FILE_BYTES = 100L * 1024L * 1024L
        private const val MAX_PDF_PAGES = 2_000
    }
}
