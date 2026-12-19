package com.anwar.mofakira

import android.Manifest
import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.InputFilter
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.animation.DecelerateInterpolator
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.text.Normalizer
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Native equivalent of the complete legacy tasbih experience.
 *
 * The public adhkar catalog is generated from the existing official-adhkar.js
 * source during the Android workflow. Personal settings are encrypted with a
 * non-exportable Android Keystore key before they are written to preferences.
 * The old WebView vault remains untouched and is still reachable separately.
 */
class NativeTasbihActivity : Activity() {

    private data class DhikrItem(
        val id: String,
        val title: String,
        val text: String,
        val period: String,
        val category: String = "",
        val count: Int? = null,
        val occasion: String = "",
        val source: String = ""
    )

    private data class ThemeSpec(
        val key: String,
        val label: String,
        val background: Int,
        val surface: Int,
        val text: Int,
        val muted: Int,
        val accent: Int,
        val accentSoft: Int,
        val border: Int,
        val tapStart: Int,
        val tapEnd: Int
    )

    private val themes = listOf(
        ThemeSpec(
            "emerald", "الأخضر والذهبي",
            Color.rgb(244, 234, 214), Color.rgb(255, 250, 240),
            Color.rgb(18, 61, 50), Color.rgb(101, 112, 103),
            Color.rgb(23, 99, 77), Color.rgb(216, 189, 124),
            Color.rgb(200, 164, 94), Color.rgb(232, 211, 160), Color.rgb(198, 160, 91)
        ),
        ThemeSpec(
            "dark", "الفخم الداكن",
            Color.rgb(9, 37, 31), Color.rgb(18, 59, 51),
            Color.rgb(255, 245, 223), Color.rgb(195, 185, 159),
            Color.rgb(231, 199, 127), Color.rgb(150, 120, 67),
            Color.rgb(184, 142, 69), Color.rgb(232, 203, 139), Color.rgb(188, 145, 74)
        ),
        ThemeSpec(
            "pink", "الباقات الوردية",
            Color.rgb(255, 247, 241), Color.rgb(255, 252, 248),
            Color.rgb(35, 72, 61), Color.rgb(115, 128, 116),
            Color.rgb(207, 132, 151), Color.rgb(249, 222, 228),
            Color.rgb(228, 181, 186), Color.rgb(247, 226, 224), Color.rgb(212, 161, 167)
        ),
        ThemeSpec(
            "night", "الليلي",
            Color.rgb(16, 30, 59), Color.rgb(23, 41, 75),
            Color.rgb(245, 240, 223), Color.rgb(189, 201, 220),
            Color.rgb(242, 206, 120), Color.rgb(130, 150, 191),
            Color.rgb(201, 164, 93), Color.rgb(244, 213, 139), Color.rgb(190, 155, 92)
        ),
        ThemeSpec(
            "heritage", "التراثي",
            Color.rgb(245, 232, 201), Color.rgb(255, 248, 232),
            Color.rgb(36, 67, 51), Color.rgb(131, 112, 78),
            Color.rgb(40, 98, 70), Color.rgb(212, 173, 97),
            Color.rgb(196, 154, 80), Color.rgb(233, 209, 154), Color.rgb(191, 151, 79)
        ),
        ThemeSpec(
            "glass", "الزجاجي",
            Color.rgb(220, 229, 232), Color.rgb(248, 251, 251),
            Color.rgb(38, 62, 73), Color.rgb(101, 123, 130),
            Color.rgb(71, 123, 133), Color.rgb(185, 211, 213),
            Color.rgb(155, 187, 192), Color.rgb(213, 232, 231), Color.rgb(150, 190, 194)
        )
    )

    private val builtInDhikrs = listOf(
        DhikrItem("legacy-default", "سبوح قدوس رب الملائكة والروح", "سبوح قدوس رب الملائكة والروح.", "builtin", "التسبيح والتحميد"),
        DhikrItem("subhan", "سبحان الله", "سبحان الله", "builtin", "التسبيح والتحميد"),
        DhikrItem("hamd", "الحمد لله", "الحمد لله", "builtin", "التسبيح والتحميد"),
        DhikrItem("takbir", "الله أكبر", "الله أكبر", "builtin", "التسبيح والتحميد"),
        DhikrItem("tahlil", "لا إله إلا الله", "لا إله إلا الله", "builtin", "التسبيح والتحميد"),
        DhikrItem("subhan-hamd", "سبحان الله وبحمده", "سبحان الله وبحمده", "builtin", "التسبيح والتحميد"),
        DhikrItem("subhan-azim", "سبحان الله العظيم", "سبحان الله العظيم", "builtin", "التسبيح والتحميد"),
        DhikrItem("four-words", "سبحان الله والحمد لله ولا إله إلا الله والله أكبر", "سبحان الله والحمد لله ولا إله إلا الله والله أكبر", "builtin", "التسبيح والتحميد"),
        DhikrItem("hawqala", "لا حول ولا قوة إلا بالله", "لا حول ولا قوة إلا بالله", "builtin", "التسبيح والتحميد"),
        DhikrItem("istighfar", "أستغفر الله", "أستغفر الله", "builtin", "الاستغفار والتوبة"),
        DhikrItem("istighfar-tawbah", "أستغفر الله العظيم وأتوب إليه", "أستغفر الله العظيم وأتوب إليه", "builtin", "الاستغفار والتوبة"),
        DhikrItem("istighfar-long", "أستغفر الله العظيم الذي لا إله إلا هو الحي القيوم وأتوب إليه", "أستغفر الله العظيم الذي لا إله إلا هو الحي القيوم وأتوب إليه", "builtin", "الاستغفار والتوبة"),
        DhikrItem("rabb-ighfir", "رب اغفر لي وتب علي إنك أنت التواب الرحيم", "رب اغفر لي وتب علي إنك أنت التواب الرحيم", "builtin", "الاستغفار والتوبة"),
        DhikrItem("afw", "اللهم إنك عفو تحب العفو فاعف عني", "اللهم إنك عفو تحب العفو فاعف عني", "builtin", "الاستغفار والتوبة"),
        DhikrItem("salawat", "اللهم صل وسلم على نبينا محمد", "اللهم صل وسلم على نبينا محمد", "builtin", "أذكار وأدعية جامعة"),
        DhikrItem("dua-help", "اللهم أعني على ذكرك وشكرك وحسن عبادتك", "اللهم أعني على ذكرك وشكرك وحسن عبادتك", "builtin", "أذكار وأدعية جامعة"),
        DhikrItem("yunus", "لا إله إلا أنت سبحانك إني كنت من الظالمين", "لا إله إلا أنت سبحانك إني كنت من الظالمين", "builtin", "أذكار وأدعية جامعة"),
        DhikrItem("hasbi", "حسبي الله لا إله إلا هو عليه توكلت وهو رب العرش العظيم", "حسبي الله لا إله إلا هو عليه توكلت وهو رب العرش العظيم", "builtin", "أذكار وأدعية جامعة"),
        DhikrItem("contentment", "رضيت بالله رباً وبالإسلام ديناً وبمحمد نبياً", "رضيت بالله رباً وبالإسلام ديناً وبمحمد نبياً", "builtin", "أذكار وأدعية جامعة"),
        DhikrItem("living", "يا حي يا قيوم برحمتك أستغيث", "يا حي يا قيوم برحمتك أستغيث", "builtin", "أذكار وأدعية جامعة"),
        DhikrItem("good", "ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار", "ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار", "builtin", "أذكار وأدعية جامعة"),
        DhikrItem("halal", "اللهم اكفني بحلالك عن حرامك وأغنني بفضلك عمن سواك", "اللهم اكفني بحلالك عن حرامك وأغنني بفضلك عمن سواك", "builtin", "أذكار وأدعية جامعة")
    )

    private val preferences by lazy { getSharedPreferences(PREFS_NAME, MODE_PRIVATE) }
    private val customDhikrs = mutableListOf<String>()
    private val removedDhikrs = linkedSetOf<String>()
    private var officialDhikrs: List<DhikrItem> = emptyList()

    private var count = 0
    private var selectedKey = "builtin:legacy-default"
    private var selectedTitle = "سبوح قدوس رب الملائكة والروح"
    private var selectedText = "سبوح قدوس رب الملائكة والروح."
    private var themeKey = "pink"
    private var storageAvailable = true
    private var storageFailureMessage = ""

    private lateinit var rootContent: LinearLayout
    private lateinit var phraseView: TextView
    private lateinit var countView: TextView
    private lateinit var counterCenter: LinearLayout
    private lateinit var clockFace: AnalogClockView
    private lateinit var listToggle: TextView
    private lateinit var listPanel: LinearLayout
    private lateinit var listContainer: LinearLayout
    private lateinit var themePanel: LinearLayout
    private lateinit var themeToggle: TextView
    private lateinit var customInput: EditText
    private lateinit var customStatus: TextView
    private lateinit var restoreButton: TextView
    private lateinit var removeButton: TextView
    private lateinit var voiceButton: TextView
    private lateinit var voiceStatus: TextView

    private var listExpanded = false
    private var themeExpanded = false

    private val mainHandler = Handler(Looper.getMainLooper())
    private var speechRecognizer: SpeechRecognizer? = null
    private var voiceRequested = false
    private var speechLanguageIndex = 0
    private var restartCount = 0
    private var countedSpeechMatches = 0
    private var partialSpeechText = ""
    private val finalSpeechSegments = mutableListOf<String>()
    private var restartRunnable: Runnable? = null
    private val speechLanguages = listOf("ar-MA", "ar-SA", "ar")
    private val permissionRequestCode = 915

    private val palette: ThemeSpec
        get() = themes.firstOrNull { it.key == themeKey } ?: themes.first()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        officialDhikrs = loadOfficialCatalog()
        loadEncryptedState()
        applyWindowTheme()
        setContentView(buildScreen())
        updateCounter()
        updateSelectedPhrase()
        renderDhikrList()
        if (!storageAvailable) {
            customStatus.text = storageFailureMessage
        }
    }

    override fun onPause() {
        stopVoice("توقف العد الصوتي عند مغادرة شاشة السبحة.")
        super.onPause()
    }

    override fun onDestroy() {
        stopVoice(null)
        if (::clockFace.isInitialized) clockFace.stopRosaryMotion()
        speechRecognizer?.destroy()
        speechRecognizer = null
        super.onDestroy()
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != permissionRequestCode) return
        if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            startVoice()
        } else {
            setVoiceStatus("لم يُسمح باستخدام الميكروفون. يمكنك متابعة العد اليدوي.", true)
        }
    }

    private fun loadOfficialCatalog(): List<DhikrItem> {
        return runCatching {
            val raw = assets.open("official-adhkar.json").bufferedReader().use { it.readText() }
            val array = JSONArray(raw)
            buildList {
                for (index in 0 until array.length()) {
                    val item = array.optJSONObject(index) ?: continue
                    val id = item.optString("id").takeIf { it.isNotBlank() } ?: continue
                    val title = item.optString("title").trim()
                    val text = item.optString("text").trim()
                    val period = item.optString("period").trim()
                    if (title.isBlank() || text.isBlank() || period.isBlank()) continue
                    val fixedCount = if (item.has("count") && !item.isNull("count")) {
                        item.optInt("count").takeIf { it > 0 }
                    } else null
                    add(
                        DhikrItem(
                            id = id,
                            title = title,
                            text = text,
                            period = period,
                            count = fixedCount,
                            occasion = item.optString("occasion", ""),
                            source = item.optString("source", "")
                        )
                    )
                }
            }
        }.getOrElse {
            // The bundled workflow generates the complete catalog. This small
            // offline fallback keeps the manual counter usable in development
            // builds where the generation step has not been run yet.
            listOf(
                DhikrItem("tasbih-after-prayer", "سبحان الله", "سُبْحَانَ اللَّهِ.", "tasbih", count = 33, occasion = "بعد كل صلاة مفروضة", source = "صحيح مسلم 597"),
                DhikrItem("tahmid-after-prayer", "الحمد لله", "الْحَمْدُ لِلَّهِ.", "tasbih", count = 33, occasion = "بعد كل صلاة مفروضة", source = "صحيح مسلم 597"),
                DhikrItem("takbir-after-prayer", "الله أكبر", "اللَّهُ أَكْبَرُ.", "tasbih", count = 33, occasion = "بعد كل صلاة مفروضة", source = "صحيح مسلم 597"),
                DhikrItem("tahlil-complete-hundred", "تهليل تمام المائة", "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ.", "tasbih", count = 1, source = "صحيح مسلم 597"),
                DhikrItem("tasbih-hundred-daily", "سبحان الله وبحمده", "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.", "tasbih", count = 100, occasion = "خلال اليوم", source = "صحيح مسلم 2691؛ صحيح مسلم 2692"),
                DhikrItem("tahlil-hundred-daily", "لا إله إلا الله وحده مائة مرة", "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ.", "tasbih", count = 100, occasion = "خلال اليوم", source = "صحيح مسلم 2691"),
                DhikrItem("four-beloved-words", "الكلمات الأربع المحبوبة", "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَٰهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.", "tasbih", occasion = "ذكر مطلق؛ لم يحدد الحديث عدداً", source = "صحيح مسلم 2137"),
                DhikrItem("hawqala-open", "لا حول ولا قوة إلا بالله", "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.", "tasbih", occasion = "ذكر مطلق؛ لم يحدد الحديث عدداً", source = "صحيح البخاري 6384"),
                DhikrItem("dua-after-prayer", "اللهم أعني على ذكرك وشكرك", "اللَّهُمَّ أَعِنِّي عَلَىٰ ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ.", "tasbih", count = 1, occasion = "بعد كل صلاة", source = "سنن أبي داود 1522")
            )
        }
    }

    private fun loadEncryptedState() {
        val envelope = preferences.getString(STATE_KEY, null) ?: return
        try {
            val raw = decryptState(envelope)
            val json = JSONObject(String(raw, StandardCharsets.UTF_8))
            count = json.optInt("count", 0).coerceIn(0, MAX_COUNT)
            themeKey = json.optString("theme", "pink")
                .let { saved -> if (saved == "emerald") "pink" else saved }
                .takeIf { value -> themes.any { it.key == value } } ?: "pink"
            customDhikrs.clear()
            val custom = json.optJSONArray("customDhikrs") ?: JSONArray()
            for (index in 0 until custom.length()) {
                val value = custom.optString(index).replace(WHITESPACE, " ").trim()
                if (value.isNotBlank() && value.length <= MAX_CUSTOM_LENGTH &&
                    !customDhikrs.contains(value) && customDhikrs.size < MAX_CUSTOM_DHIKRS
                ) customDhikrs.add(value)
            }
            removedDhikrs.clear()
            val removed = json.optJSONArray("removedDhikrs") ?: JSONArray()
            for (index in 0 until removed.length()) {
                val value = removed.optString(index)
                if (value.isNotBlank() && value.length <= 4000 && removedDhikrs.size < 60) {
                    removedDhikrs.add(value)
                }
            }
            selectedKey = json.optString("selectedKey", selectedKey)
            selectedTitle = json.optString("selectedTitle", selectedTitle)
            selectedText = json.optString("selectedText", selectedText)
            if (selectedText.isBlank() || selectedText.length > MAX_SELECTED_TEXT) {
                selectedKey = "builtin:legacy-default"
                selectedTitle = "سبوح قدوس رب الملائكة والروح"
                selectedText = "سبوح قدوس رب الملائكة والروح."
            }
            if (selectedKey.startsWith("custom:") && !customDhikrs.contains(selectedText)) {
                selectedKey = "builtin:legacy-default"
                selectedTitle = "سبوح قدوس رب الملائكة والروح"
                selectedText = "سبوح قدوس رب الملائكة والروح."
            }
        } catch (error: Exception) {
            storageAvailable = false
            storageFailureMessage = "تعذر فك تشفير إعدادات السبحة. أبقينا السجل المشفر كما هو ولم نكتب فوقه."
        }
    }

    private fun saveEncryptedState(): Boolean {
        if (!storageAvailable) {
            customStatus.text = storageFailureMessage
            return false
        }
        return try {
            val json = JSONObject()
                .put("count", count.coerceIn(0, MAX_COUNT))
                .put("selectedKey", selectedKey)
                .put("selectedTitle", selectedTitle)
                .put("selectedText", selectedText)
                .put("theme", themeKey)
            val custom = JSONArray()
            customDhikrs.take(MAX_CUSTOM_DHIKRS).forEach { custom.put(it) }
            val removed = JSONArray()
            removedDhikrs.take(60).forEach { removed.put(it) }
            json.put("customDhikrs", custom)
                .put("removedDhikrs", removed)

            val plain = json.toString().toByteArray(StandardCharsets.UTF_8)
            val encrypted = encryptState(plain)
            if (!preferences.edit().putString(STATE_KEY, encrypted).commit()) {
                throw IllegalStateException("تعذر تثبيت سجل السبحة في التخزين المحلي.")
            }
            val saved = preferences.getString(STATE_KEY, null)
                ?: throw IllegalStateException("لم نعثر على السجل الذي حُفظ.")
            val verified = decryptState(saved)
            if (!verified.contentEquals(plain)) {
                throw IllegalStateException("لم تتطابق مراجعة السجل المشفر مع البيانات الأصلية.")
            }
            true
        } catch (error: Exception) {
            storageFailureMessage = "تعذر حفظ التغيير المشفر. لم نحذف السجل السابق."
            customStatus.text = storageFailureMessage
            false
        }
    }

    private fun getKeystoreKey(createIfMissing: Boolean): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing
        if (!createIfMissing) throw IllegalStateException("مفتاح تشفير السبحة غير متاح.")
        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }

    private fun encryptState(plain: ByteArray): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getKeystoreKey(true))
        val encrypted = cipher.doFinal(plain)
        val iv = cipher.iv
        require(iv.isNotEmpty() && iv.size <= 32)
        val envelope = ByteBuffer.allocate(1 + iv.size + encrypted.size)
            .put(iv.size.toByte())
            .put(iv)
            .put(encrypted)
            .array()
        return Base64.encodeToString(envelope, Base64.NO_WRAP)
    }

    private fun decryptState(encoded: String): ByteArray {
        val envelope = Base64.decode(encoded, Base64.NO_WRAP)
        require(envelope.size > 14) { "سجل السبحة المشفر غير مكتمل." }
        val ivLength = envelope[0].toInt() and 0xff
        require(ivLength in 12..32 && envelope.size > 1 + ivLength + 16) {
            "صيغة سجل السبحة المشفر غير صحيحة."
        }
        val iv = envelope.copyOfRange(1, 1 + ivLength)
        val ciphertext = envelope.copyOfRange(1 + ivLength, envelope.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            getKeystoreKey(false),
            GCMParameterSpec(128, iv)
        )
        return cipher.doFinal(ciphertext)
    }

    private fun buildScreen(): View {
        val scroll = ScrollView(this).apply {
            setBackgroundColor(palette.background)
            isFillViewport = true
            clipToPadding = false
            isVerticalScrollBarEnabled = false
        }
        rootContent = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(11), dp(12), dp(11), dp(22))
        }
        scroll.addView(rootContent)

        val outer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(9), dp(9), dp(9), dp(12))
            background = rounded(palette.surface, 24, palette.border, 2)
            elevation = dp(2).toFloat()
        }
        rootContent.addView(outer)

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(8), dp(9), dp(8), dp(9))
            background = GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                intArrayOf(Color.rgb(42, 79, 66), Color.rgb(27, 57, 49))
            ).apply {
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), palette.border)
            }
        }
        header.addView(actionButton("‹", palette.surface, palette.text, 23f) {
            finish()
        }, LinearLayout.LayoutParams(dp(40), dp(40)))
        header.addView(textView(
            "الباقيات الصالحات",
            18f,
            Color.WHITE,
            true,
            Gravity.CENTER
        ), LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        themeToggle = actionButton("⚙", Color.rgb(235, 215, 211), Color.rgb(42, 79, 66), 18f) {
            themeExpanded = !themeExpanded
            themePanel.visibility = if (themeExpanded) View.VISIBLE else View.GONE
            themeToggle.text = if (themeExpanded) "×" else "⚙"
        }
        header.addView(themeToggle, LinearLayout.LayoutParams(dp(40), dp(40)))
        outer.addView(header)

        themePanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(10), dp(9), dp(10), dp(9))
            background = rounded(palette.background, 15, palette.border)
            visibility = if (themeExpanded) View.VISIBLE else View.GONE
        }
        themePanel.addView(textView("ألوان السبحة", 13f, palette.text, true))
        themes.chunked(3).forEach { rowThemes ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            rowThemes.forEach { spec ->
                val choice = actionButton(
                    (if (spec.key == themeKey) "✓  " else "") + spec.label,
                    spec.surface,
                    spec.text,
                    10f
                ) { chooseTheme(spec.key) }
                choice.background = rounded(
                    spec.surface,
                    11,
                    if (spec.key == themeKey) spec.accent else spec.border,
                    if (spec.key == themeKey) 2 else 1
                )
                row.addView(choice, LinearLayout.LayoutParams(0, dp(44), 1f).apply {
                    marginStart = dp(3)
                    marginEnd = dp(3)
                    topMargin = dp(4)
                })
            }
            themePanel.addView(row)
        }
        outer.addView(themePanel, marginTop(8))

        val mainRow = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }

        listPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(7), dp(8), dp(7), dp(8))
            background = rounded(palette.background, 18, palette.border)
            visibility = View.VISIBLE
        }
        listPanel.addView(textView(
            "أعظمها كلمات الذكر:",
            13f,
            palette.text,
            true,
            Gravity.CENTER,
            bottom = 7
        ))
        listContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        listPanel.addView(listContainer)
        // The clock needs a full-width stage; the adhkar list remains directly below it.

        val counterColumn = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        phraseView = textView(
            selectedTitle,
            11f,
            palette.text,
            true,
            Gravity.CENTER
        ).apply {
            maxLines = 2
            setPadding(dp(4), dp(5), dp(4), dp(5))
            background = rounded(palette.accentSoft, 13, palette.border)
        }
        counterColumn.addView(phraseView, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(38)
        ).apply { bottomMargin = dp(7) })

        val counterFrame = FrameLayout(this).apply {
            background = GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                intArrayOf(Color.rgb(255, 237, 239), Color.rgb(244, 218, 223), Color.rgb(255, 247, 235))
            ).apply {
                cornerRadius = dp(24).toFloat()
                setStroke(dp(2), Color.rgb(194, 157, 91))
            }
            elevation = dp(3).toFloat()
        }
        clockFace = AnalogClockView(this)
        counterFrame.addView(clockFace, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ).apply {
            setMargins(dp(4), dp(4), dp(4), dp(4))
        })
        counterColumn.addView(counterFrame, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(252)
        ))

        counterCenter = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(5), dp(14), dp(5))
            background = rounded(Color.rgb(255, 251, 242), 15, Color.rgb(190, 151, 78), 2)
            elevation = dp(2).toFloat()
            isClickable = true
            isFocusable = true
            contentDescription = "عداد السبحة: اضغط للزيادة"
            setOnClickListener {
                animate().cancel()
                scaleX = 0.97f
                scaleY = 0.97f
                animate().scaleX(1f).scaleY(1f).setDuration(140).start()
                addCount(1)
            }
            setOnKeyListener { _, keyCode, event ->
                if (event.action == android.view.KeyEvent.ACTION_UP &&
                    (keyCode == android.view.KeyEvent.KEYCODE_ENTER ||
                        keyCode == android.view.KeyEvent.KEYCODE_SPACE)
                ) {
                    addCount(1)
                    true
                } else false
            }
        }
        countView = textView(
            arabicNumber(count),
            34f,
            Color.rgb(35, 83, 59),
            true,
            Gravity.CENTER
        )
        counterCenter.addView(countView)
        counterCenter.addView(textView("تسبيحة", 12f, Color.rgb(128, 98, 46), true, Gravity.CENTER).apply {
            setPadding(dp(7), dp(2), dp(7), dp(2))
        })
        counterColumn.addView(counterCenter, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(55)
        ).apply { topMargin = dp(8) })

        val countActions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        countActions.addView(actionButton("+", palette.surface, Color.rgb(42, 79, 66), 21f) {
            addCount(1)
        }, LinearLayout.LayoutParams(0, dp(38), 1f).apply { marginEnd = dp(3) })
        countActions.addView(actionButton("−", palette.surface, Color.rgb(42, 79, 66), 21f) {
            addCount(-1)
        }, LinearLayout.LayoutParams(0, dp(38), 1f).apply { marginStart = dp(3) })
        counterColumn.addView(countActions, marginTop(7))

        counterColumn.addView(actionButton("↻  تصفير", Color.rgb(48, 91, 74), Color.WHITE, 11f) {
            resetCount()
        }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(38)).apply {
            topMargin = dp(6)
        })

        voiceButton = actionButton(
            if (voiceRequested) "■" else "🎙",
            Color.rgb(48, 91, 74),
            Color.WHITE,
            17f
        ) { toggleVoice() }.apply {
            contentDescription = if (voiceRequested) "إيقاف العد الصوتي" else "ابدأ العد الصوتي"
        }
        counterColumn.addView(voiceButton, LinearLayout.LayoutParams(dp(52), dp(49)).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            topMargin = dp(7)
        })
        voiceStatus = textView("", 9f, palette.muted, false, Gravity.CENTER, top = 5).apply {
            visibility = View.GONE
        }
        counterColumn.addView(voiceStatus)
        mainRow.addView(counterColumn, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ))
        mainRow.addView(listPanel, marginTop(10))

        outer.addView(mainRow, marginTop(10))

        val managementPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(10), dp(10), dp(10), dp(10))
            background = rounded(palette.surface, 17, palette.border)
        }
        managementPanel.addView(textView("أذكاري الخاصة", 12f, palette.text, true, bottom = 6))
        val customRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        customInput = EditText(this).apply {
            textSize = 13f
            setTextColor(palette.text)
            setHintTextColor(palette.muted)
            hint = "أضف ذكراً خاصاً"
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
            textAlignment = View.TEXT_ALIGNMENT_VIEW_END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            filters = arrayOf(InputFilter.LengthFilter(MAX_CUSTOM_LENGTH))
            setSingleLine(true)
            setPadding(dp(10), dp(8), dp(10), dp(8))
            background = rounded(palette.background, 12, palette.border)
        }
        customRow.addView(customInput, LinearLayout.LayoutParams(0, dp(42), 1f).apply {
            marginEnd = dp(5)
        })
        customRow.addView(actionButton("إضافة", Color.rgb(48, 91, 74), Color.WHITE, 11f) {
            addCustomDhikr()
        }, LinearLayout.LayoutParams(dp(68), dp(42)))
        managementPanel.addView(customRow)
        customStatus = textView("", 9f, palette.muted, false, top = 5)
        managementPanel.addView(customStatus)
        val managementActions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        removeButton = actionButton("إزالة المحدد", palette.background, palette.text, 10f) {
            removeSelectedDhikr()
        }
        restoreButton = actionButton("استعادة المحذوف", palette.accentSoft, palette.text, 10f) {
            restoreRemovedDhikrs()
        }
        managementActions.addView(removeButton, LinearLayout.LayoutParams(0, dp(38), 1f).apply {
            marginEnd = dp(4)
            topMargin = dp(7)
        })
        managementActions.addView(restoreButton, LinearLayout.LayoutParams(0, dp(38), 1f).apply {
            marginStart = dp(4)
            topMargin = dp(7)
        })
        managementPanel.addView(managementActions)
        outer.addView(managementPanel, marginTop(10))

        if (!storageAvailable) {
            rootContent.addView(textView(
                storageFailureMessage,
                10f,
                palette.muted,
                false,
                Gravity.CENTER,
                top = 10
            ))
        }
        return scroll
    }

    private fun renderDhikrList() {
        if (!::listContainer.isInitialized) return
        listContainer.removeAllViews()

        val featuredIds = listOf("subhan", "hamd", "tahlil", "takbir")
        val featured = builtInDhikrs.filter {
            it.id in featuredIds && !removedDhikrs.contains("builtin:" + it.id)
        }
        if (featured.isNotEmpty()) addDhikrSection("أعظمها كلمات الذكر:", featured, false)

        val periods = listOf(
            "tasbih" to "أذكار السبحة الرسمية",
            "morning" to "أذكار الصباح الرسمية",
            "evening" to "أذكار المساء الرسمية",
            "daily" to "أذكار يومية"
        )
        periods.forEach { (period, title) ->
            val items = officialDhikrs.filter {
                it.period == period && !removedDhikrs.contains("official:" + it.id)
            }
            if (items.isNotEmpty()) addDhikrSection(title, items, true)
        }

        builtInDhikrs.filterNot { it.id in featuredIds }
            .groupBy { it.category }
            .forEach { (category, items) ->
                val visible = items.filter { !removedDhikrs.contains("builtin:" + it.id) }
                if (visible.isNotEmpty()) addDhikrSection(category, visible, false)
            }

        if (customDhikrs.isNotEmpty()) {
            val customItems = customDhikrs.mapIndexed { index, value ->
                DhikrItem("custom-$index", value, value, "custom", "أذكاري المضافة")
            }
            addDhikrSection("أذكاري المضافة", customItems, false, custom = true)
        }

        if (listContainer.childCount == 0) {
            listContainer.addView(textView(
                "القائمة فارغة. يمكنك إضافة ذكر خاص أو استعادة الأذكار التي أزلتها.",
                11f,
                palette.muted,
                false,
                Gravity.CENTER,
                top = 8,
                bottom = 8
            ))
        }
        restoreButton.visibility = if (removedDhikrs.isEmpty()) View.GONE else View.VISIBLE
        removeButton.isEnabled = selectedKey.isNotBlank()
        removeButton.alpha = if (selectedKey.isNotBlank()) 1f else 0.45f
    }

    private fun addDhikrSection(
        title: String,
        items: List<DhikrItem>,
        official: Boolean,
        custom: Boolean = false
    ) {
        if (title.isNotBlank() && title != "أعظمها كلمات الذكر:") {
            listContainer.addView(textView(
                title,
                10f,
                palette.text,
                true,
                top = 7,
                bottom = 4
            ))
        }

        val cardColors = listOf(
            Color.rgb(249, 220, 226),
            Color.rgb(224, 234, 220),
            Color.rgb(250, 232, 203),
            Color.rgb(235, 225, 239),
            Color.rgb(224, 235, 234)
        )
        items.forEach { item ->
            val key = when {
                custom -> "custom:" + item.text
                official -> "official:" + item.id
                else -> "builtin:" + item.id
            }
            val selected = key == selectedKey
            val colorIndex = listContainer.childCount % cardColors.size
            val cardColor = cardColors[colorIndex]
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(8), dp(8), dp(8), dp(8))
                background = rounded(
                    if (selected) blend(cardColor, palette.accentSoft, 0.42f) else cardColor,
                    12,
                    if (selected) palette.accent else blend(cardColor, palette.border, 0.28f),
                    if (selected) 2 else 1
                )
                isClickable = true
                isFocusable = true
                setOnClickListener { chooseDhikr(key, item) }
            }
            val itemHeading = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            itemHeading.addView(textView(
                item.title,
                11f,
                palette.text,
                true
            ), LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            itemHeading.addView(textView(
                if (selected) "✓" else "✿",
                15f,
                if (selected) palette.accent else Color.rgb(112, 132, 105),
                true,
                Gravity.CENTER
            ), LinearLayout.LayoutParams(dp(20), LinearLayout.LayoutParams.WRAP_CONTENT))
            card.addView(itemHeading)

            if (item.text != item.title || official) {
                card.addView(textView(
                    item.text,
                    10f,
                    palette.text,
                    false,
                    top = 3
                ).apply { setLineSpacing(dp(1).toFloat(), 1f) })
            }
            if (official) {
                val details = mutableListOf<String>()
                if (item.occasion.isNotBlank()) details.add(item.occasion)
                details.add(item.count?.let { arabicNumber(it) + " مرة" } ?: "غير محدد العدد")
                if (item.source.isNotBlank()) details.add(item.source)
                card.addView(textView(
                    details.joinToString("  •  "),
                    8f,
                    palette.muted,
                    false,
                    top = 4
                ))
            }
            listContainer.addView(card, marginTop(4))
        }
    }

    private fun chooseDhikr(key: String, item: DhikrItem) {
        if (voiceRequested) stopVoice("توقف العد الصوتي لأن الذكر المختار تغيّر.")
        selectedKey = key
        selectedTitle = item.title
        selectedText = item.text
        count = 0
        saveEncryptedState()
        updateSelectedPhrase()
        updateCounter()
        renderDhikrList()
        customStatus.text = "تم اختيار الذكر."
    }

    private fun updateSelectedPhrase() {
        if (::phraseView.isInitialized) phraseView.text = selectedTitle
        if (::counterCenter.isInitialized) {
            counterCenter.contentDescription = "عداد السبحة: " + arabicNumber(count) +
                ". الذكر المحدد: " + selectedTitle + ". اضغط للزيادة."
        }
    }

    private fun addCount(amount: Int) {
        val previousCount = count
        count = (count.toLong() + amount.toLong()).coerceIn(0L, MAX_COUNT.toLong()).toInt()
        saveEncryptedState()
        updateCounter(animateAgate = count != previousCount)
        updateSelectedPhrase()
    }

    private fun resetCount() {
        count = 0
        saveEncryptedState()
        updateCounter(animateAgate = true)
        updateSelectedPhrase()
    }

    private fun updateCounter(animateAgate: Boolean = false) {
        if (::countView.isInitialized) countView.text = arabicNumber(count)
        if (::clockFace.isInitialized) {
            clockFace.updateTasbihCount(count, animateAgate)
            clockFace.refreshClock()
        }
    }

    private fun addCustomDhikr() {
        val value = customInput.text.toString().replace(WHITESPACE, " ").trim()
        if (value.isBlank()) {
            customStatus.text = "اكتب الذكر أولاً."
            customInput.requestFocus()
            return
        }
        if (value.length > MAX_CUSTOM_LENGTH) {
            customStatus.text = "الحد الأقصى لطول الذكر هو 200 محرف."
            return
        }

        val removedOfficial = officialDhikrs.firstOrNull {
            it.text == value && removedDhikrs.contains("official:" + it.id)
        }
        if (removedOfficial != null) {
            removedDhikrs.remove("official:" + removedOfficial.id)
            customInput.setText("")
            chooseDhikr("official:" + removedOfficial.id, removedOfficial)
            customStatus.text = "أُعيد الذكر الرسمي."
            return
        }

        val alreadyVisible = visibleDhikrs().firstOrNull { it.text == value }
        if (alreadyVisible != null) {
            customInput.setText("")
            chooseDhikr(dhikrKey(alreadyVisible), alreadyVisible)
            customStatus.text = "الذكر موجود في القائمة."
            return
        }

        if (customDhikrs.contains(value)) {
            customInput.setText("")
            val item = DhikrItem("custom", value, value, "custom", "أذكاري المضافة")
            chooseDhikr("custom:" + value, item)
            customStatus.text = "الذكر موجود."
            return
        }
        if (customDhikrs.size >= MAX_CUSTOM_DHIKRS) {
            customStatus.text = "وصلت إلى الحد الأقصى وهو 30 ذكراً مضافاً."
            return
        }

        customDhikrs.add(value)
        customInput.setText("")
        val item = DhikrItem("custom", value, value, "custom", "أذكاري المضافة")
        chooseDhikr("custom:" + value, item)
        customStatus.text = "تمت الإضافة وحُفظ الذكر."
    }

    private fun removeSelectedDhikr() {
        if (voiceRequested) stopVoice("توقف العد الصوتي بسبب تعديل قائمة الأذكار.")
        when {
            selectedKey.startsWith("custom:") -> {
                customDhikrs.remove(selectedText)
                customStatus.text = "تم حذف الذكر المخصص."
            }
            selectedKey.startsWith("official:") || selectedKey.startsWith("builtin:") -> {
                if (!removedDhikrs.contains(selectedKey)) removedDhikrs.add(selectedKey)
                customStatus.text = "أُزيل الذكر من قائمتك على هذا الجهاز. يمكنك استعادته."
            }
            else -> return
        }
        selectFirstVisibleDhikr()
        count = 0
        saveEncryptedState()
        updateSelectedPhrase()
        updateCounter()
        renderDhikrList()
    }

    private fun restoreRemovedDhikrs() {
        if (removedDhikrs.isEmpty()) return
        if (voiceRequested) stopVoice("توقف العد الصوتي بسبب استعادة قائمة الأذكار.")
        removedDhikrs.clear()
        if (visibleDhikrs().none { dhikrKey(it) == selectedKey }) {
            selectFirstVisibleDhikr()
        }
        count = 0
        saveEncryptedState()
        updateSelectedPhrase()
        updateCounter()
        renderDhikrList()
        customStatus.text = "تمت استعادة الأذكار الرسمية والمختارة."
    }

    private fun visibleDhikrs(): List<DhikrItem> {
        val officialOrder = listOf("tasbih", "morning", "evening", "daily")
            .flatMap { period ->
                officialDhikrs.filter {
                    it.period == period && !removedDhikrs.contains("official:" + it.id)
                }
            }
        val builtIns = builtInDhikrs.filter { !removedDhikrs.contains("builtin:" + it.id) }
        val custom = customDhikrs.map {
            DhikrItem("custom", it, it, "custom", "أذكاري المضافة")
        }
        return officialOrder + builtIns + custom
    }

    private fun dhikrKey(item: DhikrItem): String {
        return when {
            item.period == "custom" -> "custom:" + item.text
            officialDhikrs.any { it.id == item.id } -> "official:" + item.id
            else -> "builtin:" + item.id
        }
    }

    private fun selectFirstVisibleDhikr() {
        val first = visibleDhikrs().firstOrNull()
        if (first == null) {
            selectedKey = ""
            selectedTitle = ""
            selectedText = ""
            return
        }
        selectedKey = dhikrKey(first)
        selectedTitle = first.title
        selectedText = first.text
    }

    private fun chooseTheme(nextTheme: String) {
        if (themes.none { it.key == nextTheme }) return
        themeKey = nextTheme
        themeExpanded = false
        saveEncryptedState()
        applyWindowTheme()
        setContentView(buildScreen())
        updateCounter()
        updateSelectedPhrase()
        renderDhikrList()
        if (!storageAvailable) customStatus.text = storageFailureMessage
    }

    private fun applyWindowTheme() {
        window.statusBarColor = blend(palette.background, palette.text, 0.12f)
        window.navigationBarColor = blend(palette.background, palette.text, 0.12f)
    }

    private fun toggleVoice() {
        if (voiceRequested) {
            stopVoice("تم إيقاف العد الصوتي.")
            return
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), permissionRequestCode)
            return
        }
        startVoice()
    }

    private fun startVoice() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            setVoiceStatus(
                "العد الصوتي المحلي يحتاج Android 12 أو أحدث. يمكنك متابعة العد اليدوي.",
                true
            )
            return
        }
        if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            setVoiceStatus(
                "التعرف الصوتي المحلي غير متاح على هذا الجهاز. لم نستخدم خدمة خارجية؛ يمكنك متابعة العد اليدوي.",
                true
            )
            return
        }
        if (selectedText.isBlank()) {
            setVoiceStatus("اختر ذكراً قبل بدء العد الصوتي.", true)
            return
        }
        try {
            if (speechRecognizer == null) {
                speechRecognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(this)
                speechRecognizer?.setRecognitionListener(recognitionListener)
            }
            voiceRequested = true
            speechLanguageIndex = 0
            restartCount = 0
            countedSpeechMatches = 0
            partialSpeechText = ""
            finalSpeechSegments.clear()
            setVoiceStatus("جارٍ تشغيل التعرف الصوتي المحلي على الجهاز.", false)
            startListeningSession()
        } catch (error: Exception) {
            voiceRequested = false
            setVoiceStatus(
                "تعذر تهيئة التعرف الصوتي المحلي. لم يتم الرجوع إلى خدمة خارجية؛ يمكنك متابعة العد اليدوي.",
                true
            )
        }
    }

    private val recognitionListener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {
            if (voiceRequested) setVoiceStatus("الميكروفون نشط؛ التعرف محلي على الجهاز.", false)
        }

        override fun onBeginningOfSpeech() {
            restartCount = 0
            if (voiceRequested) setVoiceStatus("جارٍ الاستماع.", false)
        }

        override fun onRmsChanged(rmsdB: Float) = Unit
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEndOfSpeech() {
            if (voiceRequested) setVoiceStatus("جارٍ مطابقة الذكر محلياً.", false)
        }

        override fun onError(error: Int) {
            if (!voiceRequested) return
            if (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED &&
                speechLanguageIndex < speechLanguages.lastIndex
            ) {
                speechLanguageIndex++
                setVoiceStatus("لغة التعرف الأولى غير متاحة؛ نجرب إعداداً عربياً آخر.", false)
                scheduleVoiceRestart(250, countRetry = false)
                return
            }
            val recoverable = error == SpeechRecognizer.ERROR_NO_MATCH ||
                error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ||
                error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY
            if (recoverable) {
                val message = when (error) {
                    SpeechRecognizer.ERROR_NO_MATCH,
                    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "لم نلتقط الذكر بوضوح؛ سنعيد الاستماع محلياً."
                    else -> "انتهت جلسة الاستماع المحلية؛ جارٍ استئنافها."
                }
                scheduleVoiceRestart(400, countRetry = true, message = message)
            } else {
                val message = when (error) {
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "لم يُسمح بالميكروفون. راجع أذونات التطبيق."
                    SpeechRecognizer.ERROR_AUDIO -> "تعذر الوصول إلى الميكروفون."
                    SpeechRecognizer.ERROR_NETWORK,
                    SpeechRecognizer.ERROR_NETWORK_TIMEOUT,
                    SpeechRecognizer.ERROR_SERVER,
                    SpeechRecognizer.ERROR_SERVER_DISCONNECTED ->
                        "تعذر إكمال التعرف الصوتي المحلي. لن نستخدم خدمة خارجية؛ يمكنك متابعة العد اليدوي."
                    else -> "تعذر استمرار التعرف الصوتي المحلي. أوقفه ثم حاول مرة أخرى."
                }
                stopVoice(message)
            }
        }

        override fun onResults(results: Bundle?) {
            if (!voiceRequested) return
            processSpeechResults(results, finalResult = true)
            scheduleVoiceRestart(350, countRetry = false)
        }

        override fun onPartialResults(partialResults: Bundle?) {
            if (!voiceRequested) return
            processSpeechResults(partialResults, finalResult = false)
        }

        override fun onEvent(eventType: Int, params: Bundle?) = Unit
    }

    private fun startListeningSession() {
        if (!voiceRequested) return
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, speechLanguages[speechLanguageIndex])
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, speechLanguages[speechLanguageIndex])
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
        }
        try {
            speechRecognizer?.startListening(intent)
        } catch (error: Exception) {
            scheduleVoiceRestart(500, countRetry = true, message = "تعذر بدء جلسة الاستماع؛ سنحاول مرة أخرى.")
        }
    }

    private fun processSpeechResults(bundle: Bundle?, finalResult: Boolean) {
        val candidates = bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            ?.filter { it.isNotBlank() } ?: return
        val candidate = bestSpeechCandidate(candidates, selectedText)
        if (candidate.isBlank()) return
        if (finalResult) {
            finalSpeechSegments.add(candidate)
            if (finalSpeechSegments.size > 20) {
                finalSpeechSegments.removeAt(0)
            }
            partialSpeechText = ""
        } else {
            partialSpeechText = candidate
        }
        val completeText = (finalSpeechSegments + listOf(partialSpeechText))
            .filter { it.isNotBlank() }
            .joinToString(" ")
        val totalMatches = countPhraseMatches(completeText, selectedText)
        val newMatches = (totalMatches - countedSpeechMatches).coerceAtLeast(0)
        if (newMatches > 0) {
            countedSpeechMatches = totalMatches
            addCount(newMatches)
            setVoiceStatus(
                "تم احتساب " + arabicNumber(newMatches) + " تسبيحة.",
                false
            )
        } else if (finalResult) {
            setVoiceStatus("لم يُحتسب تكرار جديد.", false)
        }
    }

    private fun bestSpeechCandidate(candidates: List<String>, phrase: String): String {
        val target = normalizeSpeech(phrase).split(" ").filter { it.isNotBlank() }
        return candidates.maxByOrNull { candidate ->
            val heard = normalizeSpeech(candidate).split(" ").filter { it.isNotBlank() }
            val overlap = target.count { heard.contains(it) }
            val matches = countPhraseMatches(candidate, phrase)
            matches * 10000 + overlap * 100 - kotlin.math.abs(target.size - heard.size)
        }.orEmpty()
    }

    private fun normalizeSpeech(value: String): String {
        val withoutMarks = Normalizer.normalize(value.lowercase(), Normalizer.Form.NFD)
            .replace(Regex("[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\uFE00-\\uFE0F]"), "")
        return withoutMarks
            .replace(Regex("[،؛؟٪٫٬۔,:;.!؟]+"), " ")
            .replace(Regex("[أإآٱ]"), "ا")
            .replace("ى", "ي")
            .replace("ة", "ه")
            .replace("ـ", "")
            .replace(Regex("[^\\u0600-\\u06FFa-z0-9\\s]", RegexOption.IGNORE_CASE), " ")
            .replace(WHITESPACE, " ")
            .trim()
    }

    private fun countPhraseMatches(transcript: String, phrase: String): Int {
        val heard = normalizeSpeech(transcript).split(" ").filter { it.isNotBlank() }
        val target = normalizeSpeech(phrase).split(" ").filter { it.isNotBlank() }
        if (target.isEmpty() || heard.size < target.size) return 0
        var matches = 0
        var index = 0
        while (index <= heard.size - target.size) {
            var same = true
            for (offset in target.indices) {
                if (heard[index + offset] != target[offset]) {
                    same = false
                    break
                }
            }
            if (same) {
                matches++
                index += target.size
            } else {
                index++
            }
        }
        return matches
    }

    private fun scheduleVoiceRestart(
        delayMillis: Long,
        countRetry: Boolean,
        message: String = "جارٍ استئناف التعرف الصوتي."
    ) {
        if (!voiceRequested || restartRunnable != null) return
        if (countRetry) {
            restartCount++
            if (restartCount >= MAX_VOICE_RETRIES) {
                stopVoice("انقطع التعرف الصوتي عدة مرات. اضغط إعادة المحاولة لبدء جلسة جديدة.")
                return
            }
        }
        setVoiceStatus(message, false)
        val runnable = Runnable {
            restartRunnable = null
            if (voiceRequested) startListeningSession()
        }
        restartRunnable = runnable
        mainHandler.postDelayed(runnable, delayMillis)
    }

    private fun stopVoice(message: String?) {
        val wasRequested = voiceRequested
        voiceRequested = false
        restartRunnable?.let { mainHandler.removeCallbacks(it) }
        restartRunnable = null
        try {
            speechRecognizer?.cancel()
        } catch (_: Exception) {
        }
        partialSpeechText = ""
        finalSpeechSegments.clear()
        countedSpeechMatches = 0
        restartCount = 0
        if (message != null && ::voiceStatus.isInitialized) {
            setVoiceStatus(message, false)
        } else if (wasRequested && ::voiceStatus.isInitialized) {
            setVoiceStatus("تم إيقاف العد الصوتي.", false)
        }
    }

    private fun setVoiceStatus(message: String, error: Boolean) {
        if (::voiceStatus.isInitialized) {
            voiceStatus.text = message
            voiceStatus.visibility = if (message.isBlank()) View.GONE else View.VISIBLE
            voiceStatus.setTextColor(if (error) Color.rgb(158, 65, 57) else palette.muted)
        }
        if (::voiceButton.isInitialized) {
            voiceButton.text = if (voiceRequested) "■" else "🎙"
            voiceButton.contentDescription =
                if (voiceRequested) "إيقاف العد الصوتي" else "ابدأ العد الصوتي"
            voiceButton.isEnabled = true
            voiceButton.alpha = 1f
        }
    }

    private fun textView(
        value: String,
        size: Float,
        color: Int,
        bold: Boolean = false,
        gravityValue: Int = Gravity.END,
        top: Int = 0,
        bottom: Int = 0
    ): TextView = TextView(this).apply {
        text = value
        textSize = size
        setTextColor(color)
        gravity = gravityValue
        textAlignment = when (gravityValue) {
            Gravity.CENTER -> View.TEXT_ALIGNMENT_CENTER
            Gravity.START -> View.TEXT_ALIGNMENT_VIEW_START
            Gravity.END -> View.TEXT_ALIGNMENT_VIEW_END
            else -> View.TEXT_ALIGNMENT_GRAVITY
        }
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        typeface = Typeface.create(
            "sans-serif",
            if (bold) Typeface.BOLD else Typeface.NORMAL
        )
        setPadding(0, dp(top), 0, dp(bottom))
    }

    private fun actionButton(
        label: String,
        backgroundColor: Int,
        textColor: Int,
        size: Float,
        onClick: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        textSize = size
        setTextColor(textColor)
        gravity = Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(dp(8), dp(7), dp(8), dp(7))
        background = rounded(backgroundColor, 12, palette.border)
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
    }

    /**
     * The royal counter keeps the deep emerald face and double antique-gold
     * rim from the approved web design, while each selectable theme supplies
     * its own accent. Insets create a second fine inner rim without an image
     * dependency, so the Android view remains crisp at every screen density.
     */
    private fun counterBackground(): LayerDrawable {
        val outer = GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(
                blend(palette.accent, Color.BLACK, 0.38f),
                palette.accent,
                blend(palette.accent, Color.BLACK, 0.26f)
            )
        ).apply {
            shape = GradientDrawable.OVAL
            setStroke(dp(7), palette.border)
        }
        val inner = GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(
                blend(palette.accent, palette.surface, 0.18f),
                blend(palette.accent, Color.BLACK, 0.08f),
                blend(palette.accent, Color.BLACK, 0.22f)
            )
        ).apply {
            shape = GradientDrawable.OVAL
            setStroke(dp(1), palette.accentSoft)
        }
        return LayerDrawable(arrayOf(outer, inner)).apply {
            setLayerInset(1, dp(9), dp(9), dp(9), dp(9))
        }
    }

    private fun rounded(
        color: Int,
        radius: Int,
        stroke: Int? = null,
        strokeWidth: Int = 1
    ) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(radius).toFloat()
        if (stroke != null) setStroke(dp(strokeWidth), stroke)
    }

    private fun marginTop(value: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = dp(value) }

    private fun arabicNumber(value: Int): String {
        val digits = "٠١٢٣٤٥٦٧٨٩"
        return value.toString().map { char ->
            if (char in '0'..'9') digits[char - '0'] else char
        }.joinToString("")
    }

    private fun blend(foreground: Int, background: Int, amount: Float): Int {
        val ratio = amount.coerceIn(0f, 1f)
        val inverse = 1f - ratio
        return Color.rgb(
            (Color.red(foreground) * ratio + Color.red(background) * inverse).toInt(),
            (Color.green(foreground) * ratio + Color.green(background) * inverse).toInt(),
            (Color.blue(foreground) * ratio + Color.blue(background) * inverse).toInt()
        )
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    /**
     * Native analogue clock with a physical-looking 33-bead agate rosary.
     * Each stone has its own short thread. A count moves one bead down its
     * thread and leaves it seated there; beads never flash or pulse.
     */
    private inner class AnalogClockView(activity: Activity) : View(activity) {
        private val rosaryThreadPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
        private val agatePaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val agateOutlinePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
        }
        private val agateGlossPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
        private val agateShadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(58, 26, 12, 17)
        }
        private val rosaryProgress = FloatArray(ROSARY_BEAD_COUNT)
        private var rosaryAnimator: ValueAnimator? = null
        private var rosaryGeneration = 0
        private var lastAppliedCount = count

        private val rimPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val facePaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
        }
        private val tickPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
        private val numberPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(35, 76, 54)
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create("serif", Typeface.BOLD)
        }
        private val handPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
        private val flowerPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val leafPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val backgroundPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val goldPaint = Paint(Paint.ANTI_ALIAS_FLAG)

        init {
            contentDescription = "ساعة أندرويد تناظرية تحيط بها سبحة عقيق من 33 خرزة؛ تتحرك كل خرزة على خيطها مع التسبيح"
            isFocusable = false
            progressForCount(count).copyInto(rosaryProgress)
        }

        fun refreshClock() {
            invalidate()
        }

        fun updateTasbihCount(value: Int, animate: Boolean) {
            val target = progressForCount(value)
            val previousCount = lastAppliedCount
            lastAppliedCount = value

            rosaryGeneration += 1
            val generation = rosaryGeneration
            rosaryAnimator?.cancel()
            rosaryAnimator = null

            if (!animate || !isShown || rosaryProgress.contentEquals(target)) {
                target.copyInto(rosaryProgress)
                invalidate()
                return
            }

            // At the start of a new 33-bead round, the stones travel back up
            // their own threads before the first stone of the next round descends.
            val startsNewRound = value > previousCount &&
                value / ROSARY_BEAD_COUNT > previousCount / ROSARY_BEAD_COUNT

            if (startsNewRound) {
                animateRosaryTo(FloatArray(ROSARY_BEAD_COUNT), 240L, generation) {
                    animateRosaryTo(target, 340L, generation)
                }
            } else {
                animateRosaryTo(target, 340L, generation)
            }
        }

        fun stopRosaryMotion() {
            rosaryGeneration += 1
            rosaryAnimator?.cancel()
            rosaryAnimator = null
        }

        private fun progressForCount(value: Int): FloatArray {
            val settled = if (value <= 0) 0 else ((value - 1) % ROSARY_BEAD_COUNT) + 1
            return FloatArray(ROSARY_BEAD_COUNT).also { positions ->
                for (index in 0 until settled) positions[index] = 1f
            }
        }

        private fun animateRosaryTo(
            target: FloatArray,
            durationMs: Long,
            generation: Int,
            onEnd: (() -> Unit)? = null
        ) {
            val starts = rosaryProgress.copyOf()
            val animator = ValueAnimator.ofFloat(0f, 1f)
            animator.duration = durationMs
            animator.interpolator = DecelerateInterpolator()
            animator.addUpdateListener { animation ->
                if (generation != rosaryGeneration) return@addUpdateListener
                val fraction = animation.animatedValue as Float
                for (index in rosaryProgress.indices) {
                    rosaryProgress[index] =
                        starts[index] + (target[index] - starts[index]) * fraction
                }
                invalidate()
            }
            animator.addListener(object : AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: Animator) {
                    if (generation != rosaryGeneration) return
                    target.copyInto(rosaryProgress)
                    if (rosaryAnimator === animator) rosaryAnimator = null
                    invalidate()
                    onEnd?.invoke()
                }
            })
            rosaryAnimator = animator
            animator.start()
        }

        override fun onDetachedFromWindow() {
            stopRosaryMotion()
            super.onDetachedFromWindow()
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat()
            val h = height.toFloat()
            if (w <= 0f || h <= 0f) return

            // Rounded blush ground and small tulip ornaments echo the approved web face.
            backgroundPaint.shader = RadialGradient(
                w * 0.48f, h * 0.44f, maxOf(w, h) * 0.82f,
                intArrayOf(Color.rgb(255, 250, 244), Color.rgb(248, 221, 225), Color.rgb(238, 204, 211)),
                null,
                Shader.TileMode.CLAMP
            )
            canvas.drawRoundRect(
                0f, 0f, w, h, dp(18).toFloat(), dp(18).toFloat(), backgroundPaint
            )
            backgroundPaint.shader = null
            drawTulip(canvas, w * 0.075f, h * 0.22f, dp(20).toFloat(), Color.rgb(221, 119, 145))
            drawTulip(canvas, w * 0.925f, h * 0.22f, dp(20).toFloat(), Color.rgb(222, 126, 153))
            drawTulip(canvas, w * 0.075f, h * 0.79f, dp(17).toFloat(), Color.rgb(235, 145, 164))
            drawTulip(canvas, w * 0.925f, h * 0.79f, dp(17).toFloat(), Color.rgb(224, 123, 151))

            val cx = w / 2f
            val cy = h / 2f
            val radius = minOf(w, h) * 0.435f
            val now = java.util.Calendar.getInstance()
            val hour = now.get(java.util.Calendar.HOUR)
            val minute = now.get(java.util.Calendar.MINUTE)
            val second = now.get(java.util.Calendar.SECOND)
            val hourAngle = (hour + minute / 60f + second / 3600f) * 30f
            val minuteAngle = (minute + second / 60f) * 6f
            val secondAngle = second * 6f

            // Polished double gold bezel and warm ivory dial.
            rimPaint.shader = RadialGradient(
                cx - radius * 0.28f,
                cy - radius * 0.34f,
                radius * 1.55f,
                intArrayOf(
                    Color.rgb(255, 231, 164),
                    Color.rgb(211, 169, 91),
                    Color.rgb(137, 95, 37),
                    Color.rgb(202, 157, 72)
                ),
                null,
                Shader.TileMode.CLAMP
            )
            canvas.drawCircle(cx, cy, radius, rimPaint)
            rimPaint.shader = null

            facePaint.shader = RadialGradient(
                cx - radius * 0.24f,
                cy - radius * 0.30f,
                radius * 1.45f,
                intArrayOf(
                    Color.rgb(255, 255, 250),
                    Color.rgb(255, 250, 235),
                    Color.rgb(239, 225, 194)
                ),
                null,
                Shader.TileMode.CLAMP
            )
            canvas.drawCircle(cx, cy, radius - dp(5), facePaint)
            facePaint.shader = null

            ringPaint.color = Color.rgb(255, 252, 239)
            ringPaint.strokeWidth = dp(2).toFloat()
            canvas.drawCircle(cx, cy, radius - dp(8), ringPaint)
            ringPaint.color = Color.argb(175, 177, 137, 62)
            ringPaint.strokeWidth = dp(1).toFloat()
            canvas.drawCircle(cx, cy, radius - dp(13), ringPaint)
            ringPaint.color = Color.argb(120, 185, 146, 70)
            ringPaint.strokeWidth = dp(1).toFloat()
            canvas.drawCircle(cx, cy, radius * 0.70f, ringPaint)

            // A continuous rosary ring: every agate bead is attached to its own cord.
            drawAgateRosary(canvas, cx, cy, minOf(w, h))

            // Sixty minute marks, with stronger marks at every hour.
            for (index in 0 until 60) {
                val major = index % 5 == 0
                val angle = index * 6f
                val outer = radius * 0.88f
                val inner = outer - if (major) radius * 0.085f else radius * 0.038f
                tickPaint.color = if (major) Color.rgb(58, 91, 62) else Color.rgb(178, 143, 77)
                tickPaint.strokeWidth = if (major) dp(2).toFloat() else dp(1).toFloat()
                canvas.save()
                canvas.rotate(angle, cx, cy)
                canvas.drawLine(cx, cy - outer, cx, cy - inner, tickPaint)
                canvas.restore()
            }

            // Twelve upright numerals, positioned like the reference clock.
            numberPaint.textSize = (radius * 0.115f).coerceAtLeast(dp(11).toFloat())
            val numberRadius = radius * 0.72f
            for (number in 1..12) {
                val angle = Math.toRadians((number * 30 - 90).toDouble())
                val x = cx + kotlin.math.cos(angle).toFloat() * numberRadius
                val y = cy + kotlin.math.sin(angle).toFloat() * numberRadius -
                    (numberPaint.fontMetrics.ascent + numberPaint.fontMetrics.descent) / 2f
                canvas.drawText(number.toString(), x, y, numberPaint)
            }

            // Hour and minute hands use the same deep green tones as the web clock.
            drawHand(canvas, cx, cy, radius, hourAngle, 0.34f, dp(5).toFloat(), Color.rgb(12, 57, 40), Color.rgb(53, 117, 82))
            drawHand(canvas, cx, cy, radius, minuteAngle, 0.49f, dp(3).toFloat(), Color.rgb(15, 65, 46), Color.rgb(69, 139, 100))

            // The gold seconds hand advances in exact one-second steps.
            canvas.save()
            canvas.rotate(secondAngle, cx, cy)
            handPaint.color = Color.rgb(126, 87, 31)
            handPaint.strokeWidth = dp(2).toFloat()
            canvas.drawLine(cx, cy + radius * 0.13f, cx, cy - radius * 0.57f, handPaint)
            handPaint.color = Color.rgb(218, 177, 94)
            handPaint.strokeWidth = (dp(1).toFloat() * 0.8f)
            canvas.drawLine(cx, cy + radius * 0.12f, cx, cy - radius * 0.53f, handPaint)
            goldPaint.color = Color.rgb(190, 143, 58)
            canvas.drawCircle(cx, cy + radius * 0.13f, dp(2).toFloat(), goldPaint)
            canvas.restore()

            // Gold central pivot, kept above all three hands.
            goldPaint.shader = RadialGradient(
                cx - dp(1).toFloat(), cy - dp(1).toFloat(), dp(5).toFloat(),
                intArrayOf(Color.rgb(255, 244, 205), Color.rgb(196, 148, 59), Color.rgb(105, 75, 30)),
                null,
                Shader.TileMode.CLAMP
            )
            canvas.drawCircle(cx, cy, dp(5).toFloat(), goldPaint)
            goldPaint.shader = null

            // Keep the seconds pointer synchronized without a busy animation loop.
            if (isShown) {
                val delay = 1000L - (System.currentTimeMillis() % 1000L)
                postInvalidateDelayed(delay.coerceIn(40L, 1000L))
            }
        }

        private fun drawAgateRosary(
            canvas: Canvas,
            cx: Float,
            cy: Float,
            unit: Float
        ) {
            val outerThreadRadius = unit * 0.478f
            val seatedRadius = unit * 0.438f
            val beadRadius = unit * 0.017f

            for (index in 0 until ROSARY_BEAD_COUNT) {
                val angle = -Math.PI / 2.0 + (2.0 * Math.PI * index / ROSARY_BEAD_COUNT)
                val directionX = kotlin.math.cos(angle).toFloat()
                val directionY = kotlin.math.sin(angle).toFloat()

                val threadStartX = cx + directionX * outerThreadRadius
                val threadStartY = cy + directionY * outerThreadRadius
                val threadEndX = cx + directionX * seatedRadius
                val threadEndY = cy + directionY * seatedRadius

                // The cord remains visible while its bead moves along it.
                rosaryThreadPaint.color = Color.rgb(174, 132, 66)
                rosaryThreadPaint.strokeWidth = 1.35f * resources.displayMetrics.density
                canvas.drawLine(threadStartX, threadStartY, threadEndX, threadEndY, rosaryThreadPaint)
                rosaryThreadPaint.color = Color.argb(150, 255, 226, 171)
                rosaryThreadPaint.strokeWidth = dp(1).toFloat()
                canvas.drawLine(threadStartX, threadStartY, threadEndX, threadEndY, rosaryThreadPaint)

                val travel = rosaryProgress[index].coerceIn(0f, 1f)
                val beadPathRadius =
                    outerThreadRadius + (seatedRadius - outerThreadRadius) * travel
                val beadX = cx + directionX * beadPathRadius
                val beadY = cy + directionY * beadPathRadius

                canvas.drawCircle(
                    beadX, beadY + beadRadius * 0.22f, beadRadius * 1.04f, agateShadowPaint
                )
                agatePaint.shader = RadialGradient(
                    beadX - beadRadius * 0.34f,
                    beadY - beadRadius * 0.40f,
                    beadRadius * 1.65f,
                    intArrayOf(
                        Color.rgb(239, 211, 176),
                        Color.rgb(183, 83, 68),
                        Color.rgb(111, 39, 48),
                        Color.rgb(42, 21, 29)
                    ),
                    floatArrayOf(0f, 0.28f, 0.70f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawCircle(beadX, beadY, beadRadius, agatePaint)
                agatePaint.shader = null

                agateOutlinePaint.color = Color.rgb(47, 20, 28)
                agateOutlinePaint.strokeWidth = 0.8f * resources.displayMetrics.density
                canvas.drawCircle(beadX, beadY, beadRadius, agateOutlinePaint)

                // A fixed polished reflection gives the stone depth without flashing.
                agateGlossPaint.color = Color.argb(92, 255, 238, 220)
                agateGlossPaint.strokeWidth = 0.75f * resources.displayMetrics.density
                canvas.drawArc(
                    beadX - beadRadius * 0.62f,
                    beadY - beadRadius * 0.66f,
                    beadX + beadRadius * 0.42f,
                    beadY + beadRadius * 0.34f,
                    205f,
                    68f,
                    false,
                    agateGlossPaint
                )
            }
        }

        private fun drawHand(
            canvas: Canvas,
            cx: Float,
            cy: Float,
            radius: Float,
            angle: Float,
            length: Float,
            width: Float,
            dark: Int,
            light: Int
        ) {
            canvas.save()
            canvas.rotate(angle, cx, cy)
            handPaint.color = dark
            handPaint.strokeWidth = width + dp(1).toFloat()
            canvas.drawLine(cx, cy + dp(2), cx, cy - radius * length, handPaint)
            handPaint.color = light
            handPaint.strokeWidth = (width * 0.48f).coerceAtLeast(dp(1).toFloat())
            canvas.drawLine(cx, cy + dp(1), cx, cy - radius * (length * 0.94f), handPaint)
            canvas.restore()
        }

        private fun drawTulip(
            canvas: Canvas,
            centerX: Float,
            centerY: Float,
            size: Float,
            petalColor: Int
        ) {
            canvas.save()
            canvas.rotate(-12f, centerX, centerY)
            leafPaint.color = Color.rgb(67, 119, 75)
            canvas.save()
            canvas.rotate(-32f, centerX - size * 0.32f, centerY + size * 0.20f)
            canvas.drawOval(
                centerX - size * 0.78f, centerY + size * 0.03f,
                centerX - size * 0.05f, centerY + size * 0.38f,
                leafPaint
            )
            canvas.restore()
            canvas.save()
            canvas.rotate(34f, centerX + size * 0.28f, centerY + size * 0.20f)
            canvas.drawOval(
                centerX + size * 0.02f, centerY + size * 0.05f,
                centerX + size * 0.77f, centerY + size * 0.40f,
                leafPaint
            )
            canvas.restore()

            flowerPaint.color = petalColor
            for (petal in 0 until 5) {
                canvas.save()
                canvas.rotate(petal * 24f - 48f, centerX, centerY)
                canvas.drawOval(
                    centerX - size * 0.25f,
                    centerY - size * 0.98f,
                    centerX + size * 0.25f,
                    centerY - size * 0.10f,
                    flowerPaint
                )
                canvas.restore()
            }
            goldPaint.color = Color.rgb(207, 169, 91)
            canvas.drawCircle(centerX, centerY - size * 0.06f, size * 0.14f, goldPaint)
            canvas.restore()
        }
    }

    companion object {
        private const val PREFS_NAME = "anwar_tasbih_secure_v1"
        private const val STATE_KEY = "tasbih_envelope_v1"
        private const val KEY_ALIAS = "anwar_mofakira_tasbih_aes_gcm_v1"
        private const val ROSARY_BEAD_COUNT = 33
        private const val MAX_COUNT = 1_000_000_000
        private const val MAX_CUSTOM_DHIKRS = 30
        private const val MAX_CUSTOM_LENGTH = 200
        private const val MAX_SELECTED_TEXT = 4000
        private const val MAX_VOICE_RETRIES = 4
        private val WHITESPACE = Regex("\\s+")
    }
}
