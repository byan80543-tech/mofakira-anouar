package com.anwar.mofakira

import android.view.InputDevice
import android.view.MotionEvent
import android.view.ViewGroup
import android.widget.LinearLayout
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.atomic.AtomicReference
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnwarKeyboardDefenseInstrumentedTest {
    @Test
    fun normalPopupAttachmentAndLayoutChangesDoNotCloseTheKeyboard() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val keyboardRef = AtomicReference<AnwarInAppKeyboard>()
        val fieldRef = AtomicReference<AnwarLockedEditText>()
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                    setText("اختبار فتح اللوحة")
                }
                root.addView(field, ViewGroup.LayoutParams(640, 120))
                fieldRef.set(field)

                assertTrue("The protected field must receive focus.", field.requestFocus())
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                keyboard.showFor(field)
                keyboardRef.set(keyboard)

                assertTrue(
                    "The local keyboard must open before the first layout-monitor callback.",
                    keyboard.isPanelShowing
                )
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(200L)

            scenario.onActivity { activity ->
                val field = requireNotNull(fieldRef.get())
                val keyboard = requireNotNull(keyboardRef.get())
                activity.findViewById<ViewGroup>(android.R.id.content).requestLayout()
                field.requestLayout()
                assertTrue(
                    "A normal Android layout pass must not be classified as panel tampering.",
                    keyboard.isPanelShowing
                )
                assertTrue(
                    "The focused protected editor must remain trusted after the panel opens.",
                    AnwarKeyboardDefense.isTrustedField(activity, field)
                )
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(100L)

            scenario.onActivity {
                assertTrue(
                    "The keyboard must remain open after the attached panel is monitored.",
                    requireNotNull(keyboardRef.get()).isPanelShowing
                )
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun keyboardPanelIsSealedAndRuntimeMutationIsRejected() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                    setText("نص أصلي")
                }
                root.addView(field, ViewGroup.LayoutParams(320, 100))
                assertTrue("Protected editor must receive focus before opening the keyboard.", field.requestFocus())
                assertTrue(AnwarKeyboardDefense.isTrustedField(activity, field))

                val panel = LinearLayout(activity)
                val keys = (0 until 24).map { index ->
                    AnwarKeyboardKeyView(activity).apply {
                        text = "مفتاح$index"
                        isFocusable = false
                    }
                }
                keys.forEach { panel.addView(it, LinearLayout.LayoutParams(40, 40)) }
                root.addView(panel, ViewGroup.LayoutParams(320, 120))

                val seal = AnwarKeyboardDefense.sealPanel(panel)
                assertNotNull("A complete defensive key panel must receive a seal.", seal)
                assertTrue(
                    "The live panel must pass its independent integrity check.",
                    AnwarKeyboardDefense.verifyPanelIntegrity(activity, field, field, panel, seal)
                )
                assertTrue(
                    "A sealed key belonging to the protected panel must be authorized.",
                    AnwarKeyboardDefense.verifyKeyAction(
                        activity, field, field, panel, seal, keys.first()
                    )
                )

                keys.first().text = "مفتاح تم تغييره"
                assertFalse(
                    "The active panel monitor must detect a mutated view tree.",
                    AnwarKeyboardDefense.verifyPanelIntegrity(activity, field, field, panel, seal)
                )
                assertFalse(
                    "A changed key label must invalidate the whole panel seal.",
                    AnwarKeyboardDefense.verifyKeyAction(
                        activity, field, field, panel, seal, keys.first()
                    )
                )
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun keyboardKeysRejectFullyAndPartiallyObscuredTouches() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val key = AnwarKeyboardKeyView(activity).apply { text = "ض" }
                val ordinary = motionEvent(flags = 0)
                try {
                    assertTrue("Ordinary local touches must remain available.", key.onFilterTouchEventForSecurity(ordinary))
                } finally {
                    ordinary.recycle()
                }

                val obscured = motionEvent(flags = MotionEvent.FLAG_WINDOW_IS_OBSCURED)
                try {
                    assertFalse("A fully obscured touch must never activate a keyboard key.", key.onFilterTouchEventForSecurity(obscured))
                } finally {
                    obscured.recycle()
                }

                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                    val partiallyObscured = motionEvent(flags = MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED)
                    try {
                        assertFalse("A partially obscured touch must never activate a keyboard key.", key.onFilterTouchEventForSecurity(partiallyObscured))
                    } finally {
                        partiallyObscured.recycle()
                    }
                }
            }
        } finally {
            scenario.close()
        }
    }

    @Suppress("DEPRECATION")
    private fun motionEvent(flags: Int): MotionEvent {
        val coordinates = MotionEvent.PointerCoords().apply {
            x = 1f
            y = 1f
            pressure = 1f
            size = 1f
        }
        return MotionEvent.obtain(
            1L,
            2L,
            MotionEvent.ACTION_DOWN,
            1,
            intArrayOf(0),
            arrayOf(coordinates),
            0,
            1f,
            1f,
            0,
            0,
            InputDevice.SOURCE_TOUCHSCREEN,
            flags
        )
    }
}
