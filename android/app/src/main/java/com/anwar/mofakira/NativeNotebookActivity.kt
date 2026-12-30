package com.anwar.mofakira

import android.app.AlertDialog
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.speech.tts.TextToSpeech
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Build
import android.text.Html
import android.text.InputFilter
import android.text.InputType
import android.text.Editable
import android.text.TextWatcher
import android.text.Selection
import android.text.Spanned
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.style.StyleSpan
import android.text.style.UnderlineSpan
import android.text.style.ForegroundColorSpan
import android.text.style.BackgroundColorSpan
import android.text.style.AlignmentSpan
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.PopupMenu
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.fragment.app.FragmentActivity
import kotlinx.coroutines.launch
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.ViewModelProvider
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.nio.CharBuffer
import java.nio.charset.CodingErrorAction
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.security.SecureRandom
import java.text.DateFormat
import java.util.Date
import java.util.Calendar
import java.util.Locale
import java.util.UUID
import java.text.SimpleDateFormat
import java.util.TimeZone
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * First native notebook milestone: private plain-text poems, texts and ideas.
 *
 * The previous encrypted Web/PWA vault is deliberately not accessed or changed.
 * Native records use an independent Android Keystore key and a verified,
 * encrypted backup-before-replace write sequence.
 */
class NativeNotebookActivity : FragmentActivity() {
    private val notebookCodec by lazy {
        NativeNotebookCodec(htmlToPlainText = { html -> Html.fromHtml(html).toString() })
    }
    private val notebookRepository by lazy {
        AndroidNativeNotebookRepository(application, notebookCodec)
    }
    private val notebookViewModel by lazy {
        ViewModelProvider(
            this,
            NativeNotebookViewModel.Factory(notebookRepository)
        )[NativeNotebookViewModel::class.java]
    }
    private val inAppKeyboard by lazy { AnwarInAppKeyboard(this) }
    private val navy = AnwarAndroidPalette.PrimaryDark
    private val green = AnwarAndroidPalette.Secondary
    private val gold = AnwarAndroidPalette.Tertiary
    private val cream = AnwarAndroidPalette.Background
    private val ink = AnwarAndroidPalette.OnSurface
    private val muted = AnwarAndroidPalette.Muted
    private val border = AnwarAndroidPalette.Outline
    private val fontChoices = listOf("serif" to "نسخي", "sans-serif" to "حديث")
    private val textColorChoices = listOf(
        "ink" to "فحمي",
        "black" to "أسود",
        "navy" to "كحلي",
        "green" to "أخضر",
        "brown" to "بني",
        "wine" to "عنابي"
    )
    private val paperChoices = listOf(
        "plain" to "بيضاء",
        "ruled" to "مخططة",
        "poetry" to "الشعر العمودي",
        "framed" to "مؤطرة",
        "cream" to "كريمي",
        "parchment" to "رق",
        "mint" to "أخضر",
        "blue" to "أزرق",
        "rose" to "وردي"
    )

    private val notes = mutableListOf<NativeNotebookNote>()
    private var storageAvailable = true
    private var storageMessage = ""
    private var renderLimit = PAGE_SIZE
    private var pendingExportJson: String? = null
    private var pendingImportJson: String? = null
    private var pendingBookPdf: ByteArray? = null
    private var pendingBookEpub: ByteArray? = null
    private var pendingAnouarXArchiveBytes: ByteArray? = null
    private var pendingEvacuationNotebookSnapshot: String? = null
    private var pendingEvacuationWritingSnapshot: String? = null
    private var pendingEvacuationVerified: VerifiedNativeArchive? = null

    private lateinit var rootContent: LinearLayout
    private lateinit var noteContainer: LinearLayout
    private lateinit var addButton: View
    private lateinit var moreButton: TextView
    private lateinit var storageNotice: TextView
    private lateinit var importButton: TextView
    private lateinit var exportButton: TextView
    private var notebookOpened = false
    private var authenticated = false
    private var notebookAuthenticationSetupInProgress = false
    private var notebookLoadInProgress = false
    private var notebookWriteInProgress = false
    private var openWritingAfterAuth = false
    private var createNewNoteAfterAuth = false
    private var openAdvancedCardWriterAfterAuth = false
    private var openToolCenterAfterAuth = false
    private var openQrGeneratorAfterAuth = false
    private var archiveOnly = false
    private var unlockToHome = false
    private var startSafeEvacuationAfterAuth = false
    private var sensitiveLock: NativeSensitiveLock? = null
    private var externalActivityPending = false
    private var saveActiveEditorOnPause: (() -> Unit)? = null
    private var authenticationRequiredOnResume = false
    private var editorProsodyRuntime: NativeProsodyRuntime? = null
    private var pendingNotebookToolReturn: ((Int, Intent?) -> Unit)? = null
    private lateinit var searchField: EditText
    private var searchQuery: String = ""
    private var openSearchAfterAuth = false
    private var openEncryptedBackupMenuAfterAuth = false
    private var openBookExportOptionsAfterAuth = false
    private var openDeviceTransferAfterAuth = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        openWritingAfterAuth = intent.getBooleanExtra(EXTRA_OPEN_WRITING_AFTER_AUTH, false)
        createNewNoteAfterAuth = intent.getBooleanExtra(EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, false)
        openAdvancedCardWriterAfterAuth = intent.getBooleanExtra(
            EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH,
            false
        )
        openToolCenterAfterAuth = intent.getBooleanExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, false)
        openQrGeneratorAfterAuth = intent.getBooleanExtra(EXTRA_OPEN_QR_GENERATOR_AFTER_AUTH, false)
        archiveOnly = intent.getBooleanExtra(EXTRA_ARCHIVE_ONLY, false)
        unlockToHome = intent.getBooleanExtra(EXTRA_UNLOCK_TO_HOME, false)
        startSafeEvacuationAfterAuth = intent.getBooleanExtra(EXTRA_START_SAFE_EVACUATION, false)
        openSearchAfterAuth = intent.getBooleanExtra(EXTRA_OPEN_SEARCH_AFTER_AUTH, false)
        openEncryptedBackupMenuAfterAuth = intent.getBooleanExtra(EXTRA_OPEN_ENCRYPTED_BACKUP_MENU, false)
        openBookExportOptionsAfterAuth = intent.getBooleanExtra(EXTRA_OPEN_BOOK_EXPORT_OPTIONS, false)
        openDeviceTransferAfterAuth = intent.getBooleanExtra(EXTRA_OPEN_DEVICE_TRANSFER_AFTER_AUTH, false)
        window.statusBarColor = navy
        window.navigationBarColor = navy
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContentView(TextView(this).apply {
            text = "مفكرة أنوار\nجارٍ التحقق من قفل الجهاز…"
            textSize = 16f
            setTextColor(navy)
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
        })
        authenticateBeforeOpening()
    }

    private fun authenticateBeforeOpening() {
        val keyguard = getSystemService(KEYGUARD_SERVICE) as android.app.KeyguardManager
        if (!keyguard.isDeviceSecure) {
            AlertDialog.Builder(this)
                .setTitle("فعّل قفل شاشة الجهاز أولاً")
                .setMessage("تحتاج مفكرة أنوار إلى رمز PIN أو نمط أو كلمة مرور للجهاز، حتى تتمكن من طلب التحقق قبل عرض أعمالك.")
                .setPositiveButton("إعداد قفل الجهاز") { _, _ ->
                    runCatching { startActivity(Intent(android.provider.Settings.ACTION_SECURITY_SETTINGS)) }
                    finish()
                }
                .setNegativeButton("إغلاق") { _, _ -> finish() }
                .setOnCancelListener { finish() }
                .show()
            return
        }
        if (notebookAuthenticationSetupInProgress) return
        notebookAuthenticationSetupInProgress = true
        lifecycleScope.launch {
            try {
                notebookViewModel.ensureAuthBoundKeystoreKey()
            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                val message = error.message
                    ?: "تعذّر تجهيز مفتاح الحماية المرتبط بقفل الجهاز. لم نعرض الملاحظات."
                if (!isFinishing && !isDestroyed) {
                    Toast.makeText(this@NativeNotebookActivity, message, Toast.LENGTH_LONG).show()
                    finish()
                }
                return@launch
            } finally {
                notebookAuthenticationSetupInProgress = false
            }
            if (!isFinishing && !isDestroyed) showDeviceAuthenticationPrompt(keyguard)
        }
    }

    private fun showDeviceAuthenticationPrompt(keyguard: android.app.KeyguardManager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val authenticators = androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG or
                androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
            // Let Android choose an enrolled strong biometric or the device
            // credential (pattern, PIN, or password). Some OEM builds report
            // canAuthenticate() inconsistently, so it must not block the system
            // prompt when a secure screen lock is already configured.
            val prompt = androidx.biometric.BiometricPrompt(
                this,
                androidx.core.content.ContextCompat.getMainExecutor(this),
                object : androidx.biometric.BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: androidx.biometric.BiometricPrompt.AuthenticationResult) {
                        super.onAuthenticationSucceeded(result)
                        openAfterDeviceAuthentication()
                    }

                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        super.onAuthenticationError(errorCode, errString)
                        Toast.makeText(this@NativeNotebookActivity, "لم يكتمل التحقق: $errString", Toast.LENGTH_LONG).show()
                        if (!notebookOpened) finish()
                    }
                }
            )
            val promptInfo = androidx.biometric.BiometricPrompt.PromptInfo.Builder()
                .setTitle("فتح مفكرة أنوار")
                .setSubtitle("تحقق ببصمة الإصبع أو استخدم نمط/رمز قفل الجهاز")
                .setAllowedAuthenticators(authenticators)
                .build()
            prompt.authenticate(promptInfo)
            return
        }

        // Older Android versions use the system credential confirmation screen.
        val credentialIntent = keyguard.createConfirmDeviceCredentialIntent(
            "فتح مفكرة أنوار",
            "أدخل النمط أو رمز PIN أو كلمة مرور قفل الجهاز للمتابعة"
        )
        if (credentialIntent == null) {
            Toast.makeText(this, "تعذّر استدعاء شاشة تحقق الجهاز. لم نعرض الملاحظات.", Toast.LENGTH_LONG).show()
            finish()
            return
        }
        externalActivityPending = true
        startActivityForResult(credentialIntent, REQUEST_DEVICE_UNLOCK)
    }

    private fun openAfterDeviceAuthentication() {
        if (notebookOpened || isFinishing || isDestroyed) return
        notebookOpened = true
        authenticated = true
        if (unlockToHome) {
            startActivity(
                Intent(this, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
            )
            finish()
            return
        }
        if (openQrGeneratorAfterAuth) {
            startActivity(Intent(this, NativeQrGeneratorActivity::class.java))
            finish()
            return
        }
        if (openWritingAfterAuth) {
            startActivity(
                Intent(this, NativeWritingActivity::class.java)
                    .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openToolCenterAfterAuth)
            )
            finish()
            return
        }
        if (notebookLoadInProgress) return
        notebookLoadInProgress = true
        setContentView(TextView(this).apply {
            text = "مفكرة أنوار\nجارٍ استعادة سجل الأعمال المشفر…"
            textSize = 16f
            setTextColor(navy)
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
        })
        lifecycleScope.launch {
            try {
                val loaded = notebookViewModel.load()
                notes.clear()
                notes.addAll(loaded.notes)
                storageAvailable = loaded.writable
                loaded.message?.let { storageMessage = it }
            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                storageAvailable = false
                storageMessage = "تعذّر التحقق من سجل الكتابة المشفر. أوقفنا التعديل حمايةً لبياناتك، ولم نحذف السجل."
            } finally {
                notebookLoadInProgress = false
            }
            if (!isFinishing && !isDestroyed) renderAuthenticatedNotebook()
        }
    }

    private fun renderAuthenticatedNotebook() {
        val screen = buildScreen()
        setContentView(screen)
        applySavedAppearance(screen)
        renderNotes()
        startSensitiveLock()
        if (openSearchAfterAuth) {
            openSearchAfterAuth = false
            searchField.requestFocus()
            searchField.post {
                searchField.setSelection(searchField.text?.length ?: 0)
                inAppKeyboard.showFor(searchField)
            }
        }
        if (openEncryptedBackupMenuAfterAuth) {
            openEncryptedBackupMenuAfterAuth = false
            rootContent.post { showEncryptedBackupMenu() }
        }
        if (openBookExportOptionsAfterAuth) {
            openBookExportOptionsAfterAuth = false
            rootContent.post { showNativeBookExportOptions() }
        }
        if (openDeviceTransferAfterAuth) {
            openDeviceTransferAfterAuth = false
            rootContent.post { shareEncryptedBackupToDevice() }
        }
        if (openAdvancedCardWriterAfterAuth) {
            openAdvancedCardWriterAfterAuth = false
            rootContent.post { showEditor(null, openAdvancedWriter = true) }
        }
        if (createNewNoteAfterAuth) {
            createNewNoteAfterAuth = false
            rootContent.post { showEditor(null) }
        }
        if (startSafeEvacuationAfterAuth) {
            startSafeEvacuationAfterAuth = false
            rootContent.post { beginSafeEvacuation() }
        }
    }

    override fun onStop() {
        super.onStop()
        if (authenticated && !externalActivityPending && !isChangingConfigurations && !isFinishing) {
            authenticated = false
            notebookOpened = false
            authenticationRequiredOnResume = true
            notes.clear()
            searchQuery = ""
            if (::searchField.isInitialized) searchField.text?.clear()
            pendingExportJson = null
            pendingImportJson = null
            setContentView(TextView(this).apply {
                text = "مفكرة أنوار\nالمساحة الخاصة مقفلة. تحقق للمتابعة."
                textSize = 16f
                setTextColor(navy)
                gravity = Gravity.CENTER
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setBackgroundColor(AnwarAndroidPalette.Background)
            })
        }
    }

    /**
     * Immediately clears the in-memory notebook view and asks Android to
     * authenticate again. The existing encrypted records are not rewritten.
     * If the user cancels authentication, the activity remains closed.
     */
    private fun lockNotebookAndAuthenticate() {
        if (isFinishing || isDestroyed || !notebookOpened || !authenticated) return
        authenticated = false
        notebookOpened = false
        authenticationRequiredOnResume = false
        externalActivityPending = false
        notes.clear()
        searchQuery = ""
        if (::searchField.isInitialized) searchField.text?.clear()
        pendingExportJson = null
        pendingImportJson = null
        setContentView(TextView(this).apply {
            text = "مفكرة أنوار\nالمفكرة مقفلة. تحقق بالنمط أو رمز الجهاز للمتابعة."
            textSize = 16f
            setTextColor(navy)
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
        })
        authenticateBeforeOpening()
    }

    private fun buildScreen(): View {
        val shell = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.WHITE)
        }

        // The saved-work screen is intentionally card-first and paper-white.
        val scroll = ScrollView(this).apply {
            setBackgroundColor(Color.WHITE)
            isFillViewport = true
            clipToPadding = false
        }
        rootContent = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(16), dp(14), dp(16), dp(18))
            setBackgroundColor(Color.WHITE)
        }
        scroll.addView(rootContent)

        val pageHeading = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        pageHeading.addView(text("مفكرة أنوار", 21f, navy, true))
        pageHeading.addView(text("مساحة منظمة لكتاباتك وأفكارك", 11f, muted, top = 3))
        rootContent.addView(pageHeading, marginBottom(13))

        storageNotice = text("", 11f, AnwarAndroidPalette.Error, true)
        storageNotice.setPadding(dp(12), dp(10), dp(12), dp(10))
        storageNotice.background = rounded(intArrayOf(AnwarAndroidPalette.ErrorContainer, AnwarAndroidPalette.ErrorContainer), 11, AnwarAndroidPalette.Error)
        storageNotice.visibility = View.GONE
        rootContent.addView(storageNotice, marginBottom(9))

        searchField = AnwarSystemEditText(this).apply {
            hint = "ابحث في العناوين والمحتوى والوسوم والروابط…"
            textSize = 14f
            setTextColor(AnwarAndroidPalette.OnSurface)
            setHintTextColor(AnwarAndroidPalette.Muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            setSingleLine(true)
            setPadding(dp(13), dp(8), dp(13), dp(8))
            background = rounded(
                intArrayOf(Color.WHITE, Color.WHITE),
                12,
                AnwarAndroidPalette.Outline
            )
            contentDescription = "بحث محلي داخل الأعمال المشفرة"
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                    searchQuery = s?.toString().orEmpty()
                    renderNotes()
                }
                override fun afterTextChanged(s: Editable?) = Unit
            })
        }
        inAppKeyboard.attachCompactManually(searchField)
        searchField.setOnClickListener { inAppKeyboard.toggleFor(searchField) }
        rootContent.addView(searchField, marginBottom(9))

        // These actions are opened from «أرشيف أنوار», not shown as extra buttons
        // in the compact writing screen.
        exportButton = actionButton("تصدير نسخة مشفرة", Color.WHITE, navy) { exportPortableBackup() }
        importButton = actionButton("استيراد نسخة", Color.WHITE, navy) { selectBackupFile() }

        noteContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        rootContent.addView(noteContainer)

        moreButton = actionButton("عرض المزيد", Color.WHITE, navy) {
            renderLimit += PAGE_SIZE
            renderNotes(keepPage = true)
        }
        moreButton.visibility = View.GONE
        rootContent.addView(moreButton, marginTop(10))

        shell.addView(scroll, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        addButton = FrameLayout(this).apply {
            background = rounded(intArrayOf(gold, gold), 50)
            foreground = android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(Color.argb(58, 255, 255, 255)),
                null,
                rounded(intArrayOf(Color.WHITE, Color.WHITE), 50)
            )
            elevation = dp(3).toFloat()
            isClickable = true
            isFocusable = true
            contentDescription = "إنشاء عمل جديد؛ اضغط مطولاً لإدارة الأرشيف والنسخ"
            addView(
                NativeNotebookToolbarGlyphView(this@NativeNotebookActivity, "plus", Color.WHITE),
                FrameLayout.LayoutParams(dp(26), dp(26), Gravity.CENTER)
            )
            setOnClickListener { showEditor(null) }
            setOnLongClickListener {
                showArchiveMenu()
                true
            }
        }
        if (archiveOnly) addButton.visibility = View.GONE
        shell.addView(addButton, LinearLayout.LayoutParams(
            dp(58), dp(58)
        ).apply {
            gravity = Gravity.START
            marginStart = dp(14)
            marginEnd = dp(14)
            topMargin = dp(7)
            bottomMargin = dp(12)
        })
        return shell
    }

    private fun toolbarIconButton(glyph: String, label: String, onClick: () -> Unit): FrameLayout =
        FrameLayout(this).apply {
            background = rounded(
                intArrayOf(AnwarAndroidPalette.Primary, AnwarAndroidPalette.Primary),
                18,
                Color.rgb(108, 143, 148)
            )
            foreground = android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(android.graphics.Color.argb(44, 255, 255, 255)),
                null,
                rounded(intArrayOf(Color.WHITE, Color.WHITE), 18)
            )
            contentDescription = label
            isClickable = true
            isFocusable = true
            addView(
                NativeNotebookToolbarGlyphView(this@NativeNotebookActivity, glyph, Color.WHITE),
                FrameLayout.LayoutParams(dp(19), dp(19), Gravity.CENTER)
            )
            setOnClickListener { onClick() }
        }

    private fun startSensitiveLock() {
        if (!authenticated || !notebookOpened) return
        if (sensitiveLock == null) {
            sensitiveLock = NativeSensitiveLock(this) { lockNotebookAndAuthenticate() }
        }
        sensitiveLock?.start()
    }

    override fun onResume() {
        super.onResume()
        if (authenticationRequiredOnResume) {
            authenticationRequiredOnResume = false
            authenticateBeforeOpening()
            return
        }
        startSensitiveLock()
    }

    override fun onPause() {
        sensitiveLock?.stop()
        saveActiveEditorOnPause?.invoke()
        super.onPause()
    }

    override fun onDestroy() {
        pendingBookPdf?.fill(0)
        pendingBookPdf = null
        pendingBookEpub?.fill(0)
        pendingBookEpub = null
        clearPendingAnouarXTransfer()
        sensitiveLock?.stop()
        editorProsodyRuntime?.destroy()
        editorProsodyRuntime = null
        inAppKeyboard.dispose()
        super.onDestroy()
    }

    private fun showEncryptedBackupMenu() {
        val choices = arrayOf("تصدير نسخة مشفرة", "استيراد نسخة مشفرة")
        AlertDialog.Builder(this)
            .setTitle("النسخ المشفر والاستعادة")
            .setItems(choices) { _, which ->
                when (which) {
                    0 -> exportPortableBackup()
                    1 -> selectBackupFile()
                }
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun showArchiveMenu() {
        val choices = arrayOf(
            "إنشاء كتاب PDF من الأعمال",
            "تصدير نسخة مشفرة",
            "استيراد نسخة مشفرة",
            "فتح مكتبة أنوار الأصلية",
            "الإخلاء الآمن إلى ملف AnouarX",
            "استعادة أرشيف من ملف AnouarX"
        )
        AlertDialog.Builder(this)
            .setTitle("إدارة الأعمال والنسخ")
            .setItems(choices) { _, which ->
                when (which) {
                    0 -> showNativeBookExportOptions()
                    1 -> exportPortableBackup()
                    2 -> selectBackupFile()
                    3 -> startActivity(Intent(this, NativeLibraryActivity::class.java))
                    4 -> beginSafeEvacuation()
                    5 -> selectAnouarXRestoreFile()
                }
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    /**
     * Evacuation now crosses the app boundary only as an encrypted .anouarx file.
     * The file is written through SAF and read back byte-for-byte before local
     * records can be removed. No AnouarX class or private store is loaded here.
     */
    private fun beginSafeEvacuation() {
        if (!authenticated || !notebookOpened || !storageAvailable) {
            Toast.makeText(this, "توقف الإخلاء لأن سجل المفكرة لم يُقرأ ويتحقق منه بالكامل.", Toast.LENGTH_LONG).show()
            return
        }
        askPassphrase("حماية أرشيف الإخلاء في AnouarX", confirm = true) { password ->
            val passwordBytes = encodePortablePassword(password)
            val validPassword = Character.codePointCount(password, 0, password.size) in 12..128 &&
                passwordBytes.size <= 512
            passwordBytes.fill(0)
            if (!validPassword) {
                password.fill('\u0000')
                Toast.makeText(
                    this,
                    "استخدم عبارة مرور من 12 إلى 128 محرفاً، وبحد أقصى 512 بايت، حتى يفتح AnouarX الأرشيف لاحقاً.",
                    Toast.LENGTH_LONG
                ).show()
                return@askPassphrase
            }
            val notebookSnapshot = String(encodeNotes(), StandardCharsets.UTF_8)
            val writingSnapshot = try {
                NativeWritingStore.exportSnapshot(this)
            } catch (error: Exception) {
                password.fill('\u0000')
                Toast.makeText(this, error.message ?: "تعذّر قراءة مسودة المحرر؛ لم نبدأ الإخلاء.", Toast.LENGTH_LONG).show()
                return@askPassphrase
            }
            val noteModels = notes.toList()
            val passwordForWorker = password.copyOf()
            password.fill('\u0000')
            Toast.makeText(this, "يجري إنشاء الأرشيف المشفر والتحقق من جميع الأعمال…", Toast.LENGTH_SHORT).show()
            Thread {
                var archiveBytes: ByteArray? = null
                try {
                    val outcome = runCatching {
                        archiveBytes = buildSafeAnouarXDocument(
                            passwordForWorker, notebookSnapshot, writingSnapshot, noteModels
                        )
                        val wrapper = JSONObject(String(archiveBytes!!, StandardCharsets.UTF_8))
                        val verified = decryptSafeAnouarXArchive(passwordForWorker, wrapper)
                        require(verified.notebookSnapshot == notebookSnapshot &&
                            verified.writingDraftSnapshot == writingSnapshot &&
                            verified.notes.size == noteModels.size
                        ) {
                            "لم تتطابق مراجعة محتوى الأرشيف مع الأعمال الأصلية."
                        }
                        verified
                    }
                    val archiveForUi = archiveBytes?.copyOf()
                    archiveBytes?.fill(0)
                    archiveBytes = null
                    runOnUiThread {
                        if (isFinishing || isDestroyed) {
                            archiveForUi?.fill(0)
                            return@runOnUiThread
                        }
                        outcome.onSuccess { verified ->
                            pendingAnouarXArchiveBytes?.fill(0)
                            pendingAnouarXArchiveBytes = archiveForUi
                            pendingEvacuationNotebookSnapshot = notebookSnapshot
                            pendingEvacuationWritingSnapshot = writingSnapshot
                            pendingEvacuationVerified = verified
                            if (pendingAnouarXArchiveBytes == null) {
                                clearPendingAnouarXTransfer()
                                Toast.makeText(this, "تعذّر تجهيز ملف الإخلاء؛ بقيت جميع البيانات الأصلية.", Toast.LENGTH_LONG).show()
                                return@onSuccess
                            }
                            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                                addCategory(Intent.CATEGORY_OPENABLE)
                                type = NativeDocumentMimeTypes.ANOUARX_DOCUMENT
                                putExtra(Intent.EXTRA_TITLE, "أرشيف-مفكرة-أنوار-الآمن.anouarx")
                            }
                            externalActivityPending = true
                            runCatching { startActivityForResult(intent, REQUEST_ANOUARX_EXPORT) }
                                .onFailure {
                                    externalActivityPending = false
                                    clearPendingAnouarXTransfer()
                                    Toast.makeText(this, "تعذّر فتح اختيار مكان حفظ الأرشيف؛ لم تُحذف أي بيانات.", Toast.LENGTH_LONG).show()
                                }
                        }.onFailure { error ->
                            archiveForUi?.fill(0)
                            Toast.makeText(
                                this,
                                (error.message ?: "تعذّر إنشاء أرشيف AnouarX والتحقق منه.") +
                                    " بقيت الخزنة والمسودة المحليتان دون تغيير.",
                                Toast.LENGTH_LONG
                            ).show()
                        }
                    }
                } finally {
                    archiveBytes?.fill(0)
                    passwordForWorker.fill('\u0000')
                }
            }.start()
        }
    }

    private fun selectAnouarXRestoreFile() {
        if (!authenticated || !notebookOpened || !storageAvailable) {
            Toast.makeText(this, "افتح المفكرة وتحقق من سلامة سجلها أولاً.", Toast.LENGTH_LONG).show()
            return
        }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf(
                NativeDocumentMimeTypes.ANOUARX_DOCUMENT
            ))
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        externalActivityPending = true
        runCatching { startActivityForResult(intent, REQUEST_ANOUARX_IMPORT) }
            .onFailure {
                externalActivityPending = false
                Toast.makeText(this, "تعذّر فتح اختيار ملف AnouarX.", Toast.LENGTH_LONG).show()
            }
    }

    private fun readBoundedAnouarXUri(uri: Uri, maxBytes: Int): ByteArray {
        require(maxBytes > 0 && maxBytes <= MAX_ANOUARX_ARCHIVE_FILE_BYTES)
        val input = contentResolver.openInputStream(uri)
            ?: throw IllegalStateException("تعذّرت قراءة ملف AnouarX المحدد.")
        return input.use { stream ->
            val output = ByteArrayOutputStream(minOf(maxBytes, 64 * 1024))
            val buffer = ByteArray(16 * 1024)
            var total = 0
            try {
                while (true) {
                    val count = stream.read(buffer)
                    if (count < 0) break
                    total += count
                    require(total <= maxBytes) { "حجم ملف AnouarX يتجاوز الحد الآمن." }
                    output.write(buffer, 0, count)
                }
                output.toByteArray()
            } finally {
                buffer.fill(0)
            }
        }
    }

    private fun persistAnouarXArchive(uri: Uri) {
        val bytes = pendingAnouarXArchiveBytes
        if (bytes == null) {
            clearPendingAnouarXTransfer()
            Toast.makeText(this, "انتهت بيانات الإخلاء المؤقتة؛ لم تُحذف أي بيانات.", Toast.LENGTH_LONG).show()
            return
        }
        Thread {
            val result = runCatching {
                contentResolver.openOutputStream(uri, "wt")?.use { output ->
                    output.write(bytes)
                    output.flush()
                } ?: throw IllegalStateException("تعذّر فتح ملف الأرشيف للكتابة.")
                val readBack = readBoundedAnouarXUri(uri, bytes.size)
                try {
                    require(readBack.size == bytes.size && readBack.contentEquals(bytes)) {
                        "لم تتطابق مراجعة ملف الإخلاء المحفوظ مع النسخة المشفرة المنشأة."
                    }
                } finally {
                    readBack.fill(0)
                }
                true
            }
            runOnUiThread {
                externalActivityPending = false
                if (isFinishing || isDestroyed) {
                    clearPendingAnouarXTransfer()
                    return@runOnUiThread
                }
                result.onSuccess {
                    val verified = pendingEvacuationVerified
                    val notebookSnapshot = pendingEvacuationNotebookSnapshot
                    val writingSnapshot = pendingEvacuationWritingSnapshot
                    if (verified == null || notebookSnapshot == null) {
                        clearPendingAnouarXTransfer()
                        Toast.makeText(this, "تعذّر استكمال مراجعة الأرشيف؛ بقيت النسخ المحلية.", Toast.LENGTH_LONG).show()
                        return@onSuccess
                    }
                    val message = buildString {
                        append("حُفظ ملف AnouarX المشفر وأُعيدت قراءته، وتطابقت بايتاته مع الملف المنشأ.\n\n")
                        append("سجلات المفكرة: ").append(verified.notes.size).append('\n')
                        append("مسودة المحرر: ")
                        append(if (verified.writingDraftSnapshot != null) "موجودة ومتحقق منها" else "لا توجد مسودة محفوظة")
                        append("\nإجمالي الأعمال: ").append(verified.totalWorkCount)
                        append("\n\nلن تبدأ إزالة النسخ المحلية إلا بعد موافقتك الآن.")
                    }
                    AlertDialog.Builder(this)
                        .setTitle("ملف الإخلاء جاهز وتم التحقق منه")
                        .setMessage(message)
                        .setNegativeButton("الاحتفاظ بالأصل") { _, _ ->
                            clearPendingAnouarXTransfer()
                            Toast.makeText(this, "بقيت جميع النسخ المحلية كما هي، وحُفظ ملف AnouarX المشفر.", Toast.LENGTH_LONG).show()
                        }
                        .setPositiveButton("إخلاء النسخ المحلية الآن") { _, _ ->
                            completeSafeEvacuation(notebookSnapshot, writingSnapshot)
                        }
                        .setOnCancelListener {
                            clearPendingAnouarXTransfer()
                            Toast.makeText(this, "لم تُحذف أي بيانات محلية.", Toast.LENGTH_SHORT).show()
                        }
                        .show()
                }.onFailure { error ->
                    clearPendingAnouarXTransfer()
                    Toast.makeText(
                        this,
                        (error.message ?: "تعذّر حفظ ملف AnouarX والتحقق منه.") +
                            " بقيت الخزنة والمسودة المحليتان دون تغيير.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }.apply { isDaemon = true }.start()
    }

    private fun clearPendingAnouarXTransfer() {
        pendingAnouarXArchiveBytes?.fill(0)
        pendingAnouarXArchiveBytes = null
        pendingEvacuationNotebookSnapshot = null
        pendingEvacuationWritingSnapshot = null
        pendingEvacuationVerified = null
    }

    private fun buildSafeAnouarXDocument(
        password: CharArray,
        notebookSnapshot: String,
        writingDraftSnapshot: String?,
        noteModels: List<NativeNotebookNote>
    ): ByteArray {
        val notebookBytes = notebookSnapshot.toByteArray(StandardCharsets.UTF_8)
        val writingBytes = writingDraftSnapshot?.toByteArray(StandardCharsets.UTF_8)
        try {
            require(notebookBytes.size <= NativeNotebookLimits.MAX_PLAINTEXT_BYTES) {
                "حجم سجل المفكرة يتجاوز الحد الآمن للأرشفة."
            }
            if (writingBytes != null) {
                require(writingBytes.size <= MAX_WRITING_DRAFT_ARCHIVE_BYTES) {
                    "حجم مسودة المحرر يتجاوز الحد الآمن للأرشفة."
                }
                NativeWritingStore.parseSnapshot(writingDraftSnapshot!!)
            }
            val hasWritingWork = writingDraftHasWork(writingDraftSnapshot)
            val totalWorks = noteModels.size + if (hasWritingWork) 1 else 0
            val archiveData = JSONObject()
                .put("format", NATIVE_NOTEBOOK_ARCHIVE_FORMAT)
                .put("version", NATIVE_NOTEBOOK_ARCHIVE_VERSION)
                .put("notebookSnapshot", notebookSnapshot)
                .put("notebookSha256", sha256Hex(notebookBytes))
                .put("writingDraftSnapshot", writingDraftSnapshot ?: JSONObject.NULL)
                .put("writingDraftSha256", writingBytes?.let { sha256Hex(it) } ?: JSONObject.NULL)
                .put("notebookWorkCount", noteModels.size)
                .put("writingDraftWorkCount", if (hasWritingWork) 1 else 0)
                .put("totalWorkCount", totalWorks)

            val summary = buildString {
                append("أرشيف آمن لمفكرة أنوار.\n")
                append("عدد سجلات المفكرة: ").append(noteModels.size).append("\n")
                append("مسودة المحرر: ").append(if (hasWritingWork) "مرفقة" else "غير موجودة").append("\n")
                noteModels.forEachIndexed { index, note ->
                    if (length < MAX_ANOUARX_ARCHIVE_SUMMARY_CHARS) {
                        append("\n").append(index + 1).append(". ")
                            .append(note.title.ifBlank { "عمل بلا عنوان" })
                            .append(" — ").append(note.text.take(110).replace('\n', ' '))
                    }
                }
                if (writingDraftSnapshot != null && length < MAX_ANOUARX_ARCHIVE_SUMMARY_CHARS) {
                    val draft = JSONObject(writingDraftSnapshot)
                    append("\n\nمسودة المحرر: ")
                        .append(draft.optString("title", "عمل جديد"))
                        .append(" — ")
                        .append(draft.optString("text").take(110).replace('\n', ' '))
                }
            }.take(MAX_ANOUARX_ARCHIVE_SUMMARY_CHARS)
                .ifBlank { "أرشيف آمن لمفكرة أنوار." }

            val createdAt = archiveTimestamp()
            val payload = JSONObject()
                .put("format", "anouarx-document-content")
                .put("version", 1)
                .put("title", "أرشيف مفكرة أنوار الآمن")
                .put("text", summary)
                .put("createdAt", createdAt)
                .put("nativeNotebookArchive", archiveData)
            val plaintext = payload.toString().toByteArray(StandardCharsets.UTF_8)
            try {
                require(plaintext.size <= MAX_ANOUARX_ARCHIVE_PLAINTEXT_BYTES) {
                    "تجاوز الأرشيف الحد الآمن لحجم وثيقة AnouarX؛ لم تُحذف أي بيانات."
                }
                val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
                val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
                val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
                val aad = portableAad(PORTABLE_FORMAT, saltText)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(
                    Cipher.ENCRYPT_MODE,
                    derivePortableKey(password, salt),
                    GCMParameterSpec(128, iv)
                )
                cipher.updateAAD(aad)
                val ciphertext = cipher.doFinal(plaintext)
                try {
                    val envelope = JSONObject()
                        .put("format", PORTABLE_FORMAT)
                        .put("version", PORTABLE_VERSION)
                        .put("kdf", PORTABLE_KDF)
                        .put("iterations", PORTABLE_ITERATIONS)
                        .put("cipher", PORTABLE_CIPHER)
                        .put("salt", saltText)
                        .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                        .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
                    val wrapper = JSONObject()
                        .put("format", "anouarx-document")
                        .put("version", 1)
                        .put("id", UUID.randomUUID().toString())
                        .put("title", "أرشيف مفكرة أنوار الآمن")
                        .put("kind", "document")
                        .put("createdAt", createdAt)
                        .put("updatedAt", createdAt)
                        .put("envelope", envelope)
                    val documentBytes = wrapper.toString().toByteArray(StandardCharsets.UTF_8)
                    require(documentBytes.size <= MAX_ANOUARX_ARCHIVE_FILE_BYTES) {
                        "حجم الأرشيف المشفر أكبر من الحد المعتمد في مكتبة AnouarX."
                    }
                    return documentBytes
                } finally {
                    ciphertext.fill(0)
                    salt.fill(0)
                    iv.fill(0)
                    aad.fill(0)
                }
            } finally {
                plaintext.fill(0)
            }
        } finally {
            notebookBytes.fill(0)
            writingBytes?.fill(0)
        }
    }

    private fun decryptSafeAnouarXArchive(
        password: CharArray,
        wrapper: JSONObject
    ): VerifiedNativeArchive {
        require(wrapper.optString("format") == "anouarx-document" &&
            wrapper.optInt("version", -1) == 1 &&
            wrapper.optString("id").matches(Regex("[a-fA-F0-9-]{16,64}")) &&
            wrapper.optString("title").isNotBlank()
        ) { "صيغة وثيقة أرشيف AnouarX غير صالحة." }
        val envelope = wrapper.optJSONObject("envelope")
            ?: throw IllegalArgumentException("غلاف تشفير أرشيف AnouarX مفقود.")
        require(envelope.optString("format") == PORTABLE_FORMAT &&
            envelope.optInt("version", -1) == PORTABLE_VERSION &&
            envelope.optString("kdf") == PORTABLE_KDF &&
            envelope.optString("cipher") == PORTABLE_CIPHER &&
            envelope.optInt("iterations", -1) == PORTABLE_ITERATIONS
        ) { "إعدادات تشفير أرشيف AnouarX غير مدعومة." }
        val saltText = envelope.optString("salt")
        val salt = Base64.decode(saltText, Base64.DEFAULT)
        val iv = Base64.decode(envelope.optString("iv"), Base64.DEFAULT)
        val ciphertext = Base64.decode(envelope.optString("ciphertext"), Base64.DEFAULT)
        var aad: ByteArray? = null
        val plaintext = try {
            require(salt.size == 16 && iv.size == 12 &&
                ciphertext.size in 16..(MAX_ANOUARX_ARCHIVE_PLAINTEXT_BYTES + 16)
            ) { "بنية أرشيف AnouarX غير مكتملة أو تجاوزت الحد الآمن." }
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                derivePortableKey(password, salt),
                GCMParameterSpec(128, iv)
            )
            aad = portableAad(PORTABLE_FORMAT, saltText)
            cipher.updateAAD(aad)
            cipher.doFinal(ciphertext)
        } finally {
            salt.fill(0)
            iv.fill(0)
            ciphertext.fill(0)
            aad?.fill(0)
        }
        try {
            require(plaintext.size <= MAX_ANOUARX_ARCHIVE_PLAINTEXT_BYTES) {
                "محتوى أرشيف AnouarX يتجاوز الحد الآمن."
            }
            val payload = JSONObject(String(plaintext, StandardCharsets.UTF_8))
            require(payload.optString("format") == "anouarx-document-content" &&
                payload.optInt("version", -1) == 1
            ) { "محتوى وثيقة AnouarX غير مدعوم." }
            val archive = payload.optJSONObject("nativeNotebookArchive")
                ?: throw IllegalArgumentException("لا تحتوي الوثيقة على أرشيف مفكرة أنوار الأصلي.")
            require(archive.optString("format") == NATIVE_NOTEBOOK_ARCHIVE_FORMAT &&
                archive.optInt("version", -1) == NATIVE_NOTEBOOK_ARCHIVE_VERSION
            ) { "إصدار أرشيف المفكرة غير مدعوم." }

            val notebookSnapshot = archive.getString("notebookSnapshot")
            val notebookBytes = notebookSnapshot.toByteArray(StandardCharsets.UTF_8)
            val parsedNotes = try {
                require(notebookBytes.size <= NativeNotebookLimits.MAX_PLAINTEXT_BYTES &&
                    sha256Hex(notebookBytes) == archive.optString("notebookSha256")
                ) { "لم تتطابق بصمة سجل المفكرة داخل الأرشيف." }
                parseNotes(notebookBytes)
            } finally {
                notebookBytes.fill(0)
            }
            require(parsedNotes.size == archive.optInt("notebookWorkCount", -1)) {
                "عدد سجلات المفكرة لا يطابق بيانات الأرشيف."
            }

            val rawDraft = archive.opt("writingDraftSnapshot")
            val writingDraftSnapshot = if (rawDraft == null || rawDraft === JSONObject.NULL) null
                else rawDraft as? String ?: throw IllegalArgumentException("صيغة مسودة المحرر داخل الأرشيف غير صالحة.")
            if (writingDraftSnapshot != null) {
                val draftBytes = writingDraftSnapshot.toByteArray(StandardCharsets.UTF_8)
                try {
                    require(draftBytes.size <= MAX_WRITING_DRAFT_ARCHIVE_BYTES &&
                        sha256Hex(draftBytes) == archive.optString("writingDraftSha256")
                    ) { "لم تتطابق بصمة مسودة المحرر داخل الأرشيف." }
                    NativeWritingStore.parseSnapshot(writingDraftSnapshot)
                } finally {
                    draftBytes.fill(0)
                }
            }
            val writingCount = if (writingDraftHasWork(writingDraftSnapshot)) 1 else 0
            require(archive.optInt("writingDraftWorkCount", -1) == writingCount) {
                "عدد أعمال المحرر لا يطابق محتوى الأرشيف."
            }
            val totalCount = parsedNotes.size + writingCount
            require(archive.optInt("totalWorkCount", -1) == totalCount) {
                "إجمالي الأعمال داخل الأرشيف غير متطابق."
            }
            return VerifiedNativeArchive(parsedNotes, notebookSnapshot, writingDraftSnapshot, totalCount)
        } finally {
            plaintext.fill(0)
        }
    }

    private fun writingDraftHasWork(snapshot: String?): Boolean {
        if (snapshot.isNullOrBlank()) return false
        val draft = NativeWritingStore.parseSnapshot(snapshot)
        return draft.text.isNotBlank() || draft.tables.isNotEmpty()
    }

    private fun sha256Hex(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { "%02x".format(it) }

    private fun archiveTimestamp(): String =
        SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
            .apply { timeZone = TimeZone.getTimeZone("UTC") }
            .format(Date())

    private fun completeSafeEvacuation(
        expectedNotebookSnapshot: String,
        expectedWritingDraftSnapshot: String?
    ) {
        if (!authenticated || !notebookOpened || !storageAvailable) {
            clearPendingAnouarXTransfer()
            return
        }
        val currentNotebookSnapshot = String(encodeNotes(), StandardCharsets.UTF_8)
        val currentWritingSnapshot = try {
            NativeWritingStore.exportSnapshot(this)
        } catch (error: Exception) {
            clearPendingAnouarXTransfer()
            Toast.makeText(this, error.message ?: "تعذّر مراجعة مسودة المحرر قبل الإخلاء.", Toast.LENGTH_LONG).show()
            return
        }
        if (currentNotebookSnapshot != expectedNotebookSnapshot ||
            currentWritingSnapshot != expectedWritingDraftSnapshot
        ) {
            clearPendingAnouarXTransfer()
            Toast.makeText(
                this,
                "تغيّرت الأعمال بعد إعداد الأرشيف؛ أوقفنا الإخلاء وأبقينا جميع النسخ المحلية.",
                Toast.LENGTH_LONG
            ).show()
            return
        }

        lifecycleScope.launch {
            var writingDraftRemoved = false
            try {
                kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                    NativeWritingStore.removeSnapshot(this@NativeNotebookActivity, expectedWritingDraftSnapshot)
                    writingDraftRemoved = expectedWritingDraftSnapshot != null
                }
                notebookViewModel.clearLocalRecords()
            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                if (writingDraftRemoved && expectedWritingDraftSnapshot != null) {
                    runCatching {
                        kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                            NativeWritingStore.restoreSnapshot(this@NativeNotebookActivity, expectedWritingDraftSnapshot)
                        }
                    }
                }
                clearPendingAnouarXTransfer()
                Toast.makeText(
                    this@NativeNotebookActivity,
                    (error.message ?: "تعذّر إكمال إزالة النسخ المحلية.") +
                        " بقي أرشيف AnouarX سليماً، وحاولنا الإبقاء على المصدر المحلي.",
                    Toast.LENGTH_LONG
                ).show()
                return@launch
            }

            val keysRemoved = runCatching {
                notebookViewModel.deleteNotebookKeystoreKeys()
            }.getOrDefault(false)
            notes.clear()
            pendingExportJson = null
            pendingImportJson = null
            authenticated = false
            notebookOpened = false
            storageAvailable = false
            val message = if (keysRemoved) {
                "اكتمل الإخلاء الآمن: حُفظ ملف AnouarX المشفر وتحققنا من مطابقته قبل إزالة نسخ المفكرة المحلية ومفاتيحها."
            } else {
                "حُفظ ملف AnouarX وتحققنا منه، وأُزيلت السجلات المحلية. تعذّر تأكيد إزالة أحد مفاتيح Keystore اليتيمة."
            }
            Toast.makeText(this@NativeNotebookActivity, message, Toast.LENGTH_LONG).show()
            clearPendingAnouarXTransfer()
            Toast.makeText(
                this@NativeNotebookActivity,
                "الملف المشفر محفوظ في المكان الذي اخترته. افتحه يدويًا في AnouarX من مدير الملفات.",
                Toast.LENGTH_LONG
            ).show()
            finish()
        }
    }

    private fun restoreAnouarXDocument(uri: Uri) {
        Thread {
            val result = runCatching {
                val bytes = readBoundedAnouarXUri(uri, MAX_ANOUARX_ARCHIVE_FILE_BYTES)
                try {
                    JSONObject(String(bytes, StandardCharsets.UTF_8))
                } finally {
                    bytes.fill(0)
                }
            }
            runOnUiThread {
                externalActivityPending = false
                if (isFinishing || isDestroyed) return@runOnUiThread
                result.onSuccess { wrapper ->
                    askPassphrase("استعادة أرشيف مفكرة أنوار", confirm = false) { password ->
                        val passwordForWorker = password.copyOf()
                        password.fill('\u0000')
                        Thread {
                            try {
                                val restored = runCatching { decryptSafeAnouarXArchive(passwordForWorker, wrapper) }
                                runOnUiThread {
                                    if (isFinishing || isDestroyed) return@runOnUiThread
                                    restored.onSuccess { archive -> chooseImportArchiveMode(archive) }
                                        .onFailure { error ->
                                            Toast.makeText(
                                                this,
                                                error.message ?: "عبارة المرور غير صحيحة أو أرشيف AnouarX غير سليم.",
                                                Toast.LENGTH_LONG
                                            ).show()
                                        }
                                }
                            } finally {
                                passwordForWorker.fill('\u0000')
                            }
                        }.apply { isDaemon = true }.start()
                    }
                }.onFailure { error ->
                    Toast.makeText(this, error.message ?: "تعذّرت قراءة وثيقة AnouarX.", Toast.LENGTH_LONG).show()
                }
            }
        }.apply { isDaemon = true }.start()
    }

    private fun chooseImportArchiveMode(archive: VerifiedNativeArchive) {
        if (archive.notes.isEmpty() && archive.writingDraftSnapshot == null) {
            Toast.makeText(this, "الأرشيف لا يحتوي على أعمال قابلة للاستعادة.", Toast.LENGTH_LONG).show()
            return
        }
        val currentDraft = try {
            NativeWritingStore.exportSnapshot(this)
        } catch (error: Exception) {
            Toast.makeText(this, error.message ?: "تعذّرت مراجعة المسودة الحالية.", Toast.LENGTH_LONG).show()
            return
        }
        val currentDraftExists = writingDraftHasWork(currentDraft)
        val importedDraftExists = writingDraftHasWork(archive.writingDraftSnapshot)
        val choices = when {
            importedDraftExists && currentDraftExists -> arrayOf(
                "دمج سجلات المفكرة والاحتفاظ بالمسودة الحالية",
                "دمج سجلات المفكرة واستعادة مسودة الأرشيف",
                "استبدال سجلات المفكرة والمسودة الحالية بالأرشيف"
            )
            importedDraftExists -> arrayOf(
                "دمج الأعمال واستعادة مسودة الأرشيف",
                "استبدال الأعمال بالنسخة المؤرشفة"
            )
            else -> arrayOf(
                "دمج الأعمال مع الاحتفاظ بالمسودة الحالية",
                "استبدال الأعمال بالنسخة المؤرشفة"
            )
        }
        AlertDialog.Builder(this)
            .setTitle("استعادة أعمال AnouarX")
            .setMessage("تم فك التشفير والتحقق من بصمات سجل المفكرة ومسودة المحرر. اختر طريقة الاستعادة؛ لن تُستبدل مسودة موجودة في خيار الدمج.")
            .setItems(choices) { _, which ->
                val replaceNotes: Boolean
                val restoreDraft: Boolean
                when {
                    importedDraftExists && currentDraftExists -> {
                        replaceNotes = which == 2
                        restoreDraft = which == 1 || which == 2
                    }
                    importedDraftExists -> {
                        replaceNotes = which == 1
                        restoreDraft = true
                    }
                    else -> {
                        replaceNotes = which == 1
                        restoreDraft = replaceNotes
                    }
                }
                if (replaceNotes) {
                    AlertDialog.Builder(this)
                        .setTitle("تأكيد الاستبدال")
                        .setMessage("سيُستبدل سجل المفكرة، وستُستبدل مسودة المحرر أيضاً إذا اخترت استعادتها. يحتفظ الأرشيف الأصلي في AnouarX بنسخته المشفرة.")
                        .setNegativeButton("إلغاء", null)
                        .setPositiveButton("استبدال واستعادة") { _, _ ->
                            applyImportedArchive(archive, replaceNotes = true, restoreDraft = restoreDraft)
                        }
                        .show()
                } else {
                    applyImportedArchive(archive, replaceNotes = false, restoreDraft = restoreDraft)
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun applyImportedArchive(
        archive: VerifiedNativeArchive,
        replaceNotes: Boolean,
        restoreDraft: Boolean
    ) {
        if (notebookWriteInProgress) {
            Toast.makeText(this, "انتظر اكتمال الحفظ الحالي قبل استعادة أرشيف آخر.", Toast.LENGTH_SHORT).show()
            return
        }
        val previousNotes = notes.toList()
        val previousDraft = try {
            NativeWritingStore.exportSnapshot(this)
        } catch (error: Exception) {
            Toast.makeText(this, error.message ?: "تعذّرت مراجعة المسودة الحالية.", Toast.LENGTH_LONG).show()
            return
        }
        val nextNotes = if (replaceNotes) {
            archive.notes
        } else {
            val ids = notes.map { it.id }.toMutableSet()
            val additions = archive.notes.map { item ->
                val nextId = if (ids.add(item.id)) {
                    item.id
                } else {
                    NoteId.generate().also { ids.add(it) }
                }
                item.copy(id = nextId)
            }
            val idRemap = archive.notes.zip(additions).associate { (original, copied) ->
                original.id to copied.id
            }
            val remappedAdditions = additions.map { item ->
                item.copy(
                    links = item.links.mapNotNull(idRemap::get),
                    history = item.history.map { version ->
                        version.copy(links = version.links.mapNotNull(idRemap::get))
                    }
                )
            }
            notes + remappedAdditions
        }
        if (nextNotes.size > MAX_NOTES) {
            Toast.makeText(this, "سيؤدي الدمج إلى تجاوز الحد الأقصى للأعمال؛ لم نستورد شيئاً.", Toast.LENGTH_LONG).show()
            return
        }
        notes.clear()
        notes.addAll(nextNotes)
        saveEncryptedStateAsync { saved ->
            if (!saved) {
                notes.clear()
                notes.addAll(previousNotes)
                Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                return@saveEncryptedStateAsync
            }

            var draftChanged = false
            val archiveWritingDraftSnapshot = archive.writingDraftSnapshot
            try {
                if (restoreDraft) {
                    when {
                        archiveWritingDraftSnapshot != null -> {
                            NativeWritingStore.restoreSnapshot(this, archiveWritingDraftSnapshot)
                            draftChanged = true
                        }
                        replaceNotes && previousDraft != null -> {
                            NativeWritingStore.removeSnapshot(this, previousDraft)
                            draftChanged = true
                        }
                    }
                }
            } catch (error: Exception) {
                notes.clear()
                notes.addAll(previousNotes)
                saveEncryptedStateAsync {
                    if (draftChanged && previousDraft != null) {
                        runCatching { NativeWritingStore.restoreSnapshot(this, previousDraft) }
                    } else if (draftChanged && archiveWritingDraftSnapshot != null) {
                        runCatching { NativeWritingStore.removeSnapshot(this, archiveWritingDraftSnapshot) }
                    }
                    storageMessage = error.message
                        ?: "تعذّرت استعادة مسودة المحرر؛ احتفظنا بالأرشيف الأصلي."
                    Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                    renderNotes()
                }
                return@saveEncryptedStateAsync
            }

            renderNotes()
            val draftMessage = when {
                !restoreDraft && archive.writingDraftSnapshot != null -> " بقيت المسودة الحالية كما هي، ويمكن استعادة مسودة الأرشيف لاحقاً."
                restoreDraft && archive.writingDraftSnapshot != null -> " واستُعيدت مسودة المحرر."
                else -> ""
            }
            Toast.makeText(
                this,
                (if (replaceNotes) "استُعيدت الأعمال من أرشيف AnouarX." else "دُمجت أعمال AnouarX مع الأعمال الحالية.") + draftMessage,
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun showNativeBookExportOptions() {
        if (!storageAvailable) { Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show(); return }
        if (notes.isEmpty()) { Toast.makeText(this, "لا توجد أعمال محفوظة لإنشاء كتاب.", Toast.LENGTH_SHORT).show(); return }
        AlertDialog.Builder(this)
            .setTitle("صيغة الكتاب")
            .setItems(arrayOf("كتاب PDF للطباعة", "كتاب EPUB للقراءة الإلكترونية")) { _, format ->
                val labels = arrayOf("كل الأعمال المحفوظة", "القصائد فقط", "النصوص والأفكار")
                AlertDialog.Builder(this).setTitle("اختر الأعمال التي تريد جمعها")
                    .setSingleChoiceItems(labels, 0) { dialog, which ->
                        dialog.dismiss()
                        val selected = when (which) { 1 -> notes.filter { it.type == "poem" }; 2 -> notes.filter { it.type == "text" || it.type == "idea" }; else -> notes.toList() }.sortedBy { it.updatedAt }
                        if (format == 0) exportNativeBookPdf(selected) else exportNativeBookEpub(selected)
                    }.setNegativeButton("إلغاء", null).show()
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun exportNativeBookEpub(selectedNotes: List<NativeNotebookNote>) {
        if (selectedNotes.isEmpty()) { Toast.makeText(this, "لا توجد أعمال ضمن هذا الاختيار.", Toast.LENGTH_SHORT).show(); return }
        val chapters = selectedNotes.map { note ->
            val plainText = if (note.richHtml.isNotBlank()) Html.fromHtml(note.richHtml).toString() else note.text
            NativeEpubChapter(note.title, plainText, note.type)
        }
        val progress = AlertDialog.Builder(this).setMessage("جارٍ إعداد كتاب EPUB محلياً…").setCancelable(false).create()
        progress.show()
        Thread({
            val result = runCatching { NativeEpubExporter.build("مختارات من مفكرة أنوار", "أنوار أومليلي", chapters) }
            runOnUiThread {
                if (progress.isShowing) progress.dismiss()
                if (isFinishing || isDestroyed) { result.getOrNull()?.fill(0); return@runOnUiThread }
                result.onSuccess { bytes ->
                    pendingBookEpub?.fill(0); pendingBookEpub = bytes
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "application/epub+zip"; putExtra(Intent.EXTRA_TITLE, "مختارات-من-مفكرة-أنوار.epub") }
                    runCatching { externalActivityPending = true; startActivityForResult(intent, REQUEST_BOOK_EPUB_EXPORT) }
                        .onFailure { error -> externalActivityPending = false; pendingBookEpub?.fill(0); pendingBookEpub = null; Toast.makeText(this, error.message ?: "تعذّر فتح مكان حفظ EPUB.", Toast.LENGTH_LONG).show() }
                }.onFailure { error -> Toast.makeText(this, error.message ?: "تعذّر إنشاء كتاب EPUB.", Toast.LENGTH_LONG).show() }
            }
        }, "Anwar-Native-Book-EPUB").start()
    }

    private fun exportNativeBookPdf(selectedNotes: List<NativeNotebookNote>) {
        if (selectedNotes.isEmpty()) {
            Toast.makeText(this, "لا توجد أعمال ضمن هذا الاختيار.", Toast.LENGTH_SHORT).show()
            return
        }
        val snapshot = selectedNotes.toList()
        val progress = AlertDialog.Builder(this)
            .setMessage("جارٍ تجهيز كتابك محلياً…")
            .setCancelable(false)
            .create()
        progress.show()
        Thread({
            val result = runCatching {
                buildNativeBookPdf(snapshot, "مختارات من مفكرة أنوار")
            }
            runOnUiThread {
                if (progress.isShowing) progress.dismiss()
                if (isFinishing || isDestroyed) { result.getOrNull()?.fill(0); return@runOnUiThread }
                result.onSuccess { bytes ->
                    pendingBookPdf = bytes
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "application/pdf"
                        putExtra(Intent.EXTRA_TITLE, "مختارات-من-مفكرة-أنوار.pdf")
                    }
                    runCatching {
                        externalActivityPending = true
                        startActivityForResult(intent, REQUEST_BOOK_PDF_EXPORT)
                    }.onFailure { error ->
                        externalActivityPending = false
                        pendingBookPdf?.fill(0)
                        pendingBookPdf = null
                        Toast.makeText(
                            this,
                            error.message ?: "تعذّر فتح مكان حفظ الكتاب.",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }.onFailure { error ->
                    Toast.makeText(
                        this,
                        error.message ?: "تعذّر إنشاء كتاب PDF.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }, "Anwar-Native-Book-PDF").start()
    }

    private fun shareEncryptedBackupToDevice() {
        if (!authenticated || !notebookOpened || !storageAvailable) { Toast.makeText(this, "افتح الخزنة وتحقق من سلامة سجلها أولاً.", Toast.LENGTH_LONG).show(); return }
        askPassphrase("حماية النسخة المنقولة", confirm = true) { password ->
            var temporaryFile: File? = null
            try {
                val envelope = encryptPortableBackup(password)
                val directory = File(cacheDir, "updates")
                check(directory.exists() || directory.mkdirs()) { "تعذّر تجهيز مساحة النقل المحلية." }
                directory.listFiles()?.filter { it.name.startsWith("anwar-device-transfer-") }?.forEach { old ->
                    if (System.currentTimeMillis() - old.lastModified() > 24L * 60L * 60L * 1000L) old.delete()
                }
                val transferFile = File(directory, "anwar-device-transfer-" + System.currentTimeMillis() + ".json")
                temporaryFile = transferFile
                transferFile.writeText(envelope.toString(), Charsets.UTF_8)
                val contentUri = FileProvider.getUriForFile(this, packageName + ".updates", transferFile)
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = "application/json"
                    putExtra(Intent.EXTRA_STREAM, contentUri)
                    clipData = ClipData.newUri(contentResolver, "نسخة مفكرة أنوار المشفرة", contentUri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                externalActivityPending = true
                startActivityForResult(Intent.createChooser(send, "إرسال نسخة مشفرة إلى الجهاز الآخر"), REQUEST_DEVICE_TRANSFER)
            } catch (error: Exception) {
                externalActivityPending = false
                temporaryFile?.delete()
                Toast.makeText(this, error.message ?: "تعذّر تجهيز المشاركة المشفرة.", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun persistNativeBookEpub(uri: Uri) {
        val bytes = pendingBookEpub ?: return
        try {
            contentResolver.openOutputStream(uri, "w")?.use { output -> output.write(bytes); output.flush() }
                ?: throw IllegalStateException("تعذّر فتح ملف EPUB للكتابة.")
            val readBack = contentResolver.openInputStream(uri)?.use { input -> readLimited(input, MAX_BOOK_EPUB_BYTES) }
                ?: throw IllegalStateException("تعذّرت مراجعة EPUB بعد الحفظ.")
            try { NativeEpubExporter.validate(readBack); require(readBack.contentEquals(bytes)) { "لم تتطابق مراجعة ملف EPUB مع النسخة المنشأة." } }
            finally { readBack.fill(0) }
            Toast.makeText(this, "تم حفظ كتاب EPUB والتحقق من بنيته ومطابقة محتواه.", Toast.LENGTH_LONG).show()
        } catch (error: Exception) { Toast.makeText(this, error.message ?: "تعذّر حفظ كتاب EPUB.", Toast.LENGTH_LONG).show() }
        finally { bytes.fill(0); pendingBookEpub = null }
    }
    private fun buildNativeBookPdf(selectedNotes: List<NativeNotebookNote>, bookTitle: String): ByteArray {
        require(selectedNotes.isNotEmpty()) { "لا توجد أعمال لإنشاء الكتاب." }
        val totalCharacters = selectedNotes.fold(0L) { total, note ->
            total + (if (note.richHtml.isNotBlank()) note.richHtml.length else note.text.length).toLong()
        }
        require(totalCharacters <= MAX_BOOK_PDF_CHARACTERS) {
            "حجم الأعمال كبير لكتاب واحد. اختر مجموعة أصغر ثم أعد التصدير."
        }

        val pdf = PdfDocument()
        val output = ByteArrayOutputStream()
        var pageNumber = 0
        val pageWidth = BOOK_PDF_PAGE_WIDTH
        val pageHeight = BOOK_PDF_PAGE_HEIGHT
        val margin = BOOK_PDF_MARGIN
        val contentWidth = pageWidth - margin * 2
        val footerTop = pageHeight - BOOK_PDF_FOOTER_HEIGHT
        val bodyBottom = footerTop - 18

        fun layout(
            value: CharSequence,
            textPaint: TextPaint,
            alignment: Layout.Alignment = Layout.Alignment.ALIGN_NORMAL
        ): StaticLayout = StaticLayout.Builder
            .obtain(value, 0, value.length, textPaint, contentWidth)
            .setAlignment(alignment)
            .setTextDirection(TextDirectionHeuristics.RTL)
            .setLineSpacing(4f, 1.12f)
            .setIncludePad(false)
            .build()

        fun paint(
            size: Float,
            color: Int,
            bold: Boolean = false,
            typeface: Typeface = Typeface.create("sans-serif", Typeface.NORMAL)
        ): TextPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = size
            this.color = color
            this.typeface = if (bold) Typeface.create(typeface, Typeface.BOLD) else typeface
        }

        fun drawLayout(
            canvas: android.graphics.Canvas,
            value: CharSequence,
            textPaint: TextPaint,
            top: Float,
            alignment: Layout.Alignment = Layout.Alignment.ALIGN_NORMAL
        ): Int {
            val textLayout = layout(value, textPaint, alignment)
            canvas.save()
            canvas.translate(margin.toFloat(), top)
            textLayout.draw(canvas)
            canvas.restore()
            return textLayout.height
        }

        fun startPage(): PdfDocument.Page {
            pageNumber += 1
            require(pageNumber <= MAX_BOOK_PDF_PAGES) {
                "تجاوز الكتاب الحد الآمن للصفحات. قسّم الأعمال إلى كتابين."
            }
            val info = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
            val page = pdf.startPage(info)
            page.canvas.drawColor(Color.WHITE)
            drawLayout(page.canvas, "مفكرة أنوار", paint(10f, Color.rgb(151, 119, 57), true), 25f)
            page.canvas.drawLine(
                margin.toFloat(),
                48f,
                (pageWidth - margin).toFloat(),
                48f,
                Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.rgb(214, 194, 151)
                    strokeWidth = 0.8f
                }
            )
            return page
        }

        fun finishPage(page: PdfDocument.Page) {
            drawLayout(
                page.canvas,
                "مفكرة أنوار  ·  $pageNumber",
                paint(9f, Color.rgb(117, 125, 131)),
                (pageHeight - 37).toFloat(),
                Layout.Alignment.ALIGN_CENTER
            )
            pdf.finishPage(page)
        }

        try {
            val cover = startPage()
            var coverY = 270f
            coverY += drawLayout(
                cover.canvas,
                "مفكرة أنوار",
                paint(34f, Color.rgb(14, 48, 78), true),
                coverY,
                Layout.Alignment.ALIGN_CENTER
            ) + 24
            coverY += drawLayout(
                cover.canvas,
                bookTitle,
                paint(19f, Color.rgb(31, 89, 68), true),
                coverY,
                Layout.Alignment.ALIGN_CENTER
            ) + 18
            coverY += drawLayout(
                cover.canvas,
                "أنوار أومليلي  ·  المغرب",
                paint(13f, Color.rgb(111, 105, 88)),
                coverY,
                Layout.Alignment.ALIGN_CENTER
            ) + 10
            drawLayout(
                cover.canvas,
                "تاريخ التصدير: " + formatDate(System.currentTimeMillis()),
                paint(12f, Color.rgb(111, 105, 88)),
                coverY,
                Layout.Alignment.ALIGN_CENTER
            )
            finishPage(cover)

            selectedNotes.forEach { note ->
                var page = startPage()
                var y = 78f
                val titleValue = note.title.ifBlank { "بلا عنوان" }
                y += drawLayout(
                    page.canvas,
                    titleValue,
                    paint(20f, green, true, fontTypeface(note.font)),
                    y
                ) + 8
                y += drawLayout(
                    page.canvas,
                    typeName(note.type) + "  ·  " + formatDate(note.updatedAt),
                    paint(10f, muted),
                    y
                ) + 20

                val body: CharSequence = if (note.richHtml.isNotBlank()) {
                    richHtmlToText(note.richHtml)
                } else {
                    note.text
                }
                val bodyValue: CharSequence = if (body.isBlank()) "لا يوجد محتوى نصي." else body
                val bodyLayout = layout(
                    bodyValue,
                    paint(
                        note.sizeSp.coerceIn(14, 26).toFloat(),
                        note.textColor,
                        false,
                        fontTypeface(note.font)
                    )
                )
                var firstLine = 0
                while (firstLine < bodyLayout.lineCount) {
                    val available = (bodyBottom - y).toInt()
                    if (available < 34) {
                        finishPage(page)
                        page = startPage()
                        y = 78f
                        y += drawLayout(
                            page.canvas,
                            "متابعة: $titleValue",
                            paint(11f, muted, true),
                            y
                        ) + 12
                        continue
                    }

                    val firstTop = bodyLayout.getLineTop(firstLine)
                    val maxBottom = firstTop + available
                    var endLine = firstLine
                    while (
                        endLine < bodyLayout.lineCount &&
                        bodyLayout.getLineBottom(endLine) <= maxBottom
                    ) {
                        endLine += 1
                    }
                    if (endLine == firstLine) {
                        finishPage(page)
                        page = startPage()
                        y = 78f
                        continue
                    }
                    val lastBottom = bodyLayout.getLineBottom(endLine - 1)
                    val chunkHeight = lastBottom - firstTop
                    page.canvas.save()
                    page.canvas.translate(margin.toFloat(), y - firstTop.toFloat())
                    page.canvas.clipRect(
                        0f,
                        firstTop.toFloat(),
                        contentWidth.toFloat(),
                        lastBottom.toFloat()
                    )
                    bodyLayout.draw(page.canvas)
                    page.canvas.restore()
                    y += chunkHeight + 12
                    firstLine = endLine
                    if (firstLine < bodyLayout.lineCount) {
                        finishPage(page)
                        page = startPage()
                        y = 78f
                        y += drawLayout(
                            page.canvas,
                            "متابعة: $titleValue",
                            paint(11f, muted, true),
                            y
                        ) + 12
                    }
                }
                finishPage(page)
            }

            pdf.writeTo(output)
            val bytes = output.toByteArray()
            require(bytes.size <= MAX_BOOK_PDF_BYTES) {
                "حجم كتاب PDF الناتج يتجاوز الحد الآمن."
            }
            return bytes
        } finally {
            pdf.close()
            output.close()
        }
    }

    private fun persistNativeBookPdf(uri: android.net.Uri) {
        val bytes = pendingBookPdf ?: return
        var readBack: ByteArray? = null
        try {
            contentResolver.openOutputStream(uri, "w")?.use { output ->
                output.write(bytes)
                output.flush()
            } ?: throw IllegalStateException("تعذّر فتح ملف الكتاب للكتابة.")
            val verifiedBytes = contentResolver.openInputStream(uri)?.use { input ->
                readLimited(input, MAX_BOOK_PDF_BYTES)
            } ?: throw IllegalStateException("تعذّرت مراجعة كتاب PDF بعد الحفظ.")
            readBack = verifiedBytes
            require(verifiedBytes.contentEquals(bytes)) {
                "لم تتطابق مراجعة ملف الكتاب مع النسخة التي أُنشئت."
            }
            Toast.makeText(this, "تم حفظ كتاب PDF والتحقق من الملف.", Toast.LENGTH_LONG).show()
        } catch (error: Exception) {
            Toast.makeText(this, error.message ?: "تعذّر حفظ كتاب PDF.", Toast.LENGTH_LONG).show()
        } finally {
            readBack?.fill(0)
            bytes.fill(0)
            if (pendingBookPdf === bytes) pendingBookPdf = null
        }
    }

    private fun applySavedAppearance(shell: View) {
        val dark = preferences.getBoolean(AnwarUiPreferences.NIGHT_MODE, false)
        val background = if (dark) AnwarAndroidPalette.DarkBackground else AnwarAndroidPalette.Background
        shell.setBackgroundColor(background)
        rootContent.setBackgroundColor(background)
        window.statusBarColor = if (dark) AnwarAndroidPalette.DarkSurface else AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = background
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = if (dark) 0 else View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
    }

    private fun writingStreakDays(): Int {
        if (notes.isEmpty()) return 0
        fun dayStart(time: Long): Long {
            val calendar = Calendar.getInstance().apply {
                timeInMillis = time
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            return calendar.timeInMillis
        }
        val activeDays = notes.map { dayStart(it.updatedAt) }.toSet()
        val oneDay = 24L * 60L * 60L * 1000L
        var cursor = dayStart(System.currentTimeMillis())
        if (cursor !in activeDays) cursor -= oneDay
        var streak = 0
        while (cursor in activeDays && streak < 3650) {
            streak++
            cursor -= oneDay
        }
        return streak
    }

    private fun renderNotes(keepPage: Boolean = false) {
        if (!::noteContainer.isInitialized) return
        if (!keepPage) renderLimit = PAGE_SIZE
        noteContainer.removeAllViews()
        val titleById = notes.associate { it.id to it.title }
        val filtered = notes.sortedWith(
            compareByDescending<NativeNotebookNote> { it.pinned }.thenByDescending { it.updatedAt }
        ).filter { note ->
            NativeKnowledgeSearch.matches(
                query = searchQuery,
                title = note.title,
                body = note.text,
                tags = note.tags,
                linkedTitles = note.links.mapNotNull(titleById::get)
            )
        }

        if (!storageAvailable) {
            storageNotice.text = storageMessage
            storageNotice.visibility = View.VISIBLE
            addButton.isEnabled = false
            addButton.alpha = 0.45f
            importButton.isEnabled = false
            exportButton.isEnabled = false
            importButton.alpha = 0.45f
            exportButton.alpha = 0.45f
        } else {
            storageNotice.visibility = View.GONE
            addButton.isEnabled = true
            addButton.alpha = 1f
            importButton.isEnabled = true
            exportButton.isEnabled = true
            importButton.alpha = 1f
            exportButton.alpha = 1f
        }

        if (filtered.isEmpty()) {
            moreButton.visibility = View.GONE
            val empty = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(18), dp(38), dp(18), dp(12))
                minimumHeight = dp(112)
            }
            empty.addView(text(
                if (notes.isEmpty()) "لا شيء هنا بعد" else "لا توجد نتائج مطابقة",
                16f, muted
            ).apply { gravity = Gravity.CENTER })
            noteContainer.addView(empty)
            return
        }

        val visible = filtered.take(renderLimit)
        visible.forEachIndexed { index, note ->
            noteContainer.addView(noteCard(note), marginBottom(if (index == visible.lastIndex) 0 else 9))
        }
        if (filtered.size > renderLimit) {
            moreButton.text = "عرض 50 عملاً آخر · المتبقي " + (filtered.size - renderLimit)
            moreButton.visibility = View.VISIBLE
        } else {
            moreButton.visibility = View.GONE
        }
    }

    private fun noteCard(note: NativeNotebookNote): View {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = rounded(intArrayOf(Color.WHITE, Color.WHITE), 15, border)
            elevation = dp(1).toFloat()
            contentDescription = "بطاقة عمل محفوظ؛ المحتوى مخفي"
            isClickable = !archiveOnly
            isFocusable = !archiveOnly
            if (!archiveOnly) setOnClickListener { showEditor(note) }
        }

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        top.addView(
            NativeNotebookToolbarGlyphView(this, typeGlyph(note.type), gold),
            LinearLayout.LayoutParams(dp(16), dp(16)).apply { marginEnd = dp(6) }
        )
        val typeLabel = text(typeName(note.type), 10f, muted)
        top.addView(typeLabel, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        if (note.pinned) top.addView(text("مثبتة", 10f, gold, true))
        card.addView(top)

        card.addView(text(
            "عمل محفوظ",
            16f, green, true, top = 7, bottom = 5
        ))
        card.addView(text(
            "المحتوى مخفي في البطاقة",
            12f, muted
        ).apply {
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            contentDescription = "محتوى العمل مخفي"
        })
        if (note.tags.isNotEmpty()) {
            card.addView(text(note.tags.joinToString("  ") { "#$it" }, 11f, muted, top = 7))
        }
        if (note.links.isNotEmpty()) {
            card.addView(text("مرتبط بـ ${note.links.size} أعمال", 10f, green, top = 5))
        }
        card.addView(text(formatDate(note.updatedAt), 10f, muted, top = 8))

        card.setOnLongClickListener {
            if (archiveOnly) return@setOnLongClickListener false
            val menu = PopupMenu(this@NativeNotebookActivity, card)
            menu.menu.add(if (note.pinned) "إلغاء التثبيت" else "تثبيت").setOnMenuItemClickListener {
                togglePin(note)
                true
            }
            menu.menu.add("سجل الإصدارات · " + note.history.size).setOnMenuItemClickListener {
                showHistory(note)
                true
            }
            menu.menu.add("ربط بعمل آخر").setOnMenuItemClickListener {
                showRelatedNotes(note)
                true
            }
            menu.menu.add("فتح الروابط · " + note.links.size).setOnMenuItemClickListener {
                showLinkedNotes(note)
                true
            }
            menu.menu.add("حذف").setOnMenuItemClickListener {
                confirmDelete(note)
                true
            }
            menu.show()
            true
        }
        return card
    }

    private fun showEditor(
        existing: NativeNotebookNote?,
        openAdvancedWriter: Boolean = false
    ) {
        if (notebookWriteInProgress) {
            Toast.makeText(this, "انتظر اكتمال الحفظ الحالي.", Toast.LENGTH_SHORT).show()
            return
        }
        if (!storageAvailable) {
            Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
            return
        }
        if (existing == null && notes.size >= MAX_NOTES) {
            Toast.makeText(this, "بلغت المفكرة حدها الأقصى وهو " + MAX_NOTES + " عمل.", Toast.LENGTH_LONG).show()
            return
        }

        var selectedType = existing?.type ?: "poem"
        var selectedFont = existing?.font ?: "serif"
        var selectedTextSize = existing?.sizeSp ?: 20
        var selectedTextColor = existing?.textColor ?: Color.rgb(35, 48, 58)
        var selectedPaper = existing?.paper ?: "plain"

        // The title is part of the page itself, not a separate boxed form field.
        val titleInput = AnwarSystemEditText(this).apply {
            setText(existing?.title.orEmpty())
            hint = "عنوان اختياري"
            textSize = 14f
            setTextColor(ink)
            setHintTextColor(Color.argb(135, Color.red(muted), Color.green(muted), Color.blue(muted)))
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            gravity = Gravity.TOP or Gravity.START
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            filters = arrayOf(InputFilter.LengthFilter(MAX_TITLE_LENGTH))
            maxLines = 1
            setPadding(0, dp(1), 0, dp(3))
            background = null
            contentDescription = "عنوان اختياري داخل صفحة الكتابة"
        }

        val tagsInput = AnwarSystemEditText(this).apply {
            setText(existing?.tags.orEmpty().joinToString("، "))
            hint = "وسوم العمل (اختيارية، افصل بينها بفواصل)"
            textSize = 13f
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            filters = arrayOf(InputFilter.LengthFilter(600))
            setSingleLine(true)
            setPadding(0, dp(4), 0, dp(4))
            background = null
            contentDescription = "وسوم العمل للبحث والربط"
        }

        val initialContent: CharSequence = if (existing?.richHtml.isNullOrBlank()) {
            existing?.text.orEmpty()
        } else {
            richHtmlToText(existing?.richHtml.orEmpty())
        }
        val bodyInput = AnwarSystemEditText(this).apply {
            setText(initialContent)
            hint = "ابدأ الكتابة هنا…"
            textSize = selectedTextSize.toFloat()
            setTextColor(selectedTextColor)
            typeface = fontTypeface(selectedFont)
            setHintTextColor(muted)
            gravity = Gravity.TOP or Gravity.START
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or
                InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            minLines = 4
            // The editor grows with the document inside its parent ScrollView.
            // No line-count or length filter is installed on the writing body.
            setHorizontallyScrolling(false)
            setLineSpacing(dp(3).toFloat(), 1.35f)
            setPadding(0, dp(5), 0, dp(32))
            background = if (selectedPaper == "plain") null else paperBackground(selectedPaper, 12)
            contentDescription = "مساحة الكتابة الحرة"
        }
        inAppKeyboard.attachManually(titleInput, bodyInput)
        inAppKeyboard.attachCompactManually(tagsInput)
        titleInput.setOnClickListener { inAppKeyboard.toggleFor(titleInput) }
        tagsInput.setOnClickListener { inAppKeyboard.toggleFor(tagsInput) }
        bodyInput.setOnClickListener { inAppKeyboard.toggleFor(bodyInput) }

        var editorTts: TextToSpeech? = null
        var editorSavePending = false
        var autoScrollController: NativeTextAutoScrollController? = null
        var saveOrCloseEditor: (() -> Unit)? = null

        fun selectedLineRange(): Pair<Int, Int> {
            val value = bodyInput.text
            val length = value.length
            var startSelection = Selection.getSelectionStart(value).coerceIn(0, length)
            var endSelection = Selection.getSelectionEnd(value).coerceIn(0, length)
            if (startSelection > endSelection) {
                val swap = startSelection
                startSelection = endSelection
                endSelection = swap
            }
            val lineStart = value.toString().lastIndexOf('\n', (startSelection - 1).coerceAtLeast(0))
                .let { if (it < 0) 0 else it + 1 }
            val lineEndFound = value.toString().indexOf('\n', endSelection)
            val lineEnd = if (lineEndFound < 0) length else lineEndFound + 1
            return if (startSelection == endSelection) lineStart to lineEnd
                else startSelection to endSelection
        }

        fun applyInlineSpan(span: Any) {
            val editable = bodyInput.text
            val (startSelection, endSelection) = selectedLineRange()
            if (endSelection <= startSelection) {
                Toast.makeText(this, "حدد النص أولًا لتطبيق التنسيق.", Toast.LENGTH_SHORT).show()
                return
            }
            editable.setSpan(span, startSelection, endSelection, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            bodyInput.setSelection(endSelection.coerceAtMost(editable.length))
        }

        fun showMenu(anchor: View, items: List<Pair<String, () -> Unit>>) {
            val menu = PopupMenu(this, anchor)
            items.forEach { (label, action) ->
                menu.menu.add(label).setOnMenuItemClickListener {
                    action()
                    true
                }
            }
            menu.show()
        }

        fun showTypeMenu(anchor: View) {
            showMenu(anchor, listOf(
                (if (selectedType == "poem") "✓ قصيدة" else "قصيدة") to { selectedType = "poem" },
                (if (selectedType == "text") "✓ نص" else "نص") to { selectedType = "text" },
                (if (selectedType == "idea") "✓ فكرة" else "فكرة") to { selectedType = "idea" }
            ))
        }

        fun showStyleMenu(anchor: View) {
            val colorKey = textColorChoices.firstOrNull {
                textColorFor(it.first) == selectedTextColor
            }?.first ?: "ink"
            showMenu(anchor, listOf(
                ("الخط · " + fontLabel(selectedFont)) to {
                    showOptionPicker("اختر الخط", fontChoices, selectedFont) { value ->
                        selectedFont = value
                        bodyInput.typeface = fontTypeface(value)
                    }
                },
                ("حجم الكتابة · " + selectedTextSize) to {
                    val sizes = listOf(14, 16, 18, 20, 22, 24, 28, 32, 40, 56)
                        .map { it.toString() to (it.toString() + " نقطة") }
                    showOptionPicker("حجم الكتابة", sizes, selectedTextSize.toString()) { value ->
                        selectedTextSize = value.toInt()
                        bodyInput.textSize = selectedTextSize.toFloat()
                    }
                },
                ("لون النص · " + textColorLabel(colorKey)) to {
                    showOptionPicker("لون النص", textColorChoices, colorKey) { value ->
                        selectedTextColor = textColorFor(value)
                        val selectionStart = Selection.getSelectionStart(bodyInput.text)
                        val selectionEnd = Selection.getSelectionEnd(bodyInput.text)
                        if (selectionStart >= 0 && selectionEnd >= 0 && selectionStart != selectionEnd) {
                            val low = minOf(selectionStart, selectionEnd)
                            val high = maxOf(selectionStart, selectionEnd)
                            bodyInput.text.setSpan(
                                ForegroundColorSpan(selectedTextColor),
                                low, high, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                            )
                        } else {
                            bodyInput.setTextColor(selectedTextColor)
                        }
                    }
                },
                ("شكل الصفحة · " + paperLabel(selectedPaper)) to {
                    showOptionPicker("شكل صفحة الكتابة", paperChoices, selectedPaper) { value ->
                        selectedPaper = value
                        bodyInput.background = if (selectedPaper == "plain") null
                            else paperBackground(selectedPaper, 12)
                    }
                },
                "تمييز النص" to {
                    val highlights = listOf(
                        "yellow" to "أصفر هادئ",
                        "pink" to "وردي",
                        "blue" to "أزرق",
                        "green" to "أخضر"
                    )
                    val colors = mapOf(
                        "yellow" to Color.rgb(255, 242, 168),
                        "pink" to Color.rgb(255, 220, 229),
                        "blue" to Color.rgb(214, 232, 250),
                        "green" to Color.rgb(218, 239, 219)
                    )
                    showOptionPicker("تمييز النص", highlights, "yellow") { value ->
                        applyInlineSpan(BackgroundColorSpan(colors[value] ?: Color.rgb(255, 242, 168)))
                    }
                }
            ))
        }

        fun showParagraphMenu(anchor: View) {
            showMenu(anchor, listOf(
                "محاذاة إلى اليمين" to {
                    applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_NORMAL)
                },
                "توسيط الفقرة" to {
                    applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_CENTER)
                },
                "محاذاة إلى اليسار" to {
                    applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_OPPOSITE)
                },
                "ضبط جانبي الفقرة" to {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        bodyInput.justificationMode = Layout.JUSTIFICATION_MODE_INTER_WORD
                    } else {
                        applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_NORMAL)
                    }
                },
                "إدراج قائمة نقطية" to { insertListPrefix(bodyInput, "• ") },
                "إدراج قائمة مرقمة" to { insertNumberedList(bodyInput) }
            ))
        }

        fun readEditorAloud() {
            val value = bodyInput.text.toString().trim()
            if (value.isBlank()) {
                Toast.makeText(this, "اكتب النص أولًا.", Toast.LENGTH_SHORT).show()
                return
            }
            val activeTts = editorTts
            if (activeTts != null) {
                activeTts.speak(value, TextToSpeech.QUEUE_FLUSH, null, "anwar-editor-reading")
            } else {
                editorTts = TextToSpeech(this) { status ->
                    if (status == TextToSpeech.SUCCESS) {
                        val engine = editorTts
                        if (engine != null) {
                            val language = engine.setLanguage(Locale("ar"))
                            if (language == TextToSpeech.LANG_MISSING_DATA ||
                                language == TextToSpeech.LANG_NOT_SUPPORTED) {
                                Toast.makeText(this, "لا يتوفر صوت عربي للقراءة على هذا الجهاز.", Toast.LENGTH_LONG).show()
                            } else {
                                engine.setSpeechRate(0.92f)
                                engine.speak(value, TextToSpeech.QUEUE_FLUSH, null, "anwar-editor-reading")
                            }
                        }
                    } else {
                        Toast.makeText(this, "تعذّر تشغيل القراءة الصوتية.", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        fun showInsertMenu(anchor: View) {
            // PopupMenu is shown outside EditText; keep the caret/selection
            // before the menu takes focus.
            val insertionSelection = currentPoetryInsertionSelection(bodyInput)
            showMenu(anchor, listOf(
                "إدراج بيت شعري" to {
                    insertPoetryCouplet(bodyInput, insertionSelection) {
                        selectedPaper = "poetry"
                        bodyInput.background = paperBackground(selectedPaper, 12)
                    }
                },
                "قراءة النص" to { readEditorAloud() },
                "نسخ النص" to {
                    AnwarClipboardGuard.copy(this, bodyInput.text)
                    Toast.makeText(this, "تم نسخ النص.", Toast.LENGTH_SHORT).show()
                }
            ))
        }

        val notebookContent = findViewById<ViewGroup>(android.R.id.content).getChildAt(0)

        var editorBackCallback: androidx.activity.OnBackPressedCallback? = null
        fun closeEditor() {
            if (isFinishing || isDestroyed) return
            saveActiveEditorOnPause = null
            autoScrollController?.dispose()
            autoScrollController = null
            editorProsodyRuntime?.destroy()
            editorProsodyRuntime = null
            editorBackCallback?.remove()
            editorBackCallback = null
            editorTts?.stop()
            editorTts?.shutdown()
            editorTts = null
            window.statusBarColor = navy
            window.navigationBarColor = navy
            window.decorView.systemUiVisibility = 0
            setContentView(notebookContent)
            applySavedAppearance(notebookContent)
            renderNotes()
        }

        fun saveEditor(onCompleted: (Boolean) -> Unit = {}) {
            if (notebookWriteInProgress || editorSavePending) {
                Toast.makeText(this, "انتظر اكتمال الحفظ الحالي.", Toast.LENGTH_SHORT).show()
                onCompleted(false)
                return
            }
            val title = titleInput.text.toString().trim()
            val body = bodyInput.text.toString().replace("\r\n", "\n").trimEnd()
            if (body.isBlank()) {
                bodyInput.error = "اكتب المحتوى أولًا"
                bodyInput.requestFocus()
                onCompleted(false)
                return
            }
            val tags = try {
                NativeKnowledgeSearch.parseTags(tagsInput.text?.toString().orEmpty())
            } catch (error: IllegalArgumentException) {
                tagsInput.error = error.message ?: "راجع الوسوم المدخلة."
                tagsInput.requestFocus()
                onCompleted(false)
                return
            }
            val richHtml = richHtmlFromEditor(bodyInput.text)

            val previous = notes.toList()
            val changed = existing != null && (
                existing.title != title ||
                existing.type != selectedType ||
                existing.text != body ||
                existing.richHtml != richHtml ||
                existing.font != selectedFont ||
                existing.sizeSp != selectedTextSize ||
                existing.textColor != selectedTextColor ||
                existing.paper != selectedPaper ||
                existing.tags != tags
            )
            val history = existing?.history.orEmpty().toMutableList().apply {
                if (changed && existing != null) add(existing.toHistoryVersion())
            }.takeLast(MAX_HISTORY)
            val updated = NativeNotebookNote(
                id = existing?.id ?: NoteId.generate(),
                title = title,
                type = selectedType,
                text = body,
                pinned = existing?.pinned ?: false,
                updatedAt = System.currentTimeMillis(),
                font = selectedFont,
                sizeSp = selectedTextSize,
                textColor = selectedTextColor,
                paper = selectedPaper,
                history = history,
                richHtml = richHtml,
                tags = tags,
                links = existing?.links.orEmpty()
            )
            if (existing == null) {
                notes.add(0, updated)
            } else {
                val index = notes.indexOfFirst { it.id == existing.id }
                if (index < 0) {
                    Toast.makeText(this, "لم نعثر على العمل المطلوب تعديله.", Toast.LENGTH_LONG).show()
                    onCompleted(false)
                    return
                }
                notes[index] = updated
            }

            editorSavePending = true
            titleInput.isEnabled = false
            tagsInput.isEnabled = false
            bodyInput.isEnabled = false
            inAppKeyboard.hide()
            saveEncryptedStateAsync { saved ->
                if (!saved) {
                    notes.clear()
                    notes.addAll(previous)
                    editorSavePending = false
                    titleInput.isEnabled = true
                    tagsInput.isEnabled = true
                    bodyInput.isEnabled = true
                    bodyInput.requestFocus()
                    Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                    onCompleted(false)
                    return@saveEncryptedStateAsync
                }
                closeEditor()
                Toast.makeText(this, "حُفظ العمل بتنسيقه داخل الخزنة المشفرة.", Toast.LENGTH_SHORT).show()
                onCompleted(true)
            }
        }

        editorProsodyRuntime?.destroy()
        editorProsodyRuntime = NativeProsodyRuntime(this).also { it.attach() }

        fun analyzeCurrentWork() {
            val source = bodyInput.text?.toString().orEmpty().trim()
            val context = NativeWritingClassifier.resolve(source, selectedType)
            if (!context.canAnalyzeProsody) {
                Toast.makeText(this, context.explanation, Toast.LENGTH_LONG).show()
                return
            }
            if (source.isBlank()) {
                Toast.makeText(this, "اكتب بيتاً أو قصيدة قبل التحليل.", Toast.LENGTH_SHORT).show()
                return
            }
            val progress = AlertDialog.Builder(this)
                .setTitle("ميزان أنوار")
                .setMessage("يجري فحص الوزن والقافية محلياً…")
                .setCancelable(false)
                .create()
            progress.show()
            val runtime = editorProsodyRuntime
            if (runtime == null) {
                progress.dismiss()
                Toast.makeText(this, "تعذّر تشغيل محرك العروض.", Toast.LENGTH_LONG).show()
                return
            }
            runtime.analyze(source) { result ->
                if (isFinishing || isDestroyed) return@analyze
                progress.dismiss()
                val message = if (!result.success) {
                    result.error ?: "تعذّر إكمال التحليل."
                } else {
                    buildString {
                        append("البحر: ").append(result.meterName.ifBlank { "غير محسوم" })
                        append("\n").append(result.meterMessage)
                        append("\n\nالروي: ").append(result.rawiLetter ?: "غير محسوم")
                        append("\n").append(result.qafiyaMessage)
                        if (result.verseCount > 0 && !result.isSingleHemistich) {
                            append("\n\nالأبيات المتوافقة: ")
                                .append(result.compatibleVerses).append(" من ").append(result.verseCount)
                        }
                    }
                }
                AlertDialog.Builder(this)
                    .setTitle(if (result.isSingleHemistich) "قراءة الشطر" else "نتيجة ميزان الشعر")
                    .setMessage(message)
                    .setPositiveButton("إغلاق", null)
                    .show()
            }
        }

        fun openNotebookToolCenter(showToolCenter: Boolean = true) {
            if (isFinishing || isDestroyed) return
            externalActivityPending = true
            saveActiveEditorOnPause = null
            pendingNotebookToolReturn = { resultCode, data ->
                externalActivityPending = false
                if (resultCode == RESULT_OK && data != null) {
                    data.getStringExtra(NativeWritingActivity.EXTRA_NOTEBOOK_RESULT_TITLE)
                        ?.takeIf { it.isNotBlank() }
                        ?.let { titleInput.setText(it) }
                    val returnedHtml = data.getStringExtra(NativeWritingActivity.EXTRA_NOTEBOOK_RESULT_HTML)
                    val returnedText = data.getStringExtra(NativeWritingActivity.EXTRA_NOTEBOOK_RESULT_TEXT)
                    if (!returnedHtml.isNullOrBlank()) {
                        bodyInput.setText(richHtmlToText(normalizeRichHtml(returnedHtml)))
                    } else if (returnedText != null) {
                        bodyInput.setText(returnedText)
                    }
                    bodyInput.setSelection(bodyInput.text?.length ?: 0)
                    bodyInput.requestFocus()
                    val reauthenticateAfterReturn = data.getBooleanExtra(
                        NativeWritingActivity.EXTRA_NOTEBOOK_REQUIRE_REAUTH,
                        false
                    )
                    saveActiveEditorOnPause = { saveEditor() }
                    if (reauthenticateAfterReturn) {
                        if (bodyInput.text.isNullOrBlank()) {
                            closeEditor()
                            lockNotebookAndAuthenticate()
                        } else {
                            saveEditor { saved ->
                                if (saved && !isFinishing && !isDestroyed) {
                                    lockNotebookAndAuthenticate()
                                }
                            }
                        }
                    } else if (openAdvancedWriter && existing == null && bodyInput.text.isNullOrBlank()) {
                        // A blank first visit is not a card. Close it without
                        // creating an empty record or reviving a stale draft.
                        closeEditor()
                    } else {
                        // The advanced writer returns content to the active
                        // notebook card. Persist it immediately through the
                        // encrypted notebook repository so it becomes a real
                        // independently addressable card, not just a draft.
                        saveEditor()
                    }
                } else if (openAdvancedWriter && existing == null) {
                    // Cancelling a brand-new advanced writing session returns
                    // to the card list without creating or retaining a draft.
                    closeEditor()
                } else {
                    saveActiveEditorOnPause = { saveEditor() }
                }
            }
            val launch = Intent(this, NativeWritingActivity::class.java)
                .putExtra(NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, showToolCenter)
                .putExtra(NativeWritingActivity.EXTRA_NOTEBOOK_HANDOFF, true)
                .putExtra(NativeWritingActivity.EXTRA_NOTEBOOK_TITLE, titleInput.text?.toString().orEmpty())
                .putExtra(NativeWritingActivity.EXTRA_NOTEBOOK_TEXT, bodyInput.text?.toString().orEmpty())
                .putExtra(NativeWritingActivity.EXTRA_NOTEBOOK_HTML, richHtmlFromEditor(bodyInput.text))
                .putExtra(NativeWritingActivity.EXTRA_NOTEBOOK_TYPE, selectedType)
            try {
                startActivityForResult(launch, REQUEST_WRITING_TOOL_CENTER)
            } catch (error: Exception) {
                externalActivityPending = false
                pendingNotebookToolReturn = null
                saveActiveEditorOnPause = { saveEditor() }
                Toast.makeText(this, error.message ?: "تعذّر فتح مركز الأدوات.", Toast.LENGTH_LONG).show()
            }
        }

        saveActiveEditorOnPause = { saveEditor() }
        saveOrCloseEditor = {
            if (bodyInput.text.isNullOrBlank()) closeEditor() else saveEditor()
        }

        fun editorDockGlyphButton(glyph: String, label: String, action: (View) -> Unit): View =
            FrameLayout(this).apply {
                contentDescription = label
                isClickable = true
                isFocusable = true
                background = rounded(
                    intArrayOf(AnwarAndroidPalette.SurfaceVariant, AnwarAndroidPalette.SurfaceVariant),
                    10,
                    AnwarAndroidPalette.Outline
                )
                foreground = android.graphics.drawable.RippleDrawable(
                    android.content.res.ColorStateList.valueOf(android.graphics.Color.argb(36, 27, 57, 49)),
                    null,
                    rounded(intArrayOf(Color.WHITE, Color.WHITE), 10)
                )
                addView(
                    NativeNotebookToolbarGlyphView(this@NativeNotebookActivity, glyph, navy),
                    FrameLayout.LayoutParams(dp(22), dp(22), Gravity.CENTER)
                )
                setOnClickListener { action(this) }
            }

        fun editorDockTextButton(
            label: String,
            description: String,
            textSize: Float,
            style: Int,
            action: (View) -> Unit
        ): View = TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            contentDescription = description
            setTextColor(ink)
            this.textSize = textSize
            typeface = Typeface.create("sans-serif", style)
            if (label == "U") paintFlags = paintFlags or Paint.UNDERLINE_TEXT_FLAG
            isClickable = true
            isFocusable = true
            background = rounded(
                intArrayOf(AnwarAndroidPalette.SurfaceVariant, AnwarAndroidPalette.SurfaceVariant),
                10,
                AnwarAndroidPalette.Outline
            )
            foreground = android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(android.graphics.Color.argb(36, 27, 57, 49)),
                null,
                rounded(intArrayOf(Color.WHITE, Color.WHITE), 10)
            )
            setOnClickListener { action(this) }
        }

        fun addDockAction(row: LinearLayout, view: View) {
            row.addView(view, LinearLayout.LayoutParams(0, dp(48), 1f).apply {
                marginStart = dp(2)
                marginEnd = dp(2)
            })
        }

        val editorRoot = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.WHITE)
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(9), dp(5), dp(9), dp(5))
            setBackgroundColor(Color.WHITE)
        }
        val shieldAction = toolbarIconButton("shield-lock", "حفظ العمل وإغلاق الخزنة المشفرة") {
            if (bodyInput.text.isNullOrBlank()) {
                closeEditor()
                lockNotebookAndAuthenticate()
            } else {
                saveEditor { saved ->
                    if (saved && !isFinishing && !isDestroyed) {
                        lockNotebookAndAuthenticate()
                    }
                }
            }
        }
        header.addView(shieldAction, LinearLayout.LayoutParams(dp(40), dp(40)))
        fun editorHeaderAction(glyph: String, label: String, action: () -> Unit): View =
            LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(4), 0, dp(4), 0)
                background = rounded(
                    intArrayOf(AnwarAndroidPalette.PrimaryContainer, AnwarAndroidPalette.PrimaryContainer),
                    10,
                    AnwarAndroidPalette.Outline
                )
                foreground = android.graphics.drawable.RippleDrawable(
                    android.content.res.ColorStateList.valueOf(Color.argb(32, 27, 57, 49)),
                    null,
                    rounded(intArrayOf(Color.WHITE, Color.WHITE), 10)
                )
                isClickable = true
                isFocusable = true
                addView(TextView(this@NativeNotebookActivity).apply {
                    text = label
                    setTextColor(AnwarAndroidPalette.PrimaryDark)
                    textSize = 10.5f
                    typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
                    gravity = Gravity.CENTER
                    maxLines = 1
                })
                addView(
                    NativeNotebookToolbarGlyphView(this@NativeNotebookActivity, glyph, AnwarAndroidPalette.PrimaryDark),
                    LinearLayout.LayoutParams(dp(16), dp(16)).apply { marginStart = dp(3) }
                )
                setOnClickListener { action() }
            }

        header.addView(editorHeaderAction("balance", "حلل قصيدتك") {
            analyzeCurrentWork()
        }, LinearLayout.LayoutParams(dp(90), dp(44)).apply {
            // Give the analysis action a deliberate breathing gap from the shield
            // while keeping it in the same compact header row.
            marginStart = dp(16)
            marginEnd = dp(4)
        })
        // The writing surface stays clear: tools remain on the home wall,
        // and Android Back is handled by the system back dispatcher below.
        editorRoot.addView(header, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(52)
        ))
        editorRoot.addView(View(this).apply {
            setBackgroundColor(AnwarAndroidPalette.Outline)
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))

        val bodyArea = FrameLayout(this).apply {
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            clipChildren = false
            clipToPadding = false
            setBackgroundColor(Color.WHITE)
        }
        bodyArea.addView(bodyInput, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ))

        var scrollSpeedDpPerSecond = 54f
        val scrollSpeedLabel = TextView(this).apply {
            text = "سرعة التمرير: 54 وحدة/ث"
            textSize = 10.5f
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            gravity = Gravity.CENTER
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        }
        val scrollSpeedControl = SeekBar(this).apply {
            max = 170
            progress = 44
            contentDescription = "ضبط سرعة التمرير التلقائي من 10 إلى 180 وحدة في الثانية"
            progressTintList = android.content.res.ColorStateList.valueOf(gold)
            thumbTintList = android.content.res.ColorStateList.valueOf(gold)
        }
        scrollSpeedControl.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                scrollSpeedDpPerSecond = (progress + 10).toFloat()
                scrollSpeedLabel.text = "سرعة التمرير: ${progress + 10} وحدة/ث"
            }
            override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
            override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
        })

        autoScrollController = NativeTextAutoScrollController(
            target = bodyInput,
            maxScrollY = {
                val contentHeight = bodyInput.layout?.height ?: 0
                val viewportHeight = (
                    bodyInput.height - bodyInput.compoundPaddingTop - bodyInput.compoundPaddingBottom
                ).coerceAtLeast(0)
                (contentHeight - viewportHeight).coerceAtLeast(0)
            },
            speedDpPerSecond = { scrollSpeedDpPerSecond }
        )
        bodyInput.addOnAttachStateChangeListener(object : View.OnAttachStateChangeListener {
            override fun onViewAttachedToWindow(view: View) = Unit
            override fun onViewDetachedFromWindow(view: View) {
                autoScrollController?.stop()
            }
        })

        fun scrollControlAction(symbol: String, label: String, action: () -> Unit): TextView =
            TextView(this).apply {
                text = symbol
                textSize = if (symbol == "■") 13f else 21f
                setTextColor(AnwarAndroidPalette.PrimaryDark)
                gravity = Gravity.CENTER
                contentDescription = label
                isFocusable = false
                isFocusableInTouchMode = false
                background = rounded(
                    intArrayOf(AnwarAndroidPalette.PrimaryContainer, AnwarAndroidPalette.PrimaryContainer),
                    10,
                    AnwarAndroidPalette.Outline
                )
                setOnClickListener { action() }
            }

        val scrollControlPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(8), dp(7), dp(8), dp(7))
            background = rounded(
                intArrayOf(Color.argb(242, 255, 255, 255), Color.argb(232, 255, 255, 255)),
                13,
                Color.argb(110, Color.red(gold), Color.green(gold), Color.blue(gold))
            )
            elevation = dp(5).toFloat()
            visibility = View.GONE
            contentDescription = "لوحة التحكم في التمرير التلقائي للنص"
        }
        scrollControlPanel.addView(TextView(this).apply {
            text = "التمرير التلقائي"
            textSize = 11f
            setTextColor(navy)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            gravity = Gravity.CENTER
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(23)))

        val scrollDirectionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER
        }
        scrollDirectionRow.addView(
            scrollControlAction("↑", "تحريك النص إلى الأعلى") {
                autoScrollController?.start(1)
            },
            LinearLayout.LayoutParams(0, dp(36), 1f).apply { marginEnd = dp(3) }
        )
        scrollDirectionRow.addView(
            scrollControlAction("↓", "إرجاع النص إلى الأسفل") {
                autoScrollController?.start(-1)
            },
            LinearLayout.LayoutParams(0, dp(36), 1f).apply {
                marginStart = dp(3)
                marginEnd = dp(3)
            }
        )
        scrollDirectionRow.addView(
            scrollControlAction("■", "إيقاف التمرير التلقائي") {
                autoScrollController?.stop()
            },
            LinearLayout.LayoutParams(dp(38), dp(36)).apply { marginStart = dp(3) }
        )
        scrollControlPanel.addView(scrollDirectionRow, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(36)
        ).apply { topMargin = dp(5) })
        scrollControlPanel.addView(scrollSpeedLabel, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(20)
        ).apply { topMargin = dp(3) })
        scrollControlPanel.addView(scrollSpeedControl, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(30)
        ))

        val scrollControlBubble = TextView(this).apply {
            text = "↕"
            textSize = 22f
            setTextColor(gold)
            gravity = Gravity.CENTER
            alpha = 0.76f
            elevation = dp(4).toFloat()
            contentDescription = "إظهار أدوات التمرير التلقائي"
            isFocusable = false
            isFocusableInTouchMode = false
            background = rounded(
                intArrayOf(Color.argb(190, 255, 255, 255), Color.argb(176, 255, 255, 255)),
                24,
                Color.argb(105, Color.red(gold), Color.green(gold), Color.blue(gold))
            )
            setOnClickListener {
                scrollControlPanel.visibility =
                    if (scrollControlPanel.visibility == View.VISIBLE) View.GONE else View.VISIBLE
            }
        }
        bodyArea.addView(scrollControlPanel, FrameLayout.LayoutParams(
            dp(174), ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.START
        ).apply {
            marginStart = dp(8)
            bottomMargin = dp(57)
        })
        bodyArea.addView(scrollControlBubble, FrameLayout.LayoutParams(
            dp(44), dp(44), Gravity.BOTTOM or Gravity.START
        ).apply {
            marginStart = dp(8)
            bottomMargin = dp(8)
        })

        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(24), dp(22), dp(24), dp(8))
            setBackgroundColor(Color.WHITE)
            addView(titleInput, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ))
            addView(tagsInput, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(42)
            ).apply { topMargin = dp(4) })
            addView(bodyArea, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
            ).apply { topMargin = dp(5) })
        }
        editorRoot.addView(page, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        editorRoot.addView(View(this).apply {
            setBackgroundColor(AnwarAndroidPalette.Outline)
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))

        val dock = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(5), dp(5), dp(5), dp(5))
            background = rounded(
                intArrayOf(Color.WHITE, Color.WHITE),
                16,
                AnwarAndroidPalette.Outline
            )
            elevation = dp(2).toFloat()
        }
        val formattingRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER
        }
        addDockAction(formattingRow, editorDockGlyphButton("list", "الفقرات والمحاذاة") {
            showParagraphMenu(it)
        })
        addDockAction(formattingRow, editorDockTextButton("Aa", "الخط والحجم ولون الصفحة", 18f, Typeface.BOLD) {
            showStyleMenu(it)
        })
        addDockAction(formattingRow, editorDockTextButton("U", "تسطير النص", 20f, Typeface.BOLD) {
            applyInlineSpan(UnderlineSpan())
        })
        addDockAction(formattingRow, editorDockTextButton("I", "إمالة النص", 20f, Typeface.ITALIC) {
            applyInlineSpan(StyleSpan(Typeface.ITALIC))
        })
        addDockAction(formattingRow, editorDockTextButton("B", "تغليظ النص", 20f, Typeface.BOLD) {
            applyInlineSpan(StyleSpan(Typeface.BOLD))
        })
        addDockAction(formattingRow, editorDockGlyphButton("plus", "إدراج وأدوات الكتابة") {
            showInsertMenu(it)
        }.apply {
            isFocusable = false
            isFocusableInTouchMode = false
        })
        dock.addView(formattingRow, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
        ))

        val writingRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER
        }
        addDockAction(writingRow, editorDockGlyphButton("type", "نوع العمل") {
            showTypeMenu(it)
        })
        addDockAction(writingRow, editorDockGlyphButton("quote", "إدراج بيت شعري") {
            val insertionSelection = currentPoetryInsertionSelection(bodyInput)
            insertPoetryCouplet(bodyInput, insertionSelection) {
                selectedPaper = "poetry"
                bodyInput.background = paperBackground(selectedPaper, 12)
            }
        }.apply {
            isFocusable = false
            isFocusableInTouchMode = false
        })
        addDockAction(writingRow, editorDockGlyphButton("read", "قراءة النص") {
            readEditorAloud()
        })
        addDockAction(writingRow, editorDockGlyphButton("copy", "نسخ النص") {
            AnwarClipboardGuard.copy(this, bodyInput.text)
            Toast.makeText(this, "تم نسخ النص.", Toast.LENGTH_SHORT).show()
        })
        dock.addView(writingRow, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
        ).apply { topMargin = dp(3) })
        editorRoot.addView(dock, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply {
            marginStart = dp(9)
            marginEnd = dp(9)
            topMargin = dp(5)
            bottomMargin = dp(5)
        })

        // Keep the complete two-row dock while idle. When Android's system
        // keyboard is visible, swap it for one horizontally scrollable row so
        // the primary notebook editor retains as much writing space as possible.
        val compactDock = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(5), dp(4), dp(5), dp(4))
            background = rounded(
                intArrayOf(Color.WHITE, Color.WHITE),
                16,
                AnwarAndroidPalette.Outline
            )
            elevation = dp(2).toFloat()
            contentDescription = "أدوات الكتابة المختصرة، مرر أفقيًا للوصول إلى جميع الأدوات"
            visibility = View.GONE
        }
        val compactScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
            isFillViewport = true
            layoutDirection = View.LAYOUT_DIRECTION_LTR
        }
        val compactActions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            gravity = Gravity.CENTER_VERTICAL
        }
        fun addCompactAction(view: View) {
            compactActions.addView(view, LinearLayout.LayoutParams(dp(48), dp(44)).apply {
                leftMargin = dp(2)
                rightMargin = dp(2)
            })
        }
        addCompactAction(editorDockGlyphButton("list", "الفقرات والمحاذاة") {
            showParagraphMenu(it)
        })
        addCompactAction(editorDockTextButton("Aa", "الخط والحجم ولون الصفحة", 18f, Typeface.BOLD) {
            showStyleMenu(it)
        })
        addCompactAction(editorDockTextButton("U", "تسطير النص", 20f, Typeface.BOLD) {
            applyInlineSpan(UnderlineSpan())
        })
        addCompactAction(editorDockTextButton("I", "إمالة النص", 20f, Typeface.ITALIC) {
            applyInlineSpan(StyleSpan(Typeface.ITALIC))
        })
        addCompactAction(editorDockTextButton("B", "تغليظ النص", 20f, Typeface.BOLD) {
            applyInlineSpan(StyleSpan(Typeface.BOLD))
        })
        addCompactAction(editorDockGlyphButton("plus", "إدراج وأدوات الكتابة") {
            showInsertMenu(it)
        }.apply {
            isFocusable = false
            isFocusableInTouchMode = false
        })
        addCompactAction(editorDockGlyphButton("type", "نوع العمل") {
            showTypeMenu(it)
        })
        addCompactAction(editorDockGlyphButton("quote", "إدراج بيت شعري") {
            val insertionSelection = currentPoetryInsertionSelection(bodyInput)
            insertPoetryCouplet(bodyInput, insertionSelection) {
                selectedPaper = "poetry"
                bodyInput.background = paperBackground(selectedPaper, 12)
            }
        }.apply {
            isFocusable = false
            isFocusableInTouchMode = false
        })
        addCompactAction(editorDockGlyphButton("read", "قراءة النص") {
            readEditorAloud()
        })
        addCompactAction(editorDockGlyphButton("copy", "نسخ النص") {
            AnwarClipboardGuard.copy(this, bodyInput.text)
            Toast.makeText(this, "تم نسخ النص.", Toast.LENGTH_SHORT).show()
        })
        compactScroll.addView(compactActions, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT
        ))
        compactDock.addView(compactScroll, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ))
        editorRoot.addView(compactDock, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(56)
        ).apply {
            marginStart = dp(9)
            marginEnd = dp(9)
            topMargin = dp(5)
            bottomMargin = dp(5)
        })

        editorBackCallback = object : androidx.activity.OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                saveOrCloseEditor?.invoke() ?: closeEditor()
            }
        }
        onBackPressedDispatcher.addCallback(this, editorBackCallback!!)

        window.statusBarColor = Color.WHITE
        window.navigationBarColor = AnwarAndroidPalette.Background
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        setContentView(editorRoot)
        val imeType = WindowInsetsCompat.Type.ime()
        fun updateEditorDock(imeVisible: Boolean) {
            dock.visibility = if (imeVisible) View.GONE else View.VISIBLE
            compactDock.visibility = if (imeVisible) View.VISIBLE else View.GONE
            if (imeVisible) {
                scrollControlPanel.visibility = View.GONE
                scrollControlBubble.visibility = View.GONE
                autoScrollController?.stop()
            } else {
                scrollControlBubble.visibility = View.VISIBLE
            }
        }
        ViewCompat.setOnApplyWindowInsetsListener(editorRoot) { _, insets ->
            // Some Android/OEM builds report IME visibility late while already
            // supplying its bottom inset. Accept either signal.
            val imeInsets = insets.getInsets(imeType)
            updateEditorDock(insets.isVisible(imeType) || imeInsets.bottom > 0)
            insets
        }

        // Keep a device-frame fallback for IMEs that resize the window but do
        // not reliably update WindowInsetsCompat.isVisible(Type.ime()).
        val decorView = window.decorView
        val visibleFrame = android.graphics.Rect()
        val realDisplaySize = android.graphics.Point()
        @Suppress("DEPRECATION")
        windowManager.defaultDisplay.getRealSize(realDisplaySize)
        decorView.viewTreeObserver.addOnGlobalLayoutListener {
            if (isFinishing || isDestroyed || !editorRoot.isAttachedToWindow) {
                return@addOnGlobalLayoutListener
            }
            decorView.getWindowVisibleDisplayFrame(visibleFrame)
            val displayHeight = maxOf(realDisplaySize.y, decorView.rootView.height)
            val obscuredHeight = (displayHeight - visibleFrame.height()).coerceAtLeast(0)
            val fallbackThreshold = maxOf(dp(120), displayHeight / 5)
            val rootInsets = ViewCompat.getRootWindowInsets(editorRoot)
            val imeVisibleFromInsets = rootInsets?.let { root ->
                root.isVisible(imeType) || root.getInsets(imeType).bottom > 0
            } ?: false
            updateEditorDock(imeVisibleFromInsets || obscuredHeight > fallbackThreshold)
        }
        ViewCompat.requestApplyInsets(editorRoot)
        bodyInput.post {
            if (!isFinishing && !isDestroyed) {
                bodyInput.requestFocus()
                if (initialContent.isEmpty()) bodyInput.setSelection(0)
                if (openAdvancedWriter) {
                    openNotebookToolCenter(showToolCenter = false)
                }
            }
        }
    }

    private fun applyParagraphAlignment(
        editor: EditText,
        alignment: Layout.Alignment
    ) {
        val editable = editor.text
        val startSelection = Selection.getSelectionStart(editable).coerceIn(0, editable.length)
        val endSelection = Selection.getSelectionEnd(editable).coerceIn(0, editable.length)
        val low = minOf(startSelection, endSelection)
        val high = maxOf(startSelection, endSelection)
        val raw = editable.toString()
        val start = raw.lastIndexOf('\n', (low - 1).coerceAtLeast(0))
            .let { if (it < 0) 0 else it + 1 }
        val endAt = raw.indexOf('\n', high)
        val end = if (endAt < 0) editable.length else endAt + 1
        if (end > start) {
            editable.setSpan(AlignmentSpan.Standard(alignment), start, end, Spanned.SPAN_PARAGRAPH)
            editor.setSelection(end.coerceAtMost(editable.length))
        }
    }

    private fun insertListPrefix(editor: EditText, prefix: String) {
        insertLinesPrefix(editor, prefix) { index -> prefix }
    }

    private fun insertNumberedList(editor: EditText) {
        insertLinesPrefix(editor, "") { index -> (index + 1).toString() + ". " }
    }

    private fun insertLinesPrefix(editor: EditText, ignored: String, prefixForLine: (Int) -> String) {
        val editable = editor.text
        val selectionStart = Selection.getSelectionStart(editable).coerceIn(0, editable.length)
        val selectionEnd = Selection.getSelectionEnd(editable).coerceIn(0, editable.length)
        val low = minOf(selectionStart, selectionEnd)
        val high = maxOf(selectionStart, selectionEnd)
        val raw = editable.toString()
        val first = raw.lastIndexOf('\n', (low - 1).coerceAtLeast(0))
            .let { if (it < 0) 0 else it + 1 }
        val last = raw.indexOf('\n', high).let { if (it < 0) raw.length else it }
        val starts = mutableListOf<Int>()
        starts.add(first)
        for (index in first until last) if (raw[index] == '\n' && index + 1 <= last) starts.add(index + 1)
        starts.withIndex().toList().asReversed().forEach { (lineIndex, position) ->
            editable.insert(position, prefixForLine(lineIndex))
        }
        editor.setSelection((high + starts.size).coerceAtMost(editable.length))
    }

    private fun currentPoetryInsertionSelection(editor: EditText): Pair<Int, Int> =
        NativePoetryInsertion.captureSelection(editor)

    private fun insertPoetryCouplet(
        editor: EditText,
        selection: Pair<Int, Int>? = null,
        onInserted: () -> Unit = {}
    ) {
        NativePoetryInsertion.showInlineComposer(
            activity = this,
            editor = editor,
            keyboard = inAppKeyboard,
            selection = selection ?: currentPoetryInsertionSelection(editor),
            labelColor = AnwarAndroidPalette.PrimaryDark,
            onInserted = onInserted
        )
    }
    private fun NativeNotebookNote.toHistoryVersion(): NativeNotebookHistoryVersion = NativeNotebookHistoryVersion(
        title = title,
        type = type,
        text = text,
        updatedAt = updatedAt,
        font = font,
        sizeSp = sizeSp,
        textColor = textColor,
        paper = paper,
        pinned = pinned,
        richHtml = richHtml,
        tags = tags,
        links = links
    )

    private fun showHistory(note: NativeNotebookNote) {
        if (note.history.isEmpty()) {
            Toast.makeText(this, "لا توجد إصدارات سابقة لهذا العمل بعد.", Toast.LENGTH_SHORT).show()
            return
        }
        val reversed = note.history.withIndex().toList().asReversed()
        val labels = reversed.map { (_, version) ->
            (version.title.ifBlank { "بلا عنوان" }) + " · " +
                typeName(version.type) + " · " + formatDate(version.updatedAt)
        }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("سجل إصدارات العمل")
            .setItems(labels) { _, selected ->
                val entry = reversed.getOrNull(selected) ?: return@setItems
                confirmRestoreHistory(note, entry.index)
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun confirmRestoreHistory(note: NativeNotebookNote, historyIndex: Int) {
        val currentIndex = notes.indexOfFirst { it.id == note.id }
        if (currentIndex < 0 || !storageAvailable) return
        val version = notes[currentIndex].history.getOrNull(historyIndex) ?: return
        AlertDialog.Builder(this)
            .setTitle("استعادة هذا الإصدار؟")
            .setMessage("سيُحفظ الإصدار الحالي أولًا في السجل، ثم تُستعاد النسخة المحددة.")
            .setPositiveButton("استعادة") { _, _ ->
                if (notebookWriteInProgress) {
                    Toast.makeText(this, "انتظر اكتمال الحفظ الحالي.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                val previous = notes.toList()
                val current = notes[currentIndex]
                val nextHistory = (current.history + current.toHistoryVersion()).takeLast(MAX_HISTORY)
                notes[currentIndex] = current.copy(
                    title = version.title,
                    type = version.type,
                    text = version.text,
                    updatedAt = System.currentTimeMillis(),
                    font = version.font,
                    sizeSp = version.sizeSp,
                    textColor = version.textColor,
                    paper = version.paper,
                    pinned = version.pinned,
                    history = nextHistory,
                    richHtml = version.richHtml,
                    tags = version.tags,
                    links = version.links.filter { linkedId ->
                        linkedId != current.id && notes.any { it.id == linkedId }
                    }
                )
                saveEncryptedStateAsync { saved ->
                    if (!saved) {
                        notes.clear()
                        notes.addAll(previous)
                        Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                    } else {
                        Toast.makeText(this, "تمت استعادة الإصدار مع حفظ الحالة السابقة.", Toast.LENGTH_SHORT).show()
                    }
                    renderNotes()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun togglePin(note: NativeNotebookNote) {
        if (!storageAvailable || notebookWriteInProgress) return
        val index = notes.indexOfFirst { it.id == note.id }
        if (index < 0) return
        val previous = notes[index]
        notes[index] = previous.copy(pinned = !previous.pinned, updatedAt = System.currentTimeMillis())
        saveEncryptedStateAsync { saved ->
            if (!saved) {
                notes[index] = previous
                Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
            }
            renderNotes()
        }
    }

    private fun showRelatedNotes(note: NativeNotebookNote) {
        if (!storageAvailable) return
        val candidates = notes.filter { it.id != note.id }
            .sortedByDescending { it.updatedAt }
        if (candidates.isEmpty()) {
            Toast.makeText(this, "أنشئ عملاً آخر أولاً حتى تتمكن من ربطه.", Toast.LENGTH_SHORT).show()
            return
        }
        val suggestedIds = NativeKnowledgeSearch.suggestedRelatedIds(
            note.id,
            note.tags,
            candidates.map { it.id to it.tags }
        )
        val checked = BooleanArray(candidates.size) {
            candidates[it].id in note.links || candidates[it].id in suggestedIds
        }
        val labels = candidates.map { candidate ->
            buildString {
                append(candidate.title.ifBlank { "عمل بلا عنوان" })
                if (candidate.id in suggestedIds && candidate.id !in note.links) append("  ·  مقترح عبر الوسوم")
                append("  ·  ").append(formatDate(candidate.updatedAt))
            }
        }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("ربط العمل بأعمال أخرى")
            .setMessage("اختر الأعمال التي تريد ربطها بهذا العمل. تحفظ الروابط داخل الخزنة المشفرة.")
            .setMultiChoiceItems(labels, checked) { _, which, isChecked ->
                checked[which] = isChecked
            }
            .setPositiveButton("حفظ الروابط") { _, _ ->
                if (notebookWriteInProgress) {
                    Toast.makeText(this, "انتظر اكتمال الحفظ الحالي.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                val index = notes.indexOfFirst { it.id == note.id }
                if (index < 0) return@setPositiveButton
                val previous = notes[index]
                val nextLinks = candidates.filterIndexed { candidateIndex, _ -> checked[candidateIndex] }
                    .map { it.id }
                notes[index] = previous.copy(
                    links = nextLinks,
                    updatedAt = System.currentTimeMillis(),
                    history = (previous.history + previous.toHistoryVersion()).takeLast(MAX_HISTORY)
                )
                saveEncryptedStateAsync { saved ->
                    if (!saved) {
                        notes[index] = previous
                        Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                    }
                    renderNotes()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun showLinkedNotes(note: NativeNotebookNote) {
        val linked = note.links.mapNotNull { linkedId ->
            notes.firstOrNull { it.id == linkedId }
        }
        if (linked.isEmpty()) {
            Toast.makeText(this, "لا توجد أعمال مرتبطة بهذا العمل.", Toast.LENGTH_SHORT).show()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("الأعمال المرتبطة")
            .setItems(linked.map { it.title.ifBlank { "عمل بلا عنوان" } }.toTypedArray()) { _, which ->
                linked.getOrNull(which)?.let(::showEditor)
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun confirmDelete(note: NativeNotebookNote) {
        if (!storageAvailable) return
        AlertDialog.Builder(this)
            .setTitle("حذف العمل")
            .setMessage("سيُحذف هذا العمل من دفتر Android على هذا الجهاز فقط.")
            .setPositiveButton("حذف") { _, _ ->
                if (notebookWriteInProgress) {
                    Toast.makeText(this, "انتظر اكتمال الحفظ الحالي.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                val previous = notes.toList()
                notes.removeAll { it.id == note.id }
                notes.indices.forEach { index ->
                    val current = notes[index]
                    if (note.id in current.links) {
                        notes[index] = current.copy(
                            links = current.links.filterNot { it == note.id },
                            updatedAt = System.currentTimeMillis(),
                            history = (current.history + current.toHistoryVersion()).takeLast(MAX_HISTORY)
                        )
                    }
                }
                saveEncryptedStateAsync { saved ->
                    if (!saved) {
                        notes.clear()
                        notes.addAll(previous)
                        Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                    }
                    renderNotes()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun parseNotes(plain: ByteArray): List<NativeNotebookNote> =
        notebookCodec.decodeNotes(plain)

    private fun normalizeRichHtml(value: String): String =
        notebookCodec.normalizeRichHtml(value)

    private fun richHtmlToText(value: String): CharSequence {
        val safe = normalizeRichHtml(value)
        if (safe.isBlank()) return ""
        val poetryRows = Regex(
            """(?is)<div\b[^>]*class=["'][^"']*\bv\b[^"']*["'][^>]*>\s*<span[^>]*>(.*?)</span>\s*<span[^>]*>(.*?)</span>\s*</div>"""
        )
        val readable = poetryRows.replace(safe) { match ->
            "<div><b>" + match.groupValues[1] + "</b><span>　　</span>" +
                match.groupValues[2] + "</div>"
        }
        return Html.fromHtml(readable)
    }

    private fun richHtmlFromEditor(value: Spanned): String =
        normalizeRichHtml(Html.toHtml(value))

    private fun saveEncryptedStateAsync(onCompleted: (Boolean) -> Unit) {
        if (notebookWriteInProgress) {
            storageMessage = "هناك عملية حفظ مشفرة قيد التنفيذ. أعد المحاولة بعد اكتمالها."
            onCompleted(false)
            return
        }
        notebookWriteInProgress = true
        val snapshot = notes.toList()
        val writable = storageAvailable
        lifecycleScope.launch {
            var saved = false
            try {
                val result = notebookViewModel.save(
                    notes = snapshot,
                    storageWritable = writable,
                    notebookOpened = notebookOpened
                )
                storageMessage = result.message
                saved = result.saved
                if (result.requiresReauthentication && !isFinishing && !isDestroyed) {
                    authenticateBeforeOpening()
                }
            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                storageMessage = error.message
                    ?: "تعذّر إكمال الحفظ المشفر؛ بقيت النسخة السابقة دون تغيير."
            } finally {
                notebookWriteInProgress = false
            }
            if (!isFinishing && !isDestroyed) onCompleted(saved)
        }
    }

    private fun encodeNotes(): ByteArray =
        notebookCodec.encodeNotes(notes.toList())

    private fun exportPortableBackup() {
        if (!storageAvailable) return
        askPassphrase("حماية النسخة الاحتياطية", confirm = true) { password ->
            try {
                val envelope = encryptPortableBackup(password)
                pendingExportJson = envelope.toString(2)
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                    putExtra(Intent.EXTRA_TITLE, "mofakira-anouar-encrypted-backup.json")
                }
                externalActivityPending = true
                startActivityForResult(intent, REQUEST_EXPORT)
            } catch (error: Exception) {
                externalActivityPending = false
                pendingExportJson = null
                Toast.makeText(this, error.message ?: "تعذّر تجهيز النسخة المشفرة.", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun selectBackupFile() {
        if (!storageAvailable) return
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/json"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain"))
        }
        runCatching {
            externalActivityPending = true
            startActivityForResult(intent, REQUEST_IMPORT)
        }
            .onFailure {
                externalActivityPending = false
                Toast.makeText(this, "تعذّر فتح منتقي ملفات النسخ الاحتياطية.", Toast.LENGTH_LONG).show()
            }
    }

    private fun askPassphrase(title: String, confirm: Boolean, onSubmit: (CharArray) -> Unit) {
        val fields = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(8), dp(18), dp(4))
        }
        val passwordInput = AnwarSystemEditText(this).apply {
            hint = if (confirm) "عبارة مرور من 12 محرفًا على الأقل" else "عبارة مرور النسخة الاحتياطية"
            textSize = 14f
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setSingleLine(true)
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        fields.addView(passwordInput)
        val confirmInput = if (confirm) AnwarSystemEditText(this).apply {
            hint = "أعد كتابة عبارة المرور"
            textSize = 14f
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setSingleLine(true)
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        } else null
        inAppKeyboard.attachCompact(passwordInput)
        confirmInput?.let { inAppKeyboard.attachCompact(it) }
        confirmInput?.let { fields.addView(it, marginTop(8)) }
        fields.addView(text(
            if (confirm) "هذه العبارة مطلوبة عند استيراد النسخة لاحقًا. احتفظ بها في مكان آمن؛ لا يمكن استعادتها إذا نسيتها."
            else "لن تُرفع النسخة إلى أي خادم. ستُفك على الجهاز ثم يعاد حفظ الأعمال في الخزنة المحلية المشفرة.",
            10f, muted, top = 8
        ))
        val dialog = AlertDialog.Builder(this)
            .setTitle(title)
            .setView(fields)
            .setPositiveButton("متابعة", null)
            .setNegativeButton("إلغاء", null)
            .create()
        dialog.setOnCancelListener {
            passwordInput.text?.clear()
            confirmInput?.text?.clear()
            if (!confirm) pendingImportJson = null
        }
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val passwordLength = passwordInput.text.length
                if (passwordLength < MIN_EXPORT_PASSWORD_LENGTH || passwordLength > MAX_EXPORT_PASSWORD_LENGTH) {
                    passwordInput.error = "استخدم عبارة مرور بين 12 و2048 محرفًا."
                    return@setOnClickListener
                }
                val password = CharArray(passwordLength)
                passwordInput.text.getChars(0, passwordLength, password, 0)
                if (confirmInput != null) {
                    val confirmationLength = confirmInput.text.length
                    val confirmation = CharArray(confirmationLength)
                    confirmInput.text.getChars(0, confirmationLength, confirmation, 0)
                    val matches = password.contentEquals(confirmation)
                    confirmation.fill('\u0000')
                    if (!matches) {
                        password.fill('\u0000')
                        confirmInput.error = "عبارتا المرور غير متطابقتين."
                        return@setOnClickListener
                    }
                }
                try {
                    passwordInput.text?.clear()
                    confirmInput?.text?.clear()
                    dialog.dismiss()
                    onSubmit(password)
                } finally {
                    password.fill('\u0000')
                }
            }
        }
        dialog.show()
    }

    private fun encryptPortableBackup(password: CharArray): JSONObject {
        val plaintext = buildPortableSnapshot().toByteArray(StandardCharsets.UTF_8)
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
        val aad = portableAad(PORTABLE_FORMAT, saltText)
        var ciphertext: ByteArray? = null
        try {
            require(plaintext.size <= MAX_PORTABLE_PLAINTEXT_BYTES) {
                "حجم النسخة الاحتياطية يتجاوز الحد الآمن."
            }
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.ENCRYPT_MODE,
                derivePortableKey(password, salt),
                GCMParameterSpec(128, iv)
            )
            cipher.updateAAD(aad)
            val encryptedBytes = cipher.doFinal(plaintext)
            ciphertext = encryptedBytes
            return JSONObject()
                .put("format", PORTABLE_FORMAT)
                .put("version", PORTABLE_VERSION)
                .put("kdf", PORTABLE_KDF)
                .put("iterations", PORTABLE_ITERATIONS)
                .put("cipher", PORTABLE_CIPHER)
                .put("salt", saltText)
                .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                .put("ciphertext", Base64.encodeToString(encryptedBytes, Base64.NO_WRAP))
        } finally {
            plaintext.fill(0)
            salt.fill(0)
            iv.fill(0)
            aad.fill(0)
            ciphertext?.fill(0)
        }
    }

    private fun encodePortablePassword(password: CharArray): ByteArray {
        // Match TextEncoder's UTF-8 replacement behavior without creating a String.
        val encoder = StandardCharsets.UTF_8.newEncoder()
            .onMalformedInput(CodingErrorAction.REPLACE)
            .onUnmappableCharacter(CodingErrorAction.REPLACE)
            .replaceWith(byteArrayOf(0xEF.toByte(), 0xBF.toByte(), 0xBD.toByte()))
        val encoded = encoder.encode(CharBuffer.wrap(password))
        val bytes = ByteArray(encoded.remaining())
        try {
            encoded.get(bytes)
            return bytes
        } catch (error: Exception) {
            bytes.fill(0)
            throw error
        } finally {
            if (encoded.hasArray()) encoded.array().fill(0)
        }
    }

    private fun derivePortableKey(password: CharArray, salt: ByteArray): SecretKeySpec {
        require(password.size in MIN_EXPORT_PASSWORD_LENGTH..MAX_EXPORT_PASSWORD_LENGTH) {
            "عبارة المرور يجب أن تتراوح بين 12 و2048 محرفًا."
        }
        val passwordBytes = encodePortablePassword(password)
        val mac = Mac.getInstance("HmacSHA256")
        return try {
            mac.init(SecretKeySpec(passwordBytes, "HmacSHA256"))
            val firstBlock = ByteArray(salt.size + 4)
            salt.copyInto(firstBlock)
            firstBlock[firstBlock.lastIndex - 3] = 0
            firstBlock[firstBlock.lastIndex - 2] = 0
            firstBlock[firstBlock.lastIndex - 1] = 0
            firstBlock[firstBlock.lastIndex] = 1
            var u = mac.doFinal(firstBlock)
            val derived = u.copyOf()
            try {
                repeat(PORTABLE_ITERATIONS - 1) {
                    val nextU = mac.doFinal(u)
                    u.fill(0)
                    u = nextU
                    for (index in derived.indices) {
                        derived[index] = (derived[index].toInt() xor u[index].toInt()).toByte()
                    }
                }
                SecretKeySpec(derived, "AES")
            } finally {
                u.fill(0)
                derived.fill(0)
                firstBlock.fill(0)
            }
        } finally {
            passwordBytes.fill(0)
        }
    }

    private fun portableAad(format: String, salt: String): ByteArray =
        listOf(format, PORTABLE_VERSION, PORTABLE_KDF, PORTABLE_CIPHER, PORTABLE_ITERATIONS, salt)
            .joinToString("|").toByteArray(StandardCharsets.UTF_8)

    private fun decryptPortableBackup(password: CharArray, envelope: JSONObject): String {
        val format = envelope.optString("format")
        require(format == PORTABLE_FORMAT) {
            "صيغة النسخة الاحتياطية غير مدعومة."
        }
        require(envelope.optInt("version", -1) == PORTABLE_VERSION) {
            "إصدار النسخة الاحتياطية غير مدعوم."
        }
        require(envelope.optString("kdf") == PORTABLE_KDF &&
            envelope.optString("cipher") == PORTABLE_CIPHER &&
            envelope.optInt("iterations", -1) == PORTABLE_ITERATIONS) {
            "إعدادات تشفير النسخة غير مدعومة."
        }
        val saltText = envelope.optString("salt")
        val salt = Base64.decode(saltText, Base64.NO_WRAP)
        val iv = Base64.decode(envelope.optString("iv"), Base64.NO_WRAP)
        val ciphertext = Base64.decode(envelope.optString("ciphertext"), Base64.NO_WRAP)
        var aad: ByteArray? = null
        try {
            require(salt.size == 16 && iv.size == 12 && ciphertext.size in 16..MAX_PORTABLE_CIPHERTEXT_BYTES) {
                "بنية ملف النسخة الاحتياطية غير صالحة أو يتجاوز حجمها الحد الآمن."
            }
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                derivePortableKey(password, salt),
                GCMParameterSpec(128, iv)
            )
            aad = portableAad(format, saltText)
            cipher.updateAAD(aad)
            val plaintext = cipher.doFinal(ciphertext)
            try {
                require(plaintext.size <= MAX_PORTABLE_PLAINTEXT_BYTES) {
                    "محتوى النسخة الاحتياطية يتجاوز الحد الآمن."
                }
                return String(plaintext, StandardCharsets.UTF_8)
            } finally {
                plaintext.fill(0)
            }
        } finally {
            salt.fill(0)
            iv.fill(0)
            ciphertext.fill(0)
            aad?.fill(0)
        }
    }

    private fun buildPortableSnapshot(): String =
        notebookCodec.encodePortableSnapshot(notes.toList())

    private fun parsePortableNotes(plaintext: String): List<NativeNotebookNote> =
        notebookCodec.decodePortableNotes(plaintext)

    private fun mergeImportedNotes(imported: List<NativeNotebookNote>, replaceExisting: Boolean) {
        if (!storageAvailable || notebookWriteInProgress) {
            Toast.makeText(this, "انتظر اكتمال الحفظ الحالي قبل استيراد أعمال أخرى.", Toast.LENGTH_SHORT).show()
            return
        }
        val previous = notes.toList()
        val next = if (replaceExisting) {
            imported
        } else {
            val ids = notes.map { it.id }.toMutableSet()
            val additions = imported.map { item ->
                val nextId = if (ids.add(item.id)) {
                    item.id
                } else {
                    NoteId.generate().also { ids.add(it) }
                }
                item.copy(id = nextId)
            }
            val idRemap = imported.zip(additions).associate { (original, copied) ->
                original.id to copied.id
            }
            val remappedAdditions = additions.map { item ->
                item.copy(
                    links = item.links.mapNotNull(idRemap::get),
                    history = item.history.map { version ->
                        version.copy(links = version.links.mapNotNull(idRemap::get))
                    }
                )
            }
            notes + remappedAdditions
        }
        if (next.size > MAX_NOTES) {
            Toast.makeText(this, "سيؤدي الدمج إلى تجاوز 2500 عمل. اختر الاستبدال أو قسّم النسخة.", Toast.LENGTH_LONG).show()
            return
        }
        notes.clear()
        notes.addAll(next)
        saveEncryptedStateAsync { saved ->
            if (!saved) {
                notes.clear()
                notes.addAll(previous)
                Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                return@saveEncryptedStateAsync
            }
            renderNotes()
            Toast.makeText(
                this,
                if (replaceExisting) "تم استبدال الأعمال بعد التحقق من النسخة وحفظها محليًا."
                else "تم دمج الأعمال المستوردة مع الأعمال الحالية.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun chooseImportMode(imported: List<NativeNotebookNote>) {
        if (imported.isEmpty()) {
            Toast.makeText(this, "النسخة لا تحتوي على أعمال قابلة للاستيراد.", Toast.LENGTH_LONG).show()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("كيف تريد استيراد الأعمال؟")
            .setItems(arrayOf("دمج مع الأعمال الحالية", "استبدال الأعمال الحالية")) { _, which ->
                if (which == 0) {
                    mergeImportedNotes(imported, replaceExisting = false)
                } else {
                    AlertDialog.Builder(this)
                        .setTitle("تأكيد استبدال الأعمال")
                        .setMessage("سيتم استبدال قائمة الأعمال الحالية بعد أن تكون النسخة قد فُكّت وفُحصت. ستُحفظ الحالة المشفرة الحالية كسجل احتياطي.")
                        .setPositiveButton("استبدال") { _, _ -> mergeImportedNotes(imported, replaceExisting = true) }
                        .setNegativeButton("إلغاء", null)
                        .show()
                }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun readLimited(input: InputStream, maxBytes: Int): ByteArray {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        var total = 0
        while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            require(total <= maxBytes) { "حجم ملف النسخة يتجاوز الحد الآمن." }
            output.write(buffer, 0, count)
        }
        return output.toByteArray()
    }

    private fun handleImportFile(uri: android.net.Uri) {
        val raw = try {
            contentResolver.openInputStream(uri)?.use { input ->
                String(readLimited(input, MAX_PORTABLE_FILE_BYTES), StandardCharsets.UTF_8)
            } ?: throw IllegalStateException("تعذّرت قراءة ملف النسخة.")
        } catch (error: Exception) {
            Toast.makeText(this, error.message ?: "تعذّرت قراءة الملف.", Toast.LENGTH_LONG).show()
            return
        }
        pendingImportJson = raw
        askPassphrase("فك تشفير النسخة الاحتياطية", confirm = false) { password ->
            val imported = try {
                val envelope = JSONObject(pendingImportJson ?: throw IllegalStateException("انتهى ملف الاستيراد."))
                val plaintext = decryptPortableBackup(password, envelope)
                parsePortableNotes(plaintext)
            } catch (error: Exception) {
                Toast.makeText(this, error.message ?: "كلمة المرور غير صحيحة أو النسخة تالفة.", Toast.LENGTH_LONG).show()
                pendingImportJson = null
                return@askPassphrase
            }
            pendingImportJson = null
            chooseImportMode(imported)
        }
    }

    private fun persistExportFile(uri: android.net.Uri) {
        val value = pendingExportJson ?: return
        try {
            val bytes = value.toByteArray(StandardCharsets.UTF_8)
            contentResolver.openOutputStream(uri, "w")?.use { output ->
                output.write(bytes)
                output.flush()
            } ?: throw IllegalStateException("تعذّر فتح ملف الوجهة للكتابة.")
            val readBack = contentResolver.openInputStream(uri)?.use { input ->
                readLimited(input, MAX_PORTABLE_FILE_BYTES)
            } ?: throw IllegalStateException("تعذّرت مراجعة الملف بعد التصدير.")
            require(readBack.contentEquals(bytes)) { "لم تتطابق مراجعة ملف النسخة المصدّرة." }
            pendingExportJson = null
            Toast.makeText(this, "تم حفظ نسخة مشفرة والتحقق من تطابق الملف.", Toast.LENGTH_LONG).show()
        } catch (error: Exception) {
            pendingExportJson = null
            Toast.makeText(this, error.message ?: "تعذّر تصدير النسخة.", Toast.LENGTH_LONG).show()
        }
    }

    @Deprecated("Uses the Android document picker for broad device compatibility.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_WRITING_TOOL_CENTER) {
            externalActivityPending = false
            pendingNotebookToolReturn?.invoke(resultCode, data)
            pendingNotebookToolReturn = null
            return
        }
        if (requestCode == REQUEST_DEVICE_UNLOCK) {
            externalActivityPending = false
            if (resultCode == RESULT_OK) {
                openAfterDeviceAuthentication()
            } else if (!notebookOpened) {
                finish()
            } else {
                Toast.makeText(this, "لم يكتمل تجديد التحقق. بقي العمل الحالي كما هو؛ أعد المحاولة للحفظ.", Toast.LENGTH_LONG).show()
            }
            return
        }
        if (requestCode == REQUEST_DEVICE_TRANSFER) {
            externalActivityPending = false
            return
        }
        if (requestCode == REQUEST_EXPORT || requestCode == REQUEST_IMPORT || requestCode == REQUEST_BOOK_PDF_EXPORT ||
            requestCode == REQUEST_BOOK_EPUB_EXPORT || requestCode == REQUEST_ANOUARX_EXPORT || requestCode == REQUEST_ANOUARX_IMPORT
        ) {
            externalActivityPending = false
        }
        if (resultCode != RESULT_OK) {
            if (requestCode == REQUEST_EXPORT) pendingExportJson = null
            if (requestCode == REQUEST_IMPORT) pendingImportJson = null
            if (requestCode == REQUEST_BOOK_PDF_EXPORT) { pendingBookPdf?.fill(0); pendingBookPdf = null }
            if (requestCode == REQUEST_BOOK_EPUB_EXPORT) { pendingBookEpub?.fill(0); pendingBookEpub = null }
            if (requestCode == REQUEST_ANOUARX_EXPORT) clearPendingAnouarXTransfer()
            return
        }
        val uri = data?.data
        if (uri == null) {
            if (requestCode == REQUEST_EXPORT) pendingExportJson = null
            if (requestCode == REQUEST_IMPORT) pendingImportJson = null
            if (requestCode == REQUEST_BOOK_PDF_EXPORT) { pendingBookPdf?.fill(0); pendingBookPdf = null }
            if (requestCode == REQUEST_BOOK_EPUB_EXPORT) { pendingBookEpub?.fill(0); pendingBookEpub = null }
            if (requestCode == REQUEST_ANOUARX_EXPORT) clearPendingAnouarXTransfer()
            return
        }
        when (requestCode) {
            REQUEST_EXPORT -> persistExportFile(uri)
            REQUEST_IMPORT -> handleImportFile(uri)
            REQUEST_BOOK_PDF_EXPORT -> persistNativeBookPdf(uri)
            REQUEST_BOOK_EPUB_EXPORT -> persistNativeBookEpub(uri)
            REQUEST_ANOUARX_EXPORT -> persistAnouarXArchive(uri)
            REQUEST_ANOUARX_IMPORT -> restoreAnouarXDocument(uri)
        }
    }

    private fun showOptionPicker(
        title: String,
        options: List<Pair<String, String>>,
        selected: String,
        onSelected: (String) -> Unit
    ) {
        val selectedIndex = options.indexOfFirst { it.first == selected }.coerceAtLeast(0)
        AlertDialog.Builder(this)
            .setTitle(title)
            .setSingleChoiceItems(options.map { it.second }.toTypedArray(), selectedIndex) { dialog, which ->
                options.getOrNull(which)?.first?.let(onSelected)
                dialog.dismiss()
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun fontLabel(key: String): String =
        fontChoices.firstOrNull { it.first == key }?.second ?: "نسخي"

    private fun fontTypeface(key: String): Typeface =
        Typeface.create(if (key == "sans-serif") "sans-serif" else "serif", Typeface.NORMAL)

    private fun textColorFor(key: String): Int = when (key) {
        "black" -> Color.rgb(18, 18, 18)
        "navy" -> Color.rgb(24, 55, 95)
        "green" -> Color.rgb(24, 83, 62)
        "brown" -> Color.rgb(105, 69, 39)
        "wine" -> Color.rgb(115, 45, 56)
        else -> Color.rgb(35, 48, 58)
    }

    private fun textColorLabel(key: String): String =
        textColorChoices.firstOrNull { it.first == key }?.second ?: "فحمي"

    private fun paperLabel(key: String): String =
        paperChoices.firstOrNull { it.first == key }?.second ?: "أبيض"

    private fun paperColor(key: String): Int = when (key) {
        "cream", "framed" -> Color.rgb(255, 253, 247)
        "parchment", "poetry" -> Color.rgb(248, 239, 220)
        "mint" -> Color.rgb(237, 246, 239)
        "blue", "ruled" -> Color.rgb(238, 244, 251)
        "rose" -> Color.rgb(252, 239, 242)
        else -> Color.WHITE
    }

    private fun paperBorderColor(key: String): Int = when (key) {
        "parchment", "poetry" -> Color.rgb(211, 190, 151)
        "mint" -> Color.rgb(190, 218, 197)
        "blue", "ruled" -> Color.rgb(190, 210, 232)
        "rose" -> Color.rgb(231, 197, 205)
        "cream", "framed" -> Color.rgb(228, 218, 193)
        else -> border
    }

    private fun paperBackground(key: String, radius: Int): GradientDrawable =
        rounded(intArrayOf(paperColor(key), paperColor(key)), radius, paperBorderColor(key))

    private fun typeName(type: String): String = when (type) {
        "poem" -> "قصيدة"
        "idea" -> "فكرة"
        else -> "نص"
    }

    private fun typeGlyph(type: String): String = when (type) {
        "poem" -> "pen"
        "idea" -> "lightbulb"
        else -> "type"
    }

    private fun formatDate(timestamp: Long): String =
        DateFormat.getDateInstance(DateFormat.MEDIUM, Locale("ar")).format(Date(timestamp))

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
        onClick: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        textSize = 13f
        setTextColor(textColor)
        gravity = Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(dp(12), dp(9), dp(12), dp(9))
        background = rounded(intArrayOf(backgroundColor, backgroundColor), 11)
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
    }

    private fun rounded(colors: IntArray, radius: Int, stroke: Int? = null) =
        GradientDrawable(GradientDrawable.Orientation.TL_BR, colors).apply {
            cornerRadius = dp(radius).toFloat()
            if (stroke != null) setStroke(dp(1), stroke)
        }

    private fun marginTop(value: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = dp(value) }

    private fun marginBottom(value: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(value) }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    private val preferences by lazy {
        getSharedPreferences(PREFERENCES_NAME, MODE_PRIVATE)
    }

    companion object {
        const val EXTRA_UNLOCK_TO_HOME = "com.anwar.mofakira.extra.UNLOCK_TO_HOME"
        const val EXTRA_OPEN_QR_GENERATOR_AFTER_AUTH = "open_qr_generator_after_auth"
        const val EXTRA_ARCHIVE_ONLY = "com.anwar.mofakira.extra.ARCHIVE_ONLY"
        const val EXTRA_OPEN_WRITING_AFTER_AUTH = "com.anwar.mofakira.extra.OPEN_WRITING_AFTER_AUTH"
        const val EXTRA_CREATE_NEW_NOTE_AFTER_AUTH = "com.anwar.mofakira.extra.CREATE_NEW_NOTE_AFTER_AUTH"
        const val EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH =
            "com.anwar.mofakira.extra.OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH"
        const val EXTRA_START_SAFE_EVACUATION = "com.anwar.mofakira.extra.START_SAFE_EVACUATION"
        const val EXTRA_OPEN_SEARCH_AFTER_AUTH = "com.anwar.mofakira.extra.OPEN_SEARCH_AFTER_AUTH"
        const val EXTRA_OPEN_ENCRYPTED_BACKUP_MENU = "com.anwar.mofakira.extra.OPEN_ENCRYPTED_BACKUP_MENU"
        const val EXTRA_OPEN_BOOK_EXPORT_OPTIONS = "com.anwar.mofakira.extra.OPEN_BOOK_EXPORT_OPTIONS"
        const val EXTRA_OPEN_DEVICE_TRANSFER_AFTER_AUTH = "com.anwar.mofakira.extra.OPEN_DEVICE_TRANSFER_AFTER_AUTH"
        private const val REQUEST_WRITING_TOOL_CENTER = 7304
        private const val PREFERENCES_NAME = AnwarUiPreferences.PREFERENCES_NAME
        private const val PAGE_SIZE = 50
        private const val MAX_NOTES = NativeNotebookLimits.MAX_NOTES
        private const val MAX_TITLE_LENGTH = NativeNotebookLimits.MAX_TITLE_LENGTH
        private const val MAX_CONTENT_LENGTH = NativeNotebookLimits.MAX_CONTENT_LENGTH
        private const val MAX_RICH_HTML_LENGTH = NativeNotebookLimits.MAX_RICH_HTML_LENGTH
        private const val MAX_HISTORY = NativeNotebookLimits.MAX_HISTORY
        // Shared envelope format lets PWA and Android open each other's encrypted backups.
        private const val NATIVE_NOTEBOOK_ARCHIVE_FORMAT = "anwar-native-notebook-archive"
        private const val NATIVE_NOTEBOOK_ARCHIVE_VERSION = 1
        private const val MAX_WRITING_DRAFT_ARCHIVE_BYTES = 2 * 1024 * 1024
        private const val MAX_ANOUARX_ARCHIVE_PLAINTEXT_BYTES = 8_500_000
        private const val MAX_ANOUARX_ARCHIVE_FILE_BYTES = 12 * 1024 * 1024
        private const val MAX_ANOUARX_ARCHIVE_SUMMARY_CHARS = 300_000
        private const val PORTABLE_FORMAT = NativeNotebookCodec.PORTABLE_FORMAT
        private const val PORTABLE_VERSION = NativeNotebookCodec.PORTABLE_VERSION
        private const val PORTABLE_KDF = "PBKDF2-HMAC-SHA-256"
        private const val PORTABLE_CIPHER = "AES-256-GCM"
        private const val PORTABLE_ITERATIONS = 600_000
        private const val MIN_EXPORT_PASSWORD_LENGTH = 12
        private const val MAX_EXPORT_PASSWORD_LENGTH = 2048
        private const val MAX_PORTABLE_PLAINTEXT_BYTES = NativeNotebookCodec.MAX_PORTABLE_PLAINTEXT_BYTES
        private const val MAX_PORTABLE_CIPHERTEXT_BYTES = 8 * 1024 * 1024
        private const val MAX_PORTABLE_FILE_BYTES = 12 * 1024 * 1024
        private const val REQUEST_DEVICE_UNLOCK = 7299
        private const val REQUEST_EXPORT = 7301
        private const val REQUEST_IMPORT = 7302
        private const val REQUEST_BOOK_PDF_EXPORT = 7303
        private const val REQUEST_DEVICE_TRANSFER = 7306
        private const val REQUEST_BOOK_EPUB_EXPORT = 7307
        private const val REQUEST_ANOUARX_EXPORT = 7304
        private const val REQUEST_ANOUARX_IMPORT = 7305
        private const val MAX_BOOK_PDF_CHARACTERS = 600_000L
        private const val MAX_BOOK_PDF_PAGES = 400
        private const val MAX_BOOK_PDF_BYTES = 24 * 1024 * 1024
        private const val MAX_BOOK_EPUB_BYTES = 32 * 1024 * 1024
        private const val BOOK_PDF_PAGE_WIDTH = 595
        private const val BOOK_PDF_PAGE_HEIGHT = 842
        private const val BOOK_PDF_MARGIN = 46
        private const val BOOK_PDF_FOOTER_HEIGHT = 48
        private val ALLOWED_TYPES = setOf("poem", "text", "idea")
    }
}


/** Small path-drawn Android icons for the notebook toolbar (no emoji glyphs). */
private class NativeNotebookToolbarGlyphView(
    context: android.content.Context,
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
        val unit = minOf(width, height).toFloat() * 0.82f / 24f
        if (unit <= 0f) return
        canvas.save()
        canvas.translate((width - 24f * unit) / 2f, (height - 24f * unit) / 2f)
        canvas.scale(unit, unit)
        fun line(x1: Float, y1: Float, x2: Float, y2: Float) =
            canvas.drawLine(x1, y1, x2, y2, paint)
        fun circle(x: Float, y: Float, radius: Float) =
            canvas.drawCircle(x, y, radius, paint)
        fun outline(block: Path.() -> Unit) =
            canvas.drawPath(Path().apply(block), paint)
        when (glyph) {
            "keyboard" -> {
                outline {
                    moveTo(3f, 5f); lineTo(21f, 5f); lineTo(21f, 19f)
                    lineTo(3f, 19f); close()
                }
                for (y in listOf(9f, 12.5f)) {
                    for (x in listOf(6f, 10f, 14f, 18f)) circle(x, y, 0.65f)
                }
                line(8f, 16.5f, 16f, 16.5f)
            }
            "lock" -> {
                outline {
                    moveTo(5f, 10f); lineTo(19f, 10f); lineTo(19f, 21f)
                    lineTo(5f, 21f); close()
                    moveTo(8f, 10f); lineTo(8f, 7f)
                    cubicTo(8f, 1.5f, 16f, 1.5f, 16f, 7f); lineTo(16f, 10f)
                }
                circle(12f, 14.5f, 1f); line(12f, 15.5f, 12f, 18f)
            }
            "shield-lock" -> {
                outline {
                    moveTo(12f, 2f); lineTo(20f, 5f); lineTo(19f, 14f)
                    cubicTo(18f, 18f, 15f, 21f, 12f, 22f)
                    cubicTo(9f, 21f, 6f, 18f, 5f, 14f); lineTo(4f, 5f); close()
                }
                outline {
                    moveTo(9f, 11f); lineTo(15f, 11f); lineTo(15f, 17f)
                    lineTo(9f, 17f); close()
                    moveTo(10f, 11f); lineTo(10f, 9f)
                    cubicTo(10f, 6f, 14f, 6f, 14f, 9f); lineTo(14f, 11f)
                }
                circle(12f, 13.5f, 0.65f)
            }
            "balance" -> {
                line(12f, 3f, 12f, 21f); line(6f, 21f, 18f, 21f)
                line(5f, 7f, 19f, 7f); line(7f, 7f, 4f, 15f); line(7f, 7f, 10f, 15f)
                line(17f, 7f, 14f, 15f); line(17f, 7f, 20f, 15f)
                outline { moveTo(2.5f, 15f); cubicTo(3.5f, 18f, 10.5f, 18f, 11.5f, 15f) }
                outline { moveTo(12.5f, 15f); cubicTo(13.5f, 18f, 20.5f, 18f, 21.5f, 15f) }
            }
            "archive" -> {
                outline {
                    moveTo(3f, 5f); lineTo(21f, 5f); lineTo(21f, 9f)
                    lineTo(3f, 9f); close()
                    moveTo(5f, 9.5f); lineTo(5f, 20f); lineTo(19f, 20f); lineTo(19f, 9.5f)
                }
                line(9f, 13f, 15f, 13f); line(9f, 16.5f, 15f, 16.5f)
            }
            "radio" -> {
                outline {
                    moveTo(5f, 8.5f); lineTo(19f, 8.5f)
                    cubicTo(20.4f, 8.5f, 21.5f, 9.6f, 21.5f, 11f)
                    lineTo(21.5f, 18.5f)
                    cubicTo(21.5f, 19.9f, 20.4f, 21f, 19f, 21f)
                    lineTo(5f, 21f)
                    cubicTo(3.6f, 21f, 2.5f, 19.9f, 2.5f, 18.5f)
                    lineTo(2.5f, 11f)
                    cubicTo(2.5f, 9.6f, 3.6f, 8.5f, 5f, 8.5f); close()
                    moveTo(5f, 5.5f); lineTo(18f, 2.5f)
                }
                line(5f, 12f, 10f, 12f); circle(16.5f, 15.2f, 3f)
            }
            "theme" -> {
                circle(12f, 12f, 4.1f)
                line(12f, 1.7f, 12f, 4f); line(12f, 20f, 12f, 22.3f)
                line(1.7f, 12f, 4f, 12f); line(20f, 12f, 22.3f, 12f)
                line(4.6f, 4.6f, 6.3f, 6.3f); line(17.7f, 17.7f, 19.4f, 19.4f)
                line(17.7f, 6.3f, 19.4f, 4.6f); line(4.6f, 19.4f, 6.3f, 17.7f)
            }
            "tools" -> outline {
                moveTo(4f, 4f); lineTo(10f, 4f); lineTo(10f, 10f); lineTo(4f, 10f); close()
                moveTo(14f, 4f); lineTo(20f, 4f); lineTo(20f, 10f); lineTo(14f, 10f); close()
                moveTo(4f, 14f); lineTo(10f, 14f); lineTo(10f, 20f); lineTo(4f, 20f); close()
                moveTo(14f, 14f); lineTo(20f, 14f); lineTo(20f, 20f); lineTo(14f, 20f); close()
            }
            "back" -> {
                line(15.5f, 4f, 8f, 12f); line(8f, 12f, 15.5f, 20f)
                line(8.5f, 12f, 21f, 12f)
            }
            "save" -> {
                outline {
                    moveTo(4f, 3f); lineTo(17f, 3f); lineTo(21f, 7f); lineTo(21f, 21f)
                    lineTo(3f, 21f); lineTo(3f, 4f); close()
                    moveTo(7f, 3.5f); lineTo(7f, 9f); lineTo(16f, 9f); lineTo(16f, 3.5f)
                }
                outline {
                    moveTo(7f, 21f); lineTo(7f, 14f); lineTo(17f, 14f); lineTo(17f, 21f)
                }
            }
            "list" -> {
                line(8f, 6f, 21f, 6f); line(8f, 12f, 21f, 12f); line(8f, 18f, 21f, 18f)
                circle(4f, 6f, 0.8f); circle(4f, 12f, 0.8f); circle(4f, 18f, 0.8f)
            }
            "plus" -> {
                line(12f, 4f, 12f, 20f); line(4f, 12f, 20f, 12f)
            }
            "type" -> {
                outline {
                    moveTo(5f, 3f); lineTo(16f, 3f); lineTo(21f, 8f); lineTo(21f, 21f)
                    lineTo(5f, 21f); close()
                    moveTo(16f, 3f); lineTo(16f, 8f); lineTo(21f, 8f)
                }
                line(8f, 13f, 18f, 13f); line(8f, 17f, 16f, 17f)
            }
            "quote" -> {
                outline {
                    moveTo(4f, 6f); cubicTo(4f, 3.5f, 8.5f, 3.5f, 8.5f, 6f)
                    lineTo(8.5f, 11f); lineTo(3.5f, 11f); close()
                    moveTo(14f, 6f); cubicTo(14f, 3.5f, 18.5f, 3.5f, 18.5f, 6f)
                    lineTo(18.5f, 11f); lineTo(13.5f, 11f); close()
                }
                line(6f, 11f, 4.5f, 17f); line(16f, 11f, 14.5f, 17f)
            }
            "read" -> {
                outline {
                    moveTo(3f, 5f); cubicTo(7f, 3f, 10f, 4f, 12f, 7f)
                    lineTo(12f, 21f); cubicTo(9f, 18f, 6f, 17f, 3f, 18f); close()
                    moveTo(21f, 5f); cubicTo(17f, 3f, 14f, 4f, 12f, 7f)
                    lineTo(12f, 21f); cubicTo(15f, 18f, 18f, 17f, 21f, 18f); close()
                }
            }
            "copy" -> {
                canvas.drawRoundRect(7f, 3f, 20f, 18f, 2f, 2f, paint)
                outline {
                    moveTo(4f, 7f); lineTo(4f, 21f); lineTo(17f, 21f)
                }
            }
            "pen" -> {
                outline {
                    moveTo(4f, 17.5f); lineTo(16.8f, 4.7f)
                    cubicTo(17.7f, 3.8f, 19.2f, 3.8f, 20.1f, 4.7f)
                    cubicTo(21f, 5.6f, 21f, 7.1f, 20.1f, 8f)
                    lineTo(7.3f, 20.8f); lineTo(3f, 22f); close()
                }
                line(14.8f, 6.7f, 18.2f, 10.1f)
            }
            "lightbulb" -> {
                outline {
                    moveTo(8.5f, 17f)
                    cubicTo(8.5f, 15f, 6f, 13.8f, 6f, 10.5f)
                    cubicTo(6f, 6.8f, 8.7f, 4f, 12f, 4f)
                    cubicTo(15.3f, 4f, 18f, 6.8f, 18f, 10.5f)
                    cubicTo(18f, 13.8f, 15.5f, 15f, 15.5f, 17f)
                    close()
                }
                line(9f, 19f, 15f, 19f)
                line(9.5f, 21f, 14.5f, 21f)
                line(12f, 1.8f, 12f, 3f)
            }
        }
        canvas.restore()
    }
}
