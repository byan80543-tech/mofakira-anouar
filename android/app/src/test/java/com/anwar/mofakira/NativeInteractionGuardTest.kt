package com.anwar.mofakira

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeInteractionGuardTest {

    @Test
    fun repeatedSameActionIsDebouncedButDifferentCommandsRemainAvailable() {
        val policy = NativeInteractionGuard.Policy(
            minimumActionIntervalMs = 300L,
            actionWindowMs = 2_000L,
            maximumActionCount = 6,
            scopeWindowMs = 2_000L,
            maximumScopeCount = 10,
            cooldownMs = 500L
        )

        assertTrue(NativeInteractionGuard.tryAcquire("test-home-a", "open-writing", policy, 1_000L))
        assertFalse(NativeInteractionGuard.tryAcquire("test-home-a", "open-writing", policy, 1_100L))
        assertTrue(NativeInteractionGuard.tryAcquire("test-home-a", "open-radio", policy, 1_100L))
        assertTrue(NativeInteractionGuard.tryAcquire("test-home-b", "open-writing", policy, 1_100L))
    }

    @Test
    fun burstCooldownExpiresAndDoesNotCreatePermanentLockout() {
        val policy = NativeInteractionGuard.Policy(
            minimumActionIntervalMs = 0L,
            actionWindowMs = 10_000L,
            maximumActionCount = 2,
            scopeWindowMs = 10_000L,
            maximumScopeCount = 20,
            cooldownMs = 500L
        )

        assertTrue(NativeInteractionGuard.tryAcquire("test-burst-action", "export", policy, 2_000L))
        assertTrue(NativeInteractionGuard.tryAcquire("test-burst-action", "export", policy, 2_001L))
        assertFalse(NativeInteractionGuard.tryAcquire("test-burst-action", "export", policy, 2_002L))
        assertFalse(NativeInteractionGuard.tryAcquire("test-burst-action", "export", policy, 2_250L))
        assertTrue(NativeInteractionGuard.tryAcquire("test-burst-action", "export", policy, 2_502L))
    }

    @Test
    fun scopeBurstAlsoStopsRapidCyclingAcrossDifferentButtons() {
        val policy = NativeInteractionGuard.Policy(
            minimumActionIntervalMs = 0L,
            actionWindowMs = 10_000L,
            maximumActionCount = 10,
            scopeWindowMs = 10_000L,
            maximumScopeCount = 2,
            cooldownMs = 400L
        )

        assertTrue(NativeInteractionGuard.tryAcquire("test-screen-scope", "button-one", policy, 3_000L))
        assertTrue(NativeInteractionGuard.tryAcquire("test-screen-scope", "button-two", policy, 3_001L))
        assertFalse(NativeInteractionGuard.tryAcquire("test-screen-scope", "button-three", policy, 3_002L))
        assertTrue(NativeInteractionGuard.tryAcquire("test-screen-scope", "button-three", policy, 3_402L))
    }
}
