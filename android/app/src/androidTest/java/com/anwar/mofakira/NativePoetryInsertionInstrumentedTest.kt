package com.anwar.mofakira

import android.graphics.Color
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativePoetryInsertionInstrumentedTest {
    @Test
    fun verseReplacesTheSavedCaretRangeAfterToolbarTakesFocus() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val editor = AnwarSystemEditText(activity).apply {
                    isFocusable = true
                    isFocusableInTouchMode = true
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    textDirection = View.TEXT_DIRECTION_RTL
                    setText("قبل\nقديم\nبعد")
                }
                val toolbarAction = Button(activity).apply {
                    text = "إدراج"
                    isFocusable = true
                    isFocusableInTouchMode = true
                }
                root.addView(editor, ViewGroup.LayoutParams(640, 260))
                root.addView(toolbarAction, ViewGroup.LayoutParams(180, 72))

                assertTrue(editor.requestFocus())
                editor.setSelection(4, 8)
                val savedRange = NativePoetryInsertion.captureSelection(editor)
                assertEquals(4, savedRange.first)
                assertEquals(8, savedRange.second)

                editor.clearFocus()
                assertTrue(toolbarAction.requestFocus())

                assertTrue(
                    NativePoetryInsertion.insertAtSelection(
                        editor = editor,
                        selection = savedRange,
                        sadr = "شطر أول",
                        ajuz = "شطر ثانٍ",
                        labelColor = Color.BLACK
                    )
                )

                assertEquals(
                    "قبل\nالصدر: شطر أول\nالعجز: شطر ثانٍ\nبعد",
                    editor.text.toString()
                )
                assertEquals(editor.text.indexOf("\nبعد"), editor.selectionStart)
                assertTrue("The document must regain focus after insertion.", editor.hasFocus())
                assertNotNull(
                    "The inserted verse remains styled as a native paragraph.",
                    editor.text.getSpans(0, editor.text.length, android.text.style.AlignmentSpan::class.java)
                        .firstOrNull()
                )
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun savedCollapsedCaretSurvivesFocusLossAndInsertsAtItsOriginalPosition() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val editor = AnwarSystemEditText(activity).apply {
                    isFocusable = true
                    isFocusableInTouchMode = true
                    setText("أول\nآخر")
                }
                val toolbarAction = Button(activity).apply {
                    isFocusable = true
                    isFocusableInTouchMode = true
                }
                root.addView(editor, ViewGroup.LayoutParams(640, 240))
                root.addView(toolbarAction, ViewGroup.LayoutParams(120, 64))

                assertTrue(editor.requestFocus())
                editor.setSelection(4)
                val savedCaret = NativePoetryInsertion.captureSelection(editor)
                editor.clearFocus()
                assertTrue(toolbarAction.requestFocus())

                NativePoetryInsertion.insertAtSelection(
                    editor = editor,
                    selection = savedCaret,
                    sadr = "بيت",
                    ajuz = "",
                    labelColor = Color.BLACK
                )

                assertEquals("أول\nالصدر: بيت\nالعجز: \nآخر", editor.text.toString())
                assertEquals(editor.text.indexOf("العجز: ") + "العجز: ".length, editor.selectionStart)
                assertTrue(editor.hasFocus())
            }
        } finally {
            scenario.close()
        }
    }
}
