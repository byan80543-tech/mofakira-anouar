package com.anwar.mofakira

/**
 * Android-facing aliases preserve the existing app source API while the
 * immutable notebook domain model lives in shared-core.
 */
internal typealias NoteId = com.anwar.shared.core.NoteId
internal typealias NativeNotebookHistoryVersion = com.anwar.shared.core.NativeNotebookHistoryVersion
internal typealias NativeNotebookNote = com.anwar.shared.core.NativeNotebookNote
internal typealias VerifiedNativeArchive = com.anwar.shared.core.VerifiedNativeArchive

/**
 * Keep the legacy Android codec names stable while sourcing every policy
 * constant from the cross-platform domain module.
 */
internal object NativeNotebookLimits {
    const val MAX_NOTES = com.anwar.shared.core.NativeNotebookLimits.MAX_NOTES
    const val MAX_TITLE_LENGTH = com.anwar.shared.core.NativeNotebookLimits.MAX_TITLE_LENGTH
    const val MAX_CONTENT_LENGTH = com.anwar.shared.core.NativeNotebookLimits.MAX_CONTENT_LENGTH
    const val MAX_RICH_HTML_LENGTH = com.anwar.shared.core.NativeNotebookLimits.MAX_RICH_HTML_LENGTH
    const val MAX_PLAINTEXT_BYTES = com.anwar.shared.core.NativeNotebookLimits.MAX_PLAINTEXT_BYTES
    const val MAX_HISTORY = com.anwar.shared.core.NativeNotebookLimits.MAX_HISTORY
    const val MAX_TAGS = com.anwar.shared.core.NativeNotebookLimits.MAX_TAGS
    const val MAX_TAG_LENGTH = com.anwar.shared.core.NativeNotebookLimits.MAX_TAG_LENGTH
}
