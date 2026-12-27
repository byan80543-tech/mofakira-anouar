package com.anwar.mofakira

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeSensitiveLockPolicyTest {
    @Test
    fun ordinaryFaceUpAndPortraitPositionsNeverTrigger() {
        val policy = NativeSensitiveLockPolicy()

        assertFalse(policy.onAccelerometerSample(9.8f, 0L))
        assertFalse(policy.onAccelerometerSample(0.0f, 900L))
        assertFalse(policy.onAccelerometerSample(7.0f, 1_800L))
    }

    @Test
    fun faceDownMustRemainStableForTheFullConfirmationWindow() {
        val policy = NativeSensitiveLockPolicy()

        assertFalse(policy.onAccelerometerSample(-9.8f, 1_000L))
        assertFalse(policy.onAccelerometerSample(-9.7f, 1_899L))
        assertTrue(policy.onAccelerometerSample(-9.8f, 1_900L))
    }

    @Test
    fun returningUprightCancelsAPendingFaceDownLock() {
        val policy = NativeSensitiveLockPolicy()

        assertFalse(policy.onAccelerometerSample(-9.8f, 1_000L))
        assertFalse(policy.onAccelerometerSample(9.8f, 1_500L))
        assertFalse(policy.onAccelerometerSample(-9.8f, 1_600L))
        assertFalse(policy.onAccelerometerSample(-9.8f, 2_499L))
        assertTrue(policy.onAccelerometerSample(-9.8f, 2_500L))
    }

    @Test
    fun resetStartsANewConfirmationWindow() {
        val policy = NativeSensitiveLockPolicy()

        assertFalse(policy.onAccelerometerSample(-9.8f, 1_000L))
        policy.reset()
        assertFalse(policy.onAccelerometerSample(-9.8f, 1_900L))
        assertTrue(policy.onAccelerometerSample(-9.8f, 2_800L))
    }

    @Test
    fun invalidSensorSamplesCannotCompleteAPendingLock() {
        val policy = NativeSensitiveLockPolicy()

        assertFalse(policy.onAccelerometerSample(-9.8f, 1_000L))
        assertFalse(policy.onAccelerometerSample(Float.NaN, 1_900L))
        assertFalse(policy.onAccelerometerSample(-9.8f, 2_000L))
        assertTrue(policy.onAccelerometerSample(-9.8f, 2_900L))
    }
}
