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
        private const val MAX_LENGTH = 80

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
