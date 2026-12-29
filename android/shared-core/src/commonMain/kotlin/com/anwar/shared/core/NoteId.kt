package com.anwar.shared.core

/**
 * Opaque notebook identifier shared by Android, iOS and JVM.
 *
 * The textual representation remains the established UUID-shaped persistence
 * value. Parsing preserves the legacy trim-and-length contract. A regular
 * class keeps construction private so callers cannot bypass validation with
 * a generated data-class copy method.
 */
class NoteId private constructor(val value: String) {
    override fun equals(other: Any?): Boolean = other is NoteId && value == other.value

    override fun hashCode(): Int = value.hashCode()

    override fun toString(): String = value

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
