package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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

    @Test
    fun randomizedArabicEditsStayIdenticalToTheNativeEditableModel() {
        val random = java.util.Random(0x4e41544956454cL)
        val expected = StringBuilder()
        val table = NativePieceTable()

        fun boundaries(value: CharSequence): List<Int> {
            val result = ArrayList<Int>(value.length + 1)
            result += 0
            for (index in 1 until value.length) {
                if (!(Character.isHighSurrogate(value[index - 1]) &&
                    Character.isLowSurrogate(value[index])
                )) result += index
            }
            if (value.isNotEmpty()) result += value.length
            return result
        }

        repeat(2_500) { step ->
            val valid = boundaries(expected)
            val start = valid[random.nextInt(valid.size)]
            val endCandidates = valid.filter { it >= start }
            val end = endCandidates[random.nextInt(endCandidates.size)]
            when (step % 3) {
                0 -> {
                    val inserted = listOf("س", "😀", "أنوار", "🧡", "َ", "\\n")[random.nextInt(6)]
                    expected.insert(start, inserted)
                    table.insert(start, inserted)
                }
                1 -> {
                    expected.delete(start, end)
                    table.delete(start, end)
                }
                else -> {
                    val inserted = listOf("ق", "📚", "قصيدة", "َ", "نص طويل")[random.nextInt(5)]
                    expected.replace(start, end, inserted)
                    table.replace(start, end, inserted)
                }
            }
            assertEquals("Piece table mismatch after edit $step", expected.toString(), table.materialize())
            assertEquals(expected.length, table.length)
        }
    }

    @Test
    fun compactsDeletedBackingDataWithoutChangingVisibleArabicText() {
        val original = "أ".repeat(100_000) + "😀" + "ب".repeat(20_000)
        val table = NativePieceTable(original)
        val emojiStart = "أ".repeat(100_000).length
        table.delete(0, emojiStart)
        table.delete("😀".length, table.length)
        assertEquals("😀", table.materialize())
        assertTrue(table.shouldCompact)
        val compacted = table.compact()
        assertEquals("😀", compacted.materialize())
        assertEquals(compacted.length.toLong(), compacted.backingLength)
        assertFalse(compacted.shouldCompact)
    }

    @Test
    fun editableIndexReplaysTextWatcherDeltasAndRebasesImeSurrogateComposition() {
        val random = java.util.Random(0x4544495441424c45L)
        val editable = StringBuilder()
        val index = NativeEditableTextIndex()

        fun boundaries(value: CharSequence): List<Int> {
            val result = ArrayList<Int>(value.length + 1)
            result += 0
            for (offset in 1 until value.length) {
                if (!(Character.isHighSurrogate(value[offset - 1]) &&
                    Character.isLowSurrogate(value[offset])
                )) result += offset
            }
            if (value.isNotEmpty()) result += value.length
            return result
        }

        repeat(1_800) { step ->
            val valid = boundaries(editable)
            val start = valid[random.nextInt(valid.size)]
            val end = valid.filter { it >= start }.let { it[random.nextInt(it.size)] }
            when (step % 3) {
                0 -> {
                    val inserted = listOf("س", "😀", "أنوار", "🧡", "َ", "\\n")[random.nextInt(6)]
                    editable.insert(start, inserted)
                    index.onTextChanged(editable, start, 0, inserted.length)
                }
                1 -> {
                    val removed = end - start
                    editable.delete(start, end)
                    index.onTextChanged(editable, start, removed, 0)
                }
                else -> {
                    val inserted = listOf("ق", "📚", "قصيدة", "َ", "نص طويل")[random.nextInt(5)]
                    val removed = end - start
                    editable.replace(start, end, inserted)
                    index.onTextChanged(editable, start, removed, inserted.length)
                }
            }
            assertTrue("Editable index diverged after callback $step", index.matches(editable))
            assertEquals("Unexpected IME rebase during a valid edit at callback $step", 0, index.fallbackCount)
        }

        // Simulate an IME composing only one half of an existing emoji pair.
        // The index must safely rebase to the transient Editable, then resume
        // incremental edits when the second half is restored.
        val composing = StringBuilder("ب😀ص")
        val imeIndex = NativeEditableTextIndex(composing.toString())
        composing.delete(1, 2)
        imeIndex.onTextChanged(composing, 1, 1, 0)
        assertEquals(1, imeIndex.fallbackCount)
        composing.insert(1, '\uD83D')
        imeIndex.onTextChanged(composing, 1, 0, 1)
        assertTrue(imeIndex.matches(composing))
        assertEquals(1, imeIndex.fallbackCount)
    }
}
