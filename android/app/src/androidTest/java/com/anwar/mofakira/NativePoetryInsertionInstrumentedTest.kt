package com.anwar.mofakira

import android.content.Intent
import android.graphics.Color
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativePoetryInsertionInstrumentedTest {
    private fun launchPausedClock(): ActivityScenario<NativeProsodyClockActivity> {
        val targetContext = InstrumentationRegistry.getInstrumentation().targetContext
        val intent = Intent(targetContext, NativeProsodyClockActivity::class.java).apply {
            putExtra(NativeProsodyClockActivity.EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST, true)
        }
        return ActivityScenario.launch(intent)
    }

    @Test
    fun verseReplacesTheSavedCaretRangeAfterToolbarTakesFocus() {
        val scenario = launchPausedClock()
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
                    "قبل\nشطر أول … شطر ثانٍ\nبعد",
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
        val scenario = launchPausedClock()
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

                assertEquals("أول\nبيت\nآخر", editor.text.toString())
                assertEquals(editor.text.indexOf("بيت") + "بيت".length, editor.selectionStart)
                assertTrue(editor.hasFocus())
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun inlineComposerReplacesTheEditorAtItsPositionAndExpandsBothOneLineFields() {
        val scenario = launchPausedClock()
        try {
            scenario.onActivity { activity ->
                val page = android.widget.LinearLayout(activity).apply {
                    orientation = android.widget.LinearLayout.VERTICAL
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                }
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                root.addView(page, ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ))
                val before = android.widget.TextView(activity).apply { text = "بداية النص" }
                val editor = AnwarSystemEditText(activity).apply { setText("قبل موضع الإدراج وبعده") }
                val after = android.widget.TextView(activity).apply { text = "نهاية الصفحة" }
                page.addView(before)
                page.addView(editor, ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ))
                page.addView(after)

                assertTrue(editor.requestFocus())
                editor.setSelection(4)
                val keyboard = AnwarInAppKeyboard(activity)
                assertTrue(NativePoetryInsertion.showInlineComposer(
                    activity, editor, keyboard, 4 to 4
                ))

                val host = page.getChildAt(1) as ViewGroup
                assertEquals("anwar-inline-poetry-host", host.tag)
                val sadr = findTaggedView(host, "anwar-inline-poetry-sadr") as AnwarSystemEditText
                val ajuz = findTaggedView(host, "anwar-inline-poetry-ajuz") as AnwarSystemEditText
                assertTrue(sadr.isSingleLine)
                assertTrue(ajuz.isSingleLine)
                assertEquals(1, sadr.maxLines)
                assertEquals(1, ajuz.maxLines)

                val initialWidth = sadr.layoutParams.width
                sadr.setText("هذا شطر طويل جداً لا ينبغي تقسيمه إلى أسطر مهما امتد ".repeat(4))
                assertTrue(sadr.layoutParams.width > initialWidth)
                ajuz.setText("وهذا عجز طويل يبقى في خانة واحدة".repeat(3))
                assertTrue(ajuz.layoutParams.width > initialWidth)

                val insert = findTaggedView(host, "anwar-inline-poetry-insert") as View
                insert.performClick()
                assertTrue(page.getChildAt(1) === editor)
                assertTrue(editor.text.toString().contains("هذا شطر طويل"))
                assertTrue(editor.text.toString().contains(" … "))
                keyboard.dispose()
            }
        } finally {
            scenario.close()
        }
    }

    private fun findTaggedView(root: View, expectedTag: String): View? {
        if (root.tag == expectedTag) return root
        if (root !is ViewGroup) return null
        for (index in 0 until root.childCount) {
            findTaggedView(root.getChildAt(index), expectedTag)?.let { return it }
        }
        return null
    }

}
