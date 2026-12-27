package com.anwar.mofakira

import android.text.InputType
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnwarKeyboardDefenseInstrumentedTest {
    @Test
    fun systemImeFieldUsesNativeConnectionWithoutEnteringProtectedFieldPath() {
        val scenario = ActivityScenario.launch(NativeProsodyClockActivity::class.java)
        try {
            scenario.onActivity { activity ->
                val root = activity.findViewById<ViewGroup>(android.R.id.content)
                val field = AnwarSystemEditText(activity).apply {
                    isFocusableInTouchMode = true
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    setText("قصيدة عربية")
                }
                root.addView(field, ViewGroup.LayoutParams(640, 160))
                assertTrue(field.requestFocus())
                val info = EditorInfo()
                assertNotNull(field.onCreateInputConnection(info))
                assertTrue(field.showSoftInputOnFocus)
                assertTrue(field.onCheckIsTextEditor())
                assertFalse(
                    "Ordinary system-IME fields must not enter the legacy protected-keyboard trust path.",
                    AnwarKeyboardDefense.isTrustedField(activity, field)
                )
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    assertTrue(
                        info.imeOptions and EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING != 0
                    )
                }
            }
        } finally {
            scenario.close()
        }
    }
}
