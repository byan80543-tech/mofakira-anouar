package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeRuntimeIntegrityGuardTest {
    @Test
    fun fingerprintUsesSha256OverTheCertificateBytes() {
        val actual = NativeRuntimeIntegrityGuard.fingerprint("abc".toByteArray())
        assertEquals(
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
            actual
        )
    }

    @Test
    fun normalizesTheColonSeparatedKeytoolFingerprint() {
        val expected = "a".repeat(64)
        val formatted = expected.chunked(2).joinToString(":").uppercase()
        assertEquals(expected, NativeRuntimeIntegrityGuard.normalizeFingerprint(formatted))
    }

    @Test
    fun rejectsMalformedOrIncompleteFingerprints() {
        assertEquals("", NativeRuntimeIntegrityGuard.normalizeFingerprint(""))
        assertEquals("", NativeRuntimeIntegrityGuard.normalizeFingerprint("not-a-certificate"))
        assertEquals("", NativeRuntimeIntegrityGuard.normalizeFingerprint("a".repeat(63)))
    }

    @Test
    fun matchesOnlyAnExactTrustedSignerFingerprint() {
        val expected = "b".repeat(64)
        assertTrue(
            NativeRuntimeIntegrityGuard.matchesFingerprint(
                expected,
                setOf(expected.uppercase())
            )
        )
        assertFalse(
            NativeRuntimeIntegrityGuard.matchesFingerprint(
                expected,
                setOf(expected, "a".repeat(64))
            )
        )
        assertFalse(
            NativeRuntimeIntegrityGuard.matchesFingerprint(
                expected,
                setOf(expected, "malformed")
            )
        )
        assertFalse(
            NativeRuntimeIntegrityGuard.matchesFingerprint(
                expected,
                setOf("a".repeat(64), "c".repeat(64))
            )
        )
        assertFalse(
            NativeRuntimeIntegrityGuard.matchesFingerprint("", setOf(expected))
        )
    }
}
