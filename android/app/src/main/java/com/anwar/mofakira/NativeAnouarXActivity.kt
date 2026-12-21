package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.text.Editable
import android.text.Spanned
import android.text.Selection
import android.text.TextWatcher
import android.text.InputType
import android.view.Gravity
import android.view.ActionMode
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.ArrayAdapter
import android.widget.TextView
import android.widget.Toast
import android.graphics.drawable.GradientDrawable
import android.util.Base64
import androidx.core.text.HtmlCompat
import com.anwar.anwarx.AnouarXLibraryStore
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.FileOutputStream
import java.nio.charset.StandardCharsets
import java.security.SecureRandom
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors

import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

private const val ANOUARX_READER_PREFERENCES = "anouarx_reader"

/**
 * Native Android AnouarX library and reader. Encrypted document bytes and the
 * AndroidKeyStore-backed catalogue retain their existing portable formats.
 * This screen does not load HTML pages, CSS or a JavaScript bridge.
 */
class NativeAnouarXActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var store: AnouarXLibraryStore
    private lateinit var root: LinearLayout
    private lateinit var list: LinearLayout
    private lateinit var status: TextView
    private lateinit var search: EditText
    private var items = mutableListOf<JSONObject>()
    private var pendingUri: Uri? = null
    private var pendingItemId: String? = null
    private var authenticated = false
    private var promptingCredential = false
    private var externalActivityPending = false
    private var authenticationRequiredOnResume = false
    private var pendingExternalRequestCode: Int? = null
    private var pendingExternalResultCode = RESULT_CANCELED
    private var pendingExternalResultData: Intent? = null
    private var activePasswordDialog: AlertDialog? = null
    private var activePasswordInput: EditText? = null
    private var exportBytes: ByteArray? = null
    private var openedId: String? = null
    private var openedArchiveId: String? = null
    private var sensitiveLock: NativeSensitiveLock? = null
    private var openedTitle = ""
    private var openedText = ""
    private var openedDisplay: Spanned = android.text.SpannableString("")
    private var readerText: TextView? = null
    private var readerScroller: ScrollView? = null
    private var readerFont = 18f

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        applySystemBars()
        store = AnouarXLibraryStore.getInstance(this)
        pendingItemId = validId(intent.getStringExtra(EXTRA_OPEN_LIBRARY_ITEM_ID))
        if (intent.action == Intent.ACTION_VIEW) pendingUri = intent.data
        requestSystemCredential()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val id = validId(intent.getStringExtra(EXTRA_OPEN_LIBRARY_ITEM_ID))
        if (id != null) {
            pendingUri = null
            pendingItemId = id
            if (authenticated) openLibraryDocument(id)
        } else if (intent.action == Intent.ACTION_VIEW) {
            pendingItemId = null
            pendingUri = intent.data
            if (authenticated) openIncomingUri()
        }
    }

    private fun applySystemBars() {
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
    }

    private fun requestSystemCredential() {
        if (isFinishing || promptingCredential) return
        val keyguard = getSystemService(KEYGUARD_SERVICE) as? KeyguardManager
        if (keyguard == null || !keyguard.isDeviceSecure) {
            requireDeviceLock()
            return
        }
        @Suppress("DEPRECATION")
        val confirmation = keyguard.createConfirmDeviceCredentialIntent(
            "فتح AnouarX",
            "تحقق من نمط أو PIN أو كلمة مرور قفل الهاتف للمتابعة"
        )
        if (confirmation == null) {
            requireDeviceLock()
            return
        }
        promptingCredential = true
        runCatching { startActivityForResult(confirmation, REQUEST_DEVICE_CREDENTIAL) }
            .onFailure {
                promptingCredential = false
                requireDeviceLock()
            }
    }

    private fun requireDeviceLock() {
        if (isFinishing) return
        AlertDialog.Builder(this)
            .setTitle("يلزم قفل شاشة الهاتف")
            .setMessage("يستخدم AnouarX قفل Android الأصلي. فعّل نمط الهاتف أو PIN أو كلمة المرور أولًا.")
            .setCancelable(false)
            .setPositiveButton("إعداد قفل الهاتف") { _, _ ->
                runCatching { startActivityForResult(Intent(Settings.ACTION_SECURITY_SETTINGS), REQUEST_DEVICE_SETTINGS) }
                    .onFailure { finish() }
            }
            .setNegativeButton("إغلاق") { _, _ -> finish() }
            .show()
    }

    @Deprecated("Android device credential activity is retained for API 23 compatibility.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            REQUEST_DEVICE_CREDENTIAL -> {
                promptingCredential = false
                if (resultCode != RESULT_OK) {
                    clearPendingExternalResult()
                    finish()
                    return
                }
                authenticated = true
                authenticationRequiredOnResume = false
                showLibrary()
                val pendingRequest = pendingExternalRequestCode
                if (pendingRequest != null) {
                    val pendingResultCode = pendingExternalResultCode
                    val pendingData = pendingExternalResultData
                    clearPendingExternalResult()
                    handleExternalActivityResult(pendingRequest, pendingResultCode, pendingData)
                } else {
                    pendingItemId?.let { openLibraryDocument(it) } ?: openIncomingUri()
                }
            }
            REQUEST_DEVICE_SETTINGS -> {
                promptingCredential = false
                requestSystemCredential()
            }
            REQUEST_IMPORT, REQUEST_OPEN_ONCE, REQUEST_EXPORT -> {
                externalActivityPending = false
                pendingExternalRequestCode = requestCode
                pendingExternalResultCode = resultCode
                pendingExternalResultData = data
                if (authenticated) {
                    lockContentForReauthentication(preserveExportBytes = requestCode == REQUEST_EXPORT)
                    requestSystemCredential()
                } else if (!promptingCredential) {
                    requestSystemCredential()
                }
            }
        }
    }

    private fun handleExternalActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQUEST_IMPORT || requestCode == REQUEST_OPEN_ONCE) {
            if (resultCode != RESULT_OK) return
            val uri = data?.data ?: return
            if (requestCode == REQUEST_IMPORT) importFile(uri) else openFileOnce(uri)
            return
        }
        if (requestCode == REQUEST_EXPORT) {
            if (resultCode == RESULT_OK && data?.data != null) {
                writeExport(requireNotNull(data.data))
            } else {
                exportBytes?.fill(0)
                exportBytes = null
            }
        }
    }

    private fun clearPendingExternalResult() {
        pendingExternalRequestCode = null
        pendingExternalResultCode = RESULT_CANCELED
        pendingExternalResultData = null
    }

    private fun showLockedScreen() {
        setContentView(TextView(this).apply {
            text = "AnouarX\nالمكتبة مقفلة. تحقق بقفل الهاتف للمتابعة."
            textSize = 16f
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
        })
    }

    /**
     * Drops every reader/library view reference before returning AnouarX to a
     * locked state. Encrypted files are not modified by a lifecycle lock.
     */
    private fun lockContentForReauthentication(preserveExportBytes: Boolean = false) {
        if (isFinishing || isDestroyed) return
        authenticated = false
        authenticationRequiredOnResume = false
        sensitiveLock?.stop()
        activePasswordInput?.text?.clear()
        activePasswordDialog?.dismiss()
        activePasswordDialog = null
        activePasswordInput = null
        readerText?.text = ""
        readerScroller?.removeAllViews()
        readerText = null
        readerScroller = null
        openedId = null
        openedArchiveId = null
        openedTitle = ""
        openedText = ""
        openedDisplay = android.text.SpannableString("")
        items.clear()
        if (::search.isInitialized) search.text?.clear()
        if (::list.isInitialized) list.removeAllViews()
        if (::status.isInitialized) status.text = ""
        if (::root.isInitialized) root.removeAllViews()
        if (!preserveExportBytes) {
            exportBytes?.fill(0)
            exportBytes = null
        }
        showLockedScreen()
    }

    private fun showLibrary() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(10), dp(12), dp(10))
            setBackgroundColor(AnwarAndroidPalette.PrimaryDark)
        }
        header.addView(text("AnouarX", 21f, Color.WHITE, true),
            LinearLayout.LayoutParams(0, dp(44), 1f))
        header.addView(headerAction("النجاة") {
            startActivity(Intent(this, AnouarXRecoveryActivity::class.java))
        })
        header.addView(headerAction("فتح ملف") { launchPicker(REQUEST_OPEN_ONCE) },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(42)).apply { marginStart = dp(5) })
        header.addView(headerAction("استيراد") { launchPicker(REQUEST_IMPORT) },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(42)).apply { marginStart = dp(5) })
        root.addView(header)

        val intro = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(8))
        }
        intro.addView(text("مكتبة الأعمال المحلية", 20f, AnwarAndroidPalette.OnSurface, true))
        intro.addView(text("وثائقك المشفّرة على هذا الجهاز، بقراءة وبحث مستقلين.", 12f, AnwarAndroidPalette.Muted)
            .apply { setPadding(0, dp(4), 0, dp(10)) })
        search = EditText(this).apply {
            hint = "ابحث في العناوين والمقتطفات والوسوم"
            isSingleLine = true
            textSize = 14f
            setTextColor(AnwarAndroidPalette.OnSurface)
            setHintTextColor(AnwarAndroidPalette.Muted)
            background = rounded(AnwarAndroidPalette.Surface, AnwarAndroidPalette.Outline, 12)
            setPadding(dp(12), dp(9), dp(12), dp(9))
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = renderItems()
                override fun afterTextChanged(s: Editable?) = Unit
            })
        }
        intro.addView(search, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)))
        root.addView(intro)

        status = text("", 11f, AnwarAndroidPalette.Muted).apply {
            setPadding(dp(16), dp(2), dp(16), dp(5))
        }
        root.addView(status)
        list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(5), dp(14), dp(20))
        }
        val scroller = ScrollView(this).apply {
            isFillViewport = true
            addView(list)
        }
        root.addView(scroller, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
        refreshLibrary()
    }

    private fun refreshLibrary() {
        worker.execute {
            val result = runCatching { store.getIndex() }
            runOnUiThread {
                if (isFinishing || isDestroyed || !authenticated) return@runOnUiThread
                result.onSuccess { index ->
                    items.clear()
                    val array = index.optJSONArray("items") ?: JSONArray()
                    for (i in 0 until array.length()) array.optJSONObject(i)?.let {
                        items.add(JSONObject(it.toString()))
                    }
                    renderItems()
                    val stats = index.optJSONObject("stats")
                    status.text = "الأعمال: " + (stats?.optInt("count", items.size) ?: items.size) +
                        " · المفضلة: " + (stats?.optInt("favorites", 0) ?: 0) +
                        " · الحجم: " + formatBytes(stats?.optLong("totalBytes", 0L) ?: 0L)
                }.onFailure {
                    status.text = it.message ?: "تعذّر قراءة فهرس AnouarX المشفّر."
                }
            }
        }
    }

    private fun renderItems() {
        if (!::list.isInitialized) return
        list.removeAllViews()
        val query = normalize(search.text?.toString().orEmpty())
        val visible = items.filter { item ->
            val tags = item.optJSONArray("tags") ?: JSONArray()
            val text = buildString {
                append(item.optString("title")).append(' ')
                append(item.optString("snippet")).append(' ')
                append(item.optString("category")).append(' ')
                for (i in 0 until tags.length()) append(tags.optString(i)).append(' ')
            }
            query.isEmpty() || normalize(text).contains(query)
        }.sortedWith(
            compareByDescending<JSONObject> { it.optBoolean("favorite", false) }
                .thenByDescending { it.optString("lastOpenedAt") }
                .thenByDescending { it.optString("addedAt") }
        )
        if (visible.isEmpty()) {
            val empty = card()
            empty.addView(text(
                if (query.isEmpty()) "مكتبتك تبدأ بعملك الأول" else "لا توجد نتيجة مطابقة",
                16f, AnwarAndroidPalette.PrimaryDark, true
            ))
            empty.addView(text(
                if (query.isEmpty()) "أضف ملف .anouarx أو .anwarx لقراءته وحفظ نسخة محلية مشفّرة."
                else "جرّب عبارة بحث أخرى.",
                12f, AnwarAndroidPalette.Muted
            ).apply { setPadding(0, dp(6), 0, 0) })
            list.addView(empty)
            return
        }
        visible.forEach { item ->
            val id = item.optString("id")
            val body = card()
            val titleRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            titleRow.addView(text(item.optString("title", "عمل بلا عنوان"), 16f,
                AnwarAndroidPalette.OnSurface, true),
                LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            titleRow.addView(text(if (item.optBoolean("favorite")) "★" else "☆",
                22f, AnwarAndroidPalette.Tertiary, true))
            body.addView(titleRow)
            body.addView(text(
                item.optString("category", "أخرى") + " · " +
                    item.optString("kind", "document") + " · " +
                    formatBytes(item.optLong("sizeBytes", 0L)),
                10f, AnwarAndroidPalette.Muted
            ).apply { setPadding(0, dp(5), 0, dp(5)) })
            body.addView(text(
                item.optString("snippet").ifBlank { "وثيقة مشفّرة محفوظة محليًا." },
                12f, AnwarAndroidPalette.OnSurface
            ).apply { maxLines = 3; setPadding(0, 0, 0, dp(8)) })
            val actions = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                gravity = Gravity.CENTER_VERTICAL
            }
            actions.addView(action("قراءة", AnwarAndroidPalette.Primary) { openLibraryDocument(id) }, weight())
            actions.addView(action(if (item.optBoolean("favorite")) "إلغاء المفضلة" else "مفضلة",
                AnwarAndroidPalette.Secondary) { toggleFavorite(item) }, weight())
            actions.addView(action("تصنيف", AnwarAndroidPalette.Tertiary) { editMetadata(item) }, weight())
            actions.addView(action("تصدير", AnwarAndroidPalette.PrimaryDark) { exportLibraryItem(id) }, weight())
            actions.addView(action("حذف", AnwarAndroidPalette.Error) { confirmRemove(id) }, weight())
            body.addView(actions)
            list.addView(body, topMargin(9))
        }
    }

    private fun toggleFavorite(item: JSONObject) {
        saveMetadata(item.optString("id"), item.optString("title"),
            item.optString("category", "أخرى"), item.optJSONArray("tags") ?: JSONArray(),
            !item.optBoolean("favorite", false))
    }

    private fun editMetadata(item: JSONObject) {
        val titleInput = EditText(this).apply {
            setText(item.optString("title"))
            setTextColor(AnwarAndroidPalette.OnSurface)
            hint = "عنوان العمل"
        }
        val categories = arrayOf("قصائد", "نصوص أدبية", "مقالات وبحوث", "كتب ومراجع", "أخرى")
        val spinner = Spinner(this).apply {
            adapter = ArrayAdapter(this@NativeAnouarXActivity,
                android.R.layout.simple_spinner_dropdown_item, categories)
            setSelection(categories.indexOf(item.optString("category")).coerceAtLeast(0))
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(4), dp(18), 0)
            addView(text("عنوان العمل", 12f, AnwarAndroidPalette.Muted))
            addView(titleInput)
            addView(text("التصنيف", 12f, AnwarAndroidPalette.Muted).apply { setPadding(0, dp(8), 0, 0) })
            addView(spinner)
        }
        val dialog = AlertDialog.Builder(this).setTitle("بيانات الوثيقة")
            .setView(content).setNegativeButton("إلغاء", null)
            .setPositiveButton("حفظ", null).create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val title = titleInput.text?.toString()?.trim().orEmpty()
                if (title.isBlank() || title.length > 200) {
                    titleInput.error = "اكتب عنوانًا من 1 إلى 200 محرف."
                    return@setOnClickListener
                }
                saveMetadata(item.optString("id"), title, categories[spinner.selectedItemPosition],
                    item.optJSONArray("tags") ?: JSONArray(), item.optBoolean("favorite", false))
                dialog.dismiss()
            }
        }
        dialog.show()
    }

    private fun saveMetadata(id: String, title: String, category: String, tags: JSONArray, favorite: Boolean) {
        worker.execute {
            val result = runCatching { store.updateMetadata(id, title, category, tags, favorite) }
            runOnUiThread {
                result.onSuccess { refreshLibrary() }
                    .onFailure { status.text = it.message ?: "تعذّر تحديث بيانات الوثيقة." }
            }
        }
    }

    private fun confirmRemove(id: String) {
        AlertDialog.Builder(this).setTitle("إزالة النسخة المحلية")
            .setMessage("سيُحذف الملف المشفّر من مكتبة هذا التطبيق فقط، ولن يُحذف الملف الأصلي الذي استوردته.")
            .setNegativeButton("إلغاء", null)
            .setPositiveButton("إزالة") { _, _ ->
                worker.execute {
                    val result = runCatching { store.removeDocument(id) }
                    runOnUiThread {
                        result.onSuccess { refreshLibrary() }
                            .onFailure { status.text = it.message ?: "تعذّرت إزالة النسخة المحلية." }
                    }
                }
            }.show()
    }

    private fun launchPicker(request: Int) {
        if (!authenticated || isFinishing || isDestroyed) return
        val picker = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        // Hide and scrub the private library before handing control to another app.
        externalActivityPending = true
        lockContentForReauthentication()
        runCatching { startActivityForResult(picker, request) }
            .onFailure {
                externalActivityPending = false
                requestSystemCredential()
            }
    }

    private fun importFile(uri: Uri) {
        status.text = "يجري التحقق من الملف وإضافته إلى المكتبة…"
        worker.execute {
            val result = runCatching {
                NativeSecurityLedger.assertHealthy(this)
                val bytes = readBounded(uri)
                try {
                    val imported = store.importDocument(bytes, resolveDisplayName(uri))
                    runCatching {
                        NativeSecurityLedger.record(
                            this,
                            com.anwar.anwarx.AnwarShadowLedger.Event.ANOUARX_IMPORT_VERIFIED,
                            com.anwar.anwarx.AnwarShadowLedger.Component.ANOUARX_LIBRARY,
                            com.anwar.anwarx.AnwarShadowLedger.Outcome.VERIFIED
                        )
                    }
                    imported
                } finally {
                    bytes.fill(0)
                }
            }
            if (result.isFailure) {
                NativeSecurityLedger.recordIncident(
                    this,
                    com.anwar.anwarx.AnwarShadowLedger.Event.DOCUMENT_IMPORT_REJECTED,
                    com.anwar.anwarx.AnwarShadowLedger.Component.ANOUARX_LIBRARY,
                    com.anwar.anwarx.AnwarShadowLedger.Outcome.REJECTED
                )
            }
            runOnUiThread {
                if (!authenticated || isFinishing || isDestroyed) return@runOnUiThread
                result.onSuccess { imported ->
                    val id = validId(imported.optString("id"))
                    refreshLibrary()
                    status.text = if (imported.optBoolean("duplicate")) "هذه الوثيقة موجودة؛ تم التحقق من نسختها."
                        else "أُضيفت الوثيقة المشفّرة إلى مكتبة AnouarX."
                    if (id != null) openLibraryDocument(id)
                }.onFailure { status.text = it.message ?: "تعذّر استيراد الوثيقة." }
            }
        }
    }

    private fun openFileOnce(uri: Uri) {
        worker.execute {
            val result = runCatching { readBounded(uri) to resolveDisplayName(uri) }
            runOnUiThread {
                if (!authenticated || isFinishing || isDestroyed) {
                    result.getOrNull()?.first?.fill(0)
                    return@runOnUiThread
                }
                result.onSuccess { (bytes, name) -> askDocumentPassword(bytes, name, null) }
                    .onFailure { status.text = it.message ?: "تعذّرت قراءة الملف." }
            }
        }
    }

    private fun openIncomingUri() {
        val uri = pendingUri ?: return
        pendingUri = null
        openFileOnce(uri)
    }

    private fun openLibraryDocument(id: String) {
        if (validId(id) == null) return
        status.text = "يجري التحقق من النسخة المحلية…"
        worker.execute {
            val result = runCatching {
                store.readDocument(id, true) to store.getExportFileName(id)
            }
            runOnUiThread {
                if (!authenticated || isFinishing || isDestroyed) {
                    result.getOrNull()?.first?.fill(0)
                    return@runOnUiThread
                }
                result.onSuccess { (bytes, name) -> askDocumentPassword(bytes, name, id) }
                    .onFailure { status.text = it.message ?: "تعذّر فتح الوثيقة؛ لم نغيّرها." }
            }
        }
    }

    private fun askDocumentPassword(bytes: ByteArray, name: String, libraryId: String?) {
        if (!authenticated || isFinishing || isDestroyed) {
            bytes.fill(0)
            return
        }
        val parsed = runCatching { validateWrapper(JSONObject(String(bytes, StandardCharsets.UTF_8))) }
        // The validated wrapper is now held in memory as structured data; the
        // original serialized file buffer is no longer needed, including when
        // the password dialog is later hidden by the lifecycle privacy lock.
        bytes.fill(0)
        if (parsed.isFailure) {
            status.text = parsed.exceptionOrNull()?.message ?: "صيغة ملف AnouarX غير مدعومة."
            return
        }
        val wrapper = parsed.getOrThrow()
        val password = EditText(this).apply {
            hint = "عبارة مرور الوثيقة"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setSingleLine(true)
            setTextColor(AnwarAndroidPalette.OnSurface)
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(4), dp(18), 0)
            addView(text(name.take(120), 11f, AnwarAndroidPalette.Secondary, true))
            addView(text("أدخل عبارة المرور المستخدمة عند إنشاء الملف. يجري فك التشفير محليًا.",
                12f, AnwarAndroidPalette.Muted).apply { setPadding(0, dp(5), 0, dp(6)) })
            addView(password)
        }
        val dialog = AlertDialog.Builder(this).setTitle("فتح وثيقة AnouarX")
            .setView(content).setNegativeButton("إلغاء") { _, _ -> bytes.fill(0) }
            .setPositiveButton("فتح", null).create()
        dialog.setOnDismissListener {
            activePasswordInput?.text?.clear()
            activePasswordInput = null
            if (activePasswordDialog === dialog) activePasswordDialog = null
        }
        activePasswordDialog = dialog
        activePasswordInput = password
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val pass = password.text?.toString().orEmpty()
                if (pass.codePointCount(0, pass.length) !in 12..128 ||
                    pass.toByteArray(Charsets.UTF_8).size > 512) {
                    password.error = "عبارة المرور من 12 إلى 128 محرفًا."
                    return@setOnClickListener
                }
                password.text?.clear()
                dialog.dismiss()
                status.text = "يجري فك التشفير والتحقق من المحتوى…"
                worker.execute {
                    val result = runCatching {
                        val plain = decryptEnvelope(pass, wrapper.getJSONObject("envelope"))
                        try { validatePayload(JSONObject(String(plain, StandardCharsets.UTF_8))) }
                        finally { plain.fill(0) }
                    }
                    bytes.fill(0)
                    runOnUiThread {
                        result.onSuccess { payload ->
                            if (!authenticated || isFinishing || isDestroyed) {
                                payload.keys().forEach { key -> payload.put(key, JSONObject.NULL) }
                                return@onSuccess
                            }
                            openedId = libraryId
                            openedArchiveId = libraryId?.takeIf {
                                payload.optJSONObject("nativeNotebookArchive")?.optString("format") == "anwar-native-notebook-archive"
                            }
                            openedTitle = payload.optString("title")
                            openedText = payload.optString("text")
                            val html = payload.optString("html")
                            openedDisplay = if (html.isNotBlank() && html.length <= MAX_RICH_HTML) {
                                runCatching { HtmlCompat.fromHtml(html, HtmlCompat.FROM_HTML_MODE_COMPACT) as Spanned }
                                    .getOrElse { android.text.SpannableString(openedText) }
                            } else android.text.SpannableString(openedText)
                            showReader()
                            if (libraryId != null) {
                                worker.execute {
                                    runCatching { store.updatePreview(libraryId, openedTitle, "document",
                                        openedText.replace(Regex("\\s+"), " ").take(260)) }
                                    runOnUiThread { refreshLibrary() }
                                }
                            }
                        }.onFailure { error ->
                            status.text = if (error is javax.crypto.AEADBadTagException)
                                "عبارة المرور غير صحيحة، أو تعذّر التحقق من سلامة الوثيقة."
                            else error.message ?: "تعذّر فك تشفير الوثيقة."
                        }
                    }
                }
            }
        }
        dialog.show()
    }

    private fun showReader() {
        val screen = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
        }
        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(7), dp(6), dp(7), dp(6))
            setBackgroundColor(AnwarAndroidPalette.PrimaryDark)
        }
        toolbar.addView(headerAction("رجوع") { showLibrary() })
        toolbar.addView(text("قراءة الوثيقة", 15f, Color.WHITE, true),
            LinearLayout.LayoutParams(0, dp(42), 1f))
        toolbar.addView(headerAction("−") { changeFont(-1f) })
        toolbar.addView(headerAction("+") { changeFont(1f) })
        toolbar.addView(headerAction("بحث") { searchInDocument() })
        toolbar.addView(headerAction("طباعة") { printDocument() })
        screen.addView(toolbar)
        screen.addView(text(openedTitle, 22f, AnwarAndroidPalette.PrimaryDark, true).apply {
            gravity = Gravity.CENTER
            setPadding(dp(14), dp(16), dp(14), dp(10))
        })
        readerScroller = ScrollView(this).apply {
            isFillViewport = true
            setPadding(dp(14), dp(4), dp(14), dp(18))
        }
        readerText = TextView(this).apply {
            text = openedDisplay
            textSize = readerFont
            setTextColor(AnwarAndroidPalette.OnSurface)
            typeface = Typeface.create("serif", Typeface.NORMAL)
            setLineSpacing(dp(7).toFloat(), 1.1f)
            gravity = Gravity.START
            textDirection = View.TEXT_DIRECTION_FIRST_STRONG
            setPadding(dp(17), dp(20), dp(17), dp(25))
            background = rounded(AnwarAndroidPalette.Surface, AnwarAndroidPalette.Outline, 3)
            setTextIsSelectable(true)
            customSelectionActionModeCallback = object : ActionMode.Callback {
                override fun onCreateActionMode(mode: ActionMode, menu: Menu): Boolean {
                    if (menu.findItem(android.R.id.copy) == null) {
                        menu.add(Menu.NONE, android.R.id.copy, 0, "نسخ")
                    }
                    return true
                }

                override fun onPrepareActionMode(mode: ActionMode, menu: Menu): Boolean = false

                override fun onActionItemClicked(mode: ActionMode, item: MenuItem): Boolean {
                    if (item.itemId != android.R.id.copy) return false
                    val content = text
                    val start = Selection.getSelectionStart(content)
                    val end = Selection.getSelectionEnd(content)
                    if (start >= 0 && end > start) {
                        NativeClipboardPrivacy.copy(
                            this@NativeAnouarXActivity,
                            "AnouarX",
                            content.subSequence(start, end)
                        )
                    }
                    mode.finish()
                    return true
                }

                override fun onDestroyActionMode(mode: ActionMode) = Unit
            }
        }
        readerScroller!!.addView(readerText)
        screen.addView(readerScroller, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val footer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(8), dp(7), dp(8), dp(8))
            setBackgroundColor(AnwarAndroidPalette.Surface)
        }
        openedArchiveId?.let { archiveId ->
            footer.addView(action("استعادة المفكرة", AnwarAndroidPalette.Tertiary) {
                startActivity(Intent(this, NativeNotebookActivity::class.java).putExtra(
                    NativeNotebookActivity.EXTRA_RESTORE_ANOUARX_DOCUMENT_ID, archiveId
                ))
            }, weight())
        }
        footer.addView(action("حفظ موضع القراءة", AnwarAndroidPalette.Secondary) { saveBookmark() }, weight())
        footer.addView(action("استعادة الموضع", AnwarAndroidPalette.Primary) { restoreBookmark() }, weight())
        footer.addView(action("إغلاق الوثيقة", AnwarAndroidPalette.PrimaryDark) {
            openedId = null
            openedArchiveId = null
            openedText = ""
            openedDisplay = android.text.SpannableString("")
            showLibrary()
        }, weight())
        screen.addView(footer)
        setContentView(screen)
    }

    override fun onResume() {
        super.onResume()
        if (authenticationRequiredOnResume && !authenticated) {
            authenticationRequiredOnResume = false
            requestSystemCredential()
            return
        }
        if (authenticated) {
            if (sensitiveLock == null) sensitiveLock = NativeSensitiveLock(this) {
                lockContentForReauthentication()
                finish()
            }
            sensitiveLock?.start()
        }
    }

    override fun onPause() {
        sensitiveLock?.stop()
        super.onPause()
    }

    override fun onStop() {
        super.onStop()
        sensitiveLock?.stop()
        if (NativeAnouarXPrivacyPolicy.shouldRelockOnStop(
                authenticated = authenticated,
                promptingCredential = promptingCredential,
                externalActivityPending = externalActivityPending,
                isChangingConfigurations = isChangingConfigurations,
                isFinishing = isFinishing
            )
        ) {
            lockContentForReauthentication()
            authenticationRequiredOnResume = true
        }
    }

    private fun changeFont(delta: Float) {
        readerFont = (readerFont + delta).coerceIn(12f, 30f)
        readerText?.textSize = readerFont
    }

    private fun searchInDocument() {
        val input = EditText(this).apply {
            hint = "كلمة أو عبارة"
            setTextColor(AnwarAndroidPalette.OnSurface)
        }
        AlertDialog.Builder(this).setTitle("البحث داخل الوثيقة").setView(input)
            .setNegativeButton("إغلاق", null)
            .setPositiveButton("بحث") { _, _ ->
                val query = normalize(input.text?.toString().orEmpty())
                if (query.isBlank()) return@setPositiveButton
                val found = normalize(openedText).indexOf(query)
                if (found < 0) {
                    Toast.makeText(this, "لم يُعثر على العبارة.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                val view = readerText ?: return@setPositiveButton
                val layout = view.layout ?: return@setPositiveButton
                val line = layout.getLineForOffset(found.coerceAtMost(view.text.length - 1))
                readerScroller?.smoothScrollTo(0, layout.getLineTop(line))
            }.show()
    }

    private fun saveBookmark() {
        val id = openedId
        if (id == null) {
            Toast.makeText(this, "موضع الملف المفتوح لمرة واحدة لا يُضاف إلى المكتبة.", Toast.LENGTH_SHORT).show()
            return
        }
        getSharedPreferences(ANOUARX_READER_PREFERENCES, MODE_PRIVATE).edit()
            .putInt("bookmark_" + id, readerScroller?.scrollY ?: 0).apply()
        Toast.makeText(this, "حُفظ موضع القراءة.", Toast.LENGTH_SHORT).show()
    }

    private fun restoreBookmark() {
        val id = openedId ?: return
        val offset = getSharedPreferences(ANOUARX_READER_PREFERENCES, MODE_PRIVATE).getInt("bookmark_" + id, 0)
        readerScroller?.post { readerScroller?.smoothScrollTo(0, offset) }
    }

    private fun exportLibraryItem(id: String) {
        worker.execute {
            val result = runCatching { store.readDocument(id, false) to store.getExportFileName(id) }
            runOnUiThread {
                if (!authenticated || isFinishing || isDestroyed) {
                    result.getOrNull()?.first?.fill(0)
                    return@runOnUiThread
                }
                result.onSuccess { (bytes, fileName) ->
                    exportBytes = bytes
                    val create = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = if (fileName.endsWith(".anwarx", true))
                            "application/vnd.anwar.paper+json" else "application/vnd.anouarx.document+json"
                        putExtra(Intent.EXTRA_TITLE, fileName)
                    }
                    externalActivityPending = true
                    // Only encrypted export bytes survive while the file picker is open.
                    lockContentForReauthentication(preserveExportBytes = true)
                    runCatching { startActivityForResult(create, REQUEST_EXPORT) }
                        .onFailure {
                            externalActivityPending = false
                            bytes.fill(0)
                            exportBytes = null
                            requestSystemCredential()
                        }
                }.onFailure { status.text = it.message ?: "تعذّر تجهيز نسخة التصدير." }
            }
        }
    }

    private fun writeExport(uri: Uri) {
        val bytes = exportBytes ?: return
        exportBytes = null
        worker.execute {
            val result = runCatching {
                contentResolver.openOutputStream(uri, "w")?.use {
                    it.write(bytes)
                    it.flush()
                } ?: throw IllegalStateException("تعذّر فتح وجهة الحفظ.")
            }
            bytes.fill(0)
            runOnUiThread {
                if (!authenticated || isFinishing || isDestroyed) return@runOnUiThread
                status.text = if (result.isSuccess) "تم تصدير الوثيقة المشفّرة."
                    else result.exceptionOrNull()?.message ?: "تعذّر تصدير الوثيقة."
            }
        }
    }

    private fun printDocument() {
        val manager = getSystemService(PRINT_SERVICE) as? PrintManager ?: return
        runCatching {
            manager.print(openedTitle.take(60).ifBlank { "AnouarX" },
                NativePrintAdapter(openedTitle, openedText),
                PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .setResolution(PrintAttributes.Resolution("anouarx", "AnouarX", 300, 300))
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS).build())
        }.onFailure {
            Toast.makeText(this, "تعذّر بدء الطباعة أو حفظ PDF.", Toast.LENGTH_LONG).show()
        }
    }

    private inner class NativePrintAdapter(private val title: String, private val content: String) :
        PrintDocumentAdapter() {
        private var pageCount = 1
        override fun onLayout(oldAttributes: PrintAttributes?, newAttributes: PrintAttributes,
            cancellationSignal: CancellationSignal, callback: LayoutResultCallback, extras: Bundle?) {
            if (cancellationSignal.isCanceled) {
                callback.onLayoutCancelled()
                return
            }
            pageCount = ((content.length + PRINT_CHARS_PER_PAGE - 1) / PRINT_CHARS_PER_PAGE).coerceAtLeast(1)
            callback.onLayoutFinished(PrintDocumentInfo.Builder(title.take(60) + ".pdf")
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .setPageCount(pageCount).build(), oldAttributes != newAttributes)
        }
        override fun onWrite(pages: Array<out PageRange>, destination: ParcelFileDescriptor,
            cancellationSignal: CancellationSignal, callback: WriteResultCallback) {
            val pdf = PdfDocument()
            try {
                val requested = pages.flatMap { it.start..it.end }.toSet()
                for (pageIndex in 0 until pageCount) {
                    if (cancellationSignal.isCanceled) {
                        callback.onWriteCancelled()
                        return
                    }
                    if (requested.isNotEmpty() && pageIndex !in requested) continue
                    val info = PdfDocument.PageInfo.Builder(595, 842, pageIndex + 1).create()
                    val page = pdf.startPage(info)
                    val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                        color = AnwarAndroidPalette.PrimaryDark
                        textSize = 18f
                        typeface = Typeface.create("sans-serif", Typeface.BOLD)
                    }
                    val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                        color = AnwarAndroidPalette.OnSurface
                        textSize = 13f
                        typeface = Typeface.create("serif", Typeface.NORMAL)
                    }
                    page.canvas.drawText(title.take(70), 40f, 48f, titlePaint)
                    val start = pageIndex * PRINT_CHARS_PER_PAGE
                    val block = content.substring(start, minOf(content.length, start + PRINT_CHARS_PER_PAGE))
                    var y = 82f
                    block.split('\n').forEach { line ->
                        line.chunked(66).forEach { segment ->
                            if (y <= 790f) {
                                page.canvas.drawText(segment.take(90), 40f, y, bodyPaint)
                                y += 19f
                            }
                        }
                    }
                    pdf.finishPage(page)
                }
                FileOutputStream(destination.fileDescriptor).use { pdf.writeTo(it) }
                callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
            } catch (error: Exception) {
                callback.onWriteFailed(error.message ?: "تعذّرت كتابة ملف PDF.")
            } finally {
                pdf.close()
            }
        }
    }

    private fun validateWrapper(wrapper: JSONObject): JSONObject {
        val format = wrapper.optString("format")
        require(format == "anouarx-document" || format == "anwar-paper-document") {
            "هذا الملف ليس وثيقة AnouarX مدعومة."
        }
        require(wrapper.optInt("version", -1) == 1 && wrapper.optJSONObject("envelope") != null) {
            "بنية وثيقة AnouarX غير مكتملة."
        }
        if (format == "anouarx-document") {
            require(wrapper.optString("id").matches(Regex("[a-fA-F0-9-]{16,64}")) &&
                wrapper.optString("title").isNotBlank() && wrapper.optString("title").length <= 200 &&
                wrapper.optString("kind").matches(Regex("[a-zA-Z][a-zA-Z0-9-]{0,30}")) &&
                validDate(wrapper.optString("createdAt")) && validDate(wrapper.optString("updatedAt"))) {
                "بيانات وثيقة AnouarX غير مكتملة أو غير صالحة."
            }
        }
        validateEnvelope(wrapper.getJSONObject("envelope"))
        return wrapper
    }

    private fun validateEnvelope(envelope: JSONObject) {
        require(envelope.optString("format") == "anwar-vault" &&
            envelope.optInt("version", -1) == 1 &&
            envelope.optString("kdf") == "PBKDF2-HMAC-SHA-256" &&
            envelope.optString("cipher") == "AES-256-GCM" &&
            envelope.optInt("iterations", -1) == KDF_ITERATIONS) {
            "بيانات التشفير أو إصدارها غير مدعوم."
        }
        val salt = Base64.decode(envelope.optString("salt"), Base64.DEFAULT)
        val iv = Base64.decode(envelope.optString("iv"), Base64.DEFAULT)
        val cipher = Base64.decode(envelope.optString("ciphertext"), Base64.DEFAULT)
        require(salt.size == 16 && iv.size == 12 && cipher.size in 17..MAX_DOCUMENT_BYTES) {
            "بيانات التشفير غير مكتملة أو تجاوزت الحدود."
        }
        salt.fill(0)
        iv.fill(0)
        cipher.fill(0)
    }

    private fun validatePayload(payload: JSONObject): JSONObject {
        require(payload.optString("format") == "anouarx-document-content" ||
            payload.optString("format") == "anwar-paper-content") {
            "محتوى الوثيقة غير مكتمل أو غير مدعوم."
        }
        val title = payload.optString("title")
        val body = payload.optString("text")
        require(payload.optInt("version", -1) == 1 &&
            title.isNotBlank() && title.length <= 200 &&
            body.isNotBlank() && body.length <= MAX_TEXT_CHARS &&
            validDate(payload.optString("createdAt"))) {
            "محتوى الوثيقة فارغ أو تجاوز الحدود المعتمدة."
        }
        val html = payload.opt("html")
        require(html == null || html == JSONObject.NULL || (html is String && html.length <= MAX_RICH_HTML)) {
            "تنسيق الوثيقة المرفق غير صالح."
        }
        return payload
    }

    private fun decryptEnvelope(password: String, envelope: JSONObject): ByteArray {
        validateEnvelope(envelope)
        val passwordBytes = password.toByteArray(Charsets.UTF_8)
        require(password.codePointCount(0, password.length) in 12..128 && passwordBytes.size <= 512) {
            "عبارة المرور يجب أن تكون من 12 إلى 128 محرفًا."
        }
        val salt = Base64.decode(envelope.getString("salt"), Base64.DEFAULT)
        val iv = Base64.decode(envelope.getString("iv"), Base64.DEFAULT)
        val cipherBytes = Base64.decode(envelope.getString("ciphertext"), Base64.DEFAULT)
        val blockInput = ByteArray(salt.size + 4)
        System.arraycopy(salt, 0, blockInput, 0, salt.size)
        blockInput[blockInput.lastIndex] = 1
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(passwordBytes, "HmacSHA256"))
        var u = mac.doFinal(blockInput)
        val derived = u.copyOf()
        try {
            for (iteration in 2..KDF_ITERATIONS) {
                val next = mac.doFinal(u)
                for (index in derived.indices) {
                    derived[index] = (derived[index].toInt() xor next[index].toInt()).toByte()
                }
                u.fill(0)
                u = next
            }
            val salt64 = Base64.encodeToString(salt, Base64.NO_WRAP)
            val aad = listOf("anwar-vault", "1", "PBKDF2-HMAC-SHA-256",
                "AES-256-GCM", KDF_ITERATIONS.toString(), salt64)
                .joinToString("|").toByteArray(Charsets.UTF_8)
            try {
                val aes = Cipher.getInstance("AES/GCM/NoPadding")
                aes.init(Cipher.DECRYPT_MODE, SecretKeySpec(derived, "AES"), GCMParameterSpec(128, iv))
                aes.updateAAD(aad)
                return aes.doFinal(cipherBytes)
            } finally { aad.fill(0) }
        } finally {
            u.fill(0)
            derived.fill(0)
            passwordBytes.fill(0)
            blockInput.fill(0)
            salt.fill(0)
            iv.fill(0)
            cipherBytes.fill(0)
        }
    }

    private fun readBounded(uri: Uri): ByteArray {
        if (!NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)) {
            NativeSecurityLedger.recordIncident(
                this,
                com.anwar.anwarx.AnwarShadowLedger.Event.URI_POLICY_REJECTED,
                com.anwar.anwarx.AnwarShadowLedger.Component.INPUT_SHIELD,
                com.anwar.anwarx.AnwarShadowLedger.Outcome.REJECTED
            )
            throw IllegalArgumentException(
                "لا نقبل إلا معرّفات مستندات content:// الممنوحة من منتقي الملفات."
            )
        }
        val output = ByteArrayOutputStream()
        contentResolver.openInputStream(uri)?.use { input ->
            val buffer = ByteArray(8192)
            var total = 0
            try {
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    if (count == 0) {
                        val single = input.read()
                        if (single < 0) break
                        if (total >= MAX_DOCUMENT_BYTES) {
                            NativeSecurityLedger.recordIncident(
                                this,
                                com.anwar.anwarx.AnwarShadowLedger.Event.DOCUMENT_IMPORT_REJECTED,
                                com.anwar.anwarx.AnwarShadowLedger.Component.INPUT_SHIELD,
                                com.anwar.anwarx.AnwarShadowLedger.Outcome.REJECTED
                            )
                            throw IllegalArgumentException("حجم الملف يتجاوز 12 ميغابايت.")
                        }
                        output.write(single)
                        total++
                        continue
                    }
                    total += count
                    if (total > MAX_DOCUMENT_BYTES) {
                        NativeSecurityLedger.recordIncident(
                            this,
                            com.anwar.anwarx.AnwarShadowLedger.Event.DOCUMENT_IMPORT_REJECTED,
                            com.anwar.anwarx.AnwarShadowLedger.Component.INPUT_SHIELD,
                            com.anwar.anwarx.AnwarShadowLedger.Outcome.REJECTED
                        )
                        throw IllegalArgumentException("حجم الملف يتجاوز 12 ميغابايت.")
                    }
                    output.write(buffer, 0, count)
                }
            } finally {
                buffer.fill(0)
            }
        } ?: throw IllegalStateException("تعذّر فتح الملف المحدد.")
        val result = output.toByteArray()
        require(result.isNotEmpty()) { "الملف فارغ." }
        return result
    }

    private fun resolveDisplayName(uri: Uri): String {
        try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val column = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (column >= 0) cursor.getString(column)?.takeIf { it.isNotBlank() }?.let { return it }
                }
            }
        } catch (_: Exception) { }
        return uri.lastPathSegment ?: "AnouarX.anouarx"
    }

    private fun validId(value: String?): String? {
        if (value == null || !value.matches(Regex(
            "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}",
            RegexOption.IGNORE_CASE
        ))) return null
        return value
    }

    private fun normalize(value: String): String = value.lowercase(Locale.ROOT)
        .replace(Regex("[\\u064B-\\u065F\\u0670\\u0640]"), "")
        .replace(Regex("[أإآٱ]"), "ا")
        .replace('ى', 'ي')
        .replace(Regex("\\s+"), " ").trim()

    private fun validDate(value: String): Boolean = try {
        val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        parser.isLenient = false
        parser.timeZone = TimeZone.getTimeZone("UTC")
        parser.parse(value) != null
    } catch (_: Exception) {
        try { SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).parse(value) != null }
        catch (_: Exception) { false }
    }

    private fun formatBytes(bytes: Long): String = when {
        bytes >= 1024L * 1024L -> String.format(Locale.US, "%.1f MB", bytes / (1024f * 1024f))
        bytes >= 1024L -> String.format(Locale.US, "%.0f KB", bytes / 1024f)
        else -> bytes.toString() + " B"
    }

    private fun text(value: String, size: Float, color: Int, bold: Boolean = false) =
        TextView(this).apply {
            text = value
            textSize = size
            setTextColor(color)
            gravity = Gravity.END
            textAlignment = View.TEXT_ALIGNMENT_VIEW_END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            if (bold) typeface = Typeface.create("sans-serif", Typeface.BOLD)
        }

    private fun headerAction(value: String, action: () -> Unit) =
        TextView(this).apply {
            text = value
            textSize = 11f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            minWidth = dp(48)
            setPadding(dp(7), 0, dp(7), 0)
            background = rounded(AnwarAndroidPalette.Primary, null, 9)
            isClickable = true
            isFocusable = true
            setOnClickListener { action() }
        }

    private fun action(value: String, backgroundColor: Int, action: () -> Unit) =
        TextView(this).apply {
            text = value
            textSize = 10f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setPadding(dp(3), dp(8), dp(3), dp(8))
            background = rounded(backgroundColor, null, 8)
            isClickable = true
            isFocusable = true
            setOnClickListener { action() }
        }

    private fun card() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        setPadding(dp(13), dp(12), dp(13), dp(12))
        background = rounded(AnwarAndroidPalette.Surface, AnwarAndroidPalette.Outline, 13)
        elevation = dp(1).toFloat()
    }

    private fun rounded(fill: Int, stroke: Int?, radius: Int) =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radius).toFloat()
            setColor(fill)
            if (stroke != null) setStroke(dp(1), stroke)
        }

    private fun topMargin(value: Int) = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = dp(value) }

    private fun weight() = LinearLayout.LayoutParams(0, dp(38), 1f).apply {
        marginStart = dp(2)
        marginEnd = dp(2)
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    override fun onDestroy() {
        sensitiveLock?.stop()
        activePasswordInput?.text?.clear()
        activePasswordDialog?.dismiss()
        activePasswordDialog = null
        activePasswordInput = null
        exportBytes?.fill(0)
        exportBytes = null
        pendingExternalResultData = null
        pendingExternalRequestCode = null
        readerText?.text = ""
        readerScroller?.removeAllViews()
        readerText = null
        readerScroller = null
        items.clear()
        openedId = null
        openedArchiveId = null
        openedTitle = ""
        openedText = ""
        openedDisplay = android.text.SpannableString("")
        worker.shutdown()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_OPEN_LIBRARY_ITEM_ID = "com.anwar.anwarx.extra.OPEN_LIBRARY_ITEM_ID"
        private const val REQUEST_DEVICE_CREDENTIAL = 4100
        private const val REQUEST_DEVICE_SETTINGS = 4103
        private const val REQUEST_OPEN_ONCE = 4201
        private const val REQUEST_IMPORT = 4202
        private const val REQUEST_EXPORT = 4203
        private const val MAX_DOCUMENT_BYTES = 12 * 1024 * 1024
        private const val MAX_TEXT_CHARS = 450_000
        private const val MAX_RICH_HTML = 1_000_000
        private const val KDF_ITERATIONS = 600_000
        private const val PRINT_CHARS_PER_PAGE = 2400
    }
}
