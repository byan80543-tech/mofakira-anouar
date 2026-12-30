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
    val id: String,
    val rows: Int,
    val columns: Int,
    val cells: List<String>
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

internal data class NativeWritingRecoveryStartResult(
    val draft: NativeWritingDraft,
    val restoredLegacySnapshot: Boolean,
    val legacySnapshotWasPresent: Boolean
)

internal object NativeWritingStore {
    private const val NAMESPACE = "native-writing-draft-v1"
    private const val FORMAT = "anwar-native-writing-draft"
    private const val VERSION = 1
    private val ALLOWED_FORMATS = setOf(
        "bold", "italic", "underline", "strike", "superscript", "subscript",
        "foreground", "background", "relative-size", "alignment", "bullet", "indent", "quote", "divider"
    )
    const val MAX_TITLE_CHARS = 120
    const val MAX_TEXT_CHARS = Int.MAX_VALUE
    private const val MAX_FORMAT_SPANS = 5_000
    private const val MAX_TABLES = 48
    private const val MAX_TABLE_CELLS = 2_048
    private const val MAX_TABLE_CELL_CHARS = 1_200
    private const val RECOVERY_MODE_PREFERENCES = "native-writing-storage-mode-v1"
    private const val RECOVERY_MODE_KEY = "isolated-recovery-mode"
    private const val RECOVERY_NAMESPACE = "native-writing-draft-recovery-v1"

    /**
     * Starts a separate editor store after the original Android Keystore key
     * is unavailable. A still-readable legacy preference snapshot is copied
     * and verified first. The original encrypted files and legacy envelope
     * are deliberately left untouched.
     */
    fun beginSafeRecovery(context: Context): NativeWritingRecoveryStartResult {
        val recoverySnapshot = NativeWritingRecoveryStore.readSnapshot(context)
        val recoveryFilesExist = NativeWritingRecoveryStore.hasSnapshot(context)
        if (recoveryFilesExist && recoverySnapshot == null) {
            throw IllegalStateException(
                "توجد ملفات لمساحة الكتابة المستقلة لكن تعذّرت قراءتها؛ لم نغيّرها."
            )
        }

        val legacyWasPresent = AnwarEncryptedStore.hasStoredValue(context, NAMESPACE)
        val legacySnapshot = if (recoverySnapshot == null && legacyWasPresent) {
            runCatching { AnwarEncryptedStore.read(context, NAMESPACE) }.getOrNull()
        } else {
            null
        }
        val legacyDraft = legacySnapshot?.let {
            runCatching { parseSnapshot(it) }.getOrNull()
        }

        val snapshotToUse = recoverySnapshot ?: legacySnapshot?.takeIf { legacyDraft != null }
        if (recoverySnapshot == null && snapshotToUse != null) {
            NativeWritingRecoveryStore.writeSnapshot(context, snapshotToUse)
            check(NativeWritingRecoveryStore.readSnapshot(context) == snapshotToUse) {
                "لم تتطابق مراجعة استعادة نسخة الكتابة القديمة."
            }
        }

        val editorDraft = when {
            recoverySnapshot != null -> parseSnapshot(recoverySnapshot)
            snapshotToUse != null -> legacyDraft!!
            else -> NativeWritingDraft("عمل جديد", "", 0L)
        }

        val preferences = context.getSharedPreferences(
            RECOVERY_MODE_PREFERENCES,
            Context.MODE_PRIVATE
        )
        check(preferences.edit().putBoolean(RECOVERY_MODE_KEY, true).commit()) {
            "تعذّر تثبيت وضع مساحة الكتابة المستقلة؛ لم نغيّر الملفات الأصلية."
        }
        return NativeWritingRecoveryStartResult(
            draft = editorDraft,
            restoredLegacySnapshot = snapshotToUse != null && recoverySnapshot == null,
            legacySnapshotWasPresent = legacyWasPresent
        )
    }

    private fun usesRecoveryStore(context: Context): Boolean =
        context.getSharedPreferences(RECOVERY_MODE_PREFERENCES, Context.MODE_PRIVATE)
            .getBoolean(RECOVERY_MODE_KEY, false)

    private fun writeStoredSnapshot(context: Context, snapshot: String) {
        if (usesRecoveryStore(context)) {
            NativeWritingRecoveryStore.writeSnapshot(context, snapshot)
        } else {
            NativeEncryptedFileStore.writeText(context, NAMESPACE, snapshot)
        }
    }

    fun load(context: Context): NativeWritingDraft {
        val stored = try {
            readStoredSnapshot(context)
        } catch (error: Exception) {
            // Record only a fixed signal. The error message and private draft
            // content never enter the shadow ledger.
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            throw error
        } ?: return NativeWritingDraft("عمل جديد", "", 0L)

        return try {
            parseSnapshot(stored)
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            throw error
        }
    }

    /** Returns the exact validated plaintext snapshot for an authenticated evacuation. */
    fun exportSnapshot(context: Context): String? {
        val stored = readStoredSnapshot(context) ?: return null
        parseSnapshot(stored)
        return stored
    }


    /**
     * New drafts live in an authenticated app-private file instead of the
     * small SharedPreferences envelope. Existing encrypted drafts are copied
     * once, verified in the file store, and left intact as a migration fallback.
     */
    private fun removeStoredSnapshot(context: Context) {
        if (usesRecoveryStore(context)) {
            NativeWritingRecoveryStore.removeSnapshot(context)
            return
        }
        if (NativeEncryptedFileStore.hasFiles(context, NAMESPACE)) {
            NativeEncryptedFileStore.remove(context, NAMESPACE)
        }
        if (AnwarEncryptedStore.read(context, NAMESPACE) != null) {
            AnwarEncryptedStore.remove(context, NAMESPACE)
        }
    }

    private fun readStoredSnapshot(context: Context): String? {
        if (usesRecoveryStore(context)) {
            return NativeWritingRecoveryStore.readSnapshot(context)
        }
        val fileSnapshot = NativeEncryptedFileStore.readText(context, NAMESPACE)
        if (fileSnapshot != null) return fileSnapshot
        val legacySnapshot = AnwarEncryptedStore.read(context, NAMESPACE) ?: return null
        NativeEncryptedFileStore.writeText(context, NAMESPACE, legacySnapshot)
        check(NativeEncryptedFileStore.readText(context, NAMESPACE) == legacySnapshot) {
            "لم تتطابق مراجعة ترحيل مسودة الكتابة إلى التخزين المحلي الموسع."
        }
        // The verified encrypted file and its rolling backup now own the
        // current draft; remove only the exact legacy preference snapshot.
        if (AnwarEncryptedStore.read(context, NAMESPACE) == legacySnapshot) {
            AnwarEncryptedStore.remove(context, NAMESPACE)
        }
        return legacySnapshot
    }

    /** Validates a portable draft snapshot without changing the current draft. */
    fun parseSnapshot(stored: String): NativeWritingDraft {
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
            title.length <= MAX_TITLE_CHARS
        ) {
            "بيانات المسودة أو عنوانها غير صالح؛ لم نغيّر النسخة المحفوظة."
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

    /** Replaces the current draft only after validating and verifying the imported snapshot. */
    fun restoreSnapshot(context: Context, snapshot: String) {
        try {
            parseSnapshot(snapshot)
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.IMPORT_FORMAT_REJECTED)
            throw error
        }

        val previous = try {
            readStoredSnapshot(context)
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            throw error
        }
        try {
            writeStoredSnapshot(context, snapshot)
            check(readStoredSnapshot(context) == snapshot) {
                "لم تتطابق مراجعة مسودة الكتابة المستعادة."
            }
        } catch (error: Exception) {
            runCatching {
                if (previous == null) removeStoredSnapshot(context)
                else writeStoredSnapshot(context, previous)
            }
            NativeShadowLedger.record(context, NativeShadowSignal.RESTORE_VERIFICATION_REJECTED)
            throw error
        }
    }

    /** Removes only the exact snapshot that was verified in the AnouarX archive. */
    fun removeSnapshot(context: Context, expectedSnapshot: String?) {
        if (expectedSnapshot == null) return
        val current = readStoredSnapshot(context)
            ?: throw IllegalStateException("لم نعثر على مسودة الكتابة الأصلية قبل إخلائها.")
        require(current == expectedSnapshot) {
            "تغيّرت مسودة الكتابة بعد إعداد الأرشيف؛ احتفظنا بها ولم نحذفها."
        }
        removeStoredSnapshot(context)
        check(readStoredSnapshot(context) == null) {
            "لم يكتمل تنظيف مسودة الكتابة المحلية."
        }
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
        tables: List<NativeWritingTable> = emptyList(),
        updatedAtOverride: Long? = null
    ): NativeWritingDraft {
        val safeTitle = title.trim().ifEmpty { "عمل جديد" }
        require(safeTitle.length <= MAX_TITLE_CHARS) {
            "عنوان المسودة أطول من الحد المسموح."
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
        val updatedAt = updatedAtOverride ?: System.currentTimeMillis()
        require(updatedAt > 0L) { "وقت المسودة المحفوظة غير صالح." }
        val draft = NativeWritingDraft(
            safeTitle,
            text,
            updatedAt,
            formats.distinct(),
            fontSizeSp,
            fontFamily,
            paperStyle,
            workType,
            tables.toList()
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
            .put("fontSizeSp", draft.fontSizeSp)
            .put("fontFamily", draft.fontFamily)
            .put("paperStyle", draft.paperStyle)
            .put("workType", draft.workType)
            .put("tables", JSONArray().apply {
                draft.tables.forEach { table ->
                    put(
                        JSONObject()
                            .put("id", table.id)
                            .put("rows", table.rows)
                            .put("columns", table.columns)
                            .put("cells", JSONArray().apply {
                                table.cells.forEach { put(it) }
                            })
                    )
                }
            })
            .toString()

        // The file store authenticates the full document, verifies its
        // read-back, atomically replaces the primary and retains a recovery copy.
        // writeText authenticates and byte-compares the staged encrypted file before
        // atomically promoting it. The encoded bytes were built from this validated draft,
        // so loading and decrypting the same full document again would be redundant.
        writeStoredSnapshot(context, encoded)
        return draft
    }

    /**
     * Restores the exact authenticated snapshot captured when the editor
     * opened. A never-saved empty session removes only this draft namespace.
     */
    fun restore(context: Context, draft: NativeWritingDraft) {
        if (draft.updatedAt <= 0L) {
            require(draft.text.isBlank() && draft.tables.isEmpty()) {
                "لا يمكن حذف مسودة تحتوي على محتوى محفوظ."
            }
            removeStoredSnapshot(context)
            return
        }
        save(
            context = context,
            title = draft.title,
            text = draft.text,
            formats = draft.formats,
            fontSizeSp = draft.fontSizeSp,
            fontFamily = draft.fontFamily,
            paperStyle = draft.paperStyle,
            workType = draft.workType,
            tables = draft.tables,
            updatedAtOverride = draft.updatedAt
        )
    }

    private fun readTables(array: JSONArray?): List<NativeWritingTable> {
        // Existing encrypted drafts predate tables; absence means an empty table list.
        if (array == null) return emptyList()
        require(array.length() <= MAX_TABLES) {
            "تحتوي المسودة على عدد غير آمن من الجداول؛ احتفظنا بالنسخة كما هي."
        }
        val result = ArrayList<NativeWritingTable>(array.length())
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index)
                ?: throw IllegalArgumentException("بيانات الجدول غير مكتملة.")
            val cellsArray = item.optJSONArray("cells")
                ?: throw IllegalArgumentException("خلايا الجدول غير مكتملة.")
            val cells = ArrayList<String>(cellsArray.length())
            for (cellIndex in 0 until cellsArray.length()) {
                cells += cellsArray.optString(cellIndex, "")
            }
            result += NativeWritingTable(
                id = item.getString("id"),
                rows = item.getInt("rows"),
                columns = item.getInt("columns"),
                cells = cells
            )
        }
        validateTables(result)
        return result
    }

    private fun validateTables(tables: List<NativeWritingTable>) {
        require(tables.size <= MAX_TABLES) { "عدد الجداول يتجاوز الحد الآمن." }
        val ids = mutableSetOf<String>()
        var totalCells = 0
        tables.forEach { table ->
            require(
                table.id.isNotBlank() && table.id.length <= 80 && ids.add(table.id) &&
                    table.rows in 1..20 && table.columns in 1..8 &&
                    table.cells.size == table.rows * table.columns &&
                    table.cells.all { it.length <= MAX_TABLE_CELL_CHARS }
            ) { "تحتوي المسودة على بنية جدول غير صالحة؛ لم نغيّر النسخة السابقة." }
            totalCells += table.cells.size
        }
        require(totalCells <= MAX_TABLE_CELLS) { "إجمالي خلايا الجداول يتجاوز الحد الآمن." }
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
                    "alignment" -> span.value in setOf("normal", "center", "opposite")
                    else -> span.value == null
                }
        }) {
            "تحتوي المسودة على نطاق تنسيق غير صالح؛ لم نغيّر النسخة المحفوظة."
        }
    }
}
