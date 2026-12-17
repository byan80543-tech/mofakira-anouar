package com.anwar.mofakira

import android.Manifest
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.content.ComponentName
import android.content.ClipData
import android.content.ClipboardManager
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.graphics.Color
import android.graphics.Paint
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
import android.text.style.TabStopSpan
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebView
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.fragment.app.FragmentActivity
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaService
import com.anwar.anwarx.MainActivity as AnouarXReaderActivity
import com.google.common.util.concurrent.ListenableFuture
import java.util.concurrent.Executor
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.SecureRandom
import java.text.DateFormat
import java.util.Date
import java.util.Calendar
import java.util.Locale
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.UserNotAuthenticatedException

/**
 * First native notebook milestone: private plain-text poems, texts and ideas.
 *
 * The previous encrypted Web/PWA vault is deliberately not accessed or changed.
 * Native records use an independent Android Keystore key and a verified,
 * encrypted backup-before-replace write sequence.
 */
class NativeNotebookActivity : FragmentActivity() {
    private data class HistoryVersion(
        val title: String,
        val type: String,
        val text: String,
        val updatedAt: Long,
        val font: String,
        val sizeSp: Int,
        val textColor: Int,
        val paper: String,
        val pinned: Boolean,
        val richHtml: String = ""
    )

    private data class Note(
        val id: String,
        val title: String,
        val type: String,
        val text: String,
        val pinned: Boolean,
        val updatedAt: Long,
        val font: String,
        val sizeSp: Int,
        val textColor: Int,
        val paper: String,
        val history: List<HistoryVersion> = emptyList(),
        val richHtml: String = ""
    )

    private val navy = Color.rgb(9, 38, 77)
    private val green = Color.rgb(13, 59, 50)
    private val gold = Color.rgb(201, 169, 106)
    private val cream = Color.rgb(247, 243, 234)
    private val ink = Color.rgb(35, 48, 58)
    private val muted = Color.rgb(101, 112, 120)
    private val border = Color.rgb(224, 216, 200)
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

    private val notes = mutableListOf<Note>()
    private var activeFilter = "all"
    private var storageAvailable = true
    private var storageMessage = ""
    private var renderLimit = PAGE_SIZE
    private var pendingExportJson: String? = null
    private var pendingImportJson: String? = null
    private var pendingBookPdf: ByteArray? = null
    private var prosodyAnalysisPending = false
    private var prosodyWebView: WebView? = null
    private var prosodyRuntime: NativeProsodyRuntime? = null
    private var prosodyHost: FrameLayout? = null

    private lateinit var rootContent: LinearLayout
    private lateinit var noteContainer: LinearLayout
    private lateinit var filterContainer: LinearLayout
    private lateinit var searchInput: EditText
    private lateinit var countLabel: TextView
    private lateinit var streakLabel: TextView
    private lateinit var addButton: TextView
    private lateinit var moreButton: TextView
    private lateinit var storageNotice: TextView
    private lateinit var importButton: TextView
    private lateinit var exportButton: TextView
    private var radioToolbarButton: TextView? = null
    private var radioController: MediaController? = null
    private var radioControllerFuture: ListenableFuture<MediaController>? = null
    private var radioActionPending = false
    private var pendingSpeechEditor: EditText? = null
    private var notebookOpened = false
    private var authenticated = false
    private var externalActivityPending = false
    private var authenticationRequiredOnResume = false
    private val radioMainExecutor = Executor { command -> runOnUiThread(command) }
    private val radioPlayerListener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) = syncRadioToolbarState()
        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) = syncRadioToolbarState()
        override fun onPlaybackStateChanged(playbackState: Int) = syncRadioToolbarState()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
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
            setBackgroundColor(Color.rgb(247, 243, 234))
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

        try {
            ensureAuthBoundKeystoreKey()
        } catch (error: Exception) {
            val message = error.message
                ?: "تعذّر تجهيز مفتاح الحماية المرتبط بقفل الجهاز. لم نعرض الملاحظات."
            Toast.makeText(this, message, Toast.LENGTH_LONG).show()
            finish()
            return
        }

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
        try {
            loadNotes()
        } catch (error: Exception) {
            storageAvailable = false
            storageMessage = "تعذّر التحقق من سجل الكتابة المشفر. أوقفنا التعديل حمايةً لبياناتك، ولم نحذف السجل."
        }

        val screen = buildScreen()
        val nativeRoot = FrameLayout(this)
        nativeRoot.addView(
            screen,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        prosodyHost = nativeRoot
        setContentView(nativeRoot)
        applySavedAppearance(screen)
        renderFilters()
        renderNotes()
        if (intent.getBooleanExtra(EXTRA_OPEN_NEW_POEM, false)) {
            intent.removeExtra(EXTRA_OPEN_NEW_POEM)
            showEditor(null)
        }
    }

    override fun onStop() {
        super.onStop()
        if (authenticated && !externalActivityPending && !isChangingConfigurations && !isFinishing) {
            authenticated = false
            destroyProsodyRuntime()
            notebookOpened = false
            authenticationRequiredOnResume = true
            notes.clear()
            pendingExportJson = null
            pendingImportJson = null
            pendingSpeechEditor = null
            setContentView(TextView(this).apply {
                text = "مفكرة أنوار\nالمساحة الخاصة مقفلة. تحقق للمتابعة."
                textSize = 16f
                setTextColor(navy)
                gravity = Gravity.CENTER
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setBackgroundColor(Color.rgb(247, 243, 234))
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
        destroyProsodyRuntime()
        notes.clear()
        pendingExportJson = null
        pendingImportJson = null
        pendingSpeechEditor = null
        setContentView(TextView(this).apply {
            text = "مفكرة أنوار\nالمفكرة مقفلة. تحقق بالنمط أو رمز الجهاز للمتابعة."
            textSize = 16f
            setTextColor(navy)
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.rgb(247, 243, 234))
        })
        authenticateBeforeOpening()
    }

    private fun buildScreen(): View {
        val shell = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.rgb(233, 236, 241))
        }

        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(7), dp(7), dp(7), dp(7))
            background = rounded(intArrayOf(Color.rgb(8, 38, 76), Color.rgb(23, 77, 118)), 0)
        }
        toolbar.addView(
            toolbarIconButton("🛡️", "قفل المفكرة وطلب النمط") {
                lockNotebookAndAuthenticate()
            },
            LinearLayout.LayoutParams(dp(39), dp(42))
        )

        val brand = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setPadding(dp(5), 0, dp(5), 0)
        }
        brand.addView(text("مفكرة أنوار", 20f, Color.rgb(255, 242, 197), true).apply {
            gravity = Gravity.CENTER
            textAlignment = View.TEXT_ALIGNMENT_CENTER
        }, LinearLayout.LayoutParams(0, dp(42), 1f))
        brand.addView(text("✒", 23f, Color.rgb(231, 193, 109), true).apply {
            gravity = Gravity.CENTER
        }, LinearLayout.LayoutParams(dp(27), dp(42)))
        toolbar.addView(brand, LinearLayout.LayoutParams(0, dp(44), 1f))

        toolbar.addView(toolbarIconButton("▤", "أرشيف أنوار") {
            showArchiveMenu()
        }, LinearLayout.LayoutParams(dp(39), dp(42)))
        radioToolbarButton = toolbarIconButton("📻", "تشغيل إذاعة القرآن") {
            toggleRadioPlayback()
        }
        toolbar.addView(radioToolbarButton, LinearLayout.LayoutParams(dp(39), dp(42)))
        toolbar.addView(toolbarIconButton("☼", "تبديل الوضع الليلي والنهاري") {
            toggleNotebookTheme(shell)
        }, LinearLayout.LayoutParams(dp(39), dp(42)))
        toolbar.addView(toolbarIconButton("🎨", "تغيير ألوان المفكرة") {
            showPalettePicker(shell)
        }, LinearLayout.LayoutParams(dp(39), dp(42)))
        shell.addView(toolbar)

        val serviceRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(9), dp(6), dp(9), dp(6))
            setBackgroundColor(Color.rgb(225, 237, 248))
        }
        val prayerButton = actionButton(
            "🕌  مواقيت الصلاة والأذان",
            Color.rgb(239, 245, 251),
            Color.rgb(35, 59, 80)
        ) {
            startActivity(Intent(this@NativeNotebookActivity, NativePrayerActivity::class.java))
        }.apply {
            textSize = 12f
            setPadding(dp(5), dp(8), dp(5), dp(8))
            background = rounded(intArrayOf(Color.rgb(245, 249, 253), Color.rgb(229, 239, 249)), 25, Color.rgb(205, 218, 231))
            contentDescription = "مواقيت الصلاة والأذان"
        }
        val serviceButton = actionButton(
            "🌷  الخدمات القرآنية والدينية  ⌄",
            Color.rgb(239, 245, 251),
            Color.rgb(35, 59, 80)
        ) {
            startActivity(Intent(this@NativeNotebookActivity, ReligiousGateActivity::class.java))
        }.apply {
            textSize = 12f
            setPadding(dp(5), dp(8), dp(5), dp(8))
            background = rounded(intArrayOf(Color.rgb(245, 249, 253), Color.rgb(229, 239, 249)), 25, Color.rgb(205, 218, 231))
            contentDescription = "الخدمات القرآنية والدينية"
        }
        serviceRow.addView(prayerButton, LinearLayout.LayoutParams(0, dp(42), 1f).apply {
            marginEnd = dp(4)
        })
        serviceRow.addView(serviceButton, LinearLayout.LayoutParams(0, dp(42), 1f).apply {
            marginStart = dp(4)
        })
        shell.addView(serviceRow)

        val scroll = ScrollView(this).apply {
            setBackgroundColor(Color.rgb(233, 236, 241))
            isFillViewport = true
            clipToPadding = false
        }
        rootContent = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(13), dp(12), dp(13), dp(18))
        }
        scroll.addView(rootContent)

        countLabel = text("", 1f, muted)
        countLabel.visibility = View.GONE
        rootContent.addView(countLabel)

        storageNotice = text("", 11f, Color.rgb(133, 63, 43), true)
        storageNotice.setPadding(dp(12), dp(10), dp(12), dp(10))
        storageNotice.background = rounded(intArrayOf(Color.rgb(255, 244, 234), Color.rgb(255, 244, 234)), 11, Color.rgb(224, 184, 157))
        storageNotice.visibility = View.GONE
        rootContent.addView(storageNotice, marginBottom(9))

        searchInput = EditText(this).apply {
            hint = "ابحث…"
            textSize = 16f
            setSingleLine(true)
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            textAlignment = View.TEXT_ALIGNMENT_VIEW_END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            setPadding(dp(13), dp(12), dp(13), dp(12))
            background = rounded(intArrayOf(Color.rgb(235, 238, 243), Color.rgb(235, 238, 243)), 11, Color.rgb(211, 216, 224))
            addTextChangedListener(object : android.text.TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                    renderNotes()
                }
                override fun afterTextChanged(s: android.text.Editable?) = Unit
            })
        }
        rootContent.addView(searchInput, marginBottom(9))

        filterContainer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            weightSum = 5f
        }
        rootContent.addView(filterContainer, marginBottom(8))

        streakLabel = text("", 14f, navy, true)
        streakLabel.setPadding(dp(12), dp(11), dp(12), dp(11))
        streakLabel.background = rounded(intArrayOf(Color.rgb(219, 230, 246), Color.rgb(219, 230, 246)), 10)
        streakLabel.visibility = View.GONE
        rootContent.addView(streakLabel, marginBottom(10))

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

        addButton = actionButton("+ عمل جديد", Color.rgb(43, 87, 154), Color.WHITE) {
            showEditor(null)
        }.apply {
            textSize = 18f
            setPadding(dp(12), dp(14), dp(12), dp(14))
            background = rounded(intArrayOf(Color.rgb(43, 87, 154), Color.rgb(43, 87, 154)), 9)
        }
        shell.addView(addButton, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(58)
        ).apply {
            marginStart = dp(13)
            marginEnd = dp(13)
            topMargin = dp(7)
            bottomMargin = dp(8)
        })
        return shell
    }

    private fun toolbarIconButton(glyph: String, label: String, onClick: () -> Unit): TextView =
        TextView(this).apply {
            text = glyph
            textSize = if (glyph == "🔒" || glyph == "📻" || glyph == "🎨") 21f else 23f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            textAlignment = View.TEXT_ALIGNMENT_CENTER
            background = rounded(intArrayOf(Color.rgb(37, 78, 119), Color.rgb(37, 78, 119)), 10, Color.rgb(199, 169, 106))
            contentDescription = label
            isClickable = true
            isFocusable = true
            setOnClickListener { onClick() }
        }

    private fun toggleRadioPlayback() {
        if (radioActionPending) return
        radioActionPending = true
        val current = radioController
        if (current != null) {
            performRadioToggle(current)
            return
        }

        val token = SessionToken(this, ComponentName(this, NativeMediaService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        radioControllerFuture = future
        future.addListener({
            try {
                val connected = future.get()
                radioControllerFuture = null
                if (isFinishing || isDestroyed) {
                    connected.release()
                    radioActionPending = false
                    return@addListener
                }
                radioController = connected
                connected.addListener(radioPlayerListener)
                performRadioToggle(connected)
            } catch (error: Exception) {
                radioControllerFuture = null
                radioActionPending = false
                Toast.makeText(this, "تعذّر الاتصال بمشغل إذاعة أنوار.", Toast.LENGTH_LONG).show()
                syncRadioToolbarState()
            }
        }, radioMainExecutor)
    }

    private fun performRadioToggle(controller: MediaController) {
        val currentItem = controller.currentMediaItem
        val isRadio = currentItem?.mediaId?.startsWith("radio:") == true
        if (isRadio) {
            if (controller.isPlaying) {
                controller.pause()
                Toast.makeText(this, "تم إيقاف الإذاعة مؤقتًا.", Toast.LENGTH_SHORT).show()
            } else {
                if (controller.playbackState == Player.STATE_IDLE ||
                    controller.playbackState == Player.STATE_ENDED) {
                    controller.prepare()
                }
                controller.play()
                Toast.makeText(this, "جارٍ استئناف إذاعة أنوار.", Toast.LENGTH_SHORT).show()
            }
            radioActionPending = false
            syncRadioToolbarState()
            return
        }

        val station = NativeMediaCatalog.quickRadioStation()
        val item = MediaItem.Builder()
            .setMediaId("radio:" + station.url)
            .setUri(station.url)
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(station.name)
                    .setArtist("إذاعات مفكرة أنوار")
                    .setAlbumTitle("بث مباشر")
                    .build()
            )
            .build()
        controller.setMediaItem(item)
        controller.prepare()
        controller.play()
        radioActionPending = false
        syncRadioToolbarState()
        Toast.makeText(this, "بدأ تشغيل إذاعة القرآن.", Toast.LENGTH_SHORT).show()
    }

    private fun syncRadioToolbarState() {
        val active = radioController?.let { controller ->
            controller.isPlaying && controller.currentMediaItem?.mediaId?.startsWith("radio:") == true
        } == true
        radioToolbarButton?.apply {
            isActivated = active
            contentDescription = if (active) "إيقاف إذاعة القرآن مؤقتًا" else "تشغيل إذاعة القرآن"
            alpha = if (active) 1f else 0.9f
            background = rounded(
                intArrayOf(
                    if (active) Color.rgb(13, 83, 70) else Color.rgb(37, 78, 119),
                    if (active) Color.rgb(13, 83, 70) else Color.rgb(37, 78, 119)
                ),
                10,
                Color.rgb(199, 169, 106)
            )
        }
    }

    override fun onResume() {
        super.onResume()
        if (authenticationRequiredOnResume) {
            authenticationRequiredOnResume = false
            authenticateBeforeOpening()
            return
        }
        syncRadioToolbarState()
    }

    override fun onDestroy() {
        radioController?.removeListener(radioPlayerListener)
        radioController?.release()
        radioController = null
        radioControllerFuture?.cancel(false)
        radioControllerFuture = null
        pendingSpeechEditor = null
        destroyProsodyRuntime()
        super.onDestroy()
    }

    private fun destroyProsodyRuntime() {
        prosodyRuntime?.destroy()
        prosodyRuntime = null
        prosodyWebView?.let { view ->
            runCatching {
                (view.parent as? ViewGroup)?.removeView(view)
                view.stopLoading()
                view.destroy()
            }
        }
        prosodyWebView = null
        prosodyHost = null
    }

    private fun ensureProsodyRuntime(): NativeProsodyRuntime? {
        prosodyRuntime?.let { return it }
        if (!authenticated || isFinishing || isDestroyed) return null
        val host = prosodyHost ?: return null
        val view = WebView(this).apply {
            visibility = View.INVISIBLE
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        }
        host.addView(view, FrameLayout.LayoutParams(1, 1))
        prosodyWebView = view
        return NativeProsodyRuntime(this, view).also { runtime ->
            prosodyRuntime = runtime
            runtime.attach()
        }
    }

    private fun analyzeNativeProsody(source: String, selectedType: String) {
        if (selectedType != "poem") {
            Toast.makeText(this, "اختر نوع العمل «قصيدة» لتحليل الوزن والقافية.", Toast.LENGTH_LONG).show()
            return
        }
        if (source.isBlank()) {
            Toast.makeText(this, "اكتب شطرًا أو قصيدة قبل التحليل.", Toast.LENGTH_SHORT).show()
            return
        }
        val runtime = ensureProsodyRuntime() ?: run {
            Toast.makeText(this, "تعذر تهيئة محرك ميزان أنوار المحلي.", Toast.LENGTH_LONG).show()
            return
        }
        if (prosodyAnalysisPending) return
        prosodyAnalysisPending = true
        runtime.analyze(source) { result ->
            prosodyAnalysisPending = false
            if (isFinishing || isDestroyed || !authenticated) return@analyze
            if (!result.success) {
                Toast.makeText(
                    this,
                    result.error ?: "تعذر إكمال تحليل النص.",
                    Toast.LENGTH_LONG
                ).show()
                return@analyze
            }
            val report = buildString {
                append("البحر: ")
                append(result.meterName.ifBlank { "غير محسوم" })
                append("\n\n")
                append(result.meterMessage)
                append("\n\nالقافية والروي\n")
                if (!result.rawiLetter.isNullOrBlank()) {
                    append("الروي: ")
                    append(result.rawiLetter)
                    append("\n")
                }
                append(result.qafiyaMessage)
                if (!result.isSingleHemistich && result.verseCount > 0) {
                    append("\n\nالأبيات المتوافقة: ")
                    append(result.compatibleVerses)
                    append(" من ")
                    append(result.verseCount)
                }
            }
            AlertDialog.Builder(this)
                .setTitle(if (result.isSingleHemistich) "قراءة الشطر" else "نتيجة ميزان أنوار")
                .setMessage(report)
                .setPositiveButton("إغلاق", null)
                .show()
        }
    }

    private fun showArchiveMenu() {
        val choices = arrayOf(
            "مكتبة الأعمال AnouarX",
            "إنشاء كتاب PDF من الأعمال",
            "تصدير نسخة مشفرة",
            "استيراد نسخة مشفرة",
            "فتح الخدمات الكاملة"
        )
        AlertDialog.Builder(this)
            .setTitle("أرشيف أنوار")
            .setItems(choices) { _, which ->
                when (which) {
                    0 -> startActivity(Intent(this, AnouarXReaderActivity::class.java))
                    1 -> showNativeBookExportOptions()
                    2 -> exportPortableBackup()
                    3 -> selectBackupFile()
                    4 -> startActivity(Intent(this, LegacyWebActivity::class.java))
                }
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun showNativeBookExportOptions() {
        if (!storageAvailable) {
            Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
            return
        }
        if (notes.isEmpty()) {
            Toast.makeText(this, "لا توجد أعمال محفوظة لإنشاء كتاب.", Toast.LENGTH_SHORT).show()
            return
        }
        val labels = arrayOf("كل الأعمال المحفوظة", "القصائد فقط", "النصوص والأفكار")
        AlertDialog.Builder(this)
            .setTitle("إنشاء كتاب PDF")
            .setMessage("اختر الأعمال التي تريد جمعها في كتاب واحد على جهازك.")
            .setSingleChoiceItems(labels, 0) { dialog, which ->
                dialog.dismiss()
                val selected = when (which) {
                    1 -> notes.filter { it.type == "poem" }
                    2 -> notes.filter { it.type == "text" || it.type == "idea" }
                    else -> notes.toList()
                }.sortedBy { it.updatedAt }
                exportNativeBookPdf(selected)
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun exportNativeBookPdf(selectedNotes: List<Note>) {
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
                if (isFinishing || isDestroyed) return@runOnUiThread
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

    private fun buildNativeBookPdf(selectedNotes: List<Note>, bookTitle: String): ByteArray {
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
        try {
            contentResolver.openOutputStream(uri, "w")?.use { output ->
                output.write(bytes)
                output.flush()
            } ?: throw IllegalStateException("تعذّر فتح ملف الكتاب للكتابة.")
            val readBack = contentResolver.openInputStream(uri)?.use { input ->
                readLimited(input, MAX_BOOK_PDF_BYTES)
            } ?: throw IllegalStateException("تعذّرت مراجعة كتاب PDF بعد الحفظ.")
            require(readBack.contentEquals(bytes)) {
                "لم تتطابق مراجعة ملف الكتاب مع النسخة التي أُنشئت."
            }
            pendingBookPdf = null
            Toast.makeText(this, "تم حفظ كتاب PDF والتحقق من الملف.", Toast.LENGTH_LONG).show()
        } catch (error: Exception) {
            pendingBookPdf = null
            Toast.makeText(this, error.message ?: "تعذّر حفظ كتاب PDF.", Toast.LENGTH_LONG).show()
        }
    }

    private fun applySavedAppearance(shell: View) {
        val dark = preferences.getBoolean("night_mode", false)
        val savedPalette = preferences.getInt("palette_color", Color.rgb(233, 236, 241))
        val background = if (dark) Color.rgb(27, 29, 34) else savedPalette
        shell.setBackgroundColor(background)
        rootContent.setBackgroundColor(background)
        val bars = if (dark) Color.rgb(18, 25, 35) else Color.rgb(8, 38, 76)
        window.statusBarColor = bars
        window.navigationBarColor = bars
    }

    private fun toggleNotebookTheme(shell: View) {
        val dark = !preferences.getBoolean("night_mode", false)
        preferences.edit().putBoolean("night_mode", dark).apply()
        applySavedAppearance(shell)
        Toast.makeText(this, if (dark) "الوضع الليلي" else "الوضع النهاري", Toast.LENGTH_SHORT).show()
    }

    private fun showPalettePicker(shell: View) {
        val labels = arrayOf("أزرق هادئ", "أخضر مريح", "بنفسجي", "وردي ناعم", "عنبر دافئ", "رمادي أنيق")
        val colors = intArrayOf(
            Color.rgb(233, 236, 241),
            Color.rgb(234, 241, 236),
            Color.rgb(240, 237, 245),
            Color.rgb(246, 237, 239),
            Color.rgb(244, 240, 230),
            Color.rgb(233, 237, 240)
        )
        AlertDialog.Builder(this)
            .setTitle("تخصيص ألوان المفكرة")
            .setItems(labels) { _, which ->
                preferences.edit().putInt("palette_color", colors[which]).apply()
                if (!preferences.getBoolean("night_mode", false)) {
                    shell.setBackgroundColor(colors[which])
                    rootContent.setBackgroundColor(colors[which])
                }
            }
            .setNegativeButton("إغلاق", null)
            .show()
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

    private fun renderFilters() {
        filterContainer.removeAllViews()
        val filters = listOf(
            "all" to "الكل",
            "poem" to "قصائد",
            "text" to "نصوص",
            "idea" to "أفكار",
            "pinned" to "⭐ المثبتة"
        )
        filters.forEach { (key, label) ->
            val selected = activeFilter == key
            val chip = actionButton(
                label,
                if (selected) Color.rgb(43, 87, 154) else Color.WHITE,
                if (selected) Color.WHITE else ink
            ) {
                activeFilter = key
                renderFilters()
                renderNotes()
            }
            chip.textSize = 11f
            chip.maxLines = 1
            chip.setPadding(dp(2), dp(5), dp(2), dp(5))
            chip.background = rounded(
                intArrayOf(if (selected) Color.rgb(43, 87, 154) else Color.WHITE, if (selected) Color.rgb(43, 87, 154) else Color.WHITE),
                22,
                if (selected) Color.rgb(43, 87, 154) else border
            )
            filterContainer.addView(chip, LinearLayout.LayoutParams(
                0,
                dp(38),
                1f
            ).apply {
                marginEnd = dp(2)
                marginStart = dp(2)
            })
        }
    }

    private fun renderNotes(keepPage: Boolean = false) {
        if (!::noteContainer.isInitialized) return
        if (!keepPage) renderLimit = PAGE_SIZE
        noteContainer.removeAllViews()
        val query = if (::searchInput.isInitialized) searchInput.text.toString().trim().lowercase(Locale.ROOT) else ""
        val filtered = notes
            .filter { note ->
                val typeMatches = activeFilter == "all" ||
                    (activeFilter == "pinned" && note.pinned) ||
                    note.type == activeFilter
                val queryMatches = query.isBlank() ||
                    note.title.lowercase(Locale.ROOT).contains(query) ||
                    note.text.lowercase(Locale.ROOT).contains(query)
                typeMatches && queryMatches
            }
            .sortedWith(compareByDescending<Note> { it.pinned }.thenByDescending { it.updatedAt })

        countLabel.text = "الأعمال المحفوظة على هذا الجهاز: " + notes.size
        val activeStreak = writingStreakDays()
        streakLabel.visibility = if (activeStreak > 0) View.VISIBLE else View.GONE
        streakLabel.text = when (activeStreak) {
            1 -> "🔥 تكتب منذ يوم واحد"
            else -> "🔥 تكتب منذ " + activeStreak + " أيام متتالية"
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

    private fun noteCard(note: Note): View {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = paperBackground(note.paper, 15)
            elevation = dp(1).toFloat()
            isClickable = true
            isFocusable = true
            setOnClickListener { showEditor(note) }
        }

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val typeLabel = text(typeIcon(note.type) + "  " + typeName(note.type), 10f, muted)
        top.addView(typeLabel, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(text(if (note.pinned) "⭐ مثبتة" else "", 10f, gold, true))
        card.addView(top)

        card.addView(text(
            note.title.ifBlank { "بلا عنوان" },
            16f, green, true, top = 7, bottom = 5
        ))
        val preview = note.text.replace(Regex("\\s+"), " ").trim().take(190)
        val previewText = text(
            preview.ifBlank { "لا يوجد محتوى نصي" },
            12f, note.textColor
        ).apply { typeface = fontTypeface(note.font) }
        card.addView(previewText)
        card.addView(text(formatDate(note.updatedAt), 10f, muted, top = 8))

        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        actions.addView(actionButton("فتح وتحرير", Color.rgb(235, 242, 237), green) {
            showEditor(note)
        }, LinearLayout.LayoutParams(0, dp(38), 1f).apply { marginEnd = dp(3) })
        actions.addView(actionButton(if (note.pinned) "إلغاء التثبيت" else "تثبيت", Color.rgb(250, 246, 234), navy) {
            togglePin(note)
        }, LinearLayout.LayoutParams(0, dp(38), 1f).apply {
            marginStart = dp(3)
            marginEnd = dp(3)
        })
        actions.addView(actionButton("حذف", Color.rgb(250, 238, 235), Color.rgb(143, 62, 52)) {
            confirmDelete(note)
        }, LinearLayout.LayoutParams(0, dp(38), 1f).apply { marginStart = dp(3) })
        if (!storageAvailable) actions.visibility = View.GONE
        card.addView(actions, marginTop(10))
        val historyButton = actionButton(
            "سجل الإصدارات · " + note.history.size,
            Color.rgb(247, 243, 234),
            navy
        ) { showHistory(note) }.apply {
            textSize = 11f
            alpha = if (note.history.isEmpty()) 0.72f else 1f
            isEnabled = storageAvailable
        }
        card.addView(historyButton, marginTop(7))
        return card
    }

    private fun showEditor(existing: Note?) {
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
        var selectedHighlight = Color.rgb(255, 242, 168)

        val titleInput = EditText(this).apply {
            setText(existing?.title.orEmpty())
            hint = "عنوان العمل (اختياري)"
            textSize = 15f
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            textAlignment = View.TEXT_ALIGNMENT_VIEW_END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            filters = arrayOf(InputFilter.LengthFilter(MAX_TITLE_LENGTH))
            setPadding(dp(12), dp(10), dp(12), dp(10))
            background = rounded(intArrayOf(Color.WHITE, Color.WHITE), 11, border)
        }

        val initialContent: CharSequence = if (existing?.richHtml.isNullOrBlank()) {
            existing?.text.orEmpty()
        } else {
            richHtmlToText(existing?.richHtml.orEmpty())
        }
        val bodyInput = EditText(this).apply {
            setText(initialContent)
            hint = "ابدأ الكتابة هنا…"
            textSize = selectedTextSize.toFloat()
            setTextColor(selectedTextColor)
            typeface = fontTypeface(selectedFont)
            setHintTextColor(muted)
            gravity = Gravity.TOP or Gravity.END
            textAlignment = View.TEXT_ALIGNMENT_VIEW_END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or
                InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            minLines = 12
            maxLines = 60
            setHorizontallyScrolling(false)
            filters = arrayOf(InputFilter.LengthFilter(MAX_CONTENT_LENGTH))
            setLineSpacing(dp(5).toFloat(), 1.05f)
            setPadding(dp(15), dp(14), dp(15), dp(14))
            background = paperBackground(selectedPaper, 12)
        }

        val stats = text("", 10f, muted, top = 5, bottom = 3)
        var editorTts: TextToSpeech? = null
        val toolForm = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(7), dp(14), dp(8))
        }

        fun selectedLineRange(): Pair<Int, Int> {
            val value = bodyInput.text
            val length = value.length
            var start = Selection.getSelectionStart(value).coerceIn(0, length)
            var end = Selection.getSelectionEnd(value).coerceIn(0, length)
            if (start > end) {
                val swap = start
                start = end
                end = swap
            }
            val lineStart = value.toString().lastIndexOf('\n', (start - 1).coerceAtLeast(0))
                .let { if (it < 0) 0 else it + 1 }
            val lineEndFound = value.toString().indexOf('\n', end)
            val lineEnd = if (lineEndFound < 0) length else lineEndFound + 1
            return if (start == end) lineStart to lineEnd else start to end
        }

        fun applyInlineSpan(span: Any) {
            val editable = bodyInput.text
            val (start, end) = selectedLineRange()
            if (end <= start) {
                Toast.makeText(this, "حدد النص أولًا لتطبيق التنسيق.", Toast.LENGTH_SHORT).show()
                return
            }
            editable.setSpan(span, start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            bodyInput.setSelection(end.coerceAtMost(editable.length))
        }

        fun addToolButton(
            row: LinearLayout,
            label: String,
            selected: Boolean = false,
            width: Int = 74,
            onClick: () -> Unit
        ): TextView {
            val button = actionButton(
                label,
                if (selected) Color.rgb(219, 230, 246) else Color.WHITE,
                if (selected) Color.rgb(43, 87, 154) else ink,
                onClick
            ).apply {
                textSize = 11f
                setPadding(dp(7), dp(7), dp(7), dp(7))
                minHeight = dp(42)
            }
            row.addView(button, LinearLayout.LayoutParams(dp(width), dp(44)).apply {
                marginStart = dp(3)
                marginEnd = dp(3)
            })
            return button
        }

        fun makeToolRow(): LinearLayout = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }

        fun horizontalStrip(row: LinearLayout): HorizontalScrollView =
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                addView(row)
            }

        fun addLabel(label: String) {
            toolForm.addView(text(label, 11f, muted, true, top = 7, bottom = 5))
        }

        val typeRow = makeToolRow()
        fun refreshTypes() {
            typeRow.removeAllViews()
            listOf("poem" to "قصيدة", "text" to "نص", "idea" to "فكرة").forEach { (key, label) ->
                addToolButton(typeRow, label, selectedType == key, width = 0) {
                    selectedType = key
                    refreshTypes()
                }.also {
                    val lp = it.layoutParams as LinearLayout.LayoutParams
                    lp.width = 0
                    lp.weight = 1f
                    it.layoutParams = lp
                }
            }
        }
        refreshTypes()
        addLabel("نوع العمل")
        toolForm.addView(typeRow)

        val styleScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val styleRow = makeToolRow()
        styleScroll.addView(styleRow)
        fun refreshStyleRow() {
            styleRow.removeAllViews()
            addToolButton(styleRow, "الخط\n" + fontLabel(selectedFont), width = 86) {
                showOptionPicker("اختر الخط", fontChoices, selectedFont) { value ->
                    selectedFont = value
                    bodyInput.typeface = fontTypeface(value)
                    refreshStyleRow()
                }
            }
            addToolButton(styleRow, "الحجم\n" + selectedTextSize, width = 72) {
                val sizes = listOf(14, 16, 18, 20, 22, 24, 28, 32, 40, 56)
                    .map { it.toString() to "$it نقطة" }
                showOptionPicker("حجم الكتابة", sizes, selectedTextSize.toString()) { value ->
                    selectedTextSize = value.toInt()
                    bodyInput.textSize = selectedTextSize.toFloat()
                    refreshStyleRow()
                }
            }
            val colorKey = textColorChoices.firstOrNull {
                textColorFor(it.first) == selectedTextColor
            }?.first ?: "ink"
            addToolButton(styleRow, "لون النص\n" + textColorLabel(colorKey), width = 86) {
                showOptionPicker("لون النص", textColorChoices, colorKey) { value ->
                    selectedTextColor = textColorFor(value)
                    val (start, end) = selectedLineRange()
                    if (end > start && Selection.getSelectionStart(bodyInput.text) != Selection.getSelectionEnd(bodyInput.text)) {
                        bodyInput.text.setSpan(
                            ForegroundColorSpan(selectedTextColor),
                            start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                        )
                    } else {
                        bodyInput.setTextColor(selectedTextColor)
                    }
                    refreshStyleRow()
                }
            }
            addToolButton(styleRow, "شكل الورقة\n" + paperLabel(selectedPaper), width = 100) {
                showOptionPicker("شكل صفحة الكتابة", paperChoices, selectedPaper) { value ->
                    selectedPaper = value
                    bodyInput.background = paperBackground(selectedPaper, 12)
                    refreshStyleRow()
                }
            }
        }
        refreshStyleRow()
        addLabel("الخط وشكل الصفحة")
        toolForm.addView(styleScroll, marginBottom(3))

        val inlineRow = makeToolRow()
        addToolButton(inlineRow, "B عريض", width = 72) {
            applyInlineSpan(StyleSpan(Typeface.BOLD))
        }
        addToolButton(inlineRow, "I مائل", width = 72) {
            applyInlineSpan(StyleSpan(Typeface.ITALIC))
        }
        addToolButton(inlineRow, "U تسطير", width = 78) {
            applyInlineSpan(UnderlineSpan())
        }
        addToolButton(inlineRow, "تمييز", width = 74) {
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
                selectedHighlight = colors[value] ?: selectedHighlight
                applyInlineSpan(BackgroundColorSpan(selectedHighlight))
            }
        }
        addLabel("تنسيق النص")
        toolForm.addView(inlineRow)

        val paragraphRow = makeToolRow()
        addToolButton(paragraphRow, "يمين", width = 58) {
            applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_NORMAL)
        }
        addToolButton(paragraphRow, "توسيط", width = 62) {
            applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_CENTER)
        }
        addToolButton(paragraphRow, "يسار", width = 58) {
            applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_OPPOSITE)
        }
        addToolButton(paragraphRow, "ضبط", width = 58) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                bodyInput.justificationMode = Layout.JUSTIFICATION_MODE_INTER_WORD
            } else {
                applyParagraphAlignment(bodyInput, Layout.Alignment.ALIGN_NORMAL)
            }
        }
        addToolButton(paragraphRow, "• قائمة", width = 68) {
            insertListPrefix(bodyInput, "• ")
        }
        addToolButton(paragraphRow, "1. قائمة", width = 72) {
            insertNumberedList(bodyInput)
        }
        addLabel("الفقرات والقوائم")
        toolForm.addView(horizontalStrip(paragraphRow), marginBottom(3))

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

        val writingRow = makeToolRow()
        addToolButton(writingRow, "⚖ الوزن والقافية", width = 112) {
            analyzeNativeProsody(bodyInput.text.toString(), selectedType)
        }
        addToolButton(writingRow, "📜 إدراج بيت", width = 96) {
            insertPoetryCouplet(bodyInput)
            selectedPaper = "poetry"
            bodyInput.background = paperBackground(selectedPaper, 12)
            refreshStyleRow()
        }
        addToolButton(writingRow, "🎙 إلقاء صوتي", width = 104) {
            startPoetryDictation(bodyInput)
        }
        addToolButton(writingRow, "🔊 قراءة النص", width = 96) {
            readEditorAloud()
        }
        addToolButton(writingRow, "📋 نسخ", width = 66) {
            val clipboard = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText(titleInput.text.toString(), bodyInput.text.toString()))
            Toast.makeText(this, "تم نسخ النص.", Toast.LENGTH_SHORT).show()
        }
        addToolButton(writingRow, "💡 إلهام", width = 66) {
            val prompts = listOf(
                "اكتب عن معنى الوفاء حين تختبره الأيام.",
                "ابدأ بيتك بصورة من الطبيعة ثم اختمه بحكمة.",
                "دوّن خاطرة قصيرة عن أثر الكلمة الطيبة.",
                "صف ذكرى صغيرة بقي أثرها في القلب."
            )
            Toast.makeText(this, prompts.random(), Toast.LENGTH_LONG).show()
        }
        addToolButton(writingRow, "✧ تركيز", width = 76) {
            AlertDialog.Builder(this)
                .setTitle("وضع التركيز")
                .setMessage("اكتب بهدوء، ثم احفظ عملك. تبقى أدوات التنسيق متاحة من هذه النافذة.")
                .setPositiveButton("متابعة الكتابة") { _, _ -> bodyInput.requestFocus() }
                .setNegativeButton("إغلاق", null)
                .show()
        }
        addLabel("أدوات الكتابة")
        toolForm.addView(horizontalStrip(writingRow), marginBottom(3))

        val statsTextWatcher = object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                val value = s?.toString().orEmpty()
                val words = Regex("\\\\S+").findAll(value).count()
                val lines = value.lines().filter { it.isNotBlank() }
                val readingMinutes = (words / 180).coerceAtLeast(if (words == 0) 0 else 1)
                val base = words.toString() + " كلمة · قراءة ≈ " + readingMinutes + " د"
                stats.text = if (selectedType == "poem" && lines.isNotEmpty()) {
                    base + " · " + lines.size + " سطرًا"
                } else base
            }
            override fun afterTextChanged(s: Editable?) = Unit
        }
        bodyInput.addTextChangedListener(statsTextWatcher)

        val contentHeading = text("مساحة الكتابة", 12f, muted, true, top = 9, bottom = 5)
        val contentFrame = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(9), dp(8), dp(9), dp(8))
            background = paperBackground(selectedPaper, 13)
        }
        val bodyParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(330)
        )
        contentFrame.addView(bodyInput, bodyParams)

        val form = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(13), dp(8), dp(13), dp(18))
            addView(toolForm, marginBottom(9))
            addView(text("العنوان", 11f, muted, bottom = 5))
            addView(titleInput, marginBottom(7))
            addView(contentHeading)
            addView(contentFrame, marginBottom(5))
            addView(stats)
        }
        val dialogScroll = ScrollView(this).apply {
            addView(form)
            isFillViewport = true
            clipToPadding = false
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle(if (existing == null) "عمل جديد" else "تحرير العمل")
            .setView(dialogScroll)
            .setPositiveButton("حفظ", null)
            .setNegativeButton("إلغاء", null)
            .create()

        dialog.setOnDismissListener {
            editorTts?.stop()
            editorTts?.shutdown()
            editorTts = null
            if (pendingSpeechEditor === bodyInput) pendingSpeechEditor = null
        }
        dialog.setOnShowListener {
            dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
            dialog.window?.setLayout(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
            )
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val title = titleInput.text.toString().trim()
                val body = bodyInput.text.toString().replace("\r\n", "\n").trimEnd()
                if (body.isBlank()) {
                    bodyInput.error = "اكتب المحتوى أولًا"
                    bodyInput.requestFocus()
                    return@setOnClickListener
                }
                if (body.length > MAX_CONTENT_LENGTH) {
                    bodyInput.error = "تجاوز المحتوى الحد المسموح"
                    return@setOnClickListener
                }
                val richHtml = richHtmlFromEditor(bodyInput.text)
                if (richHtml.length > MAX_RICH_HTML_LENGTH) {
                    Toast.makeText(this, "حجم تنسيق العمل كبير جدًا؛ اختصر التنسيق أو قسّم العمل.", Toast.LENGTH_LONG).show()
                    return@setOnClickListener
                }

                val previous = notes.toList()
                val changed = existing != null && (
                    existing.title != title ||
                    existing.type != selectedType ||
                    existing.text != body ||
                    existing.richHtml != richHtml ||
                    existing.font != selectedFont ||
                    existing.sizeSp != selectedTextSize ||
                    existing.textColor != selectedTextColor ||
                    existing.paper != selectedPaper
                )
                val history = existing?.history.orEmpty().toMutableList().apply {
                    if (changed && existing != null) add(existing.toHistoryVersion())
                }.takeLast(MAX_HISTORY)
                val updated = Note(
                    id = existing?.id ?: UUID.randomUUID().toString(),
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
                    richHtml = richHtml
                )
                if (existing == null) {
                    notes.add(0, updated)
                } else {
                    val index = notes.indexOfFirst { it.id == existing.id }
                    if (index < 0) {
                        Toast.makeText(this, "لم نعثر على العمل المطلوب تعديله.", Toast.LENGTH_LONG).show()
                        dialog.dismiss()
                        return@setOnClickListener
                    }
                    notes[index] = updated
                }

                if (!saveEncryptedState()) {
                    notes.clear()
                    notes.addAll(previous)
                    renderNotes()
                    Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                    return@setOnClickListener
                }
                renderNotes()
                dialog.dismiss()
                Toast.makeText(this, "حُفظ العمل بتنسيقه داخل الخزنة المشفرة.", Toast.LENGTH_SHORT).show()
            }
        }
        dialog.show()
        dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        dialog.window?.setLayout(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.MATCH_PARENT
        )
        bodyInput.post {
            bodyInput.requestFocus()
            if (initialContent.isEmpty()) bodyInput.setSelection(0)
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

    private fun insertPoetryCouplet(editor: EditText) {
        val editable = editor.text
        val start = Selection.getSelectionStart(editable).coerceAtLeast(0)
        val end = Selection.getSelectionEnd(editable).coerceAtLeast(start)
        val insertAt = maxOf(start, end).coerceIn(0, editable.length)
        val prefix = if (insertAt > 0 && editable[insertAt - 1] != '\n') "\n" else ""
        val verse = prefix + "الشطر الأول\t\tالشطر الثاني\n"
        editable.insert(insertAt, verse)
        val lineStart = insertAt + prefix.length
        val paragraphEnd = (lineStart + verse.length - prefix.length).coerceAtMost(editable.length)
        if (paragraphEnd > lineStart) {
            editable.setSpan(
                AlignmentSpan.Standard(Layout.Alignment.ALIGN_CENTER),
                lineStart,
                paragraphEnd,
                Spanned.SPAN_PARAGRAPH
            )
            editable.setSpan(
                TabStopSpan.Standard(dp(166)),
                lineStart,
                paragraphEnd,
                Spanned.SPAN_PARAGRAPH
            )
        }
        val cursor = paragraphEnd.coerceAtMost(editable.length)
        editor.setSelection(cursor)
        editor.requestFocus()
    }

    private fun startPoetryDictation(editor: EditText) {
        pendingSpeechEditor = editor
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(
                arrayOf(Manifest.permission.RECORD_AUDIO),
                REQUEST_MICROPHONE
            )
            return
        }
        launchPoetryDictation()
    }

    private fun launchPoetryDictation() {
        val editor = pendingSpeechEditor ?: return
        if (isFinishing || isDestroyed) {
            pendingSpeechEditor = null
            return
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-MA")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ar")
            putExtra(RecognizerIntent.EXTRA_PROMPT, "ألق النص أو القصيدة بوضوح")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
        }
        try {
            externalActivityPending = true
            startActivityForResult(intent, REQUEST_SPEECH)
        } catch (error: Exception) {
            externalActivityPending = false
            pendingSpeechEditor = null
            Toast.makeText(this, "الإملاء الصوتي غير متاح على هذا الجهاز.", Toast.LENGTH_LONG).show()
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQUEST_MICROPHONE) return
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED &&
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
        ) {
            launchPoetryDictation()
        } else {
            pendingSpeechEditor = null
            Toast.makeText(
                this,
                "لم يُسمح بالميكروفون. يمكنك متابعة الكتابة يدويًا.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun Note.toHistoryVersion(): HistoryVersion = HistoryVersion(
        title = title,
        type = type,
        text = text,
        updatedAt = updatedAt,
        font = font,
        sizeSp = sizeSp,
        textColor = textColor,
        paper = paper,
        pinned = pinned,
        richHtml = richHtml
    )

    private fun showHistory(note: Note) {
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

    private fun confirmRestoreHistory(note: Note, historyIndex: Int) {
        val currentIndex = notes.indexOfFirst { it.id == note.id }
        if (currentIndex < 0 || !storageAvailable) return
        val version = notes[currentIndex].history.getOrNull(historyIndex) ?: return
        AlertDialog.Builder(this)
            .setTitle("استعادة هذا الإصدار؟")
            .setMessage("سيُحفظ الإصدار الحالي أولًا في السجل، ثم تُستعاد النسخة المحددة.")
            .setPositiveButton("استعادة") { _, _ ->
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
                    richHtml = version.richHtml
                )
                if (!saveEncryptedState()) {
                    notes.clear()
                    notes.addAll(previous)
                    Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                } else {
                    Toast.makeText(this, "تمت استعادة الإصدار مع حفظ الحالة السابقة.", Toast.LENGTH_SHORT).show()
                }
                renderNotes()
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun togglePin(note: Note) {
        if (!storageAvailable) return
        val index = notes.indexOfFirst { it.id == note.id }
        if (index < 0) return
        val previous = notes[index]
        notes[index] = previous.copy(pinned = !previous.pinned, updatedAt = System.currentTimeMillis())
        if (!saveEncryptedState()) {
            notes[index] = previous
            Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
        }
        renderNotes()
    }

    private fun confirmDelete(note: Note) {
        if (!storageAvailable) return
        AlertDialog.Builder(this)
            .setTitle("حذف العمل")
            .setMessage("سيُحذف هذا العمل من دفتر Android على هذا الجهاز فقط.")
            .setPositiveButton("حذف") { _, _ ->
                val previous = notes.toList()
                notes.removeAll { it.id == note.id }
                if (!saveEncryptedState()) {
                    notes.clear()
                    notes.addAll(previous)
                    Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
                }
                renderNotes()
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun loadNotes() {
        recoverInterruptedKeyMigration()
        val primary = preferences.getString(PRIMARY_KEY, null)
        if (primary != null) {
            try {
                val plain = decryptState(primary)
                val parsed = parseNotes(plain)
                if (!isAuthBoundStateEnvelope(primary)) {
                    migrateLegacyNotebookRecords(primary, plain)
                }
                notes.clear()
                notes.addAll(parsed)
                return
            } catch (primaryError: Exception) {
                val backup = preferences.getString(BACKUP_KEY, null)
                if (backup != null) {
                    try {
                        val parsed = parseNotes(decryptState(backup))
                        notes.clear()
                        notes.addAll(parsed)
                        storageAvailable = false
                        storageMessage = "تعذّر التحقق من السجل الرئيسي، فعرضنا النسخة الاحتياطية المشفرة بوضع القراءة فقط. لم نكتب فوق أي سجل."
                        return
                    } catch (backupError: Exception) {
                        throw IllegalStateException("تعذّر التحقق من السجلين المشفرين.", backupError)
                    }
                }
                throw IllegalStateException("تعذّر فك السجل الرئيسي المشفر.", primaryError)
            }
        }

        val backup = preferences.getString(BACKUP_KEY, null)
        if (backup != null) {
            val parsed = parseNotes(decryptState(backup))
            notes.clear()
            notes.addAll(parsed)
            storageAvailable = false
            storageMessage = "لم نعثر على السجل الرئيسي، لكن توجد نسخة احتياطية مشفرة. عُرضت للقراءة فقط حمايةً للبيانات."
        }
    }

    private fun parseNotes(plain: ByteArray): List<Note> {
        require(plain.size <= MAX_PLAINTEXT_BYTES) { "حجم دفتر الكتابة يتجاوز الحد الآمن." }
        val root = JSONObject(String(plain, StandardCharsets.UTF_8))
        require(root.optInt("formatVersion", -1) == FORMAT_VERSION) { "صيغة دفتر الكتابة غير مدعومة." }
        val array = root.optJSONArray("notes") ?: throw IllegalStateException("قائمة الأعمال غير موجودة.")
        require(array.length() <= MAX_NOTES) { "عدد الأعمال يتجاوز الحد الآمن." }
        val parsed = ArrayList<Note>(array.length())
        val ids = HashSet<String>()
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index) ?: throw IllegalStateException("يوجد سجل عمل غير صالح.")
            val id = item.optString("id").trim()
            val title = item.optString("title", "")
            val type = item.optString("type", "text")
            val body = item.optString("text", "")
            val timestamp = item.optLong("ts", 0L)
            val rawFont = item.optString("font", "serif")
            val font = when (rawFont) {
                "Amiri" -> "serif"
                "Cairo" -> "sans-serif"
                else -> rawFont.takeIf { it == "serif" || it == "sans-serif" } ?: "serif"
            }
            val sizeSp = item.optInt("size", 20).coerceIn(16, 28)
            val textColor = item.optInt("textColor", Color.rgb(35, 48, 58))
            val rawPaper = item.optString("paper", "plain")
            val paper = rawPaper.takeIf { key -> paperChoices.any { it.first == key } } ?: "plain"
            require(id.isNotBlank() && id.length <= 80 && ids.add(id)) { "معرّف عمل مكرر أو غير صالح." }
            require(title.length <= MAX_TITLE_LENGTH) { "عنوان عمل يتجاوز الحد." }
            require(body.isNotBlank() && body.length <= MAX_CONTENT_LENGTH) { "محتوى عمل غير صالح أو يتجاوز الحد." }
            require(type in ALLOWED_TYPES) { "نوع عمل غير معروف." }
            require(timestamp > 0L) { "تاريخ عمل غير صالح." }
            val history = parseHistory(item.optJSONArray("history"))
            val richHtml = normalizeRichHtml(item.optString("html", ""))
            parsed.add(Note(
                id, title, type, body, item.optBoolean("pin", false), timestamp,
                font, sizeSp, textColor, paper, history, richHtml
            ))
        }
        return parsed
    }

    private fun parseHistory(array: JSONArray?): List<HistoryVersion> {
        if (array == null) return emptyList()
        val parsed = ArrayList<HistoryVersion>()
        val start = (array.length() - MAX_HISTORY).coerceAtLeast(0)
        for (index in start until array.length()) {
            val item = array.optJSONObject(index) ?: continue
            runCatching {
                val textValue = noteTextFromJson(item)
                require(textValue.isNotBlank() && textValue.length <= MAX_CONTENT_LENGTH)
                val rawFont = item.optString("font", "serif")
                val size = item.optInt("size", 20).coerceIn(16, 28)
                val rawPaper = item.optString("paper", "plain")
                val stamp = item.optLong("ts", System.currentTimeMillis()).takeIf { it > 0L }
                    ?: System.currentTimeMillis()
                parsed.add(HistoryVersion(
                    title = item.optString("title", "").take(MAX_TITLE_LENGTH),
                    type = item.optString("type", "text").takeIf { it in ALLOWED_TYPES } ?: "text",
                    text = textValue,
                    updatedAt = stamp,
                    font = nativeFontFromExternal(rawFont),
                    sizeSp = size,
                    textColor = item.optInt("textColor", Color.rgb(35, 48, 58)),
                    paper = nativePaperFromExternal(rawPaper),
                    pinned = item.optBoolean("pin", false),
                    richHtml = normalizeRichHtml(item.optString("html", ""))
                ))
            }
        }
        return parsed.takeLast(MAX_HISTORY)
    }

    private fun normalizeRichHtml(value: String): String {
        if (value.isBlank()) return ""
        val bounded = value.take(MAX_RICH_HTML_LENGTH)
        return bounded
            .replace(Regex("""(?is)<(script|style|iframe|object|embed)\b[^>]*>.*?</\1\s*>"""), "")
            .replace(Regex("""(?is)<(script|style|iframe|object|embed)\b[^>]*/\s*>"""), "")
            .replace(Regex("""(?i)\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')"""), "")
            .replace(Regex("""(?i)javascript\s*:"""), "")
            .take(MAX_RICH_HTML_LENGTH)
    }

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

    private fun noteTextFromJson(item: JSONObject): String {
        val raw = if (item.has("text") && !item.isNull("text")) {
            item.optString("text", "")
        } else {
            Html.fromHtml(item.optString("html", "")).toString()
        }
        return raw.replace("\u0000", "").replace("\r\n", "\n").trimEnd()
    }

    private fun nativeFontFromExternal(value: String): String = when (value.trim().lowercase(Locale.ROOT)) {
        "cairo", "sans-serif", "ibm plex sans arabic", "tajawal", "noto sans arabic" -> "sans-serif"
        else -> "serif"
    }

    private fun nativePaperFromExternal(value: String): String = when (value) {
        "framed" -> "framed"
        "poetry" -> "poetry"
        "ruled" -> "ruled"
        "cream" -> "cream"
        "parchment" -> "parchment"
        "mint" -> "mint"
        "blue" -> "blue"
        "rose" -> "rose"
        else -> "plain"
    }

    private fun saveEncryptedState(): Boolean {
        if (!storageAvailable) {
            storageMessage = "الحفظ متوقف حمايةً للسجل المشفر. لم نغيّر البيانات السابقة."
            return false
        }
        var oldPrimary: String? = null
        var primaryMayHaveChanged = false
        return try {
            val plain = encodeNotes()
            require(plain.size <= MAX_PLAINTEXT_BYTES) {
                "بلغ دفتر الكتابة حد التخزين الآمن. احتفظ بنسخة من أعمالك قبل إضافة المزيد."
            }

            oldPrimary = preferences.getString(PRIMARY_KEY, null)
            if (oldPrimary != null) {
                val oldPlain = decryptState(oldPrimary)
                parseNotes(oldPlain)
                if (!preferences.edit().putString(BACKUP_KEY, oldPrimary).commit()) {
                    throw IllegalStateException("تعذّر تثبيت النسخة الاحتياطية المشفرة.")
                }
                val backupReadBack = preferences.getString(BACKUP_KEY, null)
                    ?: throw IllegalStateException("لم نعثر على النسخة الاحتياطية بعد حفظها.")
                if (!decryptState(backupReadBack).contentEquals(oldPlain)) {
                    throw IllegalStateException("لم تتطابق مراجعة النسخة الاحتياطية.")
                }
            }

            val encrypted = encryptState(plain)
            primaryMayHaveChanged = true
            if (!preferences.edit().putString(PRIMARY_KEY, encrypted).commit()) {
                throw IllegalStateException("تعذّر تثبيت سجل الكتابة المشفر.")
            }
            val saved = preferences.getString(PRIMARY_KEY, null)
                ?: throw IllegalStateException("لم نعثر على سجل الكتابة بعد الحفظ.")
            val verified = decryptState(saved)
            if (!verified.contentEquals(plain)) {
                throw IllegalStateException("لم تتطابق مراجعة السجل المشفر مع النص الأصلي.")
            }
            true
        } catch (error: Exception) {
            if (primaryMayHaveChanged && oldPrimary != null) {
                runCatching { preferences.edit().putString(PRIMARY_KEY, oldPrimary).commit() }
            }
            val authExpired = isUserAuthenticationExpired(error)
            storageMessage = if (authExpired) {
                "انتهت مهلة التحقق المؤقتة لمفتاح الخزنة. أعد التحقق ببصمة الجهاز أو PIN/النمط، ثم أعد الحفظ. بقيت النسخة السابقة كما هي."
            } else {
                error.message
                    ?.takeIf { it.isNotBlank() }
                    ?.let { "تعذّر إكمال الحفظ المشفر: " + it + " لم نحذف النسخة السابقة." }
                    ?: "تعذّر إكمال الحفظ المشفر. لم نحذف النسخة السابقة."
            }
            if (authExpired && notebookOpened) {
                runCatching { authenticateBeforeOpening() }
            }
            false
        }
    }

    private fun encodeNotes(): ByteArray {
        val array = JSONArray()
        notes.take(MAX_NOTES).forEach { note ->
            array.put(JSONObject()
                .put("id", note.id)
                .put("title", note.title.take(MAX_TITLE_LENGTH))
                .put("type", note.type)
                .put("text", note.text)
                .put("pin", note.pinned)
                .put("ts", note.updatedAt)
                .put("font", note.font)
                .put("size", note.sizeSp)
                .put("textColor", note.textColor)
                .put("paper", note.paper)
                .put("html", note.richHtml.ifBlank { plainTextToHtml(note.text) })
                .put("history", encodeHistory(note.history)))
        }
        return JSONObject()
            .put("formatVersion", FORMAT_VERSION)
            .put("notes", array)
            .toString()
            .toByteArray(StandardCharsets.UTF_8)
    }

    private fun encodeHistory(history: List<HistoryVersion>): JSONArray {
        val array = JSONArray()
        history.takeLast(MAX_HISTORY).forEach { version ->
            array.put(JSONObject()
                .put("title", version.title.take(MAX_TITLE_LENGTH))
                .put("type", version.type)
                .put("text", version.text)
                .put("ts", version.updatedAt)
                .put("font", version.font)
                .put("size", version.sizeSp)
                .put("textColor", version.textColor)
                .put("paper", version.paper)
                .put("pin", version.pinned)
                .put("html", version.richHtml.ifBlank { plainTextToHtml(version.text) }))
        }
        return array
    }

    /**
     * Creates the v2 notebook key before showing the Android authentication prompt.
     * The key itself enforces authentication for every use window; the prompt is
     * intentionally not passed a CryptoObject because Android requires a
     * time-based key when biometric and device-credential fallback are both allowed.
     */
    private fun ensureAuthBoundKeystoreKey() {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (keyStore.containsAlias(KEY_ALIAS)) {
            try {
                val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
                if (existing == null) {
                    throw IllegalStateException("مفتاح حماية دفتر الكتابة غير صالح.")
                }
            } catch (error: Exception) {
                if (isKeyPermanentlyInvalidated(error)) {
                    throw IllegalStateException(
                        "تغيّر قفل شاشة الجهاز أو أُعيد ضبطه، فأصبح مفتاح الخزنة غير صالح. لا تحذف بيانات التطبيق؛ استعد نسخة الإنقاذ المشفرة على جهاز موثوق.",
                        error
                    )
                }
                throw error
            }
            return
        }

        val primary = preferences.getString(PRIMARY_KEY, null)
        val backup = preferences.getString(BACKUP_KEY, null)
        val hasStoredRecords = primary != null || backup != null
        val hasV2Records = isAuthBoundStateEnvelope(primary) || isAuthBoundStateEnvelope(backup)
        if (hasV2Records) {
            throw IllegalStateException(
                "سجل دفتر الكتابة يحتاج إلى مفتاح الحماية الأصلي غير المتاح. لم ننشئ مفتاحاً بديلاً ولم نكتب فوق بياناتك؛ استخدم نسخة الإنقاذ المشفرة."
            )
        }
        if (hasStoredRecords && !keyStore.containsAlias(LEGACY_KEY_ALIAS)) {
            throw IllegalStateException(
                "لم نعثر على مفتاح السجل القديم اللازم لترحيل أعمالك. لم نغيّر أي بيانات؛ استخدم نسخة الإنقاذ المشفرة."
            )
        }

        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )
        val builder = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .setUserAuthenticationRequired(true)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(
                KEY_AUTH_VALIDITY_SECONDS,
                KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL
            )
        } else {
            @Suppress("DEPRECATION")
            builder.setUserAuthenticationValidityDurationSeconds(KEY_AUTH_VALIDITY_SECONDS)
        }
        generator.init(builder.build())
        generator.generateKey()
    }

    private fun getAuthBoundKeystoreKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return keyStore.getKey(KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException("مفتاح حماية دفتر الكتابة غير متاح.")
    }

    private fun getLegacyKeystoreKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return keyStore.getKey(LEGACY_KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException("مفتاح السجل القديم غير متاح؛ لم نحذف أي نسخة احتياطية.")
    }

    private fun isKeyPermanentlyInvalidated(error: Throwable?): Boolean {
        var current = error
        while (current != null) {
            if (current is KeyPermanentlyInvalidatedException) return true
            current = current.cause
        }
        return false
    }

    private fun isUserAuthenticationExpired(error: Throwable?): Boolean {
        var current = error
        while (current != null) {
            if (current is UserNotAuthenticatedException) return true
            current = current.cause
        }
        return false
    }

    private fun isAuthBoundStateEnvelope(encoded: String?): Boolean {
        if (encoded.isNullOrBlank()) return false
        return runCatching {
            val bytes = Base64.decode(encoded, Base64.NO_WRAP)
            bytes.isNotEmpty() && (bytes[0].toInt() and 0xff) == STATE_ENVELOPE_VERSION
        }.getOrDefault(false)
    }

    private fun encryptState(plain: ByteArray): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getAuthBoundKeystoreKey())
        val encrypted = cipher.doFinal(plain)
        val iv = cipher.iv
        require(iv.size == 12) { "متجه التهيئة الخاص بالتشفير غير صالح." }
        val envelope = ByteBuffer.allocate(2 + iv.size + encrypted.size)
            .put(STATE_ENVELOPE_VERSION.toByte())
            .put(iv.size.toByte())
            .put(iv)
            .put(encrypted)
            .array()
        return Base64.encodeToString(envelope, Base64.NO_WRAP)
    }

    private fun decryptState(encoded: String): ByteArray {
        return if (isAuthBoundStateEnvelope(encoded)) {
            decryptAuthBoundState(encoded)
        } else {
            decryptLegacyState(encoded)
        }
    }

    private fun decryptAuthBoundState(encoded: String): ByteArray {
        val envelope = Base64.decode(encoded, Base64.NO_WRAP)
        require(envelope.size > 15 && (envelope[0].toInt() and 0xff) == STATE_ENVELOPE_VERSION) {
            "صيغة سجل دفتر الكتابة المحمي بقفل الجهاز غير صحيحة."
        }
        val ivLength = envelope[1].toInt() and 0xff
        require(ivLength == 12 && envelope.size > 2 + ivLength + 16) {
            "بيانات سجل دفتر الكتابة المحمي بقفل الجهاز غير مكتملة."
        }
        val iv = envelope.copyOfRange(2, 2 + ivLength)
        val ciphertext = envelope.copyOfRange(2 + ivLength, envelope.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            getAuthBoundKeystoreKey(),
            GCMParameterSpec(128, iv)
        )
        return cipher.doFinal(ciphertext)
    }

    private fun decryptLegacyState(encoded: String): ByteArray {
        val envelope = Base64.decode(encoded, Base64.NO_WRAP)
        require(envelope.size > 14) { "سجل دفتر الكتابة المشفر غير مكتمل." }
        val ivLength = envelope[0].toInt() and 0xff
        require(ivLength in 12..32 && envelope.size > 1 + ivLength + 16) {
            "صيغة سجل دفتر الكتابة المشفر غير صحيحة."
        }
        val iv = envelope.copyOfRange(1, 1 + ivLength)
        val ciphertext = envelope.copyOfRange(1 + ivLength, envelope.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            getLegacyKeystoreKey(),
            GCMParameterSpec(128, iv)
        )
        return cipher.doFinal(ciphertext)
    }

    private fun recoverInterruptedKeyMigration() {
        val stagedPrimary = preferences.getString(MIGRATION_OLD_PRIMARY_KEY, null) ?: return
        val stagedBackup = preferences.getString(MIGRATION_OLD_BACKUP_KEY, null)
            ?: throw IllegalStateException("توجد عملية ترحيل غير مكتملة؛ احتفظنا بنسختها الأصلية ولم نفتح الدفتر.")

        val migratedPairIsValid = runCatching {
            // Compare the new pair to the exact plaintext represented by the staged
            // ciphertexts; valid authentication tags alone are not enough.
            val expectedPrimary = decryptLegacyState(stagedPrimary)
            val expectedBackup = if (stagedBackup == MIGRATION_BACKUP_ABSENT) {
                expectedPrimary
            } else {
                runCatching { decryptState(stagedBackup) }.getOrElse { expectedPrimary }
            }
            val currentPrimary = preferences.getString(PRIMARY_KEY, null)
                ?: throw IllegalStateException("السجل الرئيسي غير موجود.")
            val currentBackup = preferences.getString(BACKUP_KEY, null)
                ?: throw IllegalStateException("النسخة الاحتياطية غير موجودة.")
            require(isAuthBoundStateEnvelope(currentPrimary) && isAuthBoundStateEnvelope(currentBackup))
            val actualPrimary = decryptAuthBoundState(currentPrimary)
            val actualBackup = decryptAuthBoundState(currentBackup)
            parseNotes(actualPrimary)
            parseNotes(actualBackup)
            actualPrimary.contentEquals(expectedPrimary) && actualBackup.contentEquals(expectedBackup)
        }.getOrDefault(false)

        if (!migratedPairIsValid) {
            val rollback = preferences.edit().putString(PRIMARY_KEY, stagedPrimary)
            if (stagedBackup == MIGRATION_BACKUP_ABSENT) {
                rollback.remove(BACKUP_KEY)
            } else {
                rollback.putString(BACKUP_KEY, stagedBackup)
            }
            if (!rollback.commit()) {
                throw IllegalStateException("تعذّر إكمال استرداد السجل القديم. بقيت نسخته الأصلية داخل بيانات التطبيق ولم نحذف مفتاحها.")
            }
        }

        if (!preferences.edit()
                .remove(MIGRATION_OLD_PRIMARY_KEY)
                .remove(MIGRATION_OLD_BACKUP_KEY)
                .commit()
        ) {
            throw IllegalStateException("تعذّر تنظيف سجل الترحيل بعد التحقق. لم نحذف مفتاح التشفير القديم.")
        }
        if (migratedPairIsValid) deleteLegacyKeystoreKey()
    }

    private fun migrateLegacyNotebookRecords(legacyPrimary: String, primaryPlain: ByteArray) {
        val oldBackup = preferences.getString(BACKUP_KEY, null)
        val backupPlain = oldBackup?.let { encoded ->
            runCatching {
                decryptState(encoded).also { parseNotes(it) }
            }.getOrNull()
        } ?: primaryPlain

        // Produce and verify both v2 envelopes before changing the stored records.
        val newPrimary = encryptState(primaryPlain)
        val newBackup = encryptState(backupPlain)
        val staged = preferences.edit()
            .putString(MIGRATION_OLD_PRIMARY_KEY, legacyPrimary)
            .putString(MIGRATION_OLD_BACKUP_KEY, oldBackup ?: MIGRATION_BACKUP_ABSENT)
        if (!staged.commit()) {
            throw IllegalStateException("تعذّر تجهيز ترحيل آمن. بقي السجل القديم دون تغيير.")
        }

        if (!preferences.edit()
                .putString(PRIMARY_KEY, newPrimary)
                .putString(BACKUP_KEY, newBackup)
                .commit()
        ) {
            recoverInterruptedKeyMigration()
            throw IllegalStateException("تعذّر تثبيت السجل الجديد. أعدنا النسخة القديمة دون حذفها.")
        }

        try {
            val primaryReadBack = preferences.getString(PRIMARY_KEY, null)
                ?: throw IllegalStateException("السجل الجديد غير موجود بعد التثبيت.")
            val backupReadBack = preferences.getString(BACKUP_KEY, null)
                ?: throw IllegalStateException("النسخة الاحتياطية الجديدة غير موجودة بعد التثبيت.")
            if (!decryptAuthBoundState(primaryReadBack).contentEquals(primaryPlain) ||
                !decryptAuthBoundState(backupReadBack).contentEquals(backupPlain)
            ) {
                throw IllegalStateException("لم تتطابق مراجعة الترحيل المشفر.")
            }
        } catch (error: Exception) {
            recoverInterruptedKeyMigration()
            throw IllegalStateException("فشل التحقق من الترحيل؛ أعدنا السجل القديم أو أبقينا نسخة استرداده.", error)
        }

        // If cleanup fails, the next open verifies the v2 pair and finishes cleanup.
        val cleaned = preferences.edit()
            .remove(MIGRATION_OLD_PRIMARY_KEY)
            .remove(MIGRATION_OLD_BACKUP_KEY)
            .commit()
        if (cleaned) deleteLegacyKeystoreKey()
    }

    private fun deleteLegacyKeystoreKey() {
        runCatching {
            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            if (keyStore.containsAlias(LEGACY_KEY_ALIAS)) keyStore.deleteEntry(LEGACY_KEY_ALIAS)
        }
    }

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

    private fun askPassphrase(title: String, confirm: Boolean, onSubmit: (String) -> Unit) {
        val fields = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(8), dp(18), dp(4))
        }
        val passwordInput = EditText(this).apply {
            hint = if (confirm) "عبارة مرور من 12 محرفًا على الأقل" else "عبارة مرور النسخة الاحتياطية"
            textSize = 14f
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        fields.addView(passwordInput)
        val confirmInput = if (confirm) EditText(this).apply {
            hint = "أعد كتابة عبارة المرور"
            textSize = 14f
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setTextColor(ink)
            setHintTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        } else null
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
            passwordInput.setText("")
            confirmInput?.setText("")
            if (!confirm) pendingImportJson = null
        }
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val password = passwordInput.text.toString()
                if (password.length < MIN_EXPORT_PASSWORD_LENGTH || password.length > MAX_EXPORT_PASSWORD_LENGTH) {
                    passwordInput.error = "استخدم عبارة مرور بين 12 و2048 محرفًا."
                    return@setOnClickListener
                }
                if (confirmInput != null && confirmInput.text.toString() != password) {
                    confirmInput.error = "عبارتا المرور غير متطابقتين."
                    return@setOnClickListener
                }
                passwordInput.setText("")
                confirmInput?.setText("")
                dialog.dismiss()
                onSubmit(password)
            }
        }
        dialog.show()
    }

    private fun encryptPortableBackup(password: String): JSONObject {
        val plaintext = buildPortableSnapshot().toByteArray(StandardCharsets.UTF_8)
        require(plaintext.size <= MAX_PORTABLE_PLAINTEXT_BYTES) {
            "حجم النسخة الاحتياطية يتجاوز الحد الآمن."
        }
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.ENCRYPT_MODE,
            derivePortableKey(password, salt),
            GCMParameterSpec(128, iv)
        )
        cipher.updateAAD(portableAad(PORTABLE_FORMAT, saltText))
        val ciphertext = cipher.doFinal(plaintext)
        return JSONObject()
            .put("format", PORTABLE_FORMAT)
            .put("version", PORTABLE_VERSION)
            .put("kdf", PORTABLE_KDF)
            .put("iterations", PORTABLE_ITERATIONS)
            .put("cipher", PORTABLE_CIPHER)
            .put("salt", saltText)
            .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
    }

    private fun derivePortableKey(password: String, salt: ByteArray): SecretKeySpec {
        require(password.length in MIN_EXPORT_PASSWORD_LENGTH..MAX_EXPORT_PASSWORD_LENGTH) {
            "عبارة المرور يجب أن تتراوح بين 12 و2048 محرفًا."
        }
        // Implement PBKDF2 directly over UTF-8 bytes so this matches WebCrypto's
        // TextEncoder behavior on Arabic passwords, including older Android providers.
        val passwordBytes = password.toByteArray(StandardCharsets.UTF_8)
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
                    u = mac.doFinal(u)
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

    private fun decryptPortableBackup(password: String, envelope: JSONObject): String {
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
        require(salt.size == 16 && iv.size == 12 && ciphertext.size in 16..MAX_PORTABLE_CIPHERTEXT_BYTES) {
            "بنية ملف النسخة الاحتياطية غير صالحة أو يتجاوز حجمها الحد الآمن."
        }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            derivePortableKey(password, salt),
            GCMParameterSpec(128, iv)
        )
        cipher.updateAAD(portableAad(format, saltText))
        val plaintext = cipher.doFinal(ciphertext)
        require(plaintext.size <= MAX_PORTABLE_PLAINTEXT_BYTES) {
            "محتوى النسخة الاحتياطية يتجاوز الحد الآمن."
        }
        return String(plaintext, StandardCharsets.UTF_8)
    }

    private fun buildPortableSnapshot(): String {
        val array = JSONArray()
        notes.forEach { note ->
            array.put(JSONObject()
                .put("id", note.id)
                .put("title", note.title)
                .put("type", note.type)
                .put("text", note.text)
                .put("pin", note.pinned)
                .put("ts", note.updatedAt)
                .put("font", if (note.font == "sans-serif") "Cairo" else "Amiri")
                .put("size", note.sizeSp)
                .put("textColor", note.textColor)
                .put("paper", externalPwaPaper(note.paper))
                .put("html", note.richHtml.ifBlank { plainTextToHtml(note.text) })
                .put("history", historyToPortableJson(note.history)))
        }
        return JSONObject()
            .put("snapshotFormat", PORTABLE_FORMAT)
            .put("snapshotVersion", PORTABLE_VERSION)
            .put("createdAt", System.currentTimeMillis())
            .put("notes", array)
            .toString()
    }

    private fun historyToPortableJson(history: List<HistoryVersion>): JSONArray {
        val array = JSONArray()
        history.takeLast(MAX_HISTORY).forEach { version ->
            array.put(JSONObject()
                .put("title", version.title)
                .put("type", version.type)
                .put("html", plainTextToHtml(version.text))
                .put("text", version.text)
                .put("ts", version.updatedAt)
                .put("font", if (version.font == "sans-serif") "Cairo" else "Amiri")
                .put("size", version.sizeSp)
                .put("textColor", version.textColor)
                .put("paper", externalPwaPaper(version.paper))
                .put("pin", version.pinned)
                .put("html", version.richHtml.ifBlank { plainTextToHtml(version.text) }))
        }
        return array
    }

    private fun plainTextToHtml(value: String): String {
        val escaped = value.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
        return escaped.split("\n").joinToString("") { line ->
            if (line.isEmpty()) "<div><br></div>" else "<div>$line</div>"
        }
    }

    private fun externalPwaPaper(value: String): String = when (value) {
        "cream" -> "framed"
        "parchment" -> "poetry"
        "framed" -> "framed"
        "poetry" -> "poetry"
        "ruled" -> "ruled"
        "mint", "blue", "rose" -> "ruled"
        else -> "plain"
    }

    private fun parsePortableNotes(plaintext: String): List<Note> {
        require(plaintext.toByteArray(StandardCharsets.UTF_8).size <= MAX_PORTABLE_PLAINTEXT_BYTES) {
            "حجم بيانات النسخة الاحتياطية يتجاوز الحد الآمن."
        }
        val root = JSONObject(plaintext)
        val array = root.optJSONArray("notes") ?: throw IllegalStateException("قائمة الأعمال غير موجودة في النسخة.")
        require(array.length() <= MAX_NOTES) { "عدد الأعمال في النسخة يتجاوز الحد الأقصى وهو 2500." }
        val parsed = ArrayList<Note>(array.length())
        val ids = HashSet<String>()
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index) ?: throw IllegalStateException("يوجد عمل غير صالح في النسخة.")
            val idFromFile = item.optString("id").trim().take(80)
            val id = if (idFromFile.isBlank() || !ids.add(idFromFile)) UUID.randomUUID().toString().also { ids.add(it) } else idFromFile
            val body = noteTextFromJson(item)
            require(body.isNotBlank() && body.length <= MAX_CONTENT_LENGTH) {
                "يوجد عمل فارغ أو يتجاوز حد 450 ألف حرف؛ لم نستورد أي عمل."
            }
            val rawFont = item.optString("font", "Amiri")
            val size = item.optInt("size", 20).coerceIn(16, 28)
            val rawPaper = item.optString("paper", "plain")
            val stamp = item.optLong("ts", System.currentTimeMillis()).takeIf { it > 0L }
                ?: System.currentTimeMillis()
            parsed.add(Note(
                id = id,
                title = item.optString("title", "").take(MAX_TITLE_LENGTH),
                type = item.optString("type", "text").takeIf { it in ALLOWED_TYPES } ?: "text",
                text = body,
                pinned = item.optBoolean("pin", false),
                updatedAt = stamp,
                font = nativeFontFromExternal(rawFont),
                sizeSp = size,
                textColor = item.optInt("textColor", Color.rgb(35, 48, 58)),
                paper = nativePaperFromExternal(rawPaper),
                history = parseHistory(item.optJSONArray("history")),
                richHtml = normalizeRichHtml(item.optString("html", ""))
            ))
        }
        return parsed
    }

    private fun mergeImportedNotes(imported: List<Note>, replaceExisting: Boolean) {
        if (!storageAvailable) return
        val previous = notes.toList()
        val next = if (replaceExisting) {
            imported
        } else {
            val ids = notes.map { it.id }.toMutableSet()
            val additions = imported.map { item ->
                if (ids.add(item.id)) item else item.copy(id = UUID.randomUUID().toString()).also { ids.add(it.id) }
            }
            notes + additions
        }
        if (next.size > MAX_NOTES) {
            Toast.makeText(this, "سيؤدي الدمج إلى تجاوز 2500 عمل. اختر الاستبدال أو قسّم النسخة.", Toast.LENGTH_LONG).show()
            return
        }
        notes.clear()
        notes.addAll(next)
        if (!saveEncryptedState()) {
            notes.clear()
            notes.addAll(previous)
            Toast.makeText(this, storageMessage, Toast.LENGTH_LONG).show()
            return
        }
        renderNotes()
        Toast.makeText(
            this,
            if (replaceExisting) "تم استبدال الأعمال بعد التحقق من النسخة وحفظها محليًا."
            else "تم دمج الأعمال المستوردة مع الأعمال الحالية.",
            Toast.LENGTH_LONG
        ).show()
    }

    private fun chooseImportMode(imported: List<Note>) {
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
        if (requestCode == REQUEST_SPEECH || requestCode == REQUEST_EXPORT || requestCode == REQUEST_IMPORT || requestCode == REQUEST_BOOK_PDF_EXPORT) {
            externalActivityPending = false
        }
        if (requestCode == REQUEST_SPEECH) {
            val editor = pendingSpeechEditor
            pendingSpeechEditor = null
            if (resultCode == RESULT_OK && editor != null && !isFinishing && !isDestroyed) {
                val result = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                    ?.firstOrNull()
                    ?.trim()
                    .orEmpty()
                if (result.isNotBlank()) {
                    val editable = editor.text
                    val start = Selection.getSelectionStart(editable).coerceIn(0, editable.length)
                    val end = Selection.getSelectionEnd(editable).coerceIn(0, editable.length)
                    val low = minOf(start, end)
                    val high = maxOf(start, end)
                    val prefix = if (low > 0 && editable[low - 1] != '\n' && editable[low - 1] != ' ') " " else ""
                    editable.replace(low, high, prefix + result)
                    editor.setSelection((low + prefix.length + result.length).coerceAtMost(editable.length))
                    editor.requestFocus()
                }
            }
            return
        }
        if (resultCode != RESULT_OK) {
            if (requestCode == REQUEST_EXPORT) pendingExportJson = null
            if (requestCode == REQUEST_IMPORT) pendingImportJson = null
            if (requestCode == REQUEST_BOOK_PDF_EXPORT) pendingBookPdf = null
            return
        }
        val uri = data?.data
        if (uri == null) {
            if (requestCode == REQUEST_EXPORT) pendingExportJson = null
            if (requestCode == REQUEST_IMPORT) pendingImportJson = null
            if (requestCode == REQUEST_BOOK_PDF_EXPORT) pendingBookPdf = null
            return
        }
        when (requestCode) {
            REQUEST_EXPORT -> persistExportFile(uri)
            REQUEST_IMPORT -> handleImportFile(uri)
            REQUEST_BOOK_PDF_EXPORT -> persistNativeBookPdf(uri)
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

    private fun typeIcon(type: String): String = when (type) {
        "poem" -> "🪶"
        "idea" -> "💡"
        else -> "📜"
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
        const val EXTRA_OPEN_NEW_POEM = "com.anwar.mofakira.OPEN_NEW_POEM"
        private const val PREFERENCES_NAME = "anwar_native_notebook_v1"
        private const val PRIMARY_KEY = "notes_primary_v1"
        private const val BACKUP_KEY = "notes_backup_v1"
        private const val KEY_ALIAS = "anwar_mofakira_notebook_aes_gcm_v2"
        private const val LEGACY_KEY_ALIAS = "anwar_mofakira_notebook_aes_gcm_v1"
        private const val MIGRATION_OLD_PRIMARY_KEY = "notes_key_migration_old_primary_v2"
        private const val MIGRATION_OLD_BACKUP_KEY = "notes_key_migration_old_backup_v2"
        private const val MIGRATION_BACKUP_ABSENT = "__ANWAR_MIGRATION_BACKUP_ABSENT__"
        private const val STATE_ENVELOPE_VERSION = 0xA2
        private const val KEY_AUTH_VALIDITY_SECONDS = 300
        private const val FORMAT_VERSION = 1
        private const val PAGE_SIZE = 50
        private const val MAX_NOTES = 2500
        private const val MAX_TITLE_LENGTH = 300
        private const val MAX_CONTENT_LENGTH = 450_000
        private const val MAX_RICH_HTML_LENGTH = 1_350_000
        private const val MAX_PLAINTEXT_BYTES = 6 * 1024 * 1024
        private const val MAX_HISTORY = 15
        // Shared envelope format lets PWA and Android open each other's encrypted backups.
        private const val PORTABLE_FORMAT = "anwar-vault"
        private const val PORTABLE_VERSION = 1
        private const val PORTABLE_KDF = "PBKDF2-HMAC-SHA-256"
        private const val PORTABLE_CIPHER = "AES-256-GCM"
        private const val PORTABLE_ITERATIONS = 600_000
        private const val MIN_EXPORT_PASSWORD_LENGTH = 12
        private const val MAX_EXPORT_PASSWORD_LENGTH = 2048
        private const val MAX_PORTABLE_PLAINTEXT_BYTES = 8 * 1024 * 1024
        private const val MAX_PORTABLE_CIPHERTEXT_BYTES = 8 * 1024 * 1024
        private const val MAX_PORTABLE_FILE_BYTES = 12 * 1024 * 1024
        private const val REQUEST_DEVICE_UNLOCK = 7299
        private const val REQUEST_EXPORT = 7301
        private const val REQUEST_IMPORT = 7302
        private const val REQUEST_BOOK_PDF_EXPORT = 7303
        private const val MAX_BOOK_PDF_CHARACTERS = 600_000L
        private const val MAX_BOOK_PDF_PAGES = 400
        private const val MAX_BOOK_PDF_BYTES = 24 * 1024 * 1024
        private const val BOOK_PDF_PAGE_WIDTH = 595
        private const val BOOK_PDF_PAGE_HEIGHT = 842
        private const val BOOK_PDF_MARGIN = 46
        private const val BOOK_PDF_FOOTER_HEIGHT = 48
        private const val REQUEST_MICROPHONE = 7401
        private const val REQUEST_SPEECH = 7402
        private val ALLOWED_TYPES = setOf("poem", "text", "idea")
    }
}
