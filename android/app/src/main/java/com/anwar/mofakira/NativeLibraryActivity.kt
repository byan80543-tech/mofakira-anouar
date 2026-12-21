package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.text.DateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

/**
 * Android-native local PDF library.
 * The original PDF stays in its document provider; only its reference and
 * display metadata are kept in the encrypted Android Keystore-backed store.
 */
class NativeLibraryActivity : Activity(), NativeInnerLockHost {
    private data class Book(val id: String, val uri: String, val title: String, val addedAt: Long)

    private val navy = AnwarAndroidPalette.PrimaryDark
    private val gold = AnwarAndroidPalette.Tertiary
    private val cream = AnwarAndroidPalette.Background
    private val muted = AnwarAndroidPalette.Muted
    private val border = AnwarAndroidPalette.Outline

    private lateinit var list: LinearLayout
    private lateinit var status: TextView
    private lateinit var count: TextView
    private var books = mutableListOf<Book>()
    private var storageAvailable = true
    private var storageError = ""
    private var contentRevealed = false
    private var externalPickerPending = false
    private var pendingPickerResult: Intent? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = navy
        window.navigationBarColor = cream
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        setContentView(buildScreen())
        list.removeAllViews()
        status.text = "المكتبة مقفلة. تحقق للمتابعة."
    }

    override fun onResume() {
        super.onResume()
        if (NativeInnerLockSession.isUnlocked()) {
            NativeInnerLockSession.attachHost(this)
            revealLibraryContent()
        } else {
            requireInnerPattern()
        }
    }

    override fun onStop() {
        concealLibraryContent()
        if (externalPickerPending) NativeInnerLockSession.lockWritingSpace()
        super.onStop()
    }

    override fun onDestroy() {
        NativeInnerLockSession.detachHost(this)
        pendingPickerResult = null
        super.onDestroy()
    }

    override fun dispatchTouchEvent(event: android.view.MotionEvent): Boolean {
        if (event.actionMasked == android.view.MotionEvent.ACTION_DOWN &&
            NativeInnerLockSession.isUnlocked()
        ) NativeInnerLockSession.recordUserActivity(this)
        return super.dispatchTouchEvent(event)
    }

    override fun onInnerLockTimeout() {
        concealLibraryContent()
        requireInnerPattern()
    }

    override fun onInnerLockBackground() {
        concealLibraryContent()
    }

    override fun onInnerLockAuthenticated() {
        revealLibraryContent()
    }

    override fun onInnerLockGateCancelled() {
        concealLibraryContent()
        finish()
    }

    private fun requireInnerPattern() {
        if (!isFinishing && !NativeInnerLockSession.isUnlocked() &&
            !NativeInnerLockSession.isGateInProgress()
        ) NativeInnerLockSession.openGate(this, returnToExisting = true)
    }

    private fun revealLibraryContent() {
        if (isFinishing || !NativeInnerLockSession.isUnlocked()) return
        contentRevealed = true
        loadBooks()
        status.text = if (storageAvailable) "قائمة الكتب محفوظة بتشفير محلي داخل التطبيق." else storageError
        renderBooks()
        val pending = pendingPickerResult
        if (pending != null) {
            pendingPickerResult = null
            processPickerResult(pending)
        }
    }

    private fun concealLibraryContent() {
        contentRevealed = false
        books.clear()
        if (::list.isInitialized) list.removeAllViews()
        if (::count.isInitialized) count.text = "—"
        if (::status.isInitialized) status.text = "المكتبة مقفلة. تحقق للمتابعة."
    }

    private fun buildScreen(): View {
        val scroll = ScrollView(this).apply {
            setBackgroundColor(cream)
            isFillViewport = true
            clipToPadding = false
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(16), dp(14), dp(16), dp(28))
        }
        scroll.addView(root)

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        header.addView(actionButton("رجوع", Color.WHITE, navy) { finish() },
            LinearLayout.LayoutParams(dp(68), dp(44)))
        header.addView(text("مكتبة أنوار", 20f, navy, true),
            LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginEnd = dp(10) })
        root.addView(header)

        root.addView(text(
            "مكتبتك المحلية للكتب والملفات التي تختارها من جهازك. تبقى الملفات في مكانها الأصلي ولا تُرفع إلى أي خادم.",
            12f, muted, top = 7, bottom = 13
        ))
        root.addView(actionButton("＋  إضافة كتاب PDF من الجهاز", gold, navy) {
            openPicker()
        }, matchWrap(dp(48)))

        count = text("0 كتاب", 12f, AnwarAndroidPalette.Secondary, true, top = 14, bottom = 5)
        root.addView(count)
        status = text("تُحفظ قائمة الكتب مشفرة داخل التطبيق.", 11f, muted, bottom = 8)
        root.addView(status)
        list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        root.addView(list, matchWrap())
        root.addView(actionButton("قارئ PDF", Color.WHITE, navy) {
            startActivity(Intent(this, NativePdfLibraryActivity::class.java))
        }, marginTop(dp(12)))
        return scroll
    }

    private fun loadBooks() {
        storageAvailable = true
        storageError = ""
        val raw = try {
            NativeSecurityLedger.assertHealthy(this)
            AnwarEncryptedStore.read(this, STORE_NAMESPACE)
        } catch (error: Exception) {
            storageAvailable = false
            storageError = error.message ?: "تعذّرت قراءة فهرس المكتبة المشفر."
            null
        }
        if (!storageAvailable || raw.isNullOrBlank()) {
            books = mutableListOf()
            return
        }
        try {
            val root = JSONObject(raw)
            require(root.optString("format") == FORMAT && root.optInt("version", -1) == VERSION) {
                "صيغة فهرس المكتبة غير مدعومة. احتفظنا بالسجل ولم نستبدله."
            }
            val items = root.optJSONArray("books") ?: JSONArray()
            require(items.length() <= MAX_BOOKS) { "عدد الكتب في الفهرس يتجاوز الحد الآمن." }
            val parsed = mutableListOf<Book>()
            val ids = mutableSetOf<String>()
            for (index in 0 until items.length()) {
                val item = items.getJSONObject(index)
                val id = item.getString("id")
                val uri = item.getString("uri")
                val title = item.getString("title")
                val addedAt = item.getLong("addedAt")
                require(id.isNotBlank() && ids.add(id))
                require(
                    uri.startsWith("content://") &&
                        NativeAnouarXIntentPolicy.isSupportedDocumentUri(Uri.parse(uri)) &&
                        uri.length <= MAX_URI_LENGTH
                )
                require(title.isNotBlank() && title.length <= MAX_TITLE_LENGTH)
                require(addedAt > 0L)
                parsed += Book(id, uri, title, addedAt)
            }
            books = parsed.sortedByDescending { it.addedAt }.toMutableList()
        } catch (error: Exception) {
            storageAvailable = false
            storageError = error.message ?: "فهرس المكتبة غير صالح. لم نكتب فوقه."
            books = mutableListOf()
        }
    }

    private fun openPicker() {
        if (!storageAvailable) {
            status.text = storageError
            return
        }
        if (!contentRevealed || !NativeInnerLockSession.isUnlocked()) {
            requireInnerPattern()
            return
        }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = PDF_MIME
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        externalPickerPending = true
        runCatching { startActivityForResult(intent, REQUEST_OPEN_PDF) }
            .onFailure {
                externalPickerPending = false
                status.text = it.message ?: "تعذّر فتح ملفات الجهاز."
            }
    }

    @Deprecated("Uses Android document picker for broad device compatibility.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_OPEN_PDF) return
        externalPickerPending = false
        if (resultCode != RESULT_OK || data?.data == null) {
            if (NativeInnerLockSession.isUnlocked()) revealLibraryContent()
            else requireInnerPattern()
            return
        }
        pendingPickerResult = data
        if (NativeInnerLockSession.isUnlocked()) {
            pendingPickerResult = null
            processPickerResult(data)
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
        if (!contentRevealed) {
            pendingPickerResult = data
            revealLibraryContent()
            return
        }
        val uri = data.data ?: return
        val alreadyInLibrary = books.any { it.uri == uri.toString() }
        val flags = data.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION
        if (flags == 0 || data.flags and Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION == 0) {
            status.text = "لم يمنح مزوّد الملفات إذن قراءة دائمًا. اختر الملف من منتقي Android مرة أخرى."
            return
        }
        try {
            require(uri.toString().length <= MAX_URI_LENGTH &&
                NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)) {
                "نقبل مراجع PDF من منتقي مستندات Android فقط."
            }
            NativeSecurityLedger.assertHealthy(this)
            contentResolver.takePersistableUriPermission(uri, flags)
            validatePdf(uri)
            val title = queryDisplayName(uri) ?: uri.lastPathSegment ?: "كتاب PDF"
            addBook(uri, title)
        } catch (error: Exception) {
            if (!alreadyInLibrary) {
                runCatching { contentResolver.releasePersistableUriPermission(uri, flags) }
            }
            status.text = error.message ?: "تعذّر إضافة ملف PDF."
        }
    }

    private fun validatePdf(uri: Uri) {
        require(NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)) {
            "مرجع PDF ليس Content URI صالحًا."
        }
        val descriptor = contentResolver.openFileDescriptor(uri, "r")
            ?: throw IllegalArgumentException("تعذّر فتح الملف للقراءة.")
        descriptor.use { fd ->
            val size = fd.statSize
            require(size > 0L && size <= MAX_PDF_FILE_BYTES) {
                "يجب أن يكون حجم ملف PDF معروفًا وألا يتجاوز 100 ميغابايت."
            }
            val renderer = android.graphics.pdf.PdfRenderer(fd)
            renderer.use {
                require(it.pageCount in 1..MAX_PDF_PAGES) {
                    "الملف ليس كتاب PDF صالحًا أو يتجاوز الحد الأقصى للصفحات."
                }
            }
        }
    }

    private fun addBook(uri: Uri, rawTitle: String) {
        val value = uri.toString()
        require(value.startsWith("content://") &&
            NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri) &&
            value.length <= MAX_URI_LENGTH)
        val title = rawTitle.replace(Regex("[\\u0000-\\u001F]"), " ").trim()
            .take(MAX_TITLE_LENGTH).ifBlank { "كتاب PDF" }
        val existing = books.firstOrNull { it.uri == value }
        val next = books.toMutableList()
        if (existing != null) {
            next.remove(existing)
            next.add(0, existing.copy(title = title, addedAt = System.currentTimeMillis()))
        } else {
            require(next.size < MAX_BOOKS) { "وصلت المكتبة إلى حد 200 كتاب." }
            next.add(0, Book(UUID.randomUUID().toString(), value, title, System.currentTimeMillis()))
        }
        persistBooks(next)
        if (!storageAvailable) {
            // Do not retain a new document permission when its encrypted index
            // entry could not be committed and verified. A duplicate refresh
            // keeps the original grant so the previously saved book still opens.
            if (existing == null) {
                runCatching {
                    contentResolver.releasePersistableUriPermission(
                        uri, Intent.FLAG_GRANT_READ_URI_PERMISSION
                    )
                }
            }
            return
        }
        status.text = "أُضيف الكتاب إلى مكتبتك المحلية."
        openBook(next.first())
    }

    private fun persistBooks(next: List<Book>) {
        if (!storageAvailable) return
        val json = JSONObject().put("format", FORMAT).put("version", VERSION)
            .put("books", JSONArray().apply {
                next.forEach { book ->
                    put(JSONObject().put("id", book.id).put("uri", book.uri)
                        .put("title", book.title).put("addedAt", book.addedAt))
                }
            }).toString()
        try {
            NativeSecurityLedger.assertHealthy(this)
            AnwarEncryptedStore.write(this, STORE_NAMESPACE, json)
            check(AnwarEncryptedStore.read(this, STORE_NAMESPACE) == json) {
                "تعذّر التحقق من حفظ فهرس المكتبة المشفر."
            }
            books = next.toMutableList()
            runCatching {
                NativeSecurityLedger.record(
                    this,
                    com.anwar.anwarx.AnwarShadowLedger.Event.PDF_REFERENCE_SAVED,
                    com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_PDF_LIBRARY,
                    com.anwar.anwarx.AnwarShadowLedger.Outcome.SAVED
                )
            }
            renderBooks()
        } catch (error: Exception) {
            storageAvailable = false
            storageError = error.message ?: "تعذّر حفظ فهرس المكتبة المشفر."
            status.text = storageError
        }
    }

    private fun removeBook(book: Book) {
        val next = books.filterNot { it.id == book.id }
        persistBooks(next)
        if (storageAvailable) {
            runCatching {
                contentResolver.releasePersistableUriPermission(
                    Uri.parse(book.uri), Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            }
            status.text = "أُزيل الكتاب من فهرس المكتبة. لم يُحذف الملف الأصلي من الجهاز."
        }
    }

    private fun openBook(book: Book) {
        if (!contentRevealed || !NativeInnerLockSession.isUnlocked()) {
            requireInnerPattern()
            return
        }
        val uri = runCatching { Uri.parse(book.uri) }.getOrNull()
        if (uri == null || !NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)) {
            status.text = "مرجع الملف غير صالح. أزل السجل وأعد إضافة الكتاب."
            return
        }
        try {
            NativeSecurityLedger.assertHealthy(this)
            contentResolver.openFileDescriptor(uri, "r")?.close()
                ?: throw IllegalStateException("لم يعد الملف متاحًا. تحقق من مزوّد الملفات.")
            startActivity(Intent(this, NativePdfLibraryActivity::class.java).apply {
                putExtra(NativePdfLibraryActivity.EXTRA_DOCUMENT_URI, book.uri)
                putExtra(NativePdfLibraryActivity.EXTRA_DOCUMENT_NAME, book.title)
            })
        } catch (error: Exception) {
            status.text = error.message ?: "تعذّر فتح الكتاب. قد يكون نُقل أو حُذف من الجهاز."
        }
    }

    private fun renderBooks() {
        if (!::list.isInitialized) return
        list.removeAllViews()
        count.text = books.size.toString() + " كتاب"
        if (!storageAvailable) {
            list.addView(text(storageError, 12f, AnwarAndroidPalette.Error, true, top = 10))
            return
        }
        if (books.isEmpty()) {
            list.addView(text(
                "لم تضف كتبًا بعد. اضغط «إضافة كتاب PDF من الجهاز» لاختيار أول كتاب.",
                13f, muted, top = 18, bottom = 18
            ))
            return
        }
        books.forEach { book ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(13), dp(11), dp(13), dp(11))
                background = GradientDrawable().apply {
                    setColor(Color.WHITE)
                    cornerRadius = dp(13).toFloat()
                    setStroke(dp(1), border)
                }
                elevation = dp(1).toFloat()
            }
            card.addView(text(book.title, 14f, navy, true))
            card.addView(text(
                "أضيف في " + DateFormat.getDateInstance(DateFormat.MEDIUM, Locale("ar")).format(Date(book.addedAt)),
                10f, muted, top = 3, bottom = 8
            ))
            val actions = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            actions.addView(actionButton("فتح الكتاب", gold, navy) {
                openBook(book)
            }, LinearLayout.LayoutParams(0, dp(42), 1f).apply { marginEnd = dp(3) })
            actions.addView(actionButton("إزالة من المكتبة", AnwarAndroidPalette.ErrorContainer, AnwarAndroidPalette.Error) {
                removeBook(book)
            }, LinearLayout.LayoutParams(0, dp(42), 1f).apply { marginStart = dp(3) })
            card.addView(actions)
            list.addView(card, marginTop(dp(8)))
        }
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

    private fun text(value: String, size: Float, color: Int, bold: Boolean = false,
                     top: Int = 0, bottom: Int = 0): TextView = TextView(this).apply {
        text = value
        textSize = size
        setTextColor(color)
        gravity = Gravity.END or Gravity.CENTER_VERTICAL
        textAlignment = View.TEXT_ALIGNMENT_VIEW_END
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        if (bold) typeface = android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD)
        setPadding(0, dp(top), 0, dp(bottom))
    }

    private fun actionButton(label: String, backgroundColor: Int, textColor: Int,
                             onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        textSize = 12f
        setTextColor(textColor)
        gravity = Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        typeface = android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD)
        setPadding(dp(8), dp(8), dp(8), dp(8))
        background = GradientDrawable().apply {
            setColor(backgroundColor)
            cornerRadius = dp(11).toFloat()
            setStroke(dp(1), border)
        }
        minHeight = dp(44)
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
    }

    private fun matchWrap(height: Int = LinearLayout.LayoutParams.WRAP_CONTENT) =
        LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, height)

    private fun marginTop(value: Int) = matchWrap().apply { topMargin = value }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    companion object {
        private const val STORE_NAMESPACE = "native_library_pdf_catalog_v1"
        private const val FORMAT = "anwar-native-pdf-library"
        private const val VERSION = 1
        private const val PDF_MIME = "application/pdf"
        private const val REQUEST_OPEN_PDF = 9136
        private const val MAX_BOOKS = 200
        private const val MAX_TITLE_LENGTH = 180
        private const val MAX_URI_LENGTH = 4096
        private const val MAX_PDF_FILE_BYTES = 100L * 1024L * 1024L
        private const val MAX_PDF_PAGES = 2_000
    }
}
