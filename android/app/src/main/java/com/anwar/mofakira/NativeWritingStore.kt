package com.anwar.mofakira

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.util.UUID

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
    val tables: List<NativeWritingTable> = emptyList(),
    val recoveredFromBackup: Boolean = false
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
    private const val CHUNKED_FORMAT = "anwar-native-writing-chunked-draft"
    private const val CHUNKED_VERSION = 1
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
            runCatching { AnwarEncryptedStore.readWithExistingKeyOnly(context, NAMESPACE) }.getOrNull()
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
        val state = try {
            readStoredSnapshotState(context)
        } catch (error: Exception) {
            // Record only a fixed signal. The error message and private draft
            // content never enter the shadow ledger.
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            throw error
        }
        if (state.snapshot == null) return NativeWritingDraft("عمل جديد", "", 0L)

        return try {
            parseStoredDraftWithRecovery(context, state)
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            throw error
        }
    }

    /** Returns a portable, validated v1 snapshot for AnouarX export. */
    fun exportSnapshot(context: Context): String? {
        val state = readStoredSnapshotState(context)
        val snapshot = state.snapshot ?: return null
        val draft = parseStoredDraftWithRecovery(context, state)
        if (draft.recoveredFromBackup) {
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
        }
        return encodeSnapshot(draft)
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
        val chunkIds = linkedSetOf<String>()
        if (NativeEncryptedFileStore.hasFiles(context, NAMESPACE)) {
            runCatching { NativeEncryptedFileStore.readText(context, NAMESPACE) }
                .getOrNull()?.let(::chunkStorageId)?.let(chunkIds::add)
            runCatching { NativeEncryptedFileStore.readBackupText(context, NAMESPACE) }
                .getOrNull()?.let(::chunkStorageId)?.let(chunkIds::add)
            // Delete the pointer envelope before its referenced data.
            NativeEncryptedFileStore.remove(context, NAMESPACE)
        }
        if (AnwarEncryptedStore.read(context, NAMESPACE) != null) {
            AnwarEncryptedStore.remove(context, NAMESPACE)
        }
        chunkIds.forEach { NativeEncryptedChunkStore.remove(context, it) }
    }

    private data class StoredSnapshotState(
        val snapshot: String?,
        val recoveredFromBackup: Boolean = false
    )

    private fun readStoredSnapshotState(context: Context): StoredSnapshotState {
        if (usesRecoveryStore(context)) {
            return StoredSnapshotState(NativeWritingRecoveryStore.readSnapshot(context))
        }
        val fileState = NativeEncryptedFileStore.read(context, NAMESPACE)
        if (fileState != null) {
            return try {
                StoredSnapshotState(
                    String(fileState.plaintext, StandardCharsets.UTF_8),
                    fileState.recoveredFromBackup
                )
            } finally {
                fileState.plaintext.fill(0)
            }
        }
        val legacySnapshot = AnwarEncryptedStore.read(context, NAMESPACE)
            ?: return StoredSnapshotState(null)
        NativeEncryptedFileStore.writeText(context, NAMESPACE, legacySnapshot)
        val migrated = NativeEncryptedFileStore.read(context, NAMESPACE)
            ?: throw IllegalStateException("لم نعثر على المسودة بعد ترحيل التخزين المحلي الموسع.")
        try {
            check(!migrated.recoveredFromBackup &&
                String(migrated.plaintext, StandardCharsets.UTF_8) == legacySnapshot
            ) { "لم تتطابق مراجعة ترحيل مسودة الكتابة إلى التخزين المحلي الموسع." }
        } finally {
            migrated.plaintext.fill(0)
        }
        // The verified encrypted file and its rolling backup now own the
        // current draft; remove only the exact legacy preference snapshot.
        if (AnwarEncryptedStore.read(context, NAMESPACE) == legacySnapshot) {
            AnwarEncryptedStore.remove(context, NAMESPACE)
        }
        return StoredSnapshotState(legacySnapshot)
    }

    private fun readStoredSnapshot(context: Context): String? =
        readStoredSnapshotState(context).snapshot

    /**
     * A broken active chunk generation can coexist with a fully authenticated
     * previous pointer. Expose that previous draft read-only; never let a save
     * silently promote it over the damaged current generation.
     */
    private fun parseStoredDraftWithRecovery(
        context: Context,
        state: StoredSnapshotState
    ): NativeWritingDraft {
        val stored = state.snapshot
            ?: throw IllegalStateException("لا توجد مسودة محفوظة.")
        val current = try {
            parseStoredDraft(context, stored)
        } catch (currentError: Exception) {
            if (usesRecoveryStore(context)) throw currentError
            val previousPointer = runCatching {
                NativeEncryptedFileStore.readBackupText(context, NAMESPACE)
            }.getOrNull()?.takeIf { it != stored }
                ?: throw currentError
            val previousDraft = try {
                parseStoredDraft(context, previousPointer)
            } catch (_: Exception) {
                throw currentError
            }
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            return previousDraft.copy(recoveredFromBackup = true)
        }
        if (state.recoveredFromBackup) {
            NativeShadowLedger.record(context, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            return current.copy(recoveredFromBackup = true)
        }
        return current
    }

    /** Validates the portable v1 snapshot used by AnouarX and old releases. */
    fun parseSnapshot(stored: String): NativeWritingDraft {
        val document = JSONObject(stored)
        require(document.optString("format") == FORMAT &&
            document.optInt("version", -1) == VERSION
        ) { "صيغة مسودة الكتابة المشفرة غير مدعومة؛ احتفظنا بالبيانات كما هي." }
        require(document.has("title") && document.has("text") && document.has("updatedAt")) {
            "حقول المسودة المشفرة ناقصة؛ احتفظنا بالبيانات كما هي ولم نكتب فوقها."
        }
        val text = document.getString("text")
        return parseDraftMetadata(document, text, text.length)
    }

    private fun parseStoredDraft(context: Context, stored: String): NativeWritingDraft {
        val document = JSONObject(stored)
        return when (document.optString("format")) {
            FORMAT -> parseSnapshot(stored)
            CHUNKED_FORMAT -> parseChunkedDraft(context, document)
            else -> throw IllegalArgumentException(
                "صيغة مسودة الكتابة المشفرة غير مدعومة؛ احتفظنا بالبيانات كما هي."
            )
        }
    }

    private fun parseChunkedDraft(context: Context, document: JSONObject): NativeWritingDraft {
        require(document.optInt("version", -1) == CHUNKED_VERSION) {
            "إصدار تخزين مسودة الكتابة المجزأ غير مدعوم."
        }
        val storage = document.getJSONObject("storage")
        val storageId = storage.getString("id")
        require(storageId.matches(Regex("writing-[a-f0-9]{32}"))) {
            "معرّف مخزن مسودة الكتابة غير صالح."
        }
        val textLength = storage.getInt("utf16Length")
        val expectedHash = storage.getString("sha256")
        require(textLength >= 0 && expectedHash.matches(Regex("^[a-f0-9]{64}$"))) {
            "بيانات تحقق مقاطع مسودة الكتابة غير صالحة."
        }
        val metadata = parseDraftMetadata(document, "", textLength)
        val content = NativeEncryptedChunkStore.readAll(context, storageId)
            ?: throw IllegalStateException("مقاطع مسودة الكتابة غير موجودة؛ لم ننشئ نصاً بديلاً.")
        require(!content.recoveredFromPreviousGeneration &&
            content.text.length == textLength &&
            sha256Text(content.text) == expectedHash
        ) { "لم تتطابق مقاطع مسودة الكتابة مع بيانها الموثّق؛ أوقفنا الفتح والحفظ." }
        return metadata.copy(text = content.text)
    }

    private fun parseDraftMetadata(
        document: JSONObject,
        text: String,
        textLength: Int
    ): NativeWritingDraft {
        require(document.has("title") && document.has("updatedAt")) {
            "حقول المسودة المشفرة ناقصة؛ احتفظنا بالبيانات كما هي ولم نكتب فوقها."
        }
        val title = document.getString("title")
        val updatedAt = document.getLong("updatedAt")
        require(title.isNotBlank() && updatedAt >= 0L && title.length <= MAX_TITLE_CHARS) {
            "بيانات المسودة أو عنوانها غير صالح؛ لم نغيّر النسخة المحفوظة."
        }
        val formats = readFormats(document.optJSONArray("formats"), textLength)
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

    /** Restores a portable v1 snapshot through the same verified storage path as a save. */
    fun restoreSnapshot(context: Context, snapshot: String) {
        val draft = try {
            parseSnapshot(snapshot)
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.IMPORT_FORMAT_REJECTED)
            throw error
        }
        try {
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
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.RESTORE_VERIFICATION_REJECTED)
            throw error
        }
    }

    /** Removes only the exact snapshot that was verified in the AnouarX archive. */
    fun removeSnapshot(context: Context, expectedSnapshot: String?) {
        if (expectedSnapshot == null) return
        val current = exportSnapshot(context)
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
        updatedAtOverride: Long? = null,
        chunkFaultInjector: ((NativeEncryptedChunkStore.WriteStage) -> Unit)? = null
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

        // Refuse to replace an unreadable, unsupported, or recovered prior
        // envelope. A backup opened for inspection must remain read-only until
        // the user exports it or performs an explicit rescue flow.
        val previousDraft = load(context)
        check(!previousDraft.recoveredFromBackup) {
            "استُعيدت النسخة السابقة للقراءة فقط؛ أوقفنا الحفظ حتى لا نكتب فوق النسخة المتضررة."
        }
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
        if (usesRecoveryStore(context)) {
            // The isolated recovery space deliberately keeps its independent legacy format.
            writeStoredSnapshot(context, encodeSnapshot(draft))
        } else {
            saveChunkedDraft(context, draft, chunkFaultInjector)
        }
        return draft
    }

    private fun encodeSnapshot(draft: NativeWritingDraft): String {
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
        return JSONObject()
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
    }

    private fun encodeChunkPointer(draft: NativeWritingDraft, storageId: String): String {
        val document = JSONObject(encodeSnapshot(draft))
        document.remove("text")
        document.put("format", CHUNKED_FORMAT)
            .put("version", CHUNKED_VERSION)
            .put(
                "storage",
                JSONObject()
                    .put("id", storageId)
                    .put("utf16Length", draft.text.length)
                    .put("sha256", sha256Text(draft.text))
            )
        return document.toString()
    }

    private fun saveChunkedDraft(
        context: Context,
        draft: NativeWritingDraft,
        faultInjector: ((NativeEncryptedChunkStore.WriteStage) -> Unit)?
    ) {
        val previousSnapshot = readStoredSnapshot(context)
        val previousBackup = if (NativeEncryptedFileStore.hasFiles(context, NAMESPACE)) {
            NativeEncryptedFileStore.readBackupText(context, NAMESPACE)
        } else null
        val previousCurrentId = previousSnapshot?.let(::chunkStorageId)
        val staleBackupId = previousBackup?.let(::chunkStorageId)
        val storageId = "writing-" + UUID.randomUUID().toString().replace("-", "")
        val pointer = encodeChunkPointer(draft, storageId)

        try {
            val written = NativeEncryptedChunkStore.save(
                context, storageId, draft.text, faultInjector
            )
            check(written.utf16Length == draft.text.length) {
                "طول مقاطع النص المكتوبة لا يطابق مسودة المحرر."
            }
            // save() authenticates and byte-compares every staged chunk and
            // the encrypted manifest before committing its generation. The full
            // document is materialized exactly once below, after pointer commit.
            NativeEncryptedFileStore.writeText(context, NAMESPACE, pointer)
            val committed = NativeEncryptedFileStore.readText(context, NAMESPACE)
                ?: throw IllegalStateException("تعذّرت قراءة بيان المسودة بعد تثبيته.")
            check(committed == pointer && parseStoredDraft(context, committed) == draft) {
                "لم تتطابق مراجعة بيان مسودة الكتابة مع المقاطع المحفوظة."
            }
        } catch (error: Exception) {
            val activePointer = runCatching {
                NativeEncryptedFileStore.readText(context, NAMESPACE)
            }.getOrNull()
            if (activePointer == pointer) {
                // The pointer may have reached disk before a later verification
                // failed. Restore the exact previous pointer before deleting its data.
                val rolledBack = runCatching {
                    if (previousSnapshot == null) {
                        NativeEncryptedFileStore.remove(context, NAMESPACE)
                    } else {
                        NativeEncryptedFileStore.writeText(context, NAMESPACE, previousSnapshot)
                        check(NativeEncryptedFileStore.readText(context, NAMESPACE) == previousSnapshot)
                    }
                }.isSuccess
                if (rolledBack) runCatching { NativeEncryptedChunkStore.remove(context, storageId) }
            } else {
                runCatching { NativeEncryptedChunkStore.remove(context, storageId) }
            }
            throw error
        }

        // Retain exactly the new generation and the document referenced by
        // the encrypted envelope's rolling backup. Older orphaned chunks are
        // deleted only after the new pointer and its content have been verified.
        if (staleBackupId != null &&
            staleBackupId != previousCurrentId &&
            staleBackupId != storageId
        ) {
            runCatching { NativeEncryptedChunkStore.remove(context, staleBackupId) }
        }
    }

    private fun chunkStorageId(snapshot: String): String? = runCatching {
        val document = JSONObject(snapshot)
        if (document.optString("format") != CHUNKED_FORMAT) return@runCatching null
        document.getJSONObject("storage").getString("id")
            .takeIf { it.matches(Regex("writing-[a-f0-9]{32}")) }
    }.getOrNull()

    private fun sha256Text(text: String): String {
        val bytes = text.toByteArray(StandardCharsets.UTF_8)
        return try {
            MessageDigest.getInstance("SHA-256").digest(bytes)
                .joinToString("") { "%02x".format(it.toInt() and 0xff) }
        } finally {
            bytes.fill(0)
        }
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
