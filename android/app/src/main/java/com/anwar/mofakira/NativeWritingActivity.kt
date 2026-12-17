package com.anwar.mofakira

import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.concurrent.Executors

class NativeWritingActivity : ComponentActivity() {
    private val titleState = mutableStateOf("قصيدة جديدة")
    private val textState = mutableStateOf("")
    private val loadingState = mutableStateOf(true)
    private val savingState = mutableStateOf(false)
    private val analyzingState = mutableStateOf(false)
    private val dirtyState = mutableStateOf(false)
    private val storageAvailableState = mutableStateOf(true)
    private val saveMessageState = mutableStateOf("اضغط «حفظ مشفّر» لتثبيت المسودة على هذا الجهاز.")
    private val errorState = mutableStateOf<String?>(null)
    private val analysisState = mutableStateOf<NativeProsodyResult?>(null)
    private val storageExecutor = Executors.newSingleThreadExecutor()

    private lateinit var prosodyWebView: WebView
    private lateinit var prosodyRuntime: NativeProsodyRuntime

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(9, 38, 77)
        window.navigationBarColor = Color.rgb(9, 38, 77)
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        val root = FrameLayout(this)
        val composeView = ComposeView(this)
        root.addView(
            composeView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )

        // A non-visible, origin-restricted WebView runs the exact packaged
        // prosody modules. Compose owns the writing UI; no rules are copied to Kotlin.
        prosodyWebView = WebView(this).apply {
            visibility = View.INVISIBLE
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        }
        root.addView(
            prosodyWebView,
            FrameLayout.LayoutParams(1, 1)
        )
        setContentView(root)

        prosodyRuntime = NativeProsodyRuntime(this, prosodyWebView).also { it.attach() }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                requestExit()
            }
        })

        composeView.setContent {
            AnwarNativeTheme {
                NativeWritingScreen(
                    title = titleState.value,
                    text = textState.value,
                    isLoading = loadingState.value,
                    isSaving = savingState.value,
                    isAnalyzing = analyzingState.value,
                    canSave = storageAvailableState.value,
                    saveMessage = saveMessageState.value,
                    errorMessage = errorState.value,
                    analysis = analysisState.value,
                    onTitleChange = {
                        titleState.value = it.take(NativeWritingStore.MAX_TITLE_CHARS)
                        markChanged()
                    },
                    onTextChange = {
                        textState.value = it.take(NativeWritingStore.MAX_TEXT_CHARS)
                        markChanged()
                    },
                    onSave = { saveDraft() },
                    onAnalyze = ::analyzeText,
                    onOpenProsodyClock = { startActivity(Intent(this, NativeProsodyClockActivity::class.java)) },
                    onBack = ::requestExit
                )
            }
        }

        loadDraft()
    }

    private fun markChanged() {
        if (!loadingState.value) {
            analysisState.value = null
            dirtyState.value = true
            saveMessageState.value = "هناك تغييرات لم تُحفظ بعد."
            errorState.value = null
        }
    }

    private fun loadDraft() {
        storageExecutor.execute {
            val result = runCatching { NativeWritingStore.load(this) }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                result.onSuccess { draft ->
                    titleState.value = draft.title
                    textState.value = draft.text
                    dirtyState.value = false
                    storageAvailableState.value = true
                    saveMessageState.value = if (draft.updatedAt > 0L) {
                        "استُعيدت آخر مسودة محفوظة على هذا الجهاز."
                    } else {
                        "مساحة كتابة جديدة؛ لم تُنشأ مسودة محفوظة بعد."
                    }
                }.onFailure {
                    storageAvailableState.value = false
                    errorState.value = it.message ?: "تعذرت قراءة المسودة المشفرة."
                    saveMessageState.value = "الحفظ متوقف حمايةً للمسودة السابقة؛ لم نغيّر بياناتها."
                }
                loadingState.value = false
            }
        }
    }

    private fun saveDraft(exitAfterSave: Boolean = false) {
        if (loadingState.value || savingState.value) return
        if (!storageAvailableState.value) {
            errorState.value = "الحفظ متوقف لأن المسودة السابقة لم تُقرأ بنجاح؛ لن نكتب فوقها."
            return
        }
        savingState.value = true
        errorState.value = null
        saveMessageState.value = "جارٍ حفظ المسودة المشفرة والتحقق منها…"
        val title = titleState.value
        val text = textState.value
        storageExecutor.execute {
            val result = runCatching { NativeWritingStore.save(this, title, text) }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                result.onSuccess { draft ->
                    titleState.value = draft.title
                    dirtyState.value = false
                    saveMessageState.value = "حُفظت المسودة المشفرة وتحققنا من قراءتها."
                    if (exitAfterSave) finish()
                }.onFailure {
                    errorState.value = it.message ?: "تعذر حفظ المسودة."
                    saveMessageState.value = "توقف الحفظ حمايةً للمسودة السابقة."
                }
                savingState.value = false
            }
        }
    }

    private fun requestExit() {
        if (loadingState.value || savingState.value) return
        if (!dirtyState.value) {
            finish()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("تغييرات غير محفوظة")
            .setMessage("توجد تغييرات في المسودة الحالية. كيف تريد المتابعة؟")
            .setPositiveButton("حفظ والخروج") { _, _ -> saveDraft(exitAfterSave = true) }
            .setNegativeButton("متابعة الكتابة", null)
            .setNeutralButton("خروج دون حفظ") { _, _ -> finish() }
            .show()
    }

    private fun analyzeText() {
        if (loadingState.value || analyzingState.value) return
        if (textState.value.isBlank()) {
            errorState.value = "اكتب شطرًا أو قصيدة قبل الفحص."
            return
        }
        analyzingState.value = true
        errorState.value = null
        analysisState.value = null
        prosodyRuntime.analyze(textState.value) { result ->
            if (isFinishing || isDestroyed) return@analyze
            analyzingState.value = false
            analysisState.value = result.takeIf { it.success }
            if (!result.success) {
                errorState.value = result.error ?: "تعذر إكمال التحليل."
            }
        }
    }

    override fun onDestroy() {
        if (::prosodyRuntime.isInitialized) prosodyRuntime.destroy()
        if (::prosodyWebView.isInitialized) {
            prosodyWebView.stopLoading()
            prosodyWebView.destroy()
        }
        storageExecutor.shutdown()
        super.onDestroy()
    }
}

@Composable
private fun NativeWritingScreen(
    title: String,
    text: String,
    isLoading: Boolean,
    isSaving: Boolean,
    isAnalyzing: Boolean,
    canSave: Boolean,
    saveMessage: String,
    errorMessage: String?,
    analysis: NativeProsodyResult?,
    onTitleChange: (String) -> Unit,
    onTextChange: (String) -> Unit,
    onSave: () -> Unit,
    onAnalyze: () -> Unit,
    onOpenProsodyClock: () -> Unit,
    onBack: () -> Unit
) {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Scaffold(containerColor = AnwarPalette.Paper) { padding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .imePadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text(
                            text = "محرر أنوار لأندرويد",
                            color = AnwarPalette.Navy,
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "كتابة محلية ومحرك عروض موحّد",
                            color = AnwarPalette.Muted,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                    TextButton(onClick = onBack) { Text("رجوع") }
                }

                OutlinedTextField(
                    value = title,
                    onValueChange = onTitleChange,
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    label = { Text("عنوان العمل") },
                    enabled = !isLoading && !isSaving && !isAnalyzing
                )

                OutlinedTextField(
                    value = text,
                    onValueChange = onTextChange,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(260.dp),
                    label = { Text("النص الشعري") },
                    placeholder = {
                        Text("اكتب شطرًا واحدًا، أو افصل الصدر عن العجز بعلامة …، أو اكتب كل شطر في سطر.")
                    },
                    minLines = 7,
                    maxLines = 12,
                    enabled = !isLoading && !isSaving && !isAnalyzing
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Button(
                        onClick = onSave,
                        enabled = !isLoading && !isSaving && !isAnalyzing && canSave,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = AnwarPalette.Green)
                    ) {
                        Text(if (isSaving) "جارٍ الحفظ…" else "حفظ مشفّر")
                    }
                    OutlinedButton(
                        onClick = onAnalyze,
                        enabled = !isLoading && !isAnalyzing && !isSaving,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text(if (isAnalyzing) "جارٍ التحليل…" else "فحص الوزن والقافية")
                    }
                }

                OutlinedButton(
                    onClick = onOpenProsodyClock,
                    enabled = !isLoading && !isSaving && !isAnalyzing,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text("ساعة العقارب العروضية")
                }

                Text(
                    text = if (isLoading) "جارٍ استعادة المسودة…" else saveMessage,
                    color = AnwarPalette.Muted,
                    style = MaterialTheme.typography.bodySmall
                )

                if (!errorMessage.isNullOrBlank()) {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = androidx.compose.ui.graphics.Color(0xFFFFF2EF)),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text(
                            text = errorMessage,
                            modifier = Modifier.padding(14.dp),
                            color = androidx.compose.ui.graphics.Color(0xFF8B2E25),
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }

                if (analysis != null) {
                    NativeProsodyResultCard(analysis)
                }

                Spacer(modifier = Modifier.height(8.dp))
            }
        }
    }
}

@Composable
private fun NativeProsodyResultCard(result: NativeProsodyResult) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = androidx.compose.ui.graphics.Color.White),
        shape = RoundedCornerShape(18.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = if (result.isSingleHemistich) "قراءة الشطر" else "نتيجة ميزان أنوار",
                color = AnwarPalette.Navy,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "البحر: " + result.meterName.ifBlank { "غير محسوم" },
                color = AnwarPalette.Green,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold
            )
            Text(result.meterMessage, color = AnwarPalette.Ink, style = MaterialTheme.typography.bodyMedium)
            Text(
                text = "القافية والروي",
                color = AnwarPalette.Navy,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "الروي: " + (result.rawiLetter ?: "غير محسوم من النص الحالي"),
                color = AnwarPalette.Ink,
                style = MaterialTheme.typography.bodyMedium
            )
            Text(result.qafiyaMessage, color = AnwarPalette.Ink, style = MaterialTheme.typography.bodyMedium)
            if (!result.isSingleHemistich && result.verseCount > 0) {
                Text(
                    text = "الأبيات المتوافقة: ${result.compatibleVerses} من ${result.verseCount}",
                    color = AnwarPalette.Muted,
                    fontSize = 12.sp
                )
            }
        }
    }
}
