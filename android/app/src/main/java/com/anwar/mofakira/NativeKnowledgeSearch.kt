package com.anwar.mofakira

import java.util.Locale

/**
 * Pure, device-local search and tag parsing for the encrypted native notebook.
 * It never writes the index or note text to a separate unencrypted store.
 */
internal object NativeKnowledgeSearch {
    private val marksAndTatweel = Regex("[\\u064B-\\u065F\\u0670\\u0640]")
    private val whitespace = Regex("\\s+")

    fun normalize(value: String): String = value
        .lowercase(Locale.ROOT)
        .replace(marksAndTatweel, "")
        .replace(Regex("[أإآٱ]"), "ا")
        .replace('ى', 'ي')
        .replace('ؤ', 'و')
        .replace('ئ', 'ي')
        .trim()

    private fun tokens(value: String): List<String> = normalize(value)
        .split(Regex("[^\\p{L}\\p{N}]+"))
        .filter(String::isNotBlank)
        .map { token ->
            // Treat the Arabic definite article consistently on query and content.
            if (token.startsWith("ال") && token.length > 3) token.removePrefix("ال") else token
        }

    fun matches(
        query: String,
        title: String,
        body: String,
        tags: List<String> = emptyList(),
        linkedTitles: List<String> = emptyList()
    ): Boolean {
        val terms = tokens(query)
        if (terms.isEmpty()) return true
        val haystack = tokens(
            listOf(title, body, tags.joinToString(" "), linkedTitles.joinToString(" "))
                .joinToString(" ")
        )
        return terms.all { term ->
            haystack.any { token -> token == term || token.contains(term) }
        }
    }

    /**
     * Suggests related notes by shared normalized tags. Suggestions are only
     * preselected in the user's review dialog; nothing is linked without consent.
     */
    fun suggestedRelatedIds(
        sourceId: String,
        sourceTags: List<String>,
        candidates: List<Pair<String, List<String>>>
    ): Set<String> {
        val source = sourceTags.map(::normalize).filter(String::isNotBlank).toSet()
        if (source.isEmpty()) return emptySet()
        return candidates.asSequence()
            .filter { (id, _) -> id != sourceId }
            .filter { (_, tags) -> tags.any { normalize(it) in source } }
            .map { it.first }
            .toSet()
    }

    /**
     * Accepts comma, Arabic comma, semicolon, or newline separated labels.
     * The caller stores only the resulting labels inside the encrypted notebook.
     */
    fun parseTags(raw: String): List<String> {
        val unique = LinkedHashMap<String, String>()
        raw.split(Regex("[,،;；\\n]"))
            .map { it.trim().removePrefix("#").trim() }
            .filter(String::isNotBlank)
            .forEach { tag ->
                require(tag.length <= 48) { "يجب ألا يتجاوز الوسم 48 محرفاً." }
                val key = normalize(tag)
                if (key.isNotBlank()) unique.putIfAbsent(key, tag)
            }
        require(unique.size <= 12) { "يمكن إضافة 12 وسماً كحد أقصى لكل عمل." }
        return unique.values.toList()
    }
}
