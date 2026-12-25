package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class NativeDhikrTextTest {
    @Test fun stripsDiacriticsAndPunctuationForComparison() {
        assertEquals(NativeDhikrText.duplicateKey("سُبْحَانَ اللَّهِ."),
            NativeDhikrText.duplicateKey("سبحان الله"))
    }
    @Test fun normalizesCommonAlifForms() {
        assertEquals(NativeDhikrText.duplicateKey("أستغفرُ الله،"),
            NativeDhikrText.duplicateKey("استغفر الله"))
    }
    @Test fun keepsDifferentWordsDistinct() {
        assertNotEquals(NativeDhikrText.duplicateKey("سبحان الله"),
            NativeDhikrText.duplicateKey("الحمد لله"))
    }
    @Test fun punctuationOnlyInputHasNoIdentity() {
        assertEquals("", NativeDhikrText.duplicateKey("، . ـ"))
    }
}
