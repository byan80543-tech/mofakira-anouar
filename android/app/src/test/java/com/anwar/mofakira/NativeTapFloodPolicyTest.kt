package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeTapFloodPolicyTest {
    @Test
    fun nineTapsInWindowAreDelivered() {
        val policy = TapFloodPolicy()
        repeat(9) { index ->
            assertEquals(
                "tap ${index + 1}",
                TapFloodPolicy.Decision.ALLOW,
                policy.onTap(index * 100L)
            )
        }
    }

    @Test
    fun tenthTapStartsFiveSecondRecoveryBeforeItIsDelivered() {
        val policy = TapFloodPolicy()
        repeat(9) { index -> policy.onTap(index * 100L) }

        assertEquals(TapFloodPolicy.Decision.COOLDOWN, policy.onTap(900L))
        assertTrue(policy.isCoolingDown(5_899L))
        assertFalse(policy.isCoolingDown(5_900L))
    }

    @Test
    fun continuedAttemptsReachHardLimitAndExit() {
        val policy = TapFloodPolicy()
        repeat(10) { index ->
            val result = policy.onTap(index * 100L)
            if (index < 9) assertEquals(TapFloodPolicy.Decision.ALLOW, result)
            else assertEquals(TapFloodPolicy.Decision.COOLDOWN, result)
        }

        repeat(4) { index ->
            assertEquals(TapFloodPolicy.Decision.BLOCKED, policy.onBlockedAttempt(1_000L + index * 100L))
        }
        assertEquals(TapFloodPolicy.Decision.EXIT, policy.onBlockedAttempt(1_400L))
    }

    @Test
    fun thirdBurstInsideOneMinuteExitsAfterEscalatingRecovery() {
        val policy = TapFloodPolicy()

        repeat(9) { index -> policy.onTap(index * 100L) }
        assertEquals(TapFloodPolicy.Decision.COOLDOWN, policy.onTap(900L))

        repeat(9) { index -> policy.onTap(6_000L + index * 100L) }
        assertEquals(TapFloodPolicy.Decision.COOLDOWN, policy.onTap(6_900L))
        assertTrue(policy.isCoolingDown(21_899L))
        assertFalse(policy.isCoolingDown(21_900L))

        repeat(9) { index -> policy.onTap(22_000L + index * 100L) }
        assertEquals(TapFloodPolicy.Decision.EXIT, policy.onTap(22_900L))
    }

    @Test
    fun tapsOutsideRollingWindowDoNotAccumulate() {
        val policy = TapFloodPolicy()
        repeat(20) { index ->
            assertEquals(
                TapFloodPolicy.Decision.ALLOW,
                policy.onTap(index * 2_100L)
            )
        }
    }
}
