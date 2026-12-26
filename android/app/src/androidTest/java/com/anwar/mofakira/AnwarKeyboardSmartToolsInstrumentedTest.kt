package com.anwar.mofakira

import android.content.ClipboardManager
import android.content.Context
import android.text.InputType
import android.text.method.PasswordTransformationMethod
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.atomic.AtomicReference
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnwarKeyboardSmartToolsInstrumentedTest {
    @Test
    fun quickEditToolsProvideUndoRedoAndClipboardWithoutEscapingProtection() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val fieldRef = AtomicReference<AnwarLockedEditText>()
        val keyboardRef = AtomicReference<AnwarInAppKeyboard>()
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                }
                root.addView(field, ViewGroup.LayoutParams(640, 120))
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                // Simulate a restored draft that arrives after the field was attached.
                field.setText("أنوار")
                assertTrue("The protected editor must receive focus.", field.requestFocus())
                keyboard.showFor(field)
                fieldRef.set(field)
                keyboardRef.set(keyboard)
                assertTrue("The normal keyboard must open before tools are tested.", keyboard.isPanelShowing)
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(150L)

            scenario.onActivity { activity ->
                val keyboard = requireNotNull(keyboardRef.get())
                val toolsToggle = findKey(keyboard.panelForInstrumentation, "أدوات")
                assertNotNull("The smart-tools toggle must be visible.", toolsToggle)
                assertTrue(requireNotNull(toolsToggle).performClick())
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(150L)

            scenario.onActivity { activity ->
                val field = requireNotNull(fieldRef.get())
                val keyboard = requireNotNull(keyboardRef.get())
                assertTrue("The tools strip must expand.", keyboard.toolsExpandedForInstrumentation)

                field.append("X")
                field.setSelection(field.text.length)

                var panel = keyboard.panelForInstrumentation
                assertTrue("Undo must be present for ordinary text fields.", requireNotNull(findKey(panel, "تراجع")).performClick())
                assertEquals("أنوار", field.text.toString())

                panel = keyboard.panelForInstrumentation
                assertTrue("Redo must be present for ordinary text fields.", requireNotNull(findKey(panel, "إعادة")).performClick())
                assertEquals("أنوارX", field.text.toString())

                field.setSelection(0, 2)
                panel = keyboard.panelForInstrumentation
                assertTrue("Copy must be available for ordinary text fields.", requireNotNull(findKey(panel, "نسخ")).performClick())
                val clipboard = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                assertEquals("أن", clipboard.primaryClip?.getItemAt(0)?.coerceToText(activity)?.toString())

                panel = keyboard.panelForInstrumentation
                assertTrue("Cut must be available for ordinary text fields.", requireNotNull(findKey(panel, "قص")).performClick())
                assertEquals("وارX", field.text.toString())

                panel = keyboard.panelForInstrumentation
                assertTrue("Paste must be available for ordinary text fields.", requireNotNull(findKey(panel, "لصق")).performClick())
                assertEquals("أنوارX", field.text.toString())
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun arabicHamzaLettersAreAvailableAndWritingTapTogglesThePanel() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val fieldRef = AtomicReference<AnwarLockedEditText>()
        val keyboardRef = AtomicReference<AnwarInAppKeyboard>()
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                }
                root.addView(field, ViewGroup.LayoutParams(640, 120))
                assertTrue(field.requestFocus())
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                field.setOnClickListener { keyboard.toggleFor(field) }
                field.performClick()
                fieldRef.set(field)
                keyboardRef.set(keyboard)
                assertTrue("The first writing-area tap must open the local keyboard.", keyboard.isPanelShowing)
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(150L)

            scenario.onActivity {
                val field = requireNotNull(fieldRef.get())
                val keyboard = requireNotNull(keyboardRef.get())
                for (letter in listOf("أ", "إ", "آ")) {
                    val key = findKey(keyboard.panelForInstrumentation, letter)
                    assertNotNull("The Arabic keyboard must include $letter.", key)
                    assertTrue(requireNotNull(key).performClick())
                }
                assertEquals("أإآ", field.text.toString())
                field.performClick()
                assertFalse("The second writing-area tap must hide the keyboard.", keyboard.isPanelShowing)
                field.performClick()
                assertTrue("The next tap must reopen the keyboard.", keyboard.isPanelShowing)
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun switchingBetweenWritingFieldsKeepsTheKeyboardOpenAndRetargetsKeys() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val firstRef = AtomicReference<AnwarLockedEditText>()
        val secondRef = AtomicReference<AnwarLockedEditText>()
        val keyboardRef = AtomicReference<AnwarInAppKeyboard>()
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val container = LinearLayout(activity).apply {
                    orientation = LinearLayout.VERTICAL
                }
                root.addView(container, ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ))
                val first = AnwarLockedEditText(activity).apply { isFocusableInTouchMode = true }
                val second = AnwarLockedEditText(activity).apply { isFocusableInTouchMode = true }
                container.addView(first, LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, 120
                ))
                container.addView(second, LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, 120
                ))
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(first, second)
                first.setOnClickListener { keyboard.toggleFor(first) }
                second.setOnClickListener { keyboard.toggleFor(second) }
                assertTrue(first.requestFocus())
                first.performClick()
                assertTrue(keyboard.isPanelShowing)
                firstRef.set(first)
                secondRef.set(second)
                keyboardRef.set(keyboard)
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(150L)

            scenario.onActivity {
                val second = requireNotNull(secondRef.get())
                val keyboard = requireNotNull(keyboardRef.get())
                assertTrue(second.requestFocus())
                assertTrue("The second writing field must own focus.", second.hasFocus())
                second.performClick()
                assertTrue("Changing writing fields must keep the keyboard open.", keyboard.isPanelShowing)
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(150L)

            scenario.onActivity {
                val first = requireNotNull(firstRef.get())
                val second = requireNotNull(secondRef.get())
                val keyboard = requireNotNull(keyboardRef.get())
                assertTrue("The keyboard must remain targeted at the second field.", second.hasFocus())
                val hamza = findKey(keyboard.panelForInstrumentation, "أ")
                assertNotNull(hamza)
                assertTrue(requireNotNull(hamza).performClick())
                assertEquals("", first.text.toString())
                assertEquals("أ", second.text.toString())
            }
        } finally {
            scenario.close()
        }
    }

    @Test
    fun passwordFieldsNeverExposeClipboardOrHistoryTools() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        val keyboardRef = AtomicReference<AnwarInAppKeyboard>()
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarLockedEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                    transformationMethod = PasswordTransformationMethod.getInstance()
                    setText("نص سري")
                }
                root.addView(field, ViewGroup.LayoutParams(640, 120))
                assertTrue("The protected password field must receive focus.", field.requestFocus())
                val keyboard = AnwarInAppKeyboard(activity)
                keyboard.attachManually(field)
                keyboard.showFor(field)
                keyboardRef.set(keyboard)
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(150L)

            scenario.onActivity {
                val keyboard = requireNotNull(keyboardRef.get())
                val toggle = findKey(keyboard.panelForInstrumentation, "أدوات")
                assertNotNull("The keyboard tools toggle should still be available.", toggle)
                assertTrue(requireNotNull(toggle).performClick())
            }

            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            Thread.sleep(150L)

            scenario.onActivity {
                val keyboard = requireNotNull(keyboardRef.get())
                val panel = keyboard.panelForInstrumentation
                assertTrue("The protected tools panel must remain expanded.", keyboard.toolsExpandedForInstrumentation)
                assertNull("Password fields must not expose undo history.", findKey(panel, "تراجع"))
                assertNull("Password fields must not expose redo history.", findKey(panel, "إعادة"))
                assertNull("Password fields must not expose copy.", findKey(panel, "نسخ"))
                assertNull("Password fields must not expose cut.", findKey(panel, "قص"))
                assertNull("Password fields must not expose paste.", findKey(panel, "لصق"))
            }
        } finally {
            scenario.close()
        }
    }

    private fun findKey(root: View?, label: String): TextView? {
        if (root == null) return null
        if (root is TextView && root.text?.toString() == label) return root
        if (root is ViewGroup) {
            for (index in 0 until root.childCount) {
                findKey(root.getChildAt(index), label)?.let { return it }
            }
        }
        return null
    }
}
