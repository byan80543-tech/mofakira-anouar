package com.anwar.mofakira

import android.app.AlertDialog
import android.content.ContentResolver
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
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/**
 * User-controlled restore screen for encrypted AnouarX generations.
 * It merges validated cards into Memo and never removes the AnouarX source.
 */
class AnouarXRecoveryActivity : FragmentActivity() {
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
        loadGenerations()
    }

    private fun loadGenerations() {
        list.removeAllViews()
        list.addView(message("يجري التحقق من النسخ المتاحة…"))
        io.execute {
            val result = runCatching {
                callProvider(AnouarXRecoveryClient.METHOD_LIST, null)
                    .getString("catalogue")
                    ?.let(::JSONObject)
                    ?: throw IllegalStateException("لم يرسل AnouarX قائمة النسخ.")
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                list.removeAllViews()
                result.onFailure {
                    list.addView(message("تعذّر الوصول إلى AnouarX. تأكد من تثبيت التطبيق المستقل وتوافق توقيعه."))
                    return@onFailure
                }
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
        val info = BiometricManager.from(this).canAuthenticate(
            BiometricManager.Authenticators.DEVICE_CREDENTIAL
        )
        if (info != BiometricManager.BIOMETRIC_SUCCESS) {
            AlertDialog.Builder(this)
                .setTitle("يلزم قفل شاشة الهاتف")
                .setMessage("فعّل نمط Android أو PIN أو كلمة مرور الهاتف، ثم أعد محاولة الاستعادة.")
                .setPositiveButton("إعداد القفل") { _, _ ->
                    runCatching { startActivity(android.content.Intent(android.provider.Settings.ACTION_SECURITY_SETTINGS)) }
                }
                .setNegativeButton("إلغاء", null)
                .show()
            return
        }

        val prompt = BiometricPrompt(
            this,
            ContextCompat.getMainExecutor(this),
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    super.onAuthenticationSucceeded(result)
                    restoreSelectedGeneration()
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    Toast.makeText(this@AnouarXRecoveryActivity, "لم تُستعد الأعمال: $errString", Toast.LENGTH_LONG).show()
                }
            }
        )
        val builder = BiometricPrompt.PromptInfo.Builder()
            .setTitle("تأكيد استعادة الأعمال")
            .setSubtitle("تحقق بقفل Android الأصلي للمتابعة")
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            builder.setAllowedAuthenticators(BiometricManager.Authenticators.DEVICE_CREDENTIAL)
        } else {
            @Suppress("DEPRECATION")
            builder.setDeviceCredentialAllowed(true)
        }
        prompt.authenticate(builder.build())
    }

    private fun restoreSelectedGeneration() {
        val item = selectedGeneration ?: return
        val id = item.optString("id")
        io.execute {
            val result = runCatching {
                val extras = Bundle().apply { putString(AnouarXRecoveryClient.EXTRA_ID, id) }
                val snapshot = callProvider(AnouarXRecoveryClient.METHOD_READ, extras)
                    .getString("snapshot")
                    ?: throw IllegalStateException("لم يُرجع AnouarX محتوى نسخة النجاة.")
                val expected = item.optInt("workCount", -1)
                val actual = NativeWritingLibraryStore.countSnapshotForRecovery(snapshot)
                require(actual == expected) {
                    "لم يتطابق عدد الأعمال مع سجل نسخة النجاة؛ لم نكتب شيئاً."
                }
                NativeWritingLibraryStore.restoreRecoverySnapshot(applicationContext, snapshot)
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                result.onSuccess { restored ->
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
        io.shutdown()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_GENERATION_ID = "com.anwar.mofakira.extra.RECOVERY_GENERATION_ID"
        const val ACTION_RESTORE = "com.anwar.mofakira.action.RESTORE_ANOUARX_BACKUP"
    }
}
