package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.assertThrows
import org.junit.Test

class NativeNotebookDomainTest {
    @Test
    fun parsingTrimsAndPreservesAValidOpaqueIdentifier() {
        assertEquals(NoteId.parse("note-123"), NoteId.parse("  note-123  "))
    }

    @Test
    fun generatedIdentifiersAreValidAndDistinct() {
        val first = NoteId.generate()
        val second = NoteId.generate()

        assertTrue(first.value.isNotBlank())
        assertTrue(first.value.length <= 80)
        assertNotEquals(first, second)
    }

    @Test
    fun blankIdentifiersAreRejected() {
        assertThrows(IllegalArgumentException::class.java) {
            NoteId.parse("  ")
        }
    }

    @Test
    fun overlongIdentifiersAreRejected() {
        assertThrows(IllegalArgumentException::class.java) {
            NoteId.parse("x".repeat(81))
        }
    }
}
