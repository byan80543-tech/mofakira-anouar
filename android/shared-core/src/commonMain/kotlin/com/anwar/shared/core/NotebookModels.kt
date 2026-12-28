package com.anwar.shared.core

/**
 * Immutable snapshot of one historical notebook revision.
 *
 * This is a pure domain value: Android Views, JSON codecs and encrypted
 * persistence stay in the platform application layer.
 */
data class NativeNotebookHistoryVersion(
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
 * The legacy persisted string representation remains owned by the Android
 * encrypted storage codec. Relations are strongly typed in memory.
 */
data class NativeNotebookNote(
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

/**
 * Fully validated archive handoff value.
 *
 * It is deliberately only an in-memory domain object; it does not define or
 * change the archive wire format or any encrypted storage container.
 */
data class VerifiedNativeArchive(
    val notes: List<NativeNotebookNote>,
    val notebookSnapshot: String,
    val writingDraftSnapshot: String?,
    val totalWorkCount: Int
)

/** Shared policy values used by platform codecs and domain validation. */
object NativeNotebookLimits {
    const val MAX_NOTES = 2500
    const val MAX_TITLE_LENGTH = 300
    const val MAX_CONTENT_LENGTH = Int.MAX_VALUE
    const val MAX_RICH_HTML_LENGTH = Int.MAX_VALUE
    const val MAX_PLAINTEXT_BYTES = Int.MAX_VALUE
    const val MAX_HISTORY = 15
    const val MAX_TAGS = 12
    const val MAX_TAG_LENGTH = 48
}
