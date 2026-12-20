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
    private const val VERSION = 2
    private const val MAX_WORKS = 160
    internal const val MAX_LIBRARY_BYTES = 2 * 1024 * 1024
    private val LEGACY_CARD_ID = UUID.nameUUIDFromBytes("anwar-native-legacy-writing-draft".toByteArray(Charsets.UTF_8)).toString()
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
        // The backup runs asynchronously in AnouarX. A missing companion or
        // a failed backup must never turn a verified local save into a failure.
        runCatching { AnouarXRecoveryClient.scheduleBackup(context) }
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

    @Synchronized
    internal fun getWorkSnapshot(context: Context, id: String): String? {
        requireValidId(id)
        return readEntries(context)[id]
    }

    @Synchronized
    internal fun readPrivateVaultEnvelope(context: Context): JSONObject? =
        readPrivateVaultEnvelopeFromSnapshot(
            readStoredSnapshot(context)
        )

    @Synchronized
    internal fun initializePrivateVault(context: Context, envelope: JSONObject) {
        require(readPrivateVaultEnvelope(context) == null) {
            "الخزنة مهيأة بالفعل؛ لم نستبدل بياناتها."
        }
        persistLibrary(context, readEntries(context), envelope)
    }

    /** Atomically replace an authenticated private-vault envelope without touching writing cards. */
    @Synchronized
    internal fun replacePrivateVaultEnvelope(
        context: Context,
        expectedVault: JSONObject,
        replacementVault: JSONObject
    ) {
        require(readPrivateVaultEnvelope(context)?.toString() == expectedVault.toString()) {
            "تغيّرت الخزنة قبل ترقية التشفير؛ لم نكتب فوق أي بيانات."
        }
        persistLibrary(context, readEntries(context), replacementVault)
        check(readPrivateVaultEnvelope(context)?.toString() == replacementVault.toString()) {
            "تعذّر التحقق من ترقية الخزنة؛ احتفظنا بالسجل السابق."
        }
    }

    /** Move source and replace vault in one authenticated encrypted collection write. */
    @Synchronized
    internal fun moveWorkToPrivateVault(
        context: Context,
        id: String,
        expectedSnapshot: String,
        expectedVault: JSONObject,
        replacementVault: JSONObject
    ) {
        requireValidId(id)
        val oldEntries = readEntries(context)
        require(oldEntries[id] == expectedSnapshot) {
            "تغيّر العمل قبل نقله؛ لم نخفِ أي نسخة ولم نحذفها."
        }
        require(readPrivateVaultEnvelope(context)?.toString() == expectedVault.toString()) {
            "تغيّرت الخزنة أثناء النقل؛ لم نغيّر العمل الأصلي."
        }
        val nextEntries = LinkedHashMap(oldEntries)
        nextEntries.remove(id)
        persistLibrary(context, nextEntries, replacementVault)
        check(readEntries(context)[id] == null) {
            "تعذّر التحقق من إزالة بطاقة العمل من القائمة العامة."
        }
        check(readPrivateVaultEnvelope(context)?.toString() == replacementVault.toString()) {
            "تعذّر التحقق من نسخة العمل داخل الخزنة؛ أوقفنا النقل."
        }
    }

    /** Restore the exact source snapshot and remove it from the vault atomically. */
    @Synchronized
    internal fun restoreWorkFromPrivateVault(
        context: Context,
        id: String,
        snapshot: String,
        expectedVault: JSONObject,
        replacementVault: JSONObject
    ) {
        requireValidId(id)
        NativeWritingStore.parseSnapshot(snapshot)
        val oldEntries = readEntries(context)
        require(id !in oldEntries) {
            "يوجد عمل بالمعرّف نفسه في المفكرة؛ لم نستبدل أي عمل."
        }
        require(readPrivateVaultEnvelope(context)?.toString() == expectedVault.toString()) {
            "تغيّرت الخزنة أثناء الاستعادة؛ لم نعدّل بياناتها."
        }
        val nextEntries = LinkedHashMap(oldEntries)
        nextEntries[id] = snapshot
        persistLibrary(context, nextEntries, replacementVault)
        check(readEntries(context)[id] == snapshot) {
            "لم تتطابق مراجعة العمل المستعاد."
        }
        check(readPrivateVaultEnvelope(context)?.toString() == replacementVault.toString()) {
            "لم تتطابق مراجعة الخزنة بعد الاستعادة."
        }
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

    private fun validateStoredSnapshot(snapshot: String) {
        val root = JSONObject(snapshot)
        if (root.optString("format") == FORMAT) parseLibrarySnapshot(snapshot)
        else NativeWritingStore.parseSnapshot(snapshot)
    }

    private fun readStoredSnapshot(context: Context): String? {
        NativeSecurityLedger.assertHealthy(context)
        return try {
            NativeWritingEncryptedStore.read(
                context,
                NativeWritingStore.NAMESPACE,
                ::validateStoredSnapshot
            )
        } catch (error: Exception) {
            if (!NativeWritingEncryptedStore.isAuthenticationExpired(error)) {
                NativeSecurityLedger.recordIncident(
                    context,
                    com.anwar.anwarx.AnwarShadowLedger.Event.DOCUMENT_INTEGRITY_FAILURE,
                    com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_WRITING,
                    com.anwar.anwarx.AnwarShadowLedger.Outcome.INTEGRITY_FAILED
                )
            }
            throw error
        }
    }

    private fun writeStoredSnapshot(context: Context, snapshot: String) {
        NativeSecurityLedger.assertHealthy(context)
        try {
            NativeWritingEncryptedStore.write(
                context,
                NativeWritingStore.NAMESPACE,
                snapshot,
                ::validateStoredSnapshot
            )
        } catch (error: Exception) {
            if (!NativeWritingEncryptedStore.isAuthenticationExpired(error)) {
                NativeSecurityLedger.recordIncident(
                    context,
                    com.anwar.anwarx.AnwarShadowLedger.Event.VAULT_SAVE_BLOCKED,
                    com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_WRITING,
                    com.anwar.anwarx.AnwarShadowLedger.Outcome.BLOCKED
                )
            }
            throw error
        }
    }

    private fun readEntries(context: Context): LinkedHashMap<String, String> {
        val stored = readStoredSnapshot(context)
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
        val storedVersion = root.optInt("version", -1)
        require(root.optString("format") == FORMAT && storedVersion in 1..VERSION) {
            "صيغة سجل أعمال الكتابة غير مدعومة؛ احتفظنا بالبيانات كما هي."
        }
        if (storedVersion == VERSION && root.has("privateVault")) {
            val vault = root.optJSONObject("privateVault")
                ?: throw IllegalArgumentException("بيانات الخزنة الخاصة غير مكتملة.")
            require(
                vault.optString("format") == "anwar-private-writing-vault" &&
                    vault.optInt("version", -1) == 1
            ) { "صيغة الخزنة الخاصة غير مدعومة؛ احتفظنا بالبيانات كما هي." }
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
        persistLibrary(context, entries, readPrivateVaultEnvelope(context))
    }

    private fun persistLibrary(
        context: Context,
        entries: Map<String, String>,
        privateVault: JSONObject?
    ) {
        require(entries.size <= MAX_WORKS && entries.keys.all(ID_PATTERN::matches)) {
            "لا يمكن حفظ سجل الأعمال بهذه المعرفات أو بهذا العدد."
        }
        val root = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("works", JSONArray().apply {
                entries.forEach { (id, draft) ->
                    NativeWritingStore.parseSnapshot(draft)
                    put(JSONObject().put("id", id).put("draft", JSONObject(draft)))
                }
            })
        if (privateVault != null) {
            require(
                privateVault.optString("format") == "anwar-private-writing-vault" &&
                    privateVault.optInt("version", -1) == 1
            ) { "صيغة الخزنة الخاصة غير صالحة؛ لم نكتب فوق السجل." }
            root.put("privateVault", JSONObject(privateVault.toString()))
        }
        val encoded = root.toString()
        require(encoded.toByteArray(Charsets.UTF_8).size <= MAX_LIBRARY_BYTES) {
            "بلغ سجل الأعمال والخزنة الحد الآمن للتخزين؛ احتفظنا بالنسخة السابقة."
        }
        writeStoredSnapshot(context, encoded)
        val readBack = readStoredSnapshot(context)
            ?: throw IllegalStateException("لم نعثر على سجل الأعمال بعد الحفظ.")
        check(parseLibrarySnapshot(readBack) == entries) {
            "لم تتطابق مراجعة سجل الأعمال؛ بقيت النسخة السابقة محفوظة."
        }
        check(readPrivateVaultEnvelopeFromSnapshot(readBack)?.toString() == privateVault?.toString()) {
            "لم تتطابق مراجعة الخزنة؛ بقيت النسخة السابقة محفوظة."
        }
        NativeSecurityLedger.recordVerifiedSave(
            context,
            com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_WRITING
        )
    }

    private fun readPrivateVaultEnvelopeFromSnapshot(snapshot: String?): JSONObject? {
        if (snapshot.isNullOrBlank()) return null
        val root = JSONObject(snapshot)
        if (root.optString("format") != FORMAT) return null
        val storedVersion = root.optInt("version", -1)
        require(storedVersion in 1..VERSION) {
            "صيغة سجل أعمال الكتابة غير مدعومة؛ احتفظنا بالبيانات كما هي."
        }
        if (storedVersion < VERSION) return null
        return root.optJSONObject("privateVault")?.let { JSONObject(it.toString()) }
    }

    /**
     * Produces a portable recovery payload containing writing cards only.
     * The separately protected private vault is intentionally not copied.
     */
    @Synchronized
    internal fun createRecoverySnapshot(context: Context): String? {
        // Backup generation is strictly read-only. Do not call readEntries()
        // here: that method may migrate a legacy single draft and write to the
        // Memo namespace, which could race with a save or a tamper-evidence check.
        val stored = readStoredSnapshot(context) ?: return null
        val entries = entriesFromSnapshot(stored)
        val works = JSONArray()
        var latestWorkUpdate = 1L
        entries.forEach { (id, encoded) ->
            val draft = NativeWritingStore.parseSnapshot(encoded)
            if (draft.text.isNotBlank() || draft.tables.isNotEmpty()) {
                works.put(JSONObject().put("id", id).put("draft", JSONObject(encoded)))
                latestWorkUpdate = maxOf(latestWorkUpdate, draft.updatedAt)
            }
        }
        if (works.length() == 0) return null
        val snapshot = JSONObject()
            .put("format", "anwar-writing-recovery")
            .put("version", 1)
            .put("sourcePackage", context.packageName)
            // Stable across retries for unchanged work cards: this permits
            // AnouarX to deduplicate repeated startup and queued backup jobs.
            .put("createdAt", latestWorkUpdate)
            .put("privateVaultExcluded", true)
            .put("works", works)
            .toString()
        require(snapshot.toByteArray(Charsets.UTF_8).size <= MAX_LIBRARY_BYTES) {
            "تجاوزت نسخة النجاة الحد الآمن؛ بقيت الأعمال الأصلية كما هي."
        }
        runCatching {
            NativeSecurityLedger.record(
                context,
                com.anwar.anwarx.AnwarShadowLedger.Event.RECOVERY_EXPORT_VERIFIED,
                com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_WRITING,
                com.anwar.anwarx.AnwarShadowLedger.Outcome.VERIFIED
            )
        }
        return snapshot
    }

    /**
     * Restores by merging verified work cards. Existing work is never
     * overwritten or deleted; the local private vault remains untouched.
     */
    @Synchronized
    internal fun restoreRecoverySnapshot(context: Context, snapshot: String): Int {
        require(snapshot.toByteArray(Charsets.UTF_8).size <= MAX_LIBRARY_BYTES) {
            "تجاوزت نسخة النجاة الحد الآمن للقراءة."
        }
        val root = JSONObject(snapshot)
        require(root.optString("format") == "anwar-writing-recovery" &&
            root.optInt("version", -1) == 1) {
            "صيغة نسخة النجاة غير مدعومة؛ لم نغيّر سجل المفكرة."
        }
        require(root.optString("sourcePackage") == context.packageName) {
            "مصدر نسخة النجاة لا يطابق تطبيق Android الحالي؛ لم نكتب أي بيانات."
        }
        require(root.optBoolean("privateVaultExcluded", false) && !root.has("privateVault")) {
            "نسخة النجاة لا تستوفي فصل الخزنة الخاصة عن مكتبة AnouarX؛ لم نكتب أي بيانات."
        }
        val works = root.optJSONArray("works")
            ?: throw IllegalArgumentException("قائمة الأعمال في نسخة النجاة غير مكتملة.")
        require(works.length() <= MAX_WORKS) {
            "عدد الأعمال في نسخة النجاة يتجاوز الحد الآمن."
        }

        val incoming = linkedMapOf<String, String>()
        for (index in 0 until works.length()) {
            val item = works.optJSONObject(index)
                ?: throw IllegalArgumentException("توجد بطاقة غير صالحة في نسخة النجاة.")
            val id = item.optString("id")
            require(ID_PATTERN.matches(id) && id !in incoming) {
                "معرّف عمل غير صالح أو مكرر في نسخة النجاة."
            }
            val draft = item.optJSONObject("draft")
                ?: throw IllegalArgumentException("محتوى إحدى بطاقات الأعمال غير مكتمل.")
            val encoded = draft.toString()
            val parsed = NativeWritingStore.parseSnapshot(encoded)
            require(parsed.text.isNotBlank() || parsed.tables.isNotEmpty()) {
                "تحتوي نسخة النجاة على بطاقة فارغة غير قابلة للاستعادة."
            }
            incoming[id] = encoded
        }

        val existing = readEntries(context)
        val privateVault = readPrivateVaultEnvelope(context)
        val merged = LinkedHashMap(existing)
        var restored = 0
        incoming.forEach { (id, encoded) ->
            if (merged[id] == encoded || merged.values.any { it == encoded }) return@forEach
            var targetId = id
            if (targetId in merged) targetId = UUID.randomUUID().toString()
            merged[targetId] = encoded
            restored++
        }
        require(merged.size <= MAX_WORKS) {
            "لا تتسع المفكرة لكل الأعمال؛ لم نستبدل أي بطاقة موجودة."
        }
        if (restored > 0) {
            persistLibrary(context, merged, privateVault)
            check(readEntries(context) == merged) {
                "لم تتطابق مراجعة الأعمال المستعادة؛ احتفظنا بالنسخة السابقة."
            }
            runCatching {
                NativeSecurityLedger.record(
                    context,
                    com.anwar.anwarx.AnwarShadowLedger.Event.RECOVERY_RESTORE_VERIFIED,
                    com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_WRITING,
                    com.anwar.anwarx.AnwarShadowLedger.Outcome.RESTORED
                )
            }
        }
        return restored
    }

    private fun requireValidId(id: String) {
        require(ID_PATTERN.matches(id)) { "معرّف العمل غير صالح." }
    }
}
