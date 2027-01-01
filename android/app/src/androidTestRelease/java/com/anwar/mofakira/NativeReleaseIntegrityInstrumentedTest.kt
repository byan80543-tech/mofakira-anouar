package com.anwar.mofakira

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Release-only integrity check. This source set is not compiled into the
 * hardened instrumentation APK, because that variant intentionally allows
 * R8 to remove Release-only runtime-integrity implementation details.
 */
@RunWith(AndroidJUnit4::class)
class NativeReleaseIntegrityInstrumentedTest {
    @Test
    fun releaseCandidateUsesEmbeddedSigningPinAndProductionRuntimeGuard() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val status = NativeRuntimeIntegrityGuard.verify(context)

        assertEquals(NativeRuntimeIntegrityStatus.TRUSTED, status)
        assertTrue(
            (context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0
        )
    }
}
