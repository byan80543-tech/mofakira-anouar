package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

class NativePieceTableTest {
    @Test
    fun preservesArabicDiacriticsAcrossEdits() {
        val source = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"
        val table = NativePieceTable(source)
        table.insert(0, "عنوان\n")
        table.insert(table.length, "\nتم")
        val phraseStart = table.materialize().indexOf("بِسْمِ")
        table.replace(phraseStart, phraseStart + "بِسْمِ".length, "مفكرة")

        val expected = "عنوان\nمفكرة اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\nتم"
        assertEquals(expected, table.materialize())
        assertEquals(expected.length, table.length)
    }

    @Test
    fun acceptsLargePasteAndRetainsExactContent() {
        val largePaste = buildString(400_000) {
            repeat(50_000) { append("قَلَمٌ، ") }
        }
        val table = NativePieceTable()
        table.insert(0, largePaste)
        assertEquals(largePaste.length, table.length)
        assertEquals(largePaste, table.materialize())
        table.insert(largePaste.length, "— نهاية —")
        assertEquals(largePaste + "— نهاية —", table.materialize())
    }

    @Test
    fun rejectsOffsetsInsideSurrogatePairsWithoutMutation() {
        val table = NativePieceTable("قبل😀بعد")
        val before = table.materialize()
        // UTF-16 index 4 is between the emoji's high and low surrogates.
        assertThrows(IllegalArgumentException::class.java) { table.insert(4, "x") }
        assertThrows(IllegalArgumentException::class.java) { table.delete(3, 4) }
        assertThrows(IllegalArgumentException::class.java) { table.delete(4, 5) }
        assertEquals(before, table.materialize())
        assertEquals(before.length, table.length)

        // Index 5 is the valid boundary after the complete surrogate pair.
        table.insert(5, "!")
        assertEquals("قبل😀!بعد", table.materialize())
        assertEquals(before.length + 1, table.length)
    }

    @Test
    fun randomEditsMatchStringReferenceModel() {
        val random = Random(0xA110A)
        val table = NativePieceTable()
        var reference = ""
        repeat(2_000) {
            when (random.nextInt(3)) {
                0 -> {
                    val offset = random.nextInt(reference.length + 1)
                    val value = listOf("ا", "بِ", "ن\n", "—", "123")[random.nextInt(5)]
                    table.insert(offset, value)
                    reference = reference.substring(0, offset) + value + reference.substring(offset)
                }
                1 -> if (reference.isNotEmpty()) {
                    val start = random.nextInt(reference.length)
                    val end = random.nextInt(start + 1, reference.length + 1)
                    table.delete(start, end)
                    reference = reference.removeRange(start, end)
                }
                else -> {
                    val start = random.nextInt(reference.length + 1)
                    val end = random.nextInt(start, reference.length + 1)
                    val value = listOf("", "تعديل", "َ", "بيت\n")[random.nextInt(4)]
                    table.replace(start, end, value)
                    reference = reference.substring(0, start) + value + reference.substring(end)
                }
            }
            assertEquals(reference.length, table.length)
            assertEquals(reference, table.materialize())
        }
    }

    @Test
    fun balancesLongEditHistoryAndKeepsRangeReadsExact() {
        val table = NativePieceTable("بداية")
        val expected = StringBuilder("بداية")
        repeat(12_000) { index ->
            val insertion = "سطر-$index|"
            table.insert(table.length, insertion)
            expected.append(insertion)
        }
        assertEquals(expected.length, table.length)
        assertEquals(expected.toString(), table.materialize())
        assertTrue(table.treeHeight < 80)

        repeat(6_000) {
            val start = table.length / 3
            val end = start + 1
            table.delete(start, end)
            expected.delete(start, end)
        }
        assertEquals(expected.toString(), table.materialize())
        assertEquals(expected.substring(100, 500), table.substring(100, 500))
        assertTrue(table.treeHeight < 80)
    }

    @Test
    fun preservesEmojiAcrossTreapSplitsAndRejectsHalfSurrogateOffsets() {
        val source = "قبل😀وسط🧡بعد"
        val table = NativePieceTable(source)
        val emojiStart = source.indexOf("😀")
        table.insert(emojiStart, "نص")
        val expected = source.replace("😀", "نص😀")
        assertEquals(expected, table.materialize())

        val highSurrogateBoundary = expected.indexOf("😀") + 1
        assertThrows(IllegalArgumentException::class.java) {
            table.insert(highSurrogateBoundary, "ممنوع")
        }
        assertThrows(IllegalArgumentException::class.java) {
            table.substring(highSurrogateBoundary, highSurrogateBoundary + 1)
        }
        assertEquals(expected, table.materialize())
    }

    @Test
    fun coalescesAdjacentSlicesFromSameBuffer() {
        val table = NativePieceTable("abcdef")
        table.insert(3, "XYZ")
        table.delete(3, 6)
        assertEquals("abcdef", table.materialize())
        assertEquals(1, table.pieceCount)
    }
}
