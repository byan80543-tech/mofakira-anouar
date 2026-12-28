package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Test

class NativePieceTableTest {
    @Test fun insertsDeletesAndReplacesWithoutRewritingOriginalBuffer() {
        val table = NativePieceTable("abc")
        table.insert(1, "XYZ")
        assertEquals("aXYZbc", table.materialize())
        table.delete(2, 4)
        assertEquals("aXbc", table.materialize())
        table.replace(1, 3, "12")
        assertEquals("a12c", table.materialize())
    }

    @Test fun supportsArabicDiacriticsAndMixedDirectionText() {
        val value = "بِسْمِ اللهِ — AnouarX — 123"
        val table = NativePieceTable(value)
        table.insert(0, "عنوان: ")
        assertEquals("عنوان: $value", table.materialize())
        assertEquals("بِسْمِ", table.substring(7, 13))
    }

    @Test fun rejectsOffsetsInsideSurrogatePairs() {
        val table = NativePieceTable("A😀B")
        assertThrows(IllegalArgumentException::class.java) { table.insert(2, "x") }
        assertThrows(IllegalArgumentException::class.java) { table.delete(1, 2) }
        assertEquals("A😀B", table.materialize())
    }

    @Test fun largeSinglePasteIsOneImmutableAddBufferPiece() {
        val large = buildString { repeat(200_000) { append("سطر عربي ") } }
        val table = NativePieceTable()
        table.insert(0, large)
        assertEquals(large.length, table.length)
        assertEquals(large, table.materialize())
        assertEquals(1, table.pieceCount)
    }

    @Test fun adjacentRangesFromSameBufferAreCoalesced() {
        val table = NativePieceTable("abcdef")
        table.insert(3, "X")
        table.delete(3, 4)
        assertEquals("abcdef", table.materialize())
        assertEquals(1, table.pieceCount)
    }
}
