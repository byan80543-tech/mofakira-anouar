package com.anwar.mofakira

import org.junit.Assert.assertTrue
import org.junit.Test

class AnwarKeyboardDefenseTest {
    @Test
    fun shippedKeyboardLayoutMatchesItsPinnedIntegrityFingerprint() {
        assertTrue(
            "The approved Arabic, English, diacritic and number layout must match its pinned fingerprint.",
            AnwarKeyboardDefense.isLayoutIntact()
        )
    }
}
