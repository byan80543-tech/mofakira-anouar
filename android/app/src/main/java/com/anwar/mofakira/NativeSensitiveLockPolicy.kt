package com.anwar.mofakira

/**
 * Pure policy for the optional face-down privacy lock.
 *
 * The lock is intentionally based on a sustained accelerometer orientation,
 * never on proximity state. This keeps ordinary hand-held use from repeatedly
 * relaunching the device-credential screen.
 */
internal class NativeSensitiveLockPolicy(
    private val faceDownZThreshold: Float = -7.5f,
    private val confirmationDelayMillis: Long = 900L
) {
    private var faceDownSinceMillis: Long? = null

    fun onAccelerometerSample(zAxisGravity: Float, elapsedRealtimeMillis: Long): Boolean {
        if (!zAxisGravity.isFinite() || zAxisGravity > faceDownZThreshold) {
            faceDownSinceMillis = null
            return false
        }

        val startedAt = faceDownSinceMillis ?: elapsedRealtimeMillis.also {
            faceDownSinceMillis = it
        }
        if (elapsedRealtimeMillis < startedAt) {
            faceDownSinceMillis = elapsedRealtimeMillis
            return false
        }
        return elapsedRealtimeMillis - startedAt >= confirmationDelayMillis
    }

    fun reset() {
        faceDownSinceMillis = null
    }
}
