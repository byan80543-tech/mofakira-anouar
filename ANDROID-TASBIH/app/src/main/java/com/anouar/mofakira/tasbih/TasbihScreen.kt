package com.anouar.mofakira.tasbih

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.ImageDecoder
import android.media.MediaPlayer
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.widget.Toast
import java.io.File
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val TASBIH_MAX_COUNT = 1_000_000_000

private data class TasbihSnapshot(
    val count: Int = 0,
    val dhikr: String = "سُبْحَانَ اللَّهِ.",
    val theme: String = "emerald",
    val elapsedMs: Long = 0L,
    val customDhikrs: List<String> = emptyList(),
    val removedOfficialDhikrs: List<String> = emptyList()
)

private data class LocalQuranTrack(
    val title: String,
    val assetPath: String
)

private val localQuranTracks = listOf(
    LocalQuranTrack("سورة الإخلاص", "quran/al-ikhlas.mp3"),
    LocalQuranTrack("سورة الفيل", "quran/al-fil.mp3"),
    LocalQuranTrack("سورة العاديات", "quran/al-adiyat.mp3")
)

private const val LOCAL_ADHAN_ASSET = "adhan/beautiful-adhan.ogg"

private data class OfficialDhikr(
    val id: String,
    val title: String,
    val text: String,
    val count: Int?,
    val period: String,
    val source: String,
    val occasion: String
)

private fun loadOfficialDhikrs(context: Context): List<OfficialDhikr> {
    return runCatching {
        val json = JSONObject(context.assets.open("official-adhkar.json").bufferedReader().use { it.readText() })
        val items = json.getJSONArray("items")
        (0 until items.length()).mapNotNull { index ->
            val item = items.optJSONObject(index) ?: return@mapNotNull null
            OfficialDhikr(
                id = item.optString("id"),
                title = item.optString("title"),
                text = item.optString("text"),
                count = if (item.isNull("count")) null else item.optInt("count"),
                period = item.optString("period", "tasbih"),
                source = item.optString("source"),
                occasion = item.optString("occasion")
            ).takeIf { it.id.isNotBlank() && it.text.isNotBlank() }
        }
    }.getOrElse { emptyList() }
}

private fun formatArabicDuration(milliseconds: Long): String {
    val totalSeconds = milliseconds.coerceAtLeast(0L) / 1000L
    val hours = totalSeconds / 3600L
    val minutes = (totalSeconds % 3600L) / 60L
    val seconds = totalSeconds % 60L
    val raw = "%02d:%02d:%02d".format(hours, minutes, seconds)
    return raw.map { ch -> if (ch in '0'..'9') "٠١٢٣٤٥٦٧٨٩"[ch - '0'] else ch }.joinToString("")
}

/**
 * The tasbih state is encrypted with an app-specific Android Keystore AES-GCM key.
 * Nothing is uploaded or written as readable preference values.
 */
private class TasbihLocalStore(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences(
        "anwar_tasbih_private",
        Context.MODE_PRIVATE
    )

    fun load(): TasbihSnapshot {
        val ivText = preferences.getString("iv", null) ?: return TasbihSnapshot()
        val payloadText = preferences.getString("payload", null) ?: return TasbihSnapshot()
        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            val iv = Base64.decode(ivText, Base64.NO_WRAP)
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
            val plain = cipher.doFinal(Base64.decode(payloadText, Base64.NO_WRAP))
            val json = JSONObject(String(plain, Charsets.UTF_8))
            val values = json.optJSONArray("customDhikrs") ?: JSONArray()
            val custom = (0 until values.length())
                .mapNotNull { values.optString(it, "").trim().takeIf(String::isNotEmpty) }
                .distinct()
                .take(30)
            val removedValues = json.optJSONArray("removedOfficialDhikrs") ?: JSONArray()
            val removed = (0 until removedValues.length())
                .mapNotNull { removedValues.optString(it, "").trim().takeIf(String::isNotEmpty) }
                .distinct()
                .take(100)
            TasbihSnapshot(
                count = json.optInt("count", 0).coerceIn(0, TASBIH_MAX_COUNT),
                dhikr = json.optString("dhikr", "سُبْحَانَ اللَّهِ.").take(4000),
                theme = json.optString("theme", "emerald"),
                elapsedMs = json.optLong("elapsedMs", 0L).coerceAtLeast(0L),
                customDhikrs = custom,
                removedOfficialDhikrs = removed
            )
        } catch (_: Exception) {
            TasbihSnapshot()
        }
    }

    fun save(snapshot: TasbihSnapshot) {
        try {
            val custom = JSONArray()
            snapshot.customDhikrs.take(30).forEach(custom::put)
            val removed = JSONArray()
            snapshot.removedOfficialDhikrs.take(100).forEach(removed::put)
            val json = JSONObject()
                .put("count", snapshot.count.coerceIn(0, TASBIH_MAX_COUNT))
                .put("dhikr", snapshot.dhikr.take(4000))
                .put("theme", snapshot.theme)
                .put("elapsedMs", snapshot.elapsedMs.coerceAtLeast(0L))
                .put("customDhikrs", custom)
                .put("removedOfficialDhikrs", removed)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
            val encrypted = cipher.doFinal(json.toString().toByteArray(Charsets.UTF_8))
            preferences.edit()
                .putString("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                .putString("payload", Base64.encodeToString(encrypted, Base64.NO_WRAP))
                .apply()
        } catch (_: Exception) {
            // Keep the counter usable even if the device Keystore is temporarily unavailable.
        }
    }

    private fun getOrCreateKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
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

    private companion object {
        const val KEY_ALIAS = "anwar.native.tasbih.aes"
    }
}

private data class TasbihPalette(
    val page: Color,
    val surface: Color,
    val ink: Color,
    val muted: Color,
    val green: Color,
    val gold: Color,
    val header: Color,
    val floral: Boolean
)

private fun tasbihPalette(theme: String): TasbihPalette = when (theme) {
    "dark" -> TasbihPalette(
        Color(0xFF09251F), Color(0xFF123B33), Color(0xFFFFF5DF),
        Color(0xFFC3B99F), Color(0xFFE7C77F), Color(0xFFB88E45),
        Color(0xFF0B332A), false
    )
    "pink" -> TasbihPalette(
        Color(0xFFFBE8EE), Color(0xFFFFF8FA), Color(0xFF713244),
        Color(0xFF946B77), Color(0xFFB74268), Color(0xFFE3A5B8),
        Color(0xFF7B304B), true
    )
    "night" -> TasbihPalette(
        Color(0xFF101E3B), Color(0xFF17294B), Color(0xFFF5F0DF),
        Color(0xFFBDC9DC), Color(0xFFF2CE78), Color(0xFFC9A45D),
        Color(0xFF142342), false
    )
    "heritage" -> TasbihPalette(
        Color(0xFFF5E8C9), Color(0xFFFFF8E8), Color(0xFF244333),
        Color(0xFF83704E), Color(0xFF286246), Color(0xFFC49A50),
        Color(0xFF1B5942), false
    )
    "glass" -> TasbihPalette(
        Color(0xFFDCE5E8), Color(0xFFF8FBFB), Color(0xFF263E49),
        Color(0xFF657B82), Color(0xFF477B85), Color(0xFF9BBBC0),
        Color(0xFF27515B), true
    )
    else -> TasbihPalette(
        Color(0xFFF4EAD6), Color(0xFFFFFAF0), Color(0xFF123D32),
        Color(0xFF74684F), Color(0xFF17634D), Color(0xFFC8A45E),
        Color(0xFF15543F), true
    )
}

@Composable
fun TasbihScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    val officialDhikrs = remember(context) { loadOfficialDhikrs(context) }
    val store = remember(context) { TasbihLocalStore(context) }
    val initial = remember(store) { store.load() }
    var count by remember { mutableIntStateOf(initial.count) }
    var dhikr by remember { mutableStateOf(initial.dhikr.ifBlank { officialDhikrs.firstOrNull()?.text ?: "سُبْحَانَ اللَّهِ." }) }
    var theme by remember { mutableStateOf(initial.theme) }
    var elapsedMs by remember { mutableLongStateOf(initial.elapsedMs) }
    var sessionStartedAt by remember { mutableLongStateOf(0L) }
    var customDhikrs by remember { mutableStateOf(initial.customDhikrs) }
    var removedOfficialDhikrs by remember { mutableStateOf(initial.removedOfficialDhikrs) }
    var showDhikrMenu by remember { mutableStateOf(false) }
    var showManageDialog by remember { mutableStateOf(false) }
    var showThemeMenu by remember { mutableStateOf(false) }
    var showCustomDialog by remember { mutableStateOf(false) }
    var showNoteEditor by remember { mutableStateOf(false) }
    var customInput by remember { mutableStateOf("") }
    var voiceListening by remember { mutableStateOf(false) }
    var voiceMessage by remember { mutableStateOf("") }
    var showQuranPicker by remember { mutableStateOf(false) }
    var audioPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var audioTitle by remember { mutableStateOf("") }
    var audioMode by remember { mutableStateOf("") }
    var audioPlaying by remember { mutableStateOf(false) }
    var audioPrepared by remember { mutableStateOf(false) }
    var audioStatus by remember { mutableStateOf("") }
    var audioTrackIndex by remember { mutableIntStateOf(-1) }
    var audioTempFile by remember { mutableStateOf<File?>(null) }

    val now by produceState(initialValue = System.currentTimeMillis()) {
        while (true) {
            delay(1000L)
            value = System.currentTimeMillis()
        }
    }
    val palette = tasbihPalette(theme)
    val clockScale by animateFloatAsState(
        targetValue = if (count > 0 && count % 33 == 0) 1.012f else 1f,
        label = "tasbih-clock-scale"
    )
    val scope = rememberCoroutineScope()

    fun persist() {
        val runningElapsed = if (sessionStartedAt > 0L) {
            elapsedMs + (System.currentTimeMillis() - sessionStartedAt).coerceAtLeast(0L)
        } else elapsedMs
        store.save(TasbihSnapshot(count, dhikr, theme, runningElapsed, customDhikrs, removedOfficialDhikrs))
    }

    fun addCount(amount: Int) {
        val next = (count.toLong() + amount.toLong()).coerceIn(0L, TASBIH_MAX_COUNT.toLong()).toInt()
        if (next > count && sessionStartedAt == 0L) sessionStartedAt = System.currentTimeMillis()
        count = next
        persist()
    }

    fun resetCount() {
        count = 0
        elapsedMs = 0L
        sessionStartedAt = 0L
        persist()
    }

    val latestDhikr = rememberUpdatedState(dhikr)
    val latestAddCount = rememberUpdatedState<(Int) -> Unit> { amount ->
        val next = (count.toLong() + amount.toLong()).coerceIn(0L, TASBIH_MAX_COUNT.toLong()).toInt()
        if (next > count && sessionStartedAt == 0L) sessionStartedAt = System.currentTimeMillis()
        count = next
        val runningElapsed = if (sessionStartedAt > 0L) {
            elapsedMs + (System.currentTimeMillis() - sessionStartedAt).coerceAtLeast(0L)
        } else elapsedMs
        store.save(TasbihSnapshot(count, dhikr, theme, runningElapsed, customDhikrs, removedOfficialDhikrs))
    }

    // Android's configured speech provider is asked for Arabic first,
    // then common Arabic locale variants are attempted if the provider rejects one.
    val voiceServiceAvailable = runCatching {
        SpeechRecognizer.isRecognitionAvailable(context)
    }.getOrDefault(false)
    var recognizer by remember(context) { mutableStateOf<SpeechRecognizer?>(null) }
    var speechLanguage by remember { mutableStateOf("ar") }
    val latestVoiceListening = rememberUpdatedState(voiceListening)
    val latestSpeechLanguage = rememberUpdatedState(speechLanguage)

    fun speechIntent(language: String): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language)
        putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, false)
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
    }

    fun voiceNotice(message: String) {
        voiceMessage = message
        Toast.makeText(context, message, Toast.LENGTH_LONG).show()
    }

    fun beginArabicRecognition(service: SpeechRecognizer, language: String) {
        speechLanguage = language
        voiceListening = true
        runCatching { service.startListening(speechIntent(language)) }
            .onFailure {
                voiceListening = false
                voiceNotice("تعذر تشغيل التعرف العربي. تحقق من خدمة الصوت في إعدادات أندرويد.")
            }
    }

    fun resumeArabicRecognition(service: SpeechRecognizer, waitMs: Long = 450L) {
        scope.launch {
            delay(waitMs)
            if (latestVoiceListening.value) {
                runCatching {
                    service.startListening(speechIntent(latestSpeechLanguage.value))
                }.onFailure {
                    voiceListening = false
                    voiceNotice("توقفت جلسة العد الصوتي؛ اضغط الميكروفون للمحاولة مجدداً.")
                }
            }
        }
    }

    val startVoice: () -> Unit = {
        val service = runCatching {
            if (!voiceServiceAvailable) null
            else recognizer ?: SpeechRecognizer.createSpeechRecognizer(context).also {
                recognizer = it
            }
        }.getOrNull()

        if (service == null) {
            voiceListening = false
            voiceNotice("لا توجد خدمة تعرف صوتي مفعّلة على الجهاز.")
        } else {
            voiceListening = true
            service.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) = Unit
                override fun onBeginningOfSpeech() = Unit
                override fun onRmsChanged(rmsdB: Float) = Unit
                override fun onBufferReceived(buffer: ByteArray?) = Unit
                override fun onEndOfSpeech() = Unit

                override fun onError(error: Int) {
                    if (!latestVoiceListening.value) return
                    when (error) {
                        SpeechRecognizer.ERROR_NO_MATCH,
                        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> resumeArabicRecognition(service)

                        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> resumeArabicRecognition(service, 900L)

                        SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED,
                        SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> {
                            val fallback = when (latestSpeechLanguage.value) {
                                "ar" -> "ar-SA"
                                "ar-SA" -> "ar-MA"
                                "ar-MA" -> "ar-EG"
                                else -> null
                            }
                            if (fallback != null) {
                                scope.launch {
                                    delay(300L)
                                    if (latestVoiceListening.value) beginArabicRecognition(service, fallback)
                                }
                            } else {
                                voiceListening = false
                                voiceNotice("خدمة الصوت لا توفر نموذجاً عربياً متاحاً. اختر العربية في إعدادات تحويل الكلام إلى نص.")
                            }
                        }

                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS,
                        SpeechRecognizer.ERROR_AUDIO -> {
                            voiceListening = false
                            voiceNotice("تعذر الوصول إلى الميكروفون. تحقق من إذن التطبيق.")
                        }

                        SpeechRecognizer.ERROR_SERVER,
                        SpeechRecognizer.ERROR_SERVER_DISCONNECTED,
                        SpeechRecognizer.ERROR_CLIENT,
                        SpeechRecognizer.ERROR_TOO_MANY_REQUESTS -> {
                            voiceListening = false
                            voiceNotice("تعذرت خدمة التعرف الصوتي من أندرويد. أعد المحاولة.")
                        }

                        else -> {
                            voiceListening = false
                            voiceNotice("تعذر استمرار العد الصوتي.")
                        }
                    }
                }

                override fun onResults(results: Bundle?) {
                    val candidates = results
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        .orEmpty()
                    val best = candidates.maxByOrNull {
                        countPhraseMatches(it, latestDhikr.value)
                    }.orEmpty()
                    val matches = countPhraseMatches(best, latestDhikr.value)
                    if (matches > 0) latestAddCount.value(matches)
                    if (latestVoiceListening.value) resumeArabicRecognition(service, 350L)
                }

                override fun onPartialResults(partialResults: Bundle?) = Unit
                override fun onEvent(eventType: Int, params: Bundle?) = Unit
            })
            beginArabicRecognition(service, "ar")
        }
    }

    val stopVoice: () -> Unit = {
        voiceListening = false
        runCatching { recognizer?.cancel() }
    }

    BackHandler {
        when {
            showNoteEditor -> showNoteEditor = false
            showQuranPicker -> showQuranPicker = false
            voiceListening -> stopVoice()
            else -> onBack()
        }
    }
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) startVoice()
        else voiceNotice("لم يُمنح إذن الميكروفون.")
    }

    fun stopAudio() {
        val current = audioPlayer
        audioPlayer = null
        runCatching { current?.release() }
        runCatching { audioTempFile?.delete() }
        audioTempFile = null
        audioPrepared = false
        audioPlaying = false
        audioMode = ""
        audioTitle = ""
        audioStatus = ""
        audioTrackIndex = -1
    }

    fun playLocalAudio(assetPath: String, title: String, mode: String, trackIndex: Int = -1) {
        stopAudio()
        val player = MediaPlayer()
        audioPlayer = player
        audioTitle = title
        audioMode = mode
        audioTrackIndex = trackIndex
        audioStatus = "جارٍ تجهيز الصوت المحلي"

        runCatching {
            // Copy from APK assets into private cache: this also works when aapt compresses the media asset.
            val suffix = if (assetPath.endsWith(".ogg", ignoreCase = true)) ".ogg" else ".mp3"
            val cachedAudio = File(context.cacheDir, "tasbihatak-${System.nanoTime()}$suffix")
            context.assets.open(assetPath).use { input ->
                cachedAudio.outputStream().use { output -> input.copyTo(output) }
            }
            audioTempFile = cachedAudio
            player.setDataSource(cachedAudio.absolutePath)
            player.setOnPreparedListener {
                if (audioPlayer === player) {
                    audioPrepared = true
                    player.start()
                    audioPlaying = true
                    audioStatus = "يعمل من داخل التطبيق"
                } else {
                    runCatching { player.release() }
                }
            }
            player.setOnCompletionListener {
                if (audioPlayer === player) {
                    if (mode == "radio") {
                        val nextIndex = (trackIndex + 1) % localQuranTracks.size
                        val nextTrack = localQuranTracks[nextIndex]
                        playLocalAudio(nextTrack.assetPath, nextTrack.title, "radio", nextIndex)
                    } else {
                        stopAudio()
                    }
                }
            }
            player.setOnErrorListener { _, _, _ ->
                if (audioPlayer === player) {
                    stopAudio()
                    Toast.makeText(context, "تعذر تشغيل المقطع الصوتي المحلي.", Toast.LENGTH_SHORT).show()
                }
                true
            }
            player.prepareAsync()
        }.onFailure {
            if (audioPlayer === player) stopAudio()
            else runCatching { audioTempFile?.delete() }
            runCatching { player.release() }
            Toast.makeText(context, "ملف الصوت غير موجود داخل التطبيق.", Toast.LENGTH_SHORT).show()
        }
    }

    fun toggleRadioPlayback() {
        if (audioMode == "radio" && audioPlayer != null) {
            stopAudio()
            return
        }
        if (voiceListening) stopVoice()
        val firstTrack = localQuranTracks.first()
        playLocalAudio(firstTrack.assetPath, firstTrack.title, "radio", 0)
    }

    fun toggleAdhanPlayback() {
        if (audioMode == "adhan" && audioPlayer != null) {
            stopAudio()
            return
        }
        if (voiceListening) stopVoice()
        playLocalAudio(LOCAL_ADHAN_ASSET, "الأذان", "adhan")
    }

    fun toggleAudioPause() {
        val player = audioPlayer ?: return
        if (!audioPrepared) return
        runCatching {
            if (audioPlaying) {
                player.pause()
                audioPlaying = false
                audioStatus = "متوقف مؤقتاً"
            } else {
                player.start()
                audioPlaying = true
                audioStatus = "يعمل من داخل التطبيق"
            }
        }.onFailure {
            Toast.makeText(context, "تعذر التحكم في مشغل الصوت.", Toast.LENGTH_SHORT).show()
        }
    }

    DisposableEffect(context) {
        onDispose {
            voiceListening = false
            runCatching { recognizer?.cancel() }
            runCatching { recognizer?.destroy() }
            recognizer = null
            val currentPlayer = audioPlayer
            audioPlayer = null
            runCatching { currentPlayer?.release() }
            runCatching { audioTempFile?.delete() }
            audioTempFile = null
        }
    }

    if (showNoteEditor) {
        TasbihNoteEditor(onClose = { showNoteEditor = false })
    } else {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFFF8F7F1))
                .statusBarsPadding()
                .navigationBarsPadding()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF123B5D))
                    .height(50.dp)
                    .padding(horizontal = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "العودة", tint = Color.White)
                }
                Text(
                    "تسبيحتك",
                    color = Color.White,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.SansSerif
                )
                Text("🌷", fontSize = 24.sp)
            }

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 10.dp, vertical = 6.dp)
                    .shadow(6.dp, RoundedCornerShape(25.dp))
                    .clip(RoundedCornerShape(25.dp))
                    .background(
                        Brush.linearGradient(
                            listOf(Color(0xFFF5E7C5), Color(0xFFB18B48), Color(0xFFFFF5DD))
                        )
                    )
                    .border(2.dp, Color(0xFFAD8747), RoundedCornerShape(25.dp))
                    .padding(4.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(RoundedCornerShape(22.dp))
                        .background(palette.surface)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(palette.header)
                            .height(46.dp)
                            .padding(horizontal = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Box {
                            IconButton(onClick = { showThemeMenu = true }) {
                                Icon(Icons.Default.Settings, contentDescription = "إعدادات السبحة", tint = Color.White)
                            }
                            DropdownMenu(expanded = showThemeMenu, onDismissRequest = { showThemeMenu = false }) {
                                listOf(
                                    "emerald" to "الأخضر والذهبي",
                                    "dark" to "الفخم الداكن",
                                    "pink" to "التوليب الوردي",
                                    "night" to "الليلي",
                                    "heritage" to "التراثي",
                                    "glass" to "الزجاجي"
                                ).forEach { item ->
                                    DropdownMenuItem(
                                        text = { Text(item.second) },
                                        onClick = {
                                            theme = item.first
                                            showThemeMenu = false
                                            persist()
                                        }
                                    )
                                }
                            }
                        }
                        Text("السبحة", color = Color(0xFFFFF7E3), fontSize = 23.sp, fontWeight = FontWeight.Bold)
                        Text("📿", fontSize = 27.sp)
                    }

                    BoxWithConstraints(modifier = Modifier.fillMaxWidth().weight(1f)) {
                        val compact = maxHeight < 540.dp
                        val clockSize = minOf(
                            if (compact) 190.dp else 238.dp,
                            (maxWidth - 18.dp).coerceAtLeast(160.dp),
                            maxHeight * if (compact) 0.39f else 0.47f
                        )
                        TasbihGardenBackground(show = palette.floral)
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .verticalScroll(rememberScrollState())
                                .padding(horizontal = 12.dp, vertical = if (compact) 4.dp else 7.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Box {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(if (compact) 40.dp else 44.dp)
                                        .shadow(2.dp, CircleShape)
                                        .clip(CircleShape)
                                        .background(palette.surface.copy(alpha = 0.97f))
                                        .border(1.5.dp, palette.gold, CircleShape)
                                        .clickable { showDhikrMenu = true }
                                        .padding(horizontal = 16.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text("—", color = palette.muted, fontSize = 16.sp)
                                        Spacer(Modifier.width(12.dp))
                                        Text(
                                            "أذكارك",
                                            color = palette.ink,
                                            fontSize = 18.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Spacer(Modifier.width(12.dp))
                                        Text("—", color = palette.muted, fontSize = 16.sp)
                                    }
                                }
                                DropdownMenu(
                                    expanded = showDhikrMenu,
                                    onDismissRequest = { showDhikrMenu = false },
                                    modifier = Modifier.background(palette.surface)
                                ) {
                                    officialDhikrs.filterNot { it.id in removedOfficialDhikrs }.forEach { item ->
                                        DropdownMenuItem(
                                            text = {
                                                Column {
                                                    Text(item.title, color = palette.ink, fontWeight = FontWeight.SemiBold)
                                                    Text(
                                                        item.period + " • " + (item.count?.let { "التكرار: $it" } ?: "ذكر مطلق"),
                                                        color = palette.muted,
                                                        fontSize = 11.sp
                                                    )
                                                }
                                            },
                                            onClick = {
                                                stopVoice()
                                                dhikr = item.text
                                                count = 0
                                                elapsedMs = 0L
                                                sessionStartedAt = 0L
                                                showDhikrMenu = false
                                                persist()
                                            }
                                        )
                                    }
                                    customDhikrs.forEach { item ->
                                        DropdownMenuItem(
                                            text = { Text(item, color = palette.green) },
                                            onClick = {
                                                stopVoice()
                                                dhikr = item
                                                count = 0
                                                elapsedMs = 0L
                                                sessionStartedAt = 0L
                                                showDhikrMenu = false
                                                persist()
                                            }
                                        )
                                    }
                                    DropdownMenuItem(
                                        text = { Text("إضافة ذكر خاص", color = palette.green, fontWeight = FontWeight.Bold) },
                                        onClick = {
                                            showDhikrMenu = false
                                            showCustomDialog = true
                                        }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("إدارة الأذكار واستعادتها", color = palette.green, fontWeight = FontWeight.Bold) },
                                        onClick = {
                                            showDhikrMenu = false
                                            showManageDialog = true
                                        }
                                    )
                                }
                            }

                            Spacer(Modifier.height(if (compact) 4.dp else 7.dp))
                            Column(
                                modifier = Modifier.fillMaxWidth().height(if (compact) 48.dp else 56.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center
                            ) {
                                Text(
                                    dhikr,
                                    color = palette.ink,
                                    fontSize = if (compact) 16.sp else 18.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    textAlign = TextAlign.Center,
                                    maxLines = 2
                                )
                                Text("✦  ❀  ✦", color = palette.gold, fontSize = 12.sp, lineHeight = 14.sp)
                            }

                            Spacer(Modifier.height(if (compact) 1.dp else 5.dp))
                            TasbihClock(
                                count = count,
                                timeMillis = now,
                                modifier = Modifier.size(clockSize).scale(clockScale)
                            )

                            Spacer(Modifier.height(if (compact) 5.dp else 8.dp))
                            Box(
                                modifier = Modifier
                                    .width(if (compact) 205.dp else 226.dp)
                                    .height(if (compact) 66.dp else 74.dp)
                                    .shadow(4.dp, RoundedCornerShape(28.dp))
                                    .clip(RoundedCornerShape(28.dp))
                                    .background(
                                        Brush.linearGradient(
                                            listOf(palette.surface, palette.page.copy(alpha = 0.96f), palette.surface)
                                        )
                                    )
                                    .border(2.dp, palette.green, RoundedCornerShape(28.dp))
                                    .clickable { addCount(1) },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    count.toString(),
                                    color = palette.green,
                                    fontSize = if (compact) 39.sp else 44.sp,
                                    lineHeight = if (compact) 42.sp else 46.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.SansSerif
                                )
                                Text(
                                    "›",
                                    modifier = Modifier.align(Alignment.CenterEnd).padding(end = 24.dp),
                                    color = palette.green,
                                    fontSize = 34.sp
                                )
                            }

                            Spacer(Modifier.height(if (compact) 7.dp else 10.dp))
                            Button(
                                onClick = { resetCount() },
                                shape = CircleShape,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = palette.green,
                                    contentColor = Color.White
                                ),
                                modifier = Modifier
                                    .width(if (compact) 146.dp else 164.dp)
                                    .height(if (compact) 40.dp else 44.dp)
                                    .border(1.5.dp, palette.gold, CircleShape)
                            ) {
                                Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("تصفير", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            }
                            Spacer(Modifier.height(4.dp))
                        }
                    }

                    if (audioTitle.isNotBlank()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 3.dp)
                                .clip(CircleShape)
                                .background(palette.surface)
                                .border(1.dp, palette.gold, CircleShape)
                                .padding(horizontal = 8.dp, vertical = 1.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(audioTitle, color = palette.ink, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                                Text(audioStatus, color = palette.muted, fontSize = 9.sp, maxLines = 1)
                            }
                            IconButton(
                                onClick = { toggleAudioPause() },
                                enabled = audioPrepared,
                                modifier = Modifier.size(38.dp)
                            ) {
                                Icon(
                                    if (audioPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                    contentDescription = if (audioPlaying) "إيقاف مؤقت" else "استئناف",
                                    tint = palette.green
                                )
                            }
                            IconButton(onClick = { stopAudio() }, modifier = Modifier.size(38.dp)) {
                                Icon(Icons.Default.Stop, contentDescription = "إيقاف الصوت", tint = palette.green)
                            }
                        }
                    }

                    TasbihBottomNavigationBar(
                        palette = palette,
                        voiceListening = voiceListening,
                        onQuran = { showQuranPicker = true },
                        onRadio = { toggleRadioPlayback() },
                        onNotebook = {
                            if (voiceListening) stopVoice()
                            showNoteEditor = true
                        },
                        onAdhan = { toggleAdhanPlayback() },
                        onVoice = {
                            if (voiceListening) {
                                stopVoice()
                            } else if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                startVoice()
                            } else {
                                permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        }
                    )
                }
            }
        }
    }

    if (showQuranPicker) {
        AlertDialog(
            onDismissRequest = { showQuranPicker = false },
            title = { Text("تلاوات قرآنية محلية") },
            text = {
                Column(
                    modifier = Modifier.fillMaxWidth().height(220.dp).verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        "مقاطع صوتية مضمّنة تعمل دون اتصال أو فتح صفحات خارجية.",
                        color = palette.muted,
                        fontSize = 12.sp
                    )
                    localQuranTracks.forEachIndexed { index, track ->
                        TextButton(
                            onClick = {
                                playLocalAudio(track.assetPath, track.title, "quran", index)
                                showQuranPicker = false
                            }
                        ) {
                            Text(track.title, color = palette.green, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showQuranPicker = false }) { Text("إغلاق") }
            }
        )
    }

    if (showManageDialog) {
        AlertDialog(
            onDismissRequest = { showManageDialog = false },
            title = { Text("إدارة الأذكار") },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(430.dp)
                        .verticalScroll(rememberScrollState())
                ) {
                    Text("الأذكار الرسمية", fontWeight = FontWeight.Bold, color = Color(0xFF17634D))
                    officialDhikrs.forEach { item ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(item.title, modifier = Modifier.weight(1f), fontSize = 13.sp)
                            if (item.id in removedOfficialDhikrs) {
                                TextButton(onClick = {
                                    removedOfficialDhikrs = removedOfficialDhikrs.filterNot { it == item.id }
                                    persist()
                                }) { Text("استعادة") }
                            } else {
                                TextButton(onClick = {
                                    removedOfficialDhikrs = (removedOfficialDhikrs + item.id).distinct()
                                    persist()
                                }) { Text("إخفاء") }
                            }
                        }
                    }
                    if (removedOfficialDhikrs.isNotEmpty()) {
                        TextButton(onClick = {
                            removedOfficialDhikrs = emptyList()
                            persist()
                        }) { Text("استعادة جميع الأذكار الرسمية") }
                    }
                    Spacer(Modifier.height(10.dp))
                    Text("أذكاري الخاصة", fontWeight = FontWeight.Bold, color = Color(0xFF17634D))
                    if (customDhikrs.isEmpty()) Text("لم تضف أذكاراً خاصة بعد.", fontSize = 12.sp, color = Color.Gray)
                    customDhikrs.forEach { item ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(item, modifier = Modifier.weight(1f), fontSize = 13.sp, maxLines = 2)
                            TextButton(onClick = {
                                customDhikrs = customDhikrs.filterNot { it == item }
                                if (dhikr == item) {
                                    dhikr = officialDhikrs.firstOrNull { it.id !in removedOfficialDhikrs }?.text ?: "سُبْحَانَ اللَّهِ."
                                    count = 0
                                    elapsedMs = 0L
                                    sessionStartedAt = 0L
                                }
                                persist()
                            }) { Text("حذف") }
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showManageDialog = false }) { Text("تم") }
            }
        )
    }

    if (showCustomDialog) {
        AlertDialog(
            onDismissRequest = { showCustomDialog = false },
            title = { Text("إضافة ذكر خاص") },
            text = {
                OutlinedTextField(
                    value = customInput,
                    onValueChange = { customInput = it.take(200) },
                    singleLine = false,
                    label = { Text("اكتب الذكر") }
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    val clean = customInput.trim()
                    if (clean.isNotEmpty()) {
                        customDhikrs = (customDhikrs + clean).distinct().takeLast(30)
                        dhikr = clean
                        count = 0
                        elapsedMs = 0L
                        sessionStartedAt = 0L
                        persist()
                    }
                    customInput = ""
                    showCustomDialog = false
                }) { Text("حفظ") }
            },
            dismissButton = {
                TextButton(onClick = { showCustomDialog = false }) { Text("إلغاء") }
            }
        )
    }
}

@Composable
private fun TasbihBottomNavigationBar(
    palette: TasbihPalette,
    voiceListening: Boolean,
    onQuran: () -> Unit,
    onRadio: () -> Unit,
    onNotebook: () -> Unit,
    onVoice: () -> Unit,
    onAdhan: () -> Unit
) {
    // RTL visual order: Quran | Radio | + | Voice | Adhan.
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 8.dp, vertical = 6.dp)
            .height(76.dp)
            .shadow(3.dp, RoundedCornerShape(28.dp))
            .clip(RoundedCornerShape(28.dp))
            .background(palette.surface.copy(alpha = 0.98f))
            .border(1.5.dp, palette.gold, RoundedCornerShape(28.dp))
            .padding(horizontal = 3.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceEvenly
    ) {
        TasbihFooterAction(
            icon = Icons.Default.VolumeUp,
            label = "الأذان",
            onClick = onAdhan,
            modifier = Modifier.weight(1f)
        )
        TasbihFooterDivider(palette.gold)
        TasbihFooterAction(
            icon = if (voiceListening) Icons.Default.MicOff else Icons.Default.Mic,
            label = if (voiceListening) "إيقاف الصوت" else "التسبيح بالصوت",
            onClick = onVoice,
            modifier = Modifier.weight(1f),
            emphasized = voiceListening
        )
        TasbihFooterDivider(palette.gold)
        Box(modifier = Modifier.weight(1f).fillMaxHeight(), contentAlignment = Alignment.Center) {
            Box(
                modifier = Modifier
                    .size(62.dp)
                    .shadow(5.dp, CircleShape)
                    .clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Color(0xFF25815D), palette.green, Color(0xFF0E4B38))))
                    .border(2.dp, palette.gold, CircleShape)
                    .clickable(onClick = onNotebook),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Default.Add,
                    contentDescription = "فتح المفكرة",
                    tint = Color.White,
                    modifier = Modifier.size(39.dp)
                )
            }
        }
        TasbihFooterDivider(palette.gold)
        TasbihFooterAction(
            icon = Icons.Default.Radio,
            label = "إذاعة",
            onClick = onRadio,
            modifier = Modifier.weight(1f)
        )
        TasbihFooterDivider(palette.gold)
        TasbihFooterAction(
            icon = Icons.Default.MenuBook,
            label = "القرآن",
            onClick = onQuran,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun TasbihFooterAction(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    emphasized: Boolean = false
) {
    Column(
        modifier = modifier
            .fillMaxHeight()
            .clip(RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 1.dp, vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(
            icon,
            contentDescription = label,
            tint = if (emphasized) Color(0xFFB8842E) else Color(0xFF17563F),
            modifier = Modifier.size(23.dp)
        )
        Spacer(Modifier.height(2.dp))
        Text(
            label,
            color = paletteFooterInk,
            fontSize = 8.5.sp,
            lineHeight = 10.sp,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center,
            maxLines = 2
        )
    }
}

private val paletteFooterInk = Color(0xFF174B39)

@Composable
private fun TasbihFooterDivider(gold: Color) {
    Box(
        modifier = Modifier
            .width(1.dp)
            .height(36.dp)
            .background(gold.copy(alpha = 0.6f))
    )
}

@Composable
private fun BoxScope.TasbihGardenBackground(show: Boolean) {
    val context = LocalContext.current
    val bitmap = remember(context) { loadTasbihGarden(context) }
    Box(modifier = Modifier.matchParentSize().background(Color(0xFFF5EBD5))) {
        if (show && bitmap != null) {
            Image(
                bitmap = bitmap,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.matchParentSize()
            )
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(Color(0xFFFFF5DF).copy(alpha = 0.14f))
            )
        } else {
            Canvas(Modifier.matchParentSize()) {
                val spacing = 34.dp.toPx()
                for (x in 0..(size.width / spacing).toInt()) {
                    for (y in 0..(size.height / spacing).toInt()) {
                        val px = x * spacing + spacing / 2f
                        val py = y * spacing + spacing / 2f
                        drawCircle(Color(0xFFC6A45D).copy(alpha = 0.12f), 1.1.dp.toPx(), Offset(px, py))
                    }
                }
            }
        }
    }
}

private fun loadTasbihGarden(context: Context): ImageBitmap? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return null
    return try {
        val encoded = context.assets.open("tasbih_tulip_garden.avif").use { it.readBytes() }
        val source = ImageDecoder.createSource(ByteBuffer.wrap(encoded))
        ImageDecoder.decodeBitmap(source) { decoder, _, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }.asImageBitmap()
    } catch (_: Exception) {
        null
    }
}

@Composable
private fun TasbihClock(count: Int, timeMillis: Long, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val center = Offset(cx, cy)
        val unit = size.minDimension
        val dialRadius = unit * 0.405f

        // Polished Yemeni-agate beads with natural dark-red depth and a restrained sheen.
        for (index in 0 until 33) {
            val angle = Math.toRadians(index * (360.0 / 33.0) - 90.0)
            val beadCenter = Offset(
                cx + kotlin.math.cos(angle).toFloat() * unit * 0.477f,
                cy + kotlin.math.sin(angle).toFloat() * unit * 0.477f
            )
            val beadRadius = unit * 0.0205f
            val done = count > 0 && index < (count % 33).let { if (it == 0) 33 else it }
            drawCircle(
                color = Color(0xFF29171A).copy(alpha = 0.24f),
                radius = beadRadius * 1.08f,
                center = beadCenter + Offset(0f, beadRadius * 0.22f)
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = if (done) {
                        listOf(Color(0xFFF0D7B4), Color(0xFFB65B4C), Color(0xFF742A32), Color(0xFF321820))
                    } else {
                        listOf(Color(0xFFE5C5A0), Color(0xFF9A493D), Color(0xFF62252E), Color(0xFF2B151C))
                    },
                    center = beadCenter - Offset(beadRadius * 0.34f, beadRadius * 0.38f),
                    radius = beadRadius * 1.65f
                ),
                radius = beadRadius,
                center = beadCenter
            )
            drawCircle(
                color = Color(0xFF321820).copy(alpha = 0.72f),
                radius = beadRadius,
                center = beadCenter,
                style = Stroke(width = 0.65.dp.toPx())
            )
            drawArc(
                color = Color.White.copy(alpha = if (done) 0.32f else 0.22f),
                startAngle = 205f,
                sweepAngle = 62f,
                useCenter = false,
                topLeft = beadCenter - Offset(beadRadius * 0.66f, beadRadius * 0.66f),
                size = androidx.compose.ui.geometry.Size(beadRadius * 1.32f, beadRadius * 1.32f),
                style = Stroke(width = 0.8.dp.toPx(), cap = StrokeCap.Round)
            )
        }

        // A narrow, layered metal bezel and a softly lit enamel dial.
        drawCircle(
            color = Color(0xFF30251A).copy(alpha = 0.18f),
            radius = dialRadius + 8.dp.toPx(),
            center = center + Offset(0f, 2.dp.toPx())
        )
        drawCircle(
            brush = Brush.linearGradient(
                colors = listOf(
                    Color(0xFFF3E3BD), Color(0xFF9A7945), Color(0xFFE4D0A2),
                    Color(0xFF8C6A3A), Color(0xFFE9D6A9)
                ),
                start = Offset(cx - unit * 0.42f, cy - unit * 0.38f),
                end = Offset(cx + unit * 0.42f, cy + unit * 0.38f)
            ),
            radius = dialRadius + 5.dp.toPx(),
            center = center
        )
        drawCircle(
            color = Color(0xFF765A32),
            radius = dialRadius + 1.2.dp.toPx(),
            center = center,
            style = Stroke(width = 1.dp.toPx())
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFFFFFFFF), Color(0xFFF7F5ED), Color(0xFFEAE5D8)),
                center = Offset(cx - unit * 0.10f, cy - unit * 0.13f),
                radius = dialRadius * 1.28f
            ),
            radius = dialRadius,
            center = center
        )
        drawCircle(
            color = Color(0xFFB8A57E).copy(alpha = 0.72f),
            radius = dialRadius - 2.dp.toPx(),
            center = center,
            style = Stroke(width = 0.85.dp.toPx())
        )
        drawCircle(
            color = Color.White.copy(alpha = 0.88f),
            radius = dialRadius - 4.dp.toPx(),
            center = center,
            style = Stroke(width = 1.dp.toPx())
        )

        // Fine minute indices and restrained hour marks.
        for (index in 0 until 60) {
            val angle = Math.toRadians(index * 6.0 - 90.0)
            val major = index % 5 == 0
            val startRadius = dialRadius * if (major) 0.84f else 0.89f
            val endRadius = dialRadius * 0.94f
            val start = Offset(
                cx + kotlin.math.cos(angle).toFloat() * startRadius,
                cy + kotlin.math.sin(angle).toFloat() * startRadius
            )
            val end = Offset(
                cx + kotlin.math.cos(angle).toFloat() * endRadius,
                cy + kotlin.math.sin(angle).toFloat() * endRadius
            )
            drawLine(
                color = if (major) Color(0xFF244A3C) else Color(0xFF899184),
                start = start,
                end = end,
                strokeWidth = if (major) 2.4.dp.toPx() else 0.95.dp.toPx(),
                cap = StrokeCap.Round
            )
        }

        val nativeCanvas = drawContext.canvas.nativeCanvas
        val numberPaint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.rgb(39, 66, 54)
            textAlign = android.graphics.Paint.Align.CENTER
            textSize = unit * 0.064f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        }
        for (number in 1..12) {
            val angle = Math.toRadians(number * 30.0 - 90.0)
            val radius = dialRadius * 0.70f
            val x = cx + kotlin.math.cos(angle).toFloat() * radius
            val y = cy + kotlin.math.sin(angle).toFloat() * radius + numberPaint.textSize * 0.34f
            nativeCanvas.drawText(number.toString(), x, y, numberPaint)
        }

        val calendar = java.util.Calendar.getInstance().apply { timeInMillis = timeMillis }
        val seconds = calendar.get(java.util.Calendar.SECOND) +
            calendar.get(java.util.Calendar.MILLISECOND) / 1000.0
        val minutes = calendar.get(java.util.Calendar.MINUTE)
        val hours = calendar.get(java.util.Calendar.HOUR)
        val minuteAngle = Math.toRadians((minutes + seconds / 60.0) * 6.0 - 90.0)
        val hourAngle = Math.toRadians((hours + minutes / 60.0 + seconds / 3600.0) * 30.0 - 90.0)
        val secondAngle = Math.toRadians(seconds * 6.0 - 90.0)

        fun handEnd(angle: Double, radius: Float): Offset = Offset(
            cx + kotlin.math.cos(angle).toFloat() * radius,
            cy + kotlin.math.sin(angle).toFloat() * radius
        )

        // Balanced lengths: hour 32%, minute 55%, seconds 68% of the dial radius.
        drawLine(
            color = Color(0xFF10291F).copy(alpha = 0.16f),
            start = center + Offset(0f, 1.dp.toPx()),
            end = handEnd(hourAngle, dialRadius * 0.32f) + Offset(0f, 1.dp.toPx()),
            strokeWidth = 5.6.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawLine(
            color = Color(0xFF264F3E),
            start = center,
            end = handEnd(hourAngle, dialRadius * 0.32f),
            strokeWidth = 3.4.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawLine(
            color = Color(0xFF10291F).copy(alpha = 0.14f),
            start = center + Offset(0f, 1.dp.toPx()),
            end = handEnd(minuteAngle, dialRadius * 0.55f) + Offset(0f, 1.dp.toPx()),
            strokeWidth = 4.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawLine(
            color = Color(0xFF35664F),
            start = center,
            end = handEnd(minuteAngle, dialRadius * 0.55f),
            strokeWidth = 2.25.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawLine(
            color = Color(0xFF9C7135),
            start = handEnd(secondAngle + Math.PI, dialRadius * 0.10f),
            end = handEnd(secondAngle, dialRadius * 0.68f),
            strokeWidth = 1.15.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawCircle(Color(0xFF8D6A39), radius = 4.5.dp.toPx(), center = center)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFFFFF9E9), Color(0xFFC7A365), Color(0xFF7A592D)),
                center = center - Offset(1.dp.toPx(), 1.dp.toPx()),
                radius = 5.dp.toPx()
            ),
            radius = 3.4.dp.toPx(),
            center = center
        )
    }
}

private fun normalizeTasbihSpeech(value: String): String {
    return value.lowercase()
        .replace(Regex("[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\uFE00-\\uFE0F]"), "")
        .replace(Regex("[أإآٱ]"), "ا")
        .replace("ى", "ي")
        .replace("ة", "ه")
        .replace("ـ", "")
        .replace(Regex("[^\\u0600-\\u06FFa-z0-9\\s]"), " ")
        .replace(Regex("\\s+"), " ")
        .trim()
}

private fun countPhraseMatches(transcript: String, phrase: String): Int {
    val heard = normalizeTasbihSpeech(transcript).split(" ").filter(String::isNotBlank)
    val target = normalizeTasbihSpeech(phrase).split(" ").filter(String::isNotBlank)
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
