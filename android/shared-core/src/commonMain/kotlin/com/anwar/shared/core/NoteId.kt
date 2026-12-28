package com.anwar.shared.core

/**
 * Opaque notebook identifier shared by Android, iOS and JVM.
 *
 * The textual representation remains the established UUID-shaped persistence
 * value. Parsing preserves the legacy trim-and-length contract.
 */
@JvmInline
value class NoteId private constructor(val value: String) {
    companion object {
        const val MAX_LENGTH = 80

        fun parse(raw: String): NoteId {
            val normalized = raw.trim()
            require(normalized.isNotEmpty() && normalized.length <= MAX_LENGTH) {
                "معرّف العمل غير صالح."
            }
            return NoteId(normalized)
        }

        fun generate(): NoteId = parse(generateOpaqueId())
    }
}

internal expect fun generateOpaqueId(): String
