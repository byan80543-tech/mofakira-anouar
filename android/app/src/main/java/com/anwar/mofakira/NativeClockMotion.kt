package com.anwar.mofakira

/**
 * Pure motion math for the native twelve-station dial.
 *
 * Keep the hand angle unwrapped so a transition from station 12 to station 1
 * is 330° -> 360°, not 330° -> 0° (a reverse sweep of almost one turn).
 */
internal object NativeClockMotion {
    fun stationForStep(step: Int, stationCount: Int): Int {
        require(stationCount > 0) { "عدد محطات الساعة يجب أن يكون موجبًا." }
        return ((step % stationCount) + stationCount) % stationCount
    }

    fun angleForStep(step: Int): Float = step * 30f

    /** Maps a clockwise angle measured from twelve o'clock to the nearest station. */
    fun stationForAngle(angleDegrees: Float, stationCount: Int): Int {
        require(stationCount > 0) { "عدد محطات الساعة يجب أن يكون موجبًا." }
        val normalized = ((angleDegrees % 360f) + 360f) % 360f
        val stepAngle = 360f / stationCount
        return (kotlin.math.floor(normalized / stepAngle + 0.5f).toInt() % stationCount)
    }

    /**
     * Returns the shortest signed movement from one dial station to another.
     * A tie on an even-sized dial moves forward, keeping the motion deterministic.
     */
    fun shortestDelta(fromStation: Int, toStation: Int, stationCount: Int): Int {
        require(stationCount > 0) { "عدد محطات الساعة يجب أن يكون موجبًا." }
        val from = stationForStep(fromStation, stationCount)
        val to = stationForStep(toStation, stationCount)
        val forward = (to - from + stationCount) % stationCount
        return if (forward > stationCount / 2) forward - stationCount else forward
    }

    /** Adjusts the unwrapped step so the hand reaches a requested station smoothly. */
    fun alignToStation(step: Int, targetStation: Int, stationCount: Int): Int =
        step + shortestDelta(stationForStep(step, stationCount), targetStation, stationCount)
}
