package com.anwar.anwarx

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.graphics.Typeface
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/** Standalone AnouarX recovery centre and entry point to its Arabic document reader. */
class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var content: LinearLayout
    private val background = 0xFFF7FAF8.toInt()
    private val ink = 0xFF1C3032.toInt()
    private val accent = 0xFF176B66.toInt()
    private val muted = 0xFF607472.toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = 0xFF1B3448.toInt()
        window.navigationBarColor = background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(background)
        }
        val header = TextView(this).apply {
            text = "AnouarX\nمكتبة النجاة المحلية"
            textSize = 25f
            setTextColor(0xFFFFFFFF.toInt())
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(20), dp(22), dp(20), dp(22))
            setBackgroundColor(0xFF1B3448.toInt())
        }
        root.addView(header)

        val intro = TextView(this).apply {
            text = "نسخ مشفّرة من أعمال مفكرة أنوار، محفوظة على هذا الجهاز في أجيال مستقلة."
            textSize = 14f
            setTextColor(muted)
            setPadding(dp(16), dp(16), dp(16), dp(8))
        }
        root.addView(intro)

        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(4), dp(14), dp(8))
        }
        actions.addView(actionButton("فتح قارئ الوثائق") {
            startActivity(Intent(this, AnouarXReaderActivity::class.java))
        }, LinearLayout.LayoutParams(0, dp(48), 1f))
        actions.addView(actionButton("تحديث النسخ") { refreshGenerations() },
            LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginStart = dp(8) })
        root.addView(actions)

        val note = TextView(this).apply {
            text = "لا تحذف هذه النسخ عند استعادة المفكرة. تبقى AnouarX مستقلة عن سجل الكتابة الأصلي."
            textSize = 12f
            setTextColor(ink)
            setPadding(dp(14), dp(10), dp(14), dp(10))
            setBackgroundColor(0xFFEAF2EF.toInt())
        }
        root.addView(note, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { setMargins(dp(14), dp(4), dp(14), dp(8)) })

        content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(4), dp(14), dp(24))
        }
        root.addView(ScrollView(this).apply {
            isFillViewport = true
            addView(content)
        }, LinearLayout.LayoutParams.MATCH_PARENT, 0).also {
            (it.layoutParams as LinearLayout.LayoutParams).weight = 1f
        }
        setContentView(root)
        refreshGenerations()
    }

    override fun onResume() {
        super.onResume()
        if (::content.isInitialized) refreshGenerations()
    }

    private fun refreshGenerations() {
        if (!::content.isInitialized) return
        content.removeAllViews()
        content.addView(TextView(this).apply {
            text = "يجري التحقق من نسخ النجاة المشفّرة…"
            textSize = 14f
            setTextColor(muted)
            setPadding(dp(8), dp(14), dp(8), dp(14))
        })
        worker.execute {
            val result = runCatching {
                AnouarXRecoveryStore(this).listSnapshots()
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                content.removeAllViews()
                result.onFailure {
                    content.addView(message("تعذّر قراءة قائمة النسخ. لم نحذف أو نعدّل أي نسخة."))
                    return@onFailure
                }
                val catalogue = result.getOrThrow()
                val items = catalogue.optJSONArray("items")
                val corrupt = catalogue.optInt("corruptCount", 0)
                if (items == null || items.length() == 0) {
                    content.addView(message("لا توجد نسخ احتياطية من المفكرة بعد. عند تثبيت التطبيقين وحفظ عمل جديد ستظهر النسخة هنا."))
                } else {
                    for (index in 0 until items.length()) {
                        val item = items.getJSONObject(index)
                        val valid = item.optBoolean("valid", false)
                        val generation = item.optLong("generation", -1L)
                        val count = item.optInt("workCount", 0)
                        val time = item.optLong("createdAt", 0L)
                        val card = LinearLayout(this).apply {
                            orientation = LinearLayout.VERTICAL
                            layoutDirection = View.LAYOUT_DIRECTION_RTL
                            setPadding(dp(13), dp(11), dp(13), dp(11))
                            setBackgroundColor(if (valid) 0xFFFFFFFF.toInt() else 0xFFFFF1EE.toInt())
                        }
                        card.addView(TextView(this).apply {
                            text = if (valid) "الجيل $generation · $count عملاً" else "نسخة تحتاج إلى فحص"
                            textSize = 16f
                            typeface = Typeface.create("sans-serif", Typeface.BOLD)
                            setTextColor(if (valid) accent else 0xFF9D332A.toInt())
                        })
                        card.addView(TextView(this).apply {
                            text = if (time > 0L) SimpleDateFormat("dd/MM/yyyy · HH:mm", Locale.getDefault()).format(Date(time))
                                else "تاريخ غير متاح"
                            textSize = 12f
                            setTextColor(muted)
                            setPadding(0, dp(4), 0, dp(5))
                        })
                        if (valid) {
                            val id = item.optString("id")
                            card.addView(actionButton("استعادة إلى مفكرة أنوار") {
                                openMemoRestore(id)
                            })
                        } else {
                            card.addView(TextView(this).apply {
                                text = "لم تُدرج هذه النسخة ضمن النسخ القابلة للاستعادة، واحتفظنا بملفها كما هو."
                                textSize = 12f
                                setTextColor(muted)
                            })
                        }
                        content.addView(card, LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply { bottomMargin = dp(9) })
                    }
                }
                if (corrupt > 0) content.addView(message("عدد النسخ التي تعذر التحقق منها: $corrupt. بقيت محفوظة ولم تُستخدم للاستعادة."))
            }
        }
    }

    private fun openMemoRestore(generationId: String) {
        val candidates = listOf(
            "com.anwar.mofakira",
            "com.anwar.mofakira.preview.nativecompose.v3"
        )
        val memoPackage = candidates.firstOrNull { candidate ->
            runCatching {
                packageManager.getPackageInfo(candidate, 0)
                packageManager.checkSignatures(packageName, candidate) ==
                    android.content.pm.PackageManager.SIGNATURE_MATCH
            }.getOrDefault(false)
        }
        if (memoPackage == null) {
            Toast.makeText(this, "ثبّت نسخة مفكرة أنوار الموقعة بالتوقيع نفسه حتى تستعيد الأعمال.", Toast.LENGTH_LONG).show()
            return
        }
        val component = ComponentName(memoPackage, "com.anwar.mofakira.AnouarXRecoveryActivity")
        val restore = Intent("com.anwar.mofakira.action.RESTORE_ANOUARX_BACKUP").apply {
            component = component
            putExtra("com.anwar.mofakira.extra.RECOVERY_GENERATION_ID", generationId)
        }
        runCatching { startActivity(restore) }
            .onFailure { Toast.makeText(this, "تعذّر فتح مسار الاستعادة في مفكرة أنوار.", Toast.LENGTH_LONG).show() }
    }

    private fun message(value: String) = TextView(this).apply {
        text = value
        textSize = 13f
        setTextColor(muted)
        setPadding(dp(8), dp(12), dp(8), dp(12))
    }

    private fun actionButton(label: String, action: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        setTextColor(0xFFFFFFFF.toInt())
        setBackgroundColor(accent)
        setOnClickListener { action() }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
