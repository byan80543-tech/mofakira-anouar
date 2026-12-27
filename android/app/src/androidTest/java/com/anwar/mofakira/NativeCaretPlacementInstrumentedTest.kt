package com.anwar.mofakira

import android.content.ClipData
import android.content.ClipboardManager
import android.text.InputType
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeCaretPlacementInstrumentedTest {
    @Test
    fun systemImeConnectionSupportsArabicCompositionAndNoPersonalizedLearningFlag() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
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
                assertTrue("The system InputConnection must be able to insert composed text.",
                    field.text.toString().contains("قصيدة كاملة"))
            }
        } finally {
            scenario.close()
        }
    }
    @Test
    fun systemEditorPreservesArabicSelectionAndPastesLongPoemFromAndroidClipboard() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    textDirection = View.TEXT_DIRECTION_RTL
                }
                root.addView(field, ViewGroup.LayoutParams(640, 220))
                assertTrue(field.requestFocus())

                field.setText("هذا نص تجريبي")
                field.setSelection(4, 8)
                val connection = field.onCreateInputConnection(EditorInfo())
                assertNotNull(connection)
                connection?.commitText("مُشَكَّل", 1)
                assertTrue(
                    "The Android editor must replace the selected Arabic range without losing diacritics.",
                    field.text.toString().contains("مُشَكَّل")
                )

                val longPoem = List(100) {
                    "قَدْ أَشْرَقَ الصُّبْحُ فِي قَلْبِي وَأَزْهَرَتِ الْكَلِمَاتُ"
                }.joinToString("\\n")
                val clipboard = activity.getSystemService(ClipboardManager::class.java)
                clipboard.setPrimaryClip(ClipData.newPlainText("قصيدة", longPoem))
                field.setText("")
                assertTrue(
                    "The native Android paste action must accept a long Arabic poem from the system clipboard.",
                    field.onTextContextMenuItem(android.R.id.paste)
                )
                assertEquals(longPoem, field.text.toString())
            }
        } finally {
            scenario.close()
        }
    }

}
