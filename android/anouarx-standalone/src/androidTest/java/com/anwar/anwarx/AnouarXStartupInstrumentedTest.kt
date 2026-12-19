package com.anwar.anwarx

import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Exercises the actual launcher route of the separately installed AnouarX APK.
 * The recovery-provider tests in Memo do not prove that this Activity can open.
 */
@RunWith(AndroidJUnit4::class)
class AnouarXStartupInstrumentedTest {

    @Test
    fun standaloneLauncherShowsItsFirstScreen() {
        val targetContext = InstrumentationRegistry.getInstrumentation().targetContext
        val launchIntent = targetContext.packageManager
            .getLaunchIntentForPackage(targetContext.packageName)

        assertNotNull("AnouarX must expose a launcher intent", launchIntent)
        assertEquals(
            "com.anwar.anwarx.MainActivity",
            launchIntent!!.component?.className
        )

        ActivityScenario.launch<MainActivity>(launchIntent).use { scenario ->
            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            scenario.onActivity { activity ->
                assertFalse("AnouarX closed immediately after launch", activity.isFinishing)
                val content = activity.findViewById<View>(android.R.id.content)
                assertNotNull("Launcher content view must be attached", content)
                val visibleText = collectText(content)
                assertTrue(
                    "The standalone AnouarX opening screen was not rendered: $visibleText",
                    visibleText.any { it.contains("مكتبة النجاة المحلية") }
                )
            }
        }
    }

    private fun collectText(root: View): List<String> {
        val values = mutableListOf<String>()
        fun visit(view: View) {
            if (view is TextView) values += view.text?.toString().orEmpty()
            if (view is ViewGroup) {
                for (index in 0 until view.childCount) visit(view.getChildAt(index))
            }
        }
        visit(root)
        return values
    }
}
