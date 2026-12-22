package com.anwar.anwarx

import android.content.pm.PackageManager
import android.content.pm.PackageManager.ComponentInfoFlags
import android.os.Build
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Verifies that the independently installed AnouarX APK opens its document
 * reader as the launcher, while its recovery provider remains a separate
 * signed companion route rather than replacing the product identity.
 */
@RunWith(AndroidJUnit4::class)
class AnouarXStartupInstrumentedTest {

    @Suppress("DEPRECATION")
    @Test
    fun standaloneLauncherResolvesToTheDocumentReader() {
        val targetContext = InstrumentationRegistry.getInstrumentation().targetContext
        val packageManager = targetContext.packageManager
        val launchIntent = packageManager.getLaunchIntentForPackage(targetContext.packageName)

        assertNotNull("AnouarX must expose a launcher intent", launchIntent)
        assertEquals(
            "com.anwar.anwarx.AnouarXReaderActivity",
            launchIntent!!.component?.className
        )
        assertEquals(android.content.Intent.ACTION_MAIN, launchIntent.action)
        assertTrue(launchIntent.hasCategory(android.content.Intent.CATEGORY_LAUNCHER))

        val label = packageManager.getApplicationLabel(
            packageManager.getApplicationInfo(targetContext.packageName, 0)
        ).toString()
        assertEquals("AnouarX", label)

        val activityInfo = if (Build.VERSION.SDK_INT >= 33) {
            packageManager.getActivityInfo(
                launchIntent.component!!,
                ComponentInfoFlags.of(0)
            )
        } else {
            packageManager.getActivityInfo(launchIntent.component!!, 0)
        }
        assertTrue("The AnouarX document reader must be the exported app entry", activityInfo.exported)
    }
}
