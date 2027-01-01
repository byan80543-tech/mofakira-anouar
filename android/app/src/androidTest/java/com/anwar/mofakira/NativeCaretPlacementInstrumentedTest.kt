package com.anwar.mofakira

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.text.InputType
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeCaretPlacementInstrumentedTest {
    private fun launchPausedClock(): ActivityScenario<NativeProsodyClockActivity> {
        val targetContext = InstrumentationRegistry.getInstrumentation().targetContext
        val intent = Intent(targetContext, NativeProsodyClockActivity::class.java).apply {
            putExtra(NativeProsodyClockActivity.EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST, true)
        }
        return ActivityScenario.launch(intent)
    }

    @Test
    fun systemImeConnectionSupportsArabicCompositionAndNoPersonalizedLearningFlag() {
        val scenario = launchPausedClock()
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarSystemEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    textDirection = View.TEXT_DIRECTION_RTL
                    setText("هذا اختبار للقصيدة")
                }
                root.addView(field, ViewGroup.LayoutParams(640, 180))
                assertTrue("The editor must be recognized by Android as a text editor.", field.onCheckIsTextEditor())
                assertTrue("The editor must accept focus.", field.requestFocus())

                val editorInfo = EditorInfo()
                val connection = field.onCreateInputConnection(editorInfo)
                assertNotNull("Android must receive a real InputConnection.", connection)
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    assertTrue(
                        "The IME must be asked not to learn from this field.",
                        editorInfo.imeOptions and EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING != 0
                    )
                }
                assertTrue("The native field must allow the system keyboard.", field.showSoftInputOnFocus)
                assertTrue("The editor must retain normal native cursor behavior.", field.isCursorVisible)
                connection?.commitText(" — قصيدة كاملة", 1)
                assertTrue(
                    "The system InputConnection must be able to insert composed text.",
                    field.text.toString().contains("قصيدة كاملة")
                )
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun systemEditorPreservesArabicSelectionAndPastesLongPoemFromAndroidClipboard() {
        val scenario = launchPausedClock()
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarSystemEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    textDirection = View.TEXT_DIRECTION_RTL
                }
                root.addView(field, ViewGroup.LayoutParams(640, 220))
                assertTrue("The editor must accept focus before selection and paste.", field.requestFocus())

                field.setText("هذا نص تجريبي")
                field.setSelection(4, 6)
                val connection = field.onCreateInputConnection(EditorInfo())
                assertNotNull("Android must create an InputConnection for the focused editor.", connection)
                connection?.commitText("مُشَكَّل", 1)
                assertEquals(
                    "The selected Arabic range must be replaced exactly while preserving surrounding text.",
                    "هذا مُشَكَّل تجريبي",
                    field.text.toString()
                )

                val longPoem = List(100) {
                    "قَدْ أَشْرَقَ الصُّبْحُ فِي قَلْبِي وَأَزْهَرَتِ الْكَلِمَاتُ"
                }.joinToString("\n")
                val clipboard = activity.getSystemService(ClipboardManager::class.java)
                clipboard.setPrimaryClip(ClipData.newPlainText("قصيدة", longPoem))
                assertEquals(
                    "The system clipboard must expose the complete Arabic poem before paste.",
                    longPoem,
                    clipboard.primaryClip?.getItemAt(0)?.coerceToText(activity)?.toString()
                )

                field.setText("")
                assertTrue("The editor must regain focus before the native paste action.", field.requestFocus())
                field.setSelection(0)
                assertTrue(
                    "The native Android paste action must accept a long Arabic poem from the system clipboard.",
                    field.onTextContextMenuItem(android.R.id.paste)
                )
                assertEquals("A native paste must preserve the entire multiline Arabic poem.", longPoem, field.text.toString())
            }
        } finally {
            scenario.close()
        }
    }
}
