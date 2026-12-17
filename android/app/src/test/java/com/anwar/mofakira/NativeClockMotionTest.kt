package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Test

class NativeClockMotionTest {
    @Test
    fun forwardWrapContinuesPastOneFullTurnWithoutReversing() {
        assertEquals(11, NativeClockMotion.stationForStep(11, 12))
        assertEquals(0, NativeClockMotion.stationForStep(12, 12))
        assertEquals(330f, NativeClockMotion.angleForStep(11), 0f)
        assertEquals(360f, NativeClockMotion.angleForStep(12), 0f)
    }

    @Test
    fun backwardStepUsesTheCounterClockwiseNeighbour() {
        assertEquals(11, NativeClockMotion.stationForStep(-1, 12))
        assertEquals(-30f, NativeClockMotion.angleForStep(-1), 0f)
    }

    @Test
    fun touchAnglesSnapToTheNearestClockStation() {
        assertEquals(0, NativeClockMotion.stationForAngle(0f, 12))
        assertEquals(1, NativeClockMotion.stationForAngle(29f, 12))
        assertEquals(1, NativeClockMotion.stationForAngle(31f, 12))
        assertEquals(11, NativeClockMotion.stationForAngle(329f, 12))
        assertEquals(0, NativeClockMotion.stationForAngle(359f, 12))
        assertEquals(0, NativeClockMotion.stationForAngle(-1f, 12))
    }

    @Test
    fun stationSelectionUsesTheShortestDirection() {
        assertEquals(1, NativeClockMotion.shortestDelta(11, 0, 12))
        assertEquals(-1, NativeClockMotion.shortestDelta(0, 11, 12))
        assertEquals(2, NativeClockMotion.shortestDelta(3, 5, 12))
        assertEquals(-2, NativeClockMotion.shortestDelta(5, 3, 12))
        assertEquals(6, NativeClockMotion.shortestDelta(0, 6, 12))
    }

    @Test
    fun aligningToTopNeverMakesTheHandTravelAlmostAFullTurn() {
        assertEquals(12, NativeClockMotion.alignToStation(11, 0, 12))
        assertEquals(12, NativeClockMotion.alignToStation(13, 0, 12))
        assertEquals(0, NativeClockMotion.alignToStation(-1, 0, 12))
        assertEquals(24, NativeClockMotion.alignToStation(24, 0, 12))
    }

    @Test(expected = IllegalArgumentException::class)
    fun rejectsAnEmptyDial() {
        NativeClockMotion.stationForStep(0, 0)
    }
}
