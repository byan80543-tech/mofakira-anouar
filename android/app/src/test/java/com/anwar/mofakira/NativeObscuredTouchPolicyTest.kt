package com.anwar.mofakira

import android.view.MotionEvent
import android.os.Build
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeObscuredTouchPolicyTest {
    @Test
    fun fullyObscuredTouchesAreRejectedOnAllSupportedAndroidVersions() {
        assertTrue(
            NativeObscuredTouchPolicy.isObscured(
                MotionEvent.FLAG_WINDOW_IS_OBSCURED,
                Build.VERSION_CODES.M
            )
        )
    }

    @Test
    fun partiallyObscuredTouchesAreRejectedFromAndroidTen() {
        assertFalse(
            NativeObscuredTouchPolicy.isObscured(
                MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED,
                Build.VERSION_CODES.P
            )
        )
        assertTrue(
            NativeObscuredTouchPolicy.isObscured(
                MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED,
                Build.VERSION_CODES.Q
            )
        )
    }

    @Test
    fun ordinaryTouchesRemainAllowed() {
        assertFalse(NativeObscuredTouchPolicy.isObscured(0, Build.VERSION_CODES.UPSIDE_DOWN_CAKE))
    }

    @Test
    fun bothObscurationFlagsAreRejected() {
        val flags = MotionEvent.FLAG_WINDOW_IS_OBSCURED or
            MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED
        assertTrue(NativeObscuredTouchPolicy.isObscured(flags, Build.VERSION_CODES.Q))
    }
}
