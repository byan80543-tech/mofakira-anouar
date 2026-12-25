package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class NativeTemporalCapturePatternTest {
    @Test
    fun twoPhasesAreComplementaryAtEveryPixel() {
        val first = NativeTemporalCapturePattern.phaseMask(257, 0, 3)
        val second = NativeTemporalCapturePattern.phaseMask(257, 1, 3)
        assertEquals(first.size, second.size)
        first.indices.forEach { index ->
            assertNotEquals("Each pixel must belong to exactly one phase at x=$index",
                first[index], second[index])
        }
    }

    @Test
    fun samePhaseRepeatsAndOppositePhaseChangesPattern() {
        assertEquals(
            NativeTemporalCapturePattern.isStripeVisible(12, 0, 4),
            NativeTemporalCapturePattern.isStripeVisible(12, 0, 4)
        )
        assertNotEquals(
            NativeTemporalCapturePattern.isStripeVisible(12, 0, 4),
            NativeTemporalCapturePattern.isStripeVisible(12, 1, 4)
        )
    }
}
