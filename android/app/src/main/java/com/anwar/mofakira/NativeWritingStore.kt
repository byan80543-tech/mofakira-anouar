package com.anwar.mofakira

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

internal data class NativeWritingFormatSpan(
    val start: Int,
    val end: Int,
    val kind: String,
    val value: String? = null
)

internal data class NativeWritingTable(
    val cells: List<List<String>>
)

internal data class NativeWritingDraft(
    val title: String,
    val text: String,
    val updatedAt: Long,
    val formats: List<NativeWritingFormatSpan> = emptyList(),
    val fontSizeSp: Int = 22,
    val fontFamily: String = "serif",
    val paperStyle: String = "plain",
    val workType: String = "auto",
    val tables: List<NativeWritingTable> = emptyList()
)

internal object NativeWritingStore {
    private const val NAMESPACE = "native-writing-draft-v1"
    private const val FORMAT = "anwar-native-writing-draft"
    private const val VERSION = 1
    private val ALLOWED_FORMATS = setOf(
        "bold", "italic", "underline", "strike", "superscript", "subscript",
        "foreground", "background", "relative-size"
    )
    const val MAX_TITLE_CHARS = 120
    const val MAX_TEXT_CHARS = 50_000
    private const val MAX_FORMAT_SPANS = 5_000

    fun load(context: Context): NativeWritingDraft {
        val stored = AnwarEncryptedStore.read(context, NAMESPACE)
            ?: return NativeWritingDraft("عمل جديد", "", 0L)
        val document = JSONObject(stored)
        require(document.optString("format") == FORMAT &&
            document.optInt("version", -1) == VERSION
        ) { "صيغة مسودة الكتابة المشفرة غير مدعومة؛ احتفظنا بالبيانات كما هي." }

        require(document.has("title") && document.has("text") && document.has("updatedAt")) {
            "حقول المسودة المشفرة ناقصة؛ احتفظنا بالبيانات كما هي ولم نكتب فوقها."
        }
        val title = document.getString("title")
        val text = document.getString("text")
        val updatedAt = document.getLong("updatedAt")
        require(title.isNotBlank() && updatedAt >= 0L &&
            title.length <= MAX_TITLE_CHARS && text.length <= MAX_TEXT_CHARS
        ) {
            "تجاوزت المسودة حدود القراءة الآمنة؛ لم نغيّر النسخة المحفوظة."
        }

        val formats = readFormats(document.optJSONArray("formats"), text.length)
        val fontSizeSp = document.optInt("fontSizeSp", 22)
        val fontFamily = document.optString("fontFamily", "serif")
        val paperStyle = document.optString("paperStyle", "plain")
        val workType = document.optString("workType", "auto")
        val tables = readTables(document.optJSONArray("tables"))
        require(fontSizeSp in 14..56 &&
            fontFamily in setOf("serif", "sans-serif") &&
            paperStyle in setOf("plain", "cream", "ruled", "framed") &&
            workType in NativeWritingClassifier.WORK_TYPES
        ) { "إعدادات صفحة الكتابة غير مدعومة؛ احتفظنا بالمسودة كما هي." }
        return NativeWritingDraft(title, text, updatedAt, formats, fontSizeSp, fontFamily, paperStyle, workType, tables)
    }

    fun save(
        context: Context,
        title: String,
        text: String,
        formats: List<NativeWritingFormatSpan> = emptyList(),
        fontSizeSp: Int = 22,
        fontFamily: String = "serif",
        paperStyle: String = "plain",
        workType: String = "auto",
        tables: List<NativeWritingTable> = emptyList()
    ): NativeWritingDraft {
        val safeTitle = title.trim().ifEmpty { "عمل جديد" }
        require(safeTitle.length <= MAX_TITLE_CHARS) {
            "عنوان المسودة أطول من الحد المسموح."
        }
        require(text.length <= MAX_TEXT_CHARS) {
            "نص المسودة أطول من الحد الآمن للحفظ."
        }
        validateFormats(formats, text.length)
        validateTables(tables)
        require(fontSizeSp in 14..56 &&
            fontFamily in setOf("serif", "sans-serif") &&
            paperStyle in setOf("plain", "cream", "ruled", "framed") &&
            workType in NativeWritingClassifier.WORK_TYPES
        ) { "إعدادات صفحة الكتابة غير مدعومة." }

        // Refuse to replace an unreadable or unsupported prior envelope.
        // This keeps a damaged draft intact instead of treating it as empty.
        load(context)
        val draft = NativeWritingDraft(
            safeTitle,
            text,
            System.currentTimeMillis(),
            formats.distinct(),
            fontSizeSp,
            fontFamily,
            paperStyle,
            workType,
            tables
        )
        val encodedFormats = JSONArray().apply {
            draft.formats.forEach { span ->
                put(
                    JSONObject()
                        .put("start", span.start)
                        .put("end", span.end)
                        .put("kind", span.kind)
                        .put("value", span.value ?: "")
                )
            }
        }
        val encoded = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("title", draft.title)
            .put("text", draft.text)
            .put("updatedAt", draft.updatedAt)
            .put("formats", encodedFormats)
            .put("tables", JSONArray().apply {
                draft.tables.forEach { table ->
                    put(JSONArray().apply {
                        table.cells.forEach { row ->
                            put(JSONArray().apply { row.forEach { put(it) } })
                        }
                    })
                }
            })
            .put("fontSizeSp", draft.fontSizeSp)
            .put("fontFamily", draft.fontFamily)
            .put("paperStyle", draft.paperStyle)
            .put("workType", draft.workType)
            .toString()

        // AnwarEncryptedStore performs an authenticated AES-GCM write and
        // read-back verification, rolling back the old envelope on failure.
        AnwarEncryptedStore.write(context, NAMESPACE, encoded)
        val verified = load(context)
        check(verified.title == draft.title &&
            verified.text == draft.text &&
            verified.updatedAt == draft.updatedAt &&
            verified.formats == draft.formats &&
            verified.fontSizeSp == draft.fontSizeSp &&
            verified.fontFamily == draft.fontFamily &&
            verified.paperStyle == draft.paperStyle &&
            verified.workType == draft.workType &&
            verified.tables == draft.tables
        ) { "لم تتطابق مراجعة المسودة بعد الحفظ؛ احتفظنا بالنسخة السابقة." }
        return verified
    }

    private const val MAX_TABLES = 25
    private const val MAX_TABLE_ROWS = 20
    private const val MAX_TABLE_COLUMNS = 8
    private const val MAX_TABLE_CELL_CHARS = 2_000
    private const val MAX_TABLE_TOTAL_CHARS = 50_000

    private fun readTables(array: JSONArray?): List<NativeWritingTable> {
        if (array == null) return emptyList()
        require(array.length() <= MAX_TABLES) {
            "عدد الجداول في المسودة يتجاوز الحد الآمن."
        }
        val tables = ArrayList<NativeWritingTable>(array.length())
        for (tableIndex in 0 until array.length()) {
            val tableArray = array.optJSONArray(tableIndex)
                ?: throw IllegalArgumentException("بنية الجدول المحفوظ غير مكتملة.")
            val rows = ArrayList<List<String>>(tableArray.length())
            for (rowIndex in 0 until tableArray.length()) {
                val rowArray = tableArray.optJSONArray(rowIndex)
                    ?: throw IllegalArgumentException("صف الجدول المحفوظ غير مكتمل.")
                val row = ArrayList<String>(rowArray.length())
                for (cellIndex in 0 until rowArray.length()) {
                    if (rowArray.isNull(cellIndex)) {
                        throw IllegalArgumentException("خلية الجدول المحفوظ غير صالحة.")
                    }
                    row += rowArray.getString(cellIndex)
                }
                rows += row
            }
            tables += NativeWritingTable(rows)
        }
        validateTables(tables)
        return tables
    }

    private fun validateTables(tables: List<NativeWritingTable>) {
        require(tables.size <= MAX_TABLES) {
            "عدد الجداول يتجاوز الحد الآمن."
        }
        var totalChars = 0L
        tables.forEach { table ->
            require(table.cells.size in 1..MAX_TABLE_ROWS) {
                "عدد صفوف الجدول خارج النطاق المسموح."
            }
            val columnCount = table.cells.firstOrNull()?.size ?: 0
            require(columnCount in 1..MAX_TABLE_COLUMNS &&
                table.cells.all { it.size == columnCount }) {
                "عدد أعمدة الجدول غير متناسق."
            }
            table.cells.forEach { row ->
                row.forEach { cell ->
                    require(cell.length <= MAX_TABLE_CELL_CHARS) {
                        "تجاوز محتوى إحدى خلايا الجدول الحد الآمن."
                    }
                    totalChars += cell.length
                }
            }
        }
        require(totalChars <= MAX_TABLE_TOTAL_CHARS) {
            "إجمالي محتوى الجداول يتجاوز الحد الآمن للحفظ."
        }
    }

    private fun readFormats(
        array: JSONArray?,
        textLength: Int
    ): List<NativeWritingFormatSpan> {
        if (array == null) return emptyList()
        require(array.length() <= MAX_FORMAT_SPANS) {
            "تحتوي المسودة على عدد غير آمن من تنسيقات النص؛ احتفظنا بالنسخة كما هي."
        }
        val formats = ArrayList<NativeWritingFormatSpan>(array.length())
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index)
                ?: throw IllegalArgumentException("بيانات تنسيق النص غير مكتملة.")
            formats += NativeWritingFormatSpan(
                start = item.getInt("start"),
                end = item.getInt("end"),
                kind = item.getString("kind"),
                value = item.optString("value").takeIf { it.isNotEmpty() }
            )
        }
        validateFormats(formats, textLength)
        return formats.distinct()
    }

    private fun validateFormats(
        formats: List<NativeWritingFormatSpan>,
        textLength: Int
    ) {
        require(formats.size <= MAX_FORMAT_SPANS) {
            "عدد تنسيقات النص يتجاوز الحد الآمن."
        }
        require(formats.all { span ->
            span.kind in ALLOWED_FORMATS &&
                span.start >= 0 &&
                span.end > span.start &&
                span.end <= textLength &&
                when (span.kind) {
                    "foreground", "background" -> span.value?.matches(Regex("^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$")) == true
                    "relative-size" -> span.value?.toFloatOrNull()?.let { it in 0.5f..3.0f } == true
                    else -> span.value == null
                }
        }) {
            "تحتوي المسودة على نطاق تنسيق غير صالح؛ لم نغيّر النسخة المحفوظة."
        }
    }
}
