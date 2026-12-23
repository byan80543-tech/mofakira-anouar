package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Test

class NativeWritingTextTransformsTest {
    @Test
    fun reverseKeepsArabicCombiningMarksWithTheirLetters() {
        assertEquals("بَتَكَ", NativeWritingTextTransforms.reverseCharacters("كَتَبَ"))
    }

    @Test
    fun reverseDoesNotSplitSupplementaryUnicodeCharacters() {
        assertEquals("B😀A", NativeWritingTextTransforms.reverseCharacters("A😀B"))
    }

    @Test
    fun reverseHandlesEmptyAndSingleCharacterInput() {
        assertEquals("", NativeWritingTextTransforms.reverseCharacters(""))
        assertEquals("م", NativeWritingTextTransforms.reverseCharacters("م"))
    }
}
