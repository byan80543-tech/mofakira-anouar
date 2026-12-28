package com.anwar.mofakira

import java.util.UUID

/**
 * Opaque identifier for one native notebook document.
 *
 * String conversion is deliberately restricted to persistence and API
 * boundaries; in-memory note relations use NoteId so arbitrary text cannot
 * accidentally be passed where a document identifier is required.
 */
@JvmInline
internal value class NoteId private constructor(val value: String) {
    companion object {
        const val MAX_LENGTH = 80

        fun parse(raw: String): NoteId {
            val normalized = raw.trim()
            require(normalized.isNotEmpty() && normalized.length <= MAX_LENGTH) {
                "معرّف العمل غير صالح."
            }
            return NoteId(normalized)
        }

        fun generate(): NoteId = NoteId(UUID.randomUUID().toString())
    }
}

/**
 * Immutable snapshot of one historical notebook revision.
 * It contains only domain values; Android Views and persistence formats stay
 * outside the domain model.
 */
internal data class NativeNotebookHistoryVersion(
    val title: String,
    val type: String,
    val text: String,
    val updatedAt: Long,
    val font: String,
    val sizeSp: Int,
    val textColor: Int,
    val paper: String,
    val pinned: Boolean,
    val richHtml: String = "",
    val tags: List<String> = emptyList(),
    val links: List<NoteId> = emptyList()
)

/**
 * Immutable in-memory representation of a private notebook document.
 *
 * IDs and relations use NoteId; conversion to their legacy JSON string shape is
 * performed only by the encrypted storage codec at the persistence boundary.
 */
internal data class NativeNotebookNote(
    val id: NoteId,
    val title: String,
    val type: String,
    val text: String,
    val pinned: Boolean,
    val updatedAt: Long,
    val font: String,
    val sizeSp: Int,
    val textColor: Int,
    val paper: String,
    val history: List<NativeNotebookHistoryVersion> = emptyList(),
    val richHtml: String = "",
    val tags: List<String> = emptyList(),
    val links: List<NoteId> = emptyList()
)

/** Fully validated replacement/merge input; it is not a persisted record. */
internal data class VerifiedNativeArchive(
    val notes: List<NativeNotebookNote>,
    val notebookSnapshot: String,
    val writingDraftSnapshot: String?,
    val totalWorkCount: Int
)

/**
 * Shared validation limits for the native notebook domain and its codec.
 * Keeping one source prevents UI, archive and storage boundaries drifting apart.
 */
internal object NativeNotebookLimits {
    const val MAX_NOTES = 2500
    const val MAX_TITLE_LENGTH = 300
    const val MAX_CONTENT_LENGTH = Int.MAX_VALUE
    const val MAX_RICH_HTML_LENGTH = Int.MAX_VALUE
    const val MAX_PLAINTEXT_BYTES = Int.MAX_VALUE
    const val MAX_HISTORY = 15
    const val MAX_TAGS = 12
    const val MAX_TAG_LENGTH = 48
}
