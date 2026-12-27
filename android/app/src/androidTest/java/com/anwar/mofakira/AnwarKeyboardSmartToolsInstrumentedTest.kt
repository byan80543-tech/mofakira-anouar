package com.anwar.mofakira

import android.text.InputType
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnwarKeyboardSmartToolsInstrumentedTest {
    @Test
    fun systemImeReceivesRealArabicEditorConnection() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
                    textDirection = android.view.View.TEXT_DIRECTION_RTL
                }
                root.addView(field, ViewGroup.LayoutParams(640, 160))
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                assertTrue(field.requestFocus())
                keyboard.showFor(field)

                val info = EditorInfo()
                val connection = field.onCreateInputConnection(info)
                assertNotNull("Android's selected IME must receive an InputConnection.", connection)
                connection?.commitText("قصيدة عربية كاملة\nبيت ثانٍ", 1)
                assertTrue(field.text.toString().contains("قصيدة عربية كاملة"))
                assertTrue(field.text.toString().contains("بيت ثانٍ"))
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    assertTrue(
                        "The app must request that the IME avoid personalized learning.",
                        info.imeOptions and EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING != 0
                    )
                }
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun passwordFieldUsesSystemEditorWithoutExposingPlainTextTools() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                }
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachCompact(field)
                assertTrue(field.requestFocus())
                val info = EditorInfo()
                assertNotNull(field.onCreateInputConnection(info))
                assertTrue(field.showSoftInputOnFocus)
            }
        } finally {
            scenario.close()
        }
    }
}
