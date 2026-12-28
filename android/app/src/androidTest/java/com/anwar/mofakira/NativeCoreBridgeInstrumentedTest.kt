package com.anwar.mofakira

import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeCoreBridgeInstrumentedTest {
    @Test
    fun packagedNativeLibraryLoadsAndReportsExpectedAbi() {
        val bridge = NativeCoreBridge.loadIfAvailable()
        assertNotNull(
            "The Debug APK must package the Rust core for the emulator ABI.",
            bridge
        )
        assertEquals(1, bridge!!.nativeAbiVersion())
    }

    @Test
    fun nativeBoundarySelfTestSucceedsWithoutUserData() {
        val bridge = NativeCoreBridge.loadIfAvailable()
        assertNotNull(bridge)
        assertEquals(0, bridge!!.nativeSelfTest())
    }
}
