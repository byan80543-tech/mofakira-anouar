package com.anwar.mofakira

import android.view.WindowManager
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeAppWideSecurityInstrumentedTest {
    @Test
    fun everyNativeActivityWindowReceivesCaptureAndObscuredTouchProtection() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val flags = activity.window.attributes.flags
                assertTrue(
                    "Every native Activity must reject screenshots and ordinary screen capture.",
                    flags and WindowManager.LayoutParams.FLAG_SECURE != 0
                )
                assertTrue(
                    "Every native Activity root must filter touches delivered through obscured windows.",
                    activity.window.decorView.filterTouchesWhenObscured
                )
            }
        } finally {
            scenario.close()
        }
    }
}
