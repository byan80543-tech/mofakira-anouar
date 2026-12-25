package com.anwar.mofakira

import android.view.View
import android.view.ViewGroup
import androidx.test.core.app.ActivityScenario
import androidx.lifecycle.Lifecycle
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeOpticalPrivacyInstrumentedTest {
    @Test
    fun resumedNativeWindowShowsMovingWatermarkWithoutTakingInput() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val decor = activity.window.decorView as ViewGroup
                val overlay = (0 until decor.childCount)
                    .map { decor.getChildAt(it) }
                    .filterIsInstance<NativeOpticalPrivacyOverlay>()
                    .firstOrNull()

                assertNotNull("Every resumed native Activity must receive the optical watermark.", overlay)
                val watermark = requireNotNull(overlay)
                assertEquals(NativeOpticalPrivacyOverlay.VIEW_TAG, watermark.tag)
                assertTrue("The watermark motion must run while the Activity is visible.", watermark.isMotionRunning)
                assertFalse("The watermark must not consume taps.", watermark.isClickable)
                assertFalse("The watermark must not become a focus target.", watermark.isFocusable)
                assertEquals(
                    View.IMPORTANT_FOR_ACCESSIBILITY_NO,
                    watermark.importantForAccessibility
                )
                assertTrue(
                    "The watermark must carry the app identity.",
                    watermark.text.toString().contains("مفكرة أنوار")
                )
                assertTrue(
                    "The watermark must repeat across the screen to resist simple cropping.",
                    watermark.text.toString().lines().size >= 20
                )
            }

            scenario.moveToState(Lifecycle.State.CREATED)
            scenario.onActivity { activity ->
                val decor = activity.window.decorView as ViewGroup
                val watermark = (0 until decor.childCount)
                    .map { decor.getChildAt(it) }
                    .filterIsInstance<NativeOpticalPrivacyOverlay>()
                    .firstOrNull()
                assertNotNull("The watermark remains attached while the Activity is stopped.", watermark)
                assertFalse("Motion must stop while the Activity is not visible.", requireNotNull(watermark).isMotionRunning)
            }

            scenario.moveToState(Lifecycle.State.RESUMED)
            scenario.onActivity { activity ->
                val decor = activity.window.decorView as ViewGroup
                val watermark = (0 until decor.childCount)
                    .map { decor.getChildAt(it) }
                    .filterIsInstance<NativeOpticalPrivacyOverlay>()
                    .firstOrNull()
                assertTrue("Motion must restart when the Activity becomes visible.", requireNotNull(watermark).isMotionRunning)
            }
        } finally {
            scenario.close()
        }
    }
}
