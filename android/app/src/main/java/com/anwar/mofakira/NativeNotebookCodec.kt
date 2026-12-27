package com.anwar.mofakira

import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.util.Locale

/**
 * Pure Kotlin/JSON codec for the native notebook domain.
 *
 * The codec does not know about Android Context, Views, preferences or keys.
 * Encryption remains the responsibility of the encrypted repository boundary;
 * this class validates and translates the plaintext payload on either side of
 * that boundary while preserving the established JSON wire format.
 *
 * HTML-to-text conversion is injected because the Android UI uses the platform
 * HTML parser for legacy content. All other transformations remain JVM-testable.
 */
internal class NativeNotebookCodec(
    private val htmlToPlainText: (String) -> String,
    private val clockNowMs: () -> Long = { System.currentTimeMillis() }
) {
    fun decodeNotes(plain: ByteArray): List<NativeNotebookNote> {
        require(plain.size <= NativeNotebookLimits.MAX_PLAINTEXT_BYTES) {
            "حجم دفتر الكتابة يتجاوز الحد الآمن."
        }
        val root = JSONObject(String(plain, StandardCharsets.UTF_8))
        require(root.optInt("formatVersion", -1) == FORMAT_VERSION) {
            "صيغة دفتر الكتابة غير مدعومة."
        }
        val array = root.optJSONArray("notes")
            ?: throw IllegalStateException("قائمة الأعمال غير موجودة.")
        require(array.length() <= NativeNotebookLimits.MAX_NOTES) {
            "عدد الأعمال يتجاوز الحد الآمن."
        }

        val parsed = ArrayList<NativeNotebookNote>(array.length())
        val ids = HashSet<NoteId>()
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index)
                ?: throw IllegalStateException("يوجد سجل عمل غير صالح.")
            val id = NoteId.parse(item.optString("id"))
            val title = item.optString("title", "")
            val type = item.optString("type", "text")
            val body = item.optString("text", "")
            val timestamp = item.optLong("ts", 0L)
            val font = nativeFontFromLocalStorage(item.optString("font", "serif"))
            val sizeSp = item.optInt("size", 20).coerceIn(16, 28)
            val textColor = item.optInt("textColor", DEFAULT_TEXT_COLOR)
            val paper = nativePaperFromExternal(item.optString("paper", "plain"))

            require(ids.add(id)) { "معرّف عمل مكرر أو غير صالح." }
            require(title.length <= NativeNotebookLimits.MAX_TITLE_LENGTH) {
                "عنوان عمل يتجاوز الحد."
            }
            require(body.isNotBlank() && body.length <= NativeNotebookLimits.MAX_CONTENT_LENGTH) {
                "محتوى عمل غير صالح أو يتجاوز الحد."
            }
            require(type in ALLOWED_TYPES) { "نوع عمل غير معروف." }
            require(timestamp > 0L) { "تاريخ عمل غير صالح." }

            parsed += NativeNotebookNote(
                id = id,
                title = title,
                type = type,
                text = body,
                pinned = item.optBoolean("pin", false),
                updatedAt = timestamp,
                font = font,
                sizeSp = sizeSp,
                textColor = textColor,
                paper = paper,
                history = decodeHistory(item.optJSONArray("history")),
                richHtml = normalizeRichHtml(item.optString("html", "")),
                tags = decodeTags(item.optJSONArray("tags")),
                links = decodeLinks(item.optJSONArray("links"))
            )
        }

        val validIds = parsed.mapTo(HashSet()) { it.id }
        return parsed.map { note ->
            note.copy(links = note.links.filter { it != note.id && it in validIds })
        }
    }

    /** Encodes the established local v1 JSON shape; encryption is applied elsewhere. */
    fun encodeNotes(notes: List<NativeNotebookNote>): ByteArray {
        val array = JSONArray()
        notes.take(NativeNotebookLimits.MAX_NOTES).forEach { note ->
            array.put(
                JSONObject()
                    .put("id", note.id.value)
                    .put("title", note.title.take(NativeNotebookLimits.MAX_TITLE_LENGTH))
                    .put("type", note.type)
                    .put("text", note.text)
                    .put("pin", note.pinned)
                    .put("ts", note.updatedAt)
                    .put("font", note.font)
                    .put("size", note.sizeSp)
                    .put("textColor", note.textColor)
                    .put("paper", note.paper)
                    .put("html", note.richHtml.ifBlank { plainTextToHtml(note.text) })
                    .put("tags", JSONArray(note.tags))
                    .put("links", JSONArray(note.links.map { it.value }))
                    .put("history", encodeHistory(note.history))
            )
        }
        return JSONObject()
            .put("formatVersion", FORMAT_VERSION)
            .put("notes", array)
            .toString()
            .toByteArray(StandardCharsets.UTF_8)
    }

    /**
     * Decodes a user-supplied portable snapshot. Duplicate or invalid external
     * IDs receive fresh IDs, matching the existing import policy.
     */
    fun decodePortableNotes(plaintext: String): List<NativeNotebookNote> {
        require(plaintext.toByteArray(StandardCharsets.UTF_8).size <= MAX_PORTABLE_PLAINTEXT_BYTES) {
            "حجم بيانات النسخة الاحتياطية يتجاوز الحد الآمن."
        }
        val root = JSONObject(plaintext)
        val array = root.optJSONArray("notes")
            ?: throw IllegalStateException("قائمة الأعمال غير موجودة في النسخة.")
        require(array.length() <= NativeNotebookLimits.MAX_NOTES) {
            "عدد الأعمال في النسخة يتجاوز الحد الأقصى وهو 2500."
        }

        val parsed = ArrayList<NativeNotebookNote>(array.length())
        val ids = HashSet<NoteId>()
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index)
                ?: throw IllegalStateException("يوجد عمل غير صالح في النسخة.")
            val idFromFile = item.optString("id").trim().take(NoteId.MAX_LENGTH)
            val parsedId = runCatching { NoteId.parse(idFromFile) }.getOrNull()
            val id = if (parsedId == null || !ids.add(parsedId)) {
                NoteId.generate().also { ids.add(it) }
            } else {
                parsedId
            }
            val body = noteTextFromJson(item)
            require(body.isNotBlank() && body.length <= NativeNotebookLimits.MAX_CONTENT_LENGTH) {
                "يوجد عمل فارغ أو يتجاوز حد 450 ألف حرف؛ لم نستورد أي عمل."
            }
            val stamp = item.optLong("ts", clockNowMs()).takeIf { it > 0L } ?: clockNowMs()
            parsed += NativeNotebookNote(
                id = id,
                title = item.optString("title", "").take(NativeNotebookLimits.MAX_TITLE_LENGTH),
                type = item.optString("type", "text").takeIf { it in ALLOWED_TYPES } ?: "text",
                text = body,
                pinned = item.optBoolean("pin", false),
                updatedAt = stamp,
                font = nativeFontFromExternal(item.optString("font", "Amiri")),
                sizeSp = item.optInt("size", 20).coerceIn(16, 28),
                textColor = item.optInt("textColor", DEFAULT_TEXT_COLOR),
                paper = nativePaperFromExternal(item.optString("paper", "plain")),
                history = decodeHistory(item.optJSONArray("history")),
                richHtml = normalizeRichHtml(item.optString("html", "")),
                tags = decodeTags(item.optJSONArray("tags")),
                links = decodeLinks(item.optJSONArray("links"))
            )
        }
        val validIds = parsed.mapTo(HashSet()) { it.id }
        return parsed.map { note ->
            note.copy(links = note.links.filter { it != note.id && it in validIds })
        }
    }

    /** Preserves the established portable snapshot fields and field names. */
    fun encodePortableSnapshot(notes: List<NativeNotebookNote>): String {
        val array = JSONArray()
        notes.forEach { note ->
            array.put(
                JSONObject()
                    .put("id", note.id.value)
                    .put("title", note.title)
                    .put("type", note.type)
                    .put("text", note.text)
                    .put("pin", note.pinned)
                    .put("ts", note.updatedAt)
                    .put("font", if (note.font == "sans-serif") "Cairo" else "Amiri")
                    .put("size", note.sizeSp)
                    .put("textColor", note.textColor)
                    .put("paper", externalPwaPaper(note.paper))
                    .put("html", note.richHtml.ifBlank { plainTextToHtml(note.text) })
                    .put("tags", JSONArray(note.tags))
                    .put("links", JSONArray(note.links.map { it.value }))
                    .put("history", encodePortableHistory(note.history))
            )
        }
        return JSONObject()
            .put("snapshotFormat", PORTABLE_FORMAT)
            .put("snapshotVersion", PORTABLE_VERSION)
            .put("createdAt", clockNowMs())
            .put("notes", array)
            .toString()
    }

    fun encodePortableHistory(history: List<NativeNotebookHistoryVersion>): JSONArray {
        val array = JSONArray()
        history.takeLast(NativeNotebookLimits.MAX_HISTORY).forEach { version ->
            array.put(
                JSONObject()
                    .put("title", version.title)
                    .put("type", version.type)
                    .put("text", version.text)
                    .put("ts", version.updatedAt)
                    .put("font", if (version.font == "sans-serif") "Cairo" else "Amiri")
                    .put("size", version.sizeSp)
                    .put("textColor", version.textColor)
                    .put("paper", externalPwaPaper(version.paper))
                    .put("pin", version.pinned)
                    .put("html", version.richHtml.ifBlank { plainTextToHtml(version.text) })
                    .put("tags", JSONArray(version.tags))
                    .put("links", JSONArray(version.links.map { it.value }))
            )
        }
        return array
    }

    fun normalizeRichHtml(value: String): String {
        if (value.isBlank()) return ""
        return value.take(NativeNotebookLimits.MAX_RICH_HTML_LENGTH)
            .replace(BLOCKED_ELEMENTS_WITH_CONTENT, "")
            .replace(BLOCKED_SELF_CLOSING_ELEMENTS, "")
            .replace(INLINE_EVENT_HANDLER, "")
            .replace(JAVASCRIPT_SCHEME, "")
            .take(NativeNotebookLimits.MAX_RICH_HTML_LENGTH)
    }

    fun plainTextToHtml(value: String): String {
        val escaped = value.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
        return escaped.split("\n").joinToString("") { line ->
            if (line.isEmpty()) "<div><br></div>" else "<div>$line</div>"
        }
    }

    private fun decodeTags(array: JSONArray?): List<String> {
        if (array == null) return emptyList()
        require(array.length() <= NativeNotebookLimits.MAX_TAGS) { "عدد وسوم العمل يتجاوز الحد الآمن." }
        val unique = LinkedHashMap<String, String>()
        for (index in 0 until array.length()) {
            val value = array.opt(index) as? String
                ?: throw IllegalStateException("وسم عمل غير صالح.")
            val tag = value.trim()
            require(tag.isNotBlank() && tag.length <= NativeNotebookLimits.MAX_TAG_LENGTH) {
                "وسم عمل فارغ أو يتجاوز الحد الآمن."
            }
            val normalized = NativeKnowledgeSearch.normalize(tag)
            require(normalized.isNotBlank()) { "وسم عمل غير صالح." }
            unique.putIfAbsent(normalized, tag)
        }
        return unique.values.toList()
    }

    private fun decodeLinks(array: JSONArray?): List<NoteId> {
        if (array == null) return emptyList()
        require(array.length() <= NativeNotebookLimits.MAX_NOTES) {
            "عدد روابط الأعمال يتجاوز الحد الآمن."
        }
        val unique = LinkedHashSet<NoteId>()
        for (index in 0 until array.length()) {
            val rawId = array.opt(index) as? String
                ?: throw IllegalStateException("معرّف رابط عمل غير صالح.")
            unique.add(NoteId.parse(rawId))
        }
        return unique.toList()
    }

    private fun decodeHistory(array: JSONArray?): List<NativeNotebookHistoryVersion> {
        if (array == null) return emptyList()
        val parsed = ArrayList<NativeNotebookHistoryVersion>()
        val start = (array.length() - NativeNotebookLimits.MAX_HISTORY).coerceAtLeast(0)
        for (index in start until array.length()) {
            val item = array.optJSONObject(index) ?: continue
            runCatching {
                val textValue = noteTextFromJson(item)
                require(
                    textValue.isNotBlank() &&
                        textValue.length <= NativeNotebookLimits.MAX_CONTENT_LENGTH
                )
                val stamp = item.optLong("ts", clockNowMs()).takeIf { it > 0L } ?: clockNowMs()
                parsed += NativeNotebookHistoryVersion(
                    title = item.optString("title", "").take(NativeNotebookLimits.MAX_TITLE_LENGTH),
                    type = item.optString("type", "text").takeIf { it in ALLOWED_TYPES } ?: "text",
                    text = textValue,
                    updatedAt = stamp,
                    font = nativeFontFromExternal(item.optString("font", "serif")),
                    sizeSp = item.optInt("size", 20).coerceIn(16, 28),
                    textColor = item.optInt("textColor", DEFAULT_TEXT_COLOR),
                    paper = nativePaperFromExternal(item.optString("paper", "plain")),
                    pinned = item.optBoolean("pin", false),
                    richHtml = normalizeRichHtml(item.optString("html", "")),
                    tags = decodeTags(item.optJSONArray("tags")),
                    links = decodeLinks(item.optJSONArray("links"))
                )
            }
        }
        return parsed.takeLast(NativeNotebookLimits.MAX_HISTORY)
    }

    private fun encodeHistory(history: List<NativeNotebookHistoryVersion>): JSONArray {
        val array = JSONArray()
        history.takeLast(NativeNotebookLimits.MAX_HISTORY).forEach { version ->
            array.put(
                JSONObject()
                    .put("title", version.title.take(NativeNotebookLimits.MAX_TITLE_LENGTH))
                    .put("type", version.type)
                    .put("text", version.text)
                    .put("ts", version.updatedAt)
                    .put("font", version.font)
                    .put("size", version.sizeSp)
                    .put("textColor", version.textColor)
                    .put("paper", version.paper)
                    .put("pin", version.pinned)
                    .put("html", version.richHtml.ifBlank { plainTextToHtml(version.text) })
                    .put("tags", JSONArray(version.tags))
                    .put("links", JSONArray(version.links.map { it.value }))
            )
        }
        return array
    }

    private fun nativeFontFromLocalStorage(value: String): String = when (value) {
        "Amiri" -> "serif"
        "Cairo" -> "sans-serif"
        else -> value.takeIf { it == "serif" || it == "sans-serif" } ?: "serif"
    }

    private fun noteTextFromJson(item: JSONObject): String {
        val raw = if (item.has("text") && !item.isNull("text")) {
            item.optString("text", "")
        } else {
            htmlToPlainText(item.optString("html", ""))
        }
        return raw.replace("\u0000", "").replace("\r\n", "\n").trimEnd()
    }

    fun nativeFontFromExternal(value: String): String = when (value.trim().lowercase(Locale.ROOT)) {
        "cairo", "sans-serif", "ibm plex sans arabic", "tajawal", "noto sans arabic" -> "sans-serif"
        else -> "serif"
    }

    fun nativePaperFromExternal(value: String): String = when (value) {
        "framed" -> "framed"
        "poetry" -> "poetry"
        "ruled" -> "ruled"
        "cream" -> "cream"
        "parchment" -> "parchment"
        "mint" -> "mint"
        "blue" -> "blue"
        "rose" -> "rose"
        else -> "plain"
    }

    private fun externalPwaPaper(value: String): String = when (value) {
        "cream" -> "framed"
        "parchment" -> "poetry"
        "framed" -> "framed"
        "poetry" -> "poetry"
        "ruled" -> "ruled"
        "mint", "blue", "rose" -> "ruled"
        else -> "plain"
    }

    companion object {
        const val FORMAT_VERSION = 1
        const val PORTABLE_FORMAT = "anwar-vault"
        const val PORTABLE_VERSION = 1
        const val MAX_PORTABLE_PLAINTEXT_BYTES = 8 * 1024 * 1024
        const val DEFAULT_TEXT_COLOR = -14_471_110 // 0xFF23303A

        private const val MAX_HISTORY = NativeNotebookLimits.MAX_HISTORY
        private val ALLOWED_TYPES = setOf("poem", "text", "idea")
        private val BLOCKED_ELEMENTS_WITH_CONTENT = Regex(
            """(?is)<(script|style|iframe|object|embed)\b[^>]*>.*?</\1\s*>"""
        )
        private val BLOCKED_SELF_CLOSING_ELEMENTS = Regex(
            """(?is)<(script|style|iframe|object|embed)\b[^>]*/\s*>"""
        )
        private val INLINE_EVENT_HANDLER = Regex(
            """(?i)\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')"""
        )
        private val JAVASCRIPT_SCHEME = Regex("""(?i)javascript\s*:""")
    }
}
