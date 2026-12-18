package com.anwar.mofakira

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

internal data class NativeWritingCard(
    val id: String,
    val title: String,
    val preview: String,
    val updatedAt: Long,
    val kind: NativeWritingKind
)

/**
 * Stores independent writing documents inside the existing authenticated
 * writing namespace. The old single-draft format is migrated only after it
 * has been parsed successfully, and every collection write is read back.
 */
internal object NativeWritingLibraryStore {
    const val FORMAT = "anwar-native-writing-library"
    private const val VERSION = 1
    private const val MAX_WORKS = 160
    private const val MAX_LIBRARY_BYTES = 2 * 1024 * 1024
    private const val LEGACY_CARD_ID = "legacy-writing-draft"
    private val ID_PATTERN = Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")

    @Synchronized
    fun listWorks(context: Context): List<NativeWritingCard> =
        readEntries(context).mapNotNull { (id, snapshot) -> cardFrom(id, snapshot) }
            .sortedByDescending { it.updatedAt }

    @Synchronized
    fun loadWork(context: Context, id: String): NativeWritingDraft {
        requireValidId(id)
        val snapshot = readEntries(context)[id]
            ?: return NativeWritingDraft("عمل جديد", "", 0L)
        return NativeWritingStore.parseSnapshot(snapshot)
    }

    @Synchronized
    fun saveWork(
        context: Context,
        id: String,
        title: String,
        text: String,
        formats: List<NativeWritingFormatSpan> = emptyList(),
        fontSizeSp: Int = 22,
        fontFamily: String = "serif",
        paperStyle: String = "plain",
        workType: String = "auto",
        tables: List<NativeWritingTable> = emptyList()
    ): NativeWritingDraft {
        requireValidId(id)
        val safeTitle = title.trim().ifEmpty { "عمل جديد" }
        val draft = NativeWritingDraft(
            title = safeTitle,
            text = text,
            updatedAt = System.currentTimeMillis(),
            formats = formats.distinct(),
            fontSizeSp = fontSizeSp,
            fontFamily = fontFamily,
            paperStyle = paperStyle,
            workType = workType,
            tables = tables.toList()
        )
        val encodedDraft = NativeWritingStore.encodeDraftSnapshot(draft)
        val entries = readEntries(context)
        if (id !in entries && entries.size >= MAX_WORKS) {
            throw IllegalStateException("بلغت المفكرة حد الأعمال المستقلة وهو $MAX_WORKS عملاً.")
        }
        entries[id] = encodedDraft
        persistEntries(context, entries)
        val verified = NativeWritingStore.parseSnapshot(
            requireNotNull(readEntries(context)[id]) { "اختفى العمل بعد التحقق من حفظه." }
        )
        check(verified == NativeWritingStore.parseSnapshot(encodedDraft)) {
            "لم تتطابق مراجعة العمل بعد الحفظ؛ احتفظنا بالنسخة السابقة."
        }
        return verified
    }

    /** Restores one work only; other cards remain unchanged. */
    @Synchronized
    fun restoreWork(context: Context, id: String, original: NativeWritingDraft) {
        requireValidId(id)
        val entries = readEntries(context)
        if (original.updatedAt <= 0L) {
            require(original.text.isBlank() && original.tables.isEmpty()) {
                "لا يمكن إزالة جلسة تحتوي على عمل محفوظ."
            }
            entries.remove(id)
        } else {
            entries[id] = NativeWritingStore.encodeDraftSnapshot(original)
        }
        persistEntries(context, entries)
    }

    fun countSnapshot(snapshot: String?): Int {
        if (snapshot.isNullOrBlank()) return 0
        return entriesFromSnapshot(snapshot).count { (_, encoded) ->
            val draft = NativeWritingStore.parseSnapshot(encoded)
            draft.text.isNotBlank() || draft.tables.isNotEmpty()
        }
    }

    fun cardsFromSnapshot(snapshot: String?): List<NativeWritingCard> {
        if (snapshot.isNullOrBlank()) return emptyList()
        return entriesFromSnapshot(snapshot).mapNotNull { (id, encoded) -> cardFrom(id, encoded) }
            .sortedByDescending { it.updatedAt }
    }

    internal fun latestDraftFromSnapshot(snapshot: String): NativeWritingDraft {
        val latest = entriesFromSnapshot(snapshot).maxByOrNull { (_, encoded) ->
            NativeWritingStore.parseSnapshot(encoded).updatedAt
        }?.value
        return latest?.let(NativeWritingStore::parseSnapshot)
            ?: NativeWritingDraft("عمل جديد", "", 0L)
    }

    private fun cardFrom(id: String, encoded: String): NativeWritingCard? {
        val draft = NativeWritingStore.parseSnapshot(encoded)
        if (draft.text.isBlank() && draft.tables.isEmpty()) return null
        val preview = draft.text.replace(Regex("\\s+"), " ").trim().take(190)
            .ifBlank { "يتضمن هذا العمل جداول قابلة للتحرير." }
        return NativeWritingCard(
            id = id,
            title = draft.title.ifBlank { "عمل جديد" },
            preview = preview,
            updatedAt = draft.updatedAt,
            kind = NativeWritingClassifier.resolve(draft.text, draft.workType).kind
        )
    }

    private fun readEntries(context: Context): LinkedHashMap<String, String> {
        val stored = AnwarEncryptedStore.read(context, NativeWritingStore.NAMESPACE)
            ?: return linkedMapOf()
        val root = JSONObject(stored)
        if (root.optString("format") == FORMAT) return parseLibrarySnapshot(stored)

        // Legacy one-document save. Parse it before replacing its envelope.
        val oldDraft = NativeWritingStore.parseSnapshot(stored)
        val migrated = linkedMapOf<String, String>()
        if (oldDraft.text.isNotBlank() || oldDraft.tables.isNotEmpty()) {
            migrated[UUID.randomUUID().toString()] = stored
        }
        persistEntries(context, migrated)
        return migrated
    }

    private fun entriesFromSnapshot(snapshot: String): LinkedHashMap<String, String> {
        require(snapshot.toByteArray(Charsets.UTF_8).size <= MAX_LIBRARY_BYTES) {
            "تجاوزت نسخة الأعمال الحد الآمن للقراءة."
        }
        val root = JSONObject(snapshot)
        if (root.optString("format") == FORMAT) return parseLibrarySnapshot(snapshot)
        val draft = NativeWritingStore.parseSnapshot(snapshot)
        return if (draft.text.isNotBlank() || draft.tables.isNotEmpty()) {
            linkedMapOf(LEGACY_CARD_ID to snapshot)
        } else {
            linkedMapOf()
        }
    }

    private fun parseLibrarySnapshot(snapshot: String): LinkedHashMap<String, String> {
        require(snapshot.toByteArray(Charsets.UTF_8).size <= MAX_LIBRARY_BYTES) {
            "تجاوز سجل الأعمال الحد الآمن للقراءة؛ لم نغيّر البيانات."
        }
        val root = JSONObject(snapshot)
        require(root.optString("format") == FORMAT && root.optInt("version", -1) == VERSION) {
            "صيغة سجل أعمال الكتابة غير مدعومة؛ احتفظنا بالبيانات كما هي."
        }
        val array = root.optJSONArray("works")
            ?: throw IllegalArgumentException("قائمة الأعمال المحفوظة غير مكتملة.")
        require(array.length() <= MAX_WORKS) {
            "عدد الأعمال في السجل يتجاوز الحد الآمن؛ لم نغيّر البيانات."
        }
        val entries = linkedMapOf<String, String>()
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index)
                ?: throw IllegalArgumentException("توجد بطاقة عمل غير مكتملة في السجل.")
            val id = item.optString("id")
            require(ID_PATTERN.matches(id) && id !in entries) {
                "معرّف إحدى بطاقات الأعمال غير صالح أو مكرر."
            }
            val draftObject = item.optJSONObject("draft")
                ?: throw IllegalArgumentException("محتوى إحدى بطاقات الأعمال غير مكتمل.")
            val encodedDraft = draftObject.toString()
            NativeWritingStore.parseSnapshot(encodedDraft)
            entries[id] = encodedDraft
        }
        return entries
    }

    private fun persistEntries(context: Context, entries: Map<String, String>) {
        require(entries.size <= MAX_WORKS && entries.keys.all(ID_PATTERN::matches)) {
            "لا يمكن حفظ سجل الأعمال بهذه المعرفات أو بهذا العدد."
        }
        val encoded = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("works", JSONArray().apply {
                entries.forEach { (id, draft) ->
                    // Validate every embedded draft before constructing the collection.
                    NativeWritingStore.parseSnapshot(draft)
                    put(JSONObject().put("id", id).put("draft", JSONObject(draft)))
                }
            })
            .toString()
        require(encoded.toByteArray(Charsets.UTF_8).size <= MAX_LIBRARY_BYTES) {
            "بلغ سجل الأعمال الحد الآمن للتخزين. احتفظ بنسخة احتياطية قبل إضافة المزيد."
        }
        AnwarEncryptedStore.write(context, NativeWritingStore.NAMESPACE, encoded)
        val readBack = AnwarEncryptedStore.read(context, NativeWritingStore.NAMESPACE)
            ?: throw IllegalStateException("لم نعثر على سجل الأعمال بعد الحفظ.")
        check(parseLibrarySnapshot(readBack) == entries) {
            "لم تتطابق مراجعة سجل الأعمال؛ بقيت النسخة السابقة محفوظة."
        }
    }

    private fun requireValidId(id: String) {
        require(ID_PATTERN.matches(id)) { "معرّف العمل غير صالح." }
    }
}
