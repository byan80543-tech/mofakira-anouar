package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.InputFilter
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * Native protective-adhkar screen.
 *
 * The canonical adhkar catalog is bundled locally. User-created entries live
 * in a separate Android Keystore-backed encrypted store; the earlier web data
 * remains independent and is never imported or overwritten implicitly.
 */
class NativeAdhkarActivity : Activity() {
    private data class Entry(
        val id: String,
        val text: String,
        val updatedAt: Long
    )

    private data class OfficialDhikr(
        val id: String,
        val title: String,
        val text: String,
        val period: String,
        val count: Int?,
        val occasion: String,
        val source: String
    )

    private val green = AnwarAndroidPalette.Secondary
    private val navy = AnwarAndroidPalette.PrimaryDark
    private val gold = AnwarAndroidPalette.Tertiary
    private val cream = AnwarAndroidPalette.Background
    private val ink = AnwarAndroidPalette.OnSurface
    private val muted = AnwarAndroidPalette.Muted
    private val border = AnwarAndroidPalette.Outline

    private val entries = mutableListOf<Entry>()
    private val officialEntries = mutableListOf<OfficialDhikr>()
    private var selectedPeriod = PERIOD_MORNING
    private var officialCatalogFailureMessage = ""
    private var storageAvailable = true
    private var storageFailureMessage = ""

    private lateinit var listContainer: LinearLayout
    private lateinit var countLabel: TextView
    private lateinit var manageButton: TextView
    private lateinit var officialCountLabel: TextView
    private lateinit var officialContainer: LinearLayout
    private lateinit var periodButtons: LinearLayout

    private var managerDialog: AlertDialog? = null
    private var managerContent: LinearLayout? = null

    private lateinit var inAppKeyboard: AnwarInAppKeyboard

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        inAppKeyboard = AnwarInAppKeyboard(this)
        window.statusBarColor = navy
        window.navigationBarColor = cream
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        loadEntries()
        loadOfficialCatalog()
        setContentView(buildScreen())
        renderEntries()
    }

    private fun buildScreen(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(cream)
        }

        val scroll = ScrollView(this).apply {
            isFillViewport = true
            clipToPadding = false
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(18), dp(18), dp(28))
        }
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            0,
            1f
        ))

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        header.addView(button("‹", AnwarAndroidPalette.Surface, navy) { finish() }.apply {
            textSize = 24f
            contentDescription = "رجوع إلى جدار السبحة"
            background = rounded(AnwarAndroidPalette.Surface, 21, border)
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        val headerTitle = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        headerTitle.addView(text("أذكار التحصين", 20f, navy, true))
        headerTitle.addView(text("الصباح والمساء والأذكار اليومية", 10f, muted, top = 2))
        header.addView(headerTitle, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginStart = dp(12)
        })
        content.addView(header)

        content.addView(text(
            "مساحتك الخاصة لحفظ الأذكار التي تختارها",
            13f,
            muted,
            top = 9,
            bottom = 14
        ))

        val privacyCard = card(AnwarAndroidPalette.SurfaceVariant, border).apply {
            elevation = dp(1).toFloat()
        }
        privacyCard.addView(text(
            "خصوصية وحفظ محلي",
            13f,
            green,
            true,
            bottom = 5
        ))
        privacyCard.addView(text(
            "النصوص التي تضيفها هنا تحفظ داخل هذا التطبيق على جهازك، ولا تُنشر ولا تُرسل إلى خادم.",
            12f,
            muted
        ))
        content.addView(privacyCard)

        val officialHeading = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(0, dp(18), 0, dp(8))
        }
        officialHeading.addView(text("الأذكار الواردة", 16f, navy, true),
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        officialHeading.addView(text("فهرس محلي", 10f, green, true).apply {
            gravity = Gravity.CENTER
            setPadding(dp(10), dp(5), dp(10), dp(5))
            background = rounded(AnwarAndroidPalette.PrimaryContainer, 18, AnwarAndroidPalette.Outline)
        })
        content.addView(officialHeading)
        periodButtons = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        content.addView(periodButtons)
        officialCountLabel = text("جارٍ تحميل الأذكار…", 11f, muted, top = 8, bottom = 5).apply {
            gravity = Gravity.CENTER
            setPadding(dp(11), dp(6), dp(11), dp(6))
            background = rounded(AnwarAndroidPalette.SurfaceVariant, 12, border)
        }
        content.addView(officialCountLabel)
        officialContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        content.addView(officialContainer)

        content.addView(text("أذكارك الخاصة", 16f, navy, true, top = 20, bottom = 5))
        countLabel = text("لا توجد أذكار محفوظة بعد", 12f, muted, top = 3, bottom = 8)
        content.addView(countLabel)

        content.addView(button("＋  إضافة ذكر خاص", green, Color.WHITE) {
            showEditor(null)
        }, marginTop(3))

        manageButton = button("إدارة الأذكار المحفوظة (0)", Color.WHITE, green) {
            showManager()
        }
        content.addView(manageButton, marginTop(9))

        listContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        content.addView(listContainer, marginTop(14))

        val legacyCard = card(AnwarAndroidPalette.SurfaceVariant, gold)
        legacyCard.addView(text(
            "الأذكار المحفوظة سابقًا",
            13f,
            navy,
            true,
            bottom = 5
        ))
        legacyCard.addView(text(
            "تبقى بيانات النسخة السابقة في مساحة تخزينها الأصلية دون تعديل أو استبدال، وهي مستقلة عن الأذكار المحلية الجديدة في Android.",
            11f,
            muted
        ))
        content.addView(legacyCard, marginTop(18))

        return root
    }

    private fun renderEntries() {
        listContainer.removeAllViews()
        renderOfficialEntries()
        val size = entries.size
        countLabel.text = if (size == 0) {
            "لا توجد أذكار محفوظة بعد"
        } else {
            "الأذكار المحفوظة على هذا الجهاز: " + size
        }
        manageButton.text = "إدارة الأذكار المحفوظة (" + size + ")"

        if (!storageAvailable) {
            val warning = card(AnwarAndroidPalette.ErrorContainer, AnwarAndroidPalette.Error)
            warning.addView(text(storageFailureMessage, 12f, AnwarAndroidPalette.Error, true))
            listContainer.addView(warning)
            manageButton.isEnabled = false
            manageButton.alpha = 0.45f
            return
        }

        if (entries.isEmpty()) {
            val empty = card(Color.WHITE)
            empty.addView(text(
                "لم تضف أي ذكر بعد",
                15f,
                green,
                true,
                bottom = 6
            ))
            empty.addView(text(
                "اضغط «إضافة ذكر» لكتابة النص الذي تريد الاحتفاظ به.",
                12f,
                muted
            ))
            listContainer.addView(empty)
            return
        }

        entries.forEachIndexed { index, entry ->
            val item = card(AnwarAndroidPalette.Surface, border).apply {
                elevation = dp(1).toFloat()
            }
            val header = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            header.addView(text("ذكر محفوظ " + (index + 1), 12f, green, true),
                LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            header.addView(text("محلي", 9f, navy, true).apply {
                gravity = Gravity.CENTER
                setPadding(dp(9), dp(5), dp(9), dp(5))
                background = rounded(AnwarAndroidPalette.PrimaryContainer, 12, border)
            })
            item.addView(header)
            item.addView(text(entry.text, 17f, ink).apply {
                setLineSpacing(dp(6).toFloat(), 1.03f)
                setTextIsSelectable(true)
                setPadding(0, dp(8), 0, dp(2))
            })
            listContainer.addView(item, marginTop(9))
        }
    }

    private fun loadOfficialCatalog() {
        officialEntries.clear()
        officialCatalogFailureMessage = ""
        try {
            val raw = assets.open("official-adhkar.json")
                .bufferedReader(Charsets.UTF_8).use { it.readText() }
            val array = JSONArray(raw)
            require(array.length() >= 35) { "فهرس الأذكار غير مكتمل." }
            for (index in 0 until array.length()) {
                val item = array.optJSONObject(index) ?: continue
                val id = item.optString("id").trim()
                val title = item.optString("title").trim()
                val value = item.optString("text").trim()
                val period = item.optString("period")
                if (id.isBlank() || title.isBlank() || value.isBlank() || period !in SUPPORTED_PERIODS) continue
                val count = if (item.isNull("count")) null else item.optInt("count").takeIf { it > 0 }
                officialEntries.add(
                    OfficialDhikr(
                        id = id,
                        title = title,
                        text = value,
                        period = period,
                        count = count,
                        occasion = item.optString("occasion"),
                        source = item.optString("source")
                    )
                )
            }
            require(officialEntries.size >= 35) { "فهرس الأذكار غير مكتمل." }
        } catch (error: Exception) {
            officialEntries.clear()
            officialCatalogFailureMessage = "تعذّر تحميل فهرس الأذكار المضمّن: " +
                (error.message ?: "ملف غير صالح")
        }
    }

    private fun renderOfficialEntries() {
        officialContainer.removeAllViews()
        periodButtons.removeAllViews()
        val periods = listOf(
            PERIOD_MORNING to "أذكار الصباح",
            PERIOD_EVENING to "أذكار المساء",
            PERIOD_DAILY to "أذكار يومية",
            PERIOD_TASBIH to "أذكار التسبيح"
        )
        periods.forEach { (period, label) ->
            val selected = selectedPeriod == period
            val chip = button(
                label,
                if (selected) green else Color.WHITE,
                if (selected) Color.WHITE else navy
            ) {
                selectedPeriod = period
                renderOfficialEntries()
            }.apply {
                textSize = 10f
                setPadding(dp(7), dp(9), dp(7), dp(9))
            }
            chip.background = rounded(
                if (selected) green else AnwarAndroidPalette.Surface,
                22,
                if (selected) green else border
            )
            chip.elevation = if (selected) dp(1).toFloat() else 0f
            chip.minHeight = dp(42)
            periodButtons.addView(
                chip,
                LinearLayout.LayoutParams(0, dp(42), 1f).apply {
                    marginStart = dp(3)
                    marginEnd = dp(3)
                }
            )
        }

        val visible = officialEntries.filter { it.period == selectedPeriod }
        officialCountLabel.text = when {
            officialCatalogFailureMessage.isNotBlank() ->
                officialCatalogFailureMessage + " بقيت أذكارك الخاصة محفوظة."
            officialEntries.isEmpty() -> "لا توجد أذكار واردة في هذا القسم."
            else -> "عدد الأذكار في هذا القسم: " + visible.size
        }
        if (visible.isEmpty()) return

        visible.forEachIndexed { index, item ->
            val entryCard = card(AnwarAndroidPalette.Surface, border).apply {
                elevation = dp(1).toFloat()
            }
            val entryHeader = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            entryHeader.addView(text(item.title, 13f, green, true),
                LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            item.count?.let { repetitions ->
                entryHeader.addView(text("التكرار الوارد: " + repetitions, 9f, navy, true).apply {
                    gravity = Gravity.CENTER
                    setPadding(dp(8), dp(5), dp(8), dp(5))
                    background = rounded(AnwarAndroidPalette.PrimaryContainer, 12, border)
                })
            }
            entryCard.addView(entryHeader)
            entryCard.addView(text(item.text, 18f, ink).apply {
                setLineSpacing(dp(6).toFloat(), 1.05f)
                setTextIsSelectable(true)
                setPadding(0, dp(8), 0, dp(3))
            })
            val metadata = buildList {
                if (item.occasion.isNotBlank()) add(item.occasion)
                if (item.source.isNotBlank()) add("المصدر: " + item.source)
            }
            if (metadata.isNotEmpty()) {
                entryCard.addView(text(metadata.joinToString("\n"), 10f, muted, top = 8))
            }
            officialContainer.addView(entryCard, marginTop(if (index == 0) 2 else 8))
        }
    }

    private fun showEditor(existing: Entry?) {
        if (!storageAvailable) {
            Toast.makeText(this, storageFailureMessage, Toast.LENGTH_LONG).show()
            return
        }
        val editor = EditText(this).apply {
            setText(existing?.text.orEmpty())
            textSize = 17f
            setTextColor(ink)
            setHintTextColor(muted)
            hint = "اكتب نص الذكر هنا"
            gravity = Gravity.TOP or Gravity.END
            textAlignment = View.TEXT_ALIGNMENT_VIEW_END
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            inputType = InputType.TYPE_CLASS_TEXT or
                InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            minLines = 4
            maxLines = 9
            filters = arrayOf(InputFilter.LengthFilter(MAX_TEXT_LENGTH))
            setPadding(dp(13), dp(12), dp(13), dp(12))
            background = rounded(Color.WHITE, 12, border)
        }
        inAppKeyboard.attach(editor)
        val frame = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(19), dp(8), dp(19), dp(4))
            addView(editor, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ))
            addView(text(
                "نص واحد بلا عنوان. الحد الأقصى " + MAX_TEXT_LENGTH + " محرف.",
                10f,
                muted,
                top = 7
            ))
        }

        val dialog = AlertDialog.Builder(this)
            .setTitle(if (existing == null) "إضافة ذكر" else "تعديل الذكر")
            .setView(frame)
            .setPositiveButton("حفظ", null)
            .setNegativeButton("إلغاء", null)
            .create()

        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val value = editor.text.toString()
                    .replace("\r\n", "\n")
                    .trim()
                if (value.isBlank()) {
                    editor.error = "اكتب نص الذكر أولًا"
                    editor.requestFocus()
                    return@setOnClickListener
                }
                if (value.length > MAX_TEXT_LENGTH) {
                    editor.error = "تجاوز النص الحد المسموح"
                    return@setOnClickListener
                }

                val previousEntries = entries.toList()
                if (existing == null) {
                    if (entries.size >= MAX_ENTRIES) {
                        Toast.makeText(
                            this,
                            "بلغت الحد الأقصى وهو " + MAX_ENTRIES + " ذكرًا",
                            Toast.LENGTH_LONG
                        ).show()
                        return@setOnClickListener
                    }
                    entries.add(0, Entry(UUID.randomUUID().toString(), value, System.currentTimeMillis()))
                } else {
                    val index = entries.indexOfFirst { it.id == existing.id }
                    if (index < 0) {
                        Toast.makeText(this, "لم نعثر على الذكر المطلوب تعديله", Toast.LENGTH_LONG).show()
                        dialog.dismiss()
                        return@setOnClickListener
                    }
                    entries[index] = existing.copy(text = value, updatedAt = System.currentTimeMillis())
                }
                if (!saveEntries()) {
                    entries.clear()
                    entries.addAll(previousEntries)
                    Toast.makeText(this, storageFailureMessage, Toast.LENGTH_LONG).show()
                    renderEntries()
                    return@setOnClickListener
                }
                renderEntries()
                managerContent?.let { populateManager(it) }
                dialog.dismiss()
                Toast.makeText(this, "حُفظ الذكر مشفرًا على هذا الجهاز", Toast.LENGTH_SHORT).show()
            }
        }
        dialog.show()
        editor.requestFocus()
    }

    private fun showManager() {
        if (!storageAvailable) {
            Toast.makeText(this, storageFailureMessage, Toast.LENGTH_LONG).show()
            return
        }
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(15), dp(5), dp(15), dp(5))
        }
        val scroll = ScrollView(this).apply {
            addView(body)
            isFillViewport = true
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle("إدارة أذكارك")
            .setView(scroll)
            .setNegativeButton("إغلاق", null)
            .create()
        managerDialog = dialog
        managerContent = body
        dialog.setOnDismissListener {
            if (managerDialog === dialog) {
                managerDialog = null
                managerContent = null
            }
        }
        dialog.show()
        populateManager(body)
    }

    private fun populateManager(container: LinearLayout) {
        container.removeAllViews()
        if (entries.isEmpty()) {
            container.addView(text("لا توجد عناصر لإدارتها.", 13f, muted, bottom = 8))
            return
        }

        entries.toList().forEachIndexed { index, entry ->
            val item = card(Color.WHITE)
            item.addView(text("ذكر " + (index + 1), 10f, muted, bottom = 4))
            item.addView(text(entry.text, 13f, ink).apply {
                maxLines = 3
                ellipsize = android.text.TextUtils.TruncateAt.END
            })
            val actions = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            actions.addView(button("تعديل", AnwarAndroidPalette.PrimaryContainer, green) {
                showEditor(entry)
            }, LinearLayout.LayoutParams(0, dp(38), 1f).apply {
                marginEnd = dp(4)
            })
            actions.addView(button("حذف", AnwarAndroidPalette.ErrorContainer, AnwarAndroidPalette.Error) {
                confirmDelete(entry)
            }, LinearLayout.LayoutParams(0, dp(38), 1f).apply {
                marginStart = dp(4)
            })
            item.addView(actions, marginTop(9))
            container.addView(item, marginTop(if (index == 0) 0 else 8))
        }
    }

    private fun confirmDelete(entry: Entry) {
        if (!storageAvailable) return
        AlertDialog.Builder(this)
            .setTitle("حذف الذكر")
            .setMessage("سيُحذف هذا النص من أذكارك المحفوظة على هذا الجهاز.")
            .setPositiveButton("حذف") { _, _ ->
                val previousEntries = entries.toList()
                entries.removeAll { it.id == entry.id }
                if (!saveEntries()) {
                    entries.clear()
                    entries.addAll(previousEntries)
                    Toast.makeText(this, storageFailureMessage, Toast.LENGTH_LONG).show()
                }
                renderEntries()
                managerContent?.let { populateManager(it) }
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun loadEntries() {
        entries.clear()
        try {
            val raw = AnwarEncryptedStore.readOrMigrate(
                this,
                STORE_NAMESPACE,
                PREFS_NAME,
                KEY_ENTRIES,
                "[]"
            ) ?: "[]"
            val array = JSONArray(raw)
            for (index in 0 until array.length()) {
                val item = array.optJSONObject(index) ?: continue
                val id = item.optString("id").takeIf { it.isNotBlank() } ?: continue
                val value = item.optString("text").trim()
                if (value.isBlank() || value.length > MAX_TEXT_LENGTH) continue
                entries.add(Entry(id, value, item.optLong("updatedAt", 0L)))
                if (entries.size >= MAX_ENTRIES) break
            }
        } catch (error: Exception) {
            entries.clear()
            storageAvailable = false
            storageFailureMessage = error.message
                ?: "تعذّر فتح الأذكار المشفرة. احتفظنا بالبيانات القديمة وأوقفنا التعديل."
        }
    }

    private fun saveEntries(): Boolean {
        if (!storageAvailable) return false
        val array = JSONArray()
        entries.take(MAX_ENTRIES).forEach { entry ->
            array.put(JSONObject()
                .put("id", entry.id)
                .put("text", entry.text)
                .put("updatedAt", entry.updatedAt))
        }
        return try {
            AnwarEncryptedStore.write(this, STORE_NAMESPACE, array.toString())
            true
        } catch (error: Exception) {
            storageAvailable = false
            storageFailureMessage = error.message
                ?: "تعذّر حفظ الأذكار المشفرة. أوقفنا التعديل حمايةً لبياناتك."
            false
        }
    }

    private fun card(backgroundColor: Int, stroke: Int? = border) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        setPadding(dp(14), dp(12), dp(14), dp(12))
        background = rounded(backgroundColor, 18, stroke)
        elevation = dp(1).toFloat()
    }

    private fun text(
        value: String,
        size: Float,
        color: Int,
        bold: Boolean = false,
        top: Int = 0,
        bottom: Int = 0
    ) = TextView(this).apply {
        text = value
        textSize = size
        setTextColor(color)
        gravity = Gravity.END
        textAlignment = View.TEXT_ALIGNMENT_VIEW_END
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        if (bold) typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(0, dp(top), 0, dp(bottom))
    }

    private fun button(
        label: String,
        backgroundColor: Int,
        textColor: Int,
        action: () -> Unit
    ) = TextView(this).apply {
        text = label
        textSize = 12f
        setTextColor(textColor)
        gravity = Gravity.CENTER
        typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(dp(10), dp(9), dp(10), dp(9))
        background = rounded(backgroundColor, 16, if (backgroundColor == Color.WHITE) border else null)
        isClickable = true
        isFocusable = true
        setOnClickListener { action() }
    }

    private fun rounded(color: Int, radius: Int, stroke: Int? = null) =
        GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(radius).toFloat()
            if (stroke != null) setStroke(dp(1), stroke)
        }

    private fun marginTop(value: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = dp(value) }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    companion object {
        private const val PREFS_NAME = "anwar_personal_adhkar"
        private const val KEY_ENTRIES = "entries_v1"
        private const val STORE_NAMESPACE = "personal.adhkar.entries.v1"
        private const val MAX_TEXT_LENGTH = 3000
        private const val MAX_ENTRIES = 100
        private const val PERIOD_MORNING = "morning"
        private const val PERIOD_EVENING = "evening"
        private const val PERIOD_DAILY = "daily"
        private const val PERIOD_TASBIH = "tasbih"
        private val SUPPORTED_PERIODS = setOf(PERIOD_MORNING, PERIOD_EVENING, PERIOD_DAILY, PERIOD_TASBIH)
    }
}
