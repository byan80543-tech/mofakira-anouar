package com.anwar.mofakira

/**
 * Experimental display pattern for the temporal-capture research lab.
 * The two phases are complementary spatial samples. Their intended visual
 * integration is a hypothesis only: camera exposure, rolling/global shutter,
 * HDR and multi-frame reconstruction may recover the complete source.
 */
internal object NativeTemporalCapturePattern {
    const val PHASE_COUNT = 2

    fun isStripeVisible(x: Int, phase: Int, stripeWidthPx: Int): Boolean {
        require(x >= 0) { "x must be non-negative" }
        require(phase in 0 until PHASE_COUNT) { "phase must be 0 or 1" }
        require(stripeWidthPx > 0) { "stripeWidthPx must be positive" }
        return ((x / stripeWidthPx) and 1) == phase
    }

    fun phaseMask(width: Int, phase: Int, stripeWidthPx: Int): BooleanArray {
        require(width >= 0) { "width must be non-negative" }
        return BooleanArray(width) { x -> isStripeVisible(x, phase, stripeWidthPx) }
    }
}
