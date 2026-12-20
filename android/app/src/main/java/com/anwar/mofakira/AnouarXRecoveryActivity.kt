package com.anwar.mofakira

import android.app.AlertDialog
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.fragment.app.FragmentActivity
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.util.concurrent.Executors

/**
 * User-controlled restore screen for encrypted AnouarX generations.
 * It merges validated cards into Memo and never removes the AnouarX source.
 */
class AnouarXRecoveryActivity : FragmentActivity(), NativeInnerLockHost {
    private var restoreAwaitingAuthentication = false
    private var catalogueLoaded = false
    private var catalogueLoading = false
    private val io = Executors.newSingleThreadExecutor()
    private lateinit var list: LinearLayout
    private var selectedGeneration: JSONObject? = null
    private val expectedGenerationId: String?
        get() = intent.getStringExtra(EXTRA_GENERATION_ID)
            ?.takeIf { it.matches(Regex("generation-[0-9]{12}-[a-f0-9]{32}")) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(AnwarAndroidPalette.Background)
        }
        root.addView(TextView(this).apply {
            text = "استعادة الأعمال من AnouarX"
            textSize = 21f
            setTextColor(android.graphics.Color.WHITE)
            setPadding(dp(18), dp(18), dp(18), dp(18))
            setBackgroundColor(AnwarAndroidPalette.PrimaryDark)
        })
        root.addView(TextView(this).apply {
            text = "اختر جيلاً سليماً من النسخ المحلية. سنضيف الأعمال غير الموجودة فقط، ولن نستبدل أي عمل حالي أو نحذف نسخة AnouarX."
            textSize = 13f
            setTextColor(AnwarAndroidPalette.Muted)
            setPadding(dp(15), dp(12), dp(15), dp(10))
        })
        list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(5), dp(14), dp(24))
        }
        root.addView(ScrollView(this).apply {
            isFillViewport = true
            addView(list)
        }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
        list.addView(message("يجري التحقق من قفل مساحة الكتابة قبل فتح سجل النجاة…"))
    }

    override fun onResume() {
        super.onResume()
        if (NativeInnerLockSession.isUnlocked()) {
            NativeInnerLockSession.attachHost(this)
            if (!catalogueLoaded && !catalogueLoading) loadGenerations()
        } else if (!NativeInnerLockSession.isGateInProgress()) {
            NativeInnerLockSession.openGate(
                this,
                returnToExisting = true,
                finishHost = false
            )
        }
    }

    override fun onUserInteraction() {
        super.onUserInteraction()
        NativeInnerLockSession.recordUserActivity(this)
    }

    override fun onInnerLockTimeout() {
        NativeInnerLockSession.lockWritingSpace()
    }

    override fun onInnerLockBackground() {
        restoreAwaitingAuthentication = false
        selectedGeneration = null
        catalogueLoaded = false
        finish()
    }

    override fun onInnerLockAuthenticated() {
        if (restoreAwaitingAuthentication) {
            restoreAwaitingAuthentication = false
            restoreSelectedGeneration()
        } else if (!catalogueLoaded && !catalogueLoading) {
            loadGenerations()
        }
    }

    override fun onInnerLockGateCancelled() {
        restoreAwaitingAuthentication = false
        Toast.makeText(this, "بقيت مكتبة النجاة مقفلة.", Toast.LENGTH_SHORT).show()
        finish()
    }

    private fun loadGenerations() {
        if (!NativeInnerLockSession.isUnlocked() || catalogueLoading) return
        catalogueLoading = true
        list.removeAllViews()
        list.addView(message("يجري التحقق من النسخ المتاحة…"))
        io.execute {
            val result = runCatching {
                NativeSecurityLedger.assertHealthy(this)
                callProvider(AnouarXRecoveryClient.METHOD_LIST, null)
                    .getString("catalogue")
                    ?.let(::JSONObject)
                    ?: throw IllegalStateException("لم يرسل AnouarX قائمة النسخ.")
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                catalogueLoading = false
                if (!NativeInnerLockSession.isUnlocked()) return@runOnUiThread
                list.removeAllViews()
                result.onFailure {
                    list.addView(message("تعذّر الوصول إلى AnouarX. تأكد من تثبيت التطبيق المستقل وتوافق توقيعه."))
                    return@onFailure
                }
                catalogueLoaded = true
                val catalogue = result.getOrThrow()
                val items = catalogue.optJSONArray("items")
                val corrupt = catalogue.optInt("corruptCount", 0)
                if (items == null || items.length() == 0) {
                    list.addView(message("لا توجد نسخ أعمال محفوظة بعد."))
                } else {
                    for (index in 0 until items.length()) {
                        val item = items.getJSONObject(index)
                        val valid = item.optBoolean("valid", false)
                        val id = item.optString("id")
                        val card = LinearLayout(this).apply {
                            orientation = LinearLayout.VERTICAL
                            layoutDirection = View.LAYOUT_DIRECTION_RTL
                            setPadding(dp(13), dp(11), dp(13), dp(11))
                            background = rounded(if (valid) 0xFFFFFFFF.toInt() else 0xFFFFF1EE.toInt())
                        }
                        card.addView(TextView(this).apply {
                            text = if (valid) {
                                "الجيل ${item.optLong("generation")} · ${item.optInt("workCount")} عملاً"
                            } else "نسخة لم تجتز فحص السلامة"
                            textSize = 16f
                            setTextColor(if (valid) AnwarAndroidPalette.PrimaryDark else AnwarAndroidPalette.Error)
                            typeface = android.graphics.Typeface.DEFAULT_BOLD
                        })
                        val timestamp = item.optLong("createdAt")
                        card.addView(TextView(this).apply {
                            text = if (timestamp > 0L) {
                                SimpleDateFormat("dd/MM/yyyy · HH:mm", Locale.getDefault()).format(Date(timestamp))
                            } else "تاريخ غير متاح"
                            textSize = 12f
                            setTextColor(AnwarAndroidPalette.Muted)
                            setPadding(0, dp(4), 0, dp(7))
                        })
                        if (valid && id.matches(Regex("generation-[0-9]{12}-[a-f0-9]{32}"))) {
                            val restore = Button(this).apply {
                                text = if (id == expectedGenerationId) "استعادة هذه النسخة المختارة" else "استعادة هذا الجيل"
                                isAllCaps = false
                                setOnClickListener { confirmRestore(item) }
                            }
                            card.addView(restore)
                        } else {
                            card.addView(TextView(this).apply {
                                text = "لن نستخدم هذه النسخة في الاستعادة."
                                textSize = 12f
                                setTextColor(AnwarAndroidPalette.Muted)
                            })
                        }
                        list.addView(card, LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.MATCH_PARENT,
                            LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply { bottomMargin = dp(9) })
                    }
                }
                if (corrupt > 0) list.addView(message(
                    "تعذّر التحقق من $corrupt نسخة. احتفظنا بملفاتها ولم نستخدمها."
                ))
            }
        }
    }

    private fun confirmRestore(item: JSONObject) {
        selectedGeneration = item
        val count = item.optInt("workCount")
        val generation = item.optLong("generation")
        AlertDialog.Builder(this)
            .setTitle("استعادة أعمال المفكرة")
            .setMessage(
                "سيجري التحقق من قفل Android الأصلي ثم دمج ما يصل إلى $count من الأعمال من الجيل $generation. " +
                    "الأعمال الموجودة لن تُستبدل، وستبقى نسخة AnouarX كما هي."
            )
            .setPositiveButton("المتابعة") { _, _ -> authenticateForRestore() }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun authenticateForRestore() {
        if (selectedGeneration == null || restoreAwaitingAuthentication) return
        restoreAwaitingAuthentication = true
        NativeInnerLockSession.openGate(
            this,
            returnToExisting = true,
            finishHost = false
        )
    }

    private fun restoreSelectedGeneration() {
        val item = selectedGeneration ?: return
        val id = item.optString("id")
            .takeIf { it.matches(Regex("generation-[0-9]{12}-[a-f0-9]{32}")) }
            ?: return
        io.execute {
            val result = runCatching {
                require(item.optBoolean("valid", false)) { "هذه النسخة لم تجتز فحص السلامة." }
                NativeSecurityLedger.assertHealthy(this)
                val streamUri = Uri.parse("${AnouarXRecoveryClient.CONTENT_URI}/read/$id")
                require(
                    streamUri.scheme == "content" &&
                        streamUri.authority == AnouarXRecoveryClient.AUTHORITY
                ) { "مصدر نسخة النجاة غير صالح." }
                val snapshot = contentResolver.openInputStream(streamUri)?.use(::readBoundedRecoverySnapshot)
                    ?: throw IllegalStateException("لم يُرجع AnouarX محتوى نسخة النجاة.")
                val root = JSONObject(snapshot)
                require(root.optString("sourcePackage") == packageName &&
                    root.optBoolean("privateVaultExcluded", false) &&
                    !root.has("privateVault")) {
                    "بنية نسخة النجاة أو مصدرها غير مطابق؛ لم نكتب شيئاً."
                }
                val expected = item.optInt("workCount", -1)
                require(expected in 0..160) { "عدد الأعمال المعلن في النسخة غير صالح." }
                val actual = root.optJSONArray("works")?.length() ?: -1
                require(actual == expected) {
                    "لم يتطابق عدد الأعمال مع سجل نسخة النجاة؛ لم نكتب شيئاً."
                }
                NativeWritingLibraryStore.restoreRecoverySnapshot(applicationContext, snapshot)
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                result.onSuccess { restored ->
                    if (!NativeInnerLockSession.isUnlocked()) return@onSuccess
                    val text = if (restored == 0) {
                        "الأعمال موجودة بالفعل في المفكرة؛ لم نكررها."
                    } else {
                        "اكتملت استعادة $restored عملاً. بقيت النسخة الأصلية محفوظة في AnouarX."
                    }
                    AlertDialog.Builder(this)
                        .setTitle("اكتملت مراجعة الاستعادة")
                        .setMessage(text)
                        .setPositiveButton("حسناً") { _, _ -> finish() }
                        .show()
                }.onFailure { error ->
                    AlertDialog.Builder(this)
                        .setTitle("لم تكتمل الاستعادة")
                        .setMessage(error.message ?: "لم نغيّر النسخة الموجودة في AnouarX.")
                        .setPositiveButton("إغلاق", null)
                        .show()
                }
            }
        }
    }

    private fun readBoundedRecoverySnapshot(input: InputStream): String {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        var total = 0
        try {
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                if (count == 0) {
                    val single = input.read()
                    if (single < 0) break
                    total++
                    require(total <= NativeWritingLibraryStore.MAX_LIBRARY_BYTES) {
                        "حجم نسخة النجاة يتجاوز الحد الآمن؛ لم نكتب أي بيانات."
                    }
                    output.write(single)
                    continue
                }
                total += count
                require(total <= NativeWritingLibraryStore.MAX_LIBRARY_BYTES) {
                    "حجم نسخة النجاة يتجاوز الحد الآمن؛ لم نكتب أي بيانات."
                }
                output.write(buffer, 0, count)
            }
        } finally {
            buffer.fill(0)
        }
        val bytes = output.toByteArray()
        try {
            require(bytes.isNotEmpty()) { "ملف نسخة النجاة فارغ." }
            return String(bytes, Charsets.UTF_8)
        } finally {
            bytes.fill(0)
        }
    }

    private fun callProvider(method: String, extras: Bundle?): Bundle {
        return contentResolver.call(
            Uri.parse(AnouarXRecoveryClient.CONTENT_URI),
            method,
            null,
            extras
        ) ?: throw IllegalStateException("AnouarX recovery provider is unavailable.")
    }

    private fun message(value: String) = TextView(this).apply {
        text = value
        textSize = 13f
        setTextColor(AnwarAndroidPalette.Muted)
        setPadding(dp(8), dp(12), dp(8), dp(12))
    }

    private fun rounded(color: Int) = android.graphics.drawable.GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(12).toFloat()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        NativeInnerLockSession.detachHost(this)
        io.shutdown()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_GENERATION_ID = "com.anwar.mofakira.extra.RECOVERY_GENERATION_ID"
        const val ACTION_RESTORE = "com.anwar.mofakira.action.RESTORE_ANOUARX_BACKUP"
    }
}
