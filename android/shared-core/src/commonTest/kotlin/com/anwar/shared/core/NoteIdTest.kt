package com.anwar.shared.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

class NoteIdTest {
    @Test
    fun parsingTrimsAndPreservesTheEstablishedIdentifier() {
        assertEquals(NoteId.parse("note-123"), NoteId.parse("  note-123  "))
    }

    @Test
    fun blankIdentifiersAreRejected() {
        assertFailsWith<IllegalArgumentException> {
            NoteId.parse("  ")
        }
    }

    @Test
    fun identifiersLongerThanTheLegacyLimitAreRejected() {
        assertFailsWith<IllegalArgumentException> {
            NoteId.parse("x".repeat(NoteId.MAX_LENGTH + 1))
        }
    }

    @Test
    fun generatedIdentifiersKeepUuidShapeAndRemainDistinct() {
        val generated = List(64) { NoteId.generate() }

        assertTrue(generated.all { it.value.matches(Regex("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")) })
        assertEquals(generated.size, generated.toSet().size)
        assertNotEquals(generated.first(), generated.last())
    }
}
