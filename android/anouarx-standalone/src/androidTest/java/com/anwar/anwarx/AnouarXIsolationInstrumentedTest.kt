package com.anwar.anwarx

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnouarXIsolationInstrumentedTest {
    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun packageIsIndependentAndRequestsNoInternetPermission() {
        assertEquals("com.anwar.anouarx", context.packageName)
        val info = context.packageManager.getPackageInfo(
            context.packageName,
            PackageManager.GET_PERMISSIONS
        )
        assertFalse(info.requestedPermissions?.contains(Manifest.permission.INTERNET) == true)
        assertNotNull(context.packageManager.getLaunchIntentForPackage(context.packageName))
        assertTrue(runCatching {
            Class.forName("com.anwar.mofakira.NativeNotebookActivity", false, context.classLoader)
        }.isFailure)
    }

    @Test
    fun onlyAnouarXDocumentMimeTypesAreAdvertised() {
        val supported = listOf(
            "application/vnd.anouarx.document+json",
            "application/vnd.anwar.paper+json"
        )
        for (mime in supported) {
            val intent = Intent(Intent.ACTION_VIEW)
                .setDataAndType(Uri.parse("content://anouarx-test/document"), mime)
                .addCategory(Intent.CATEGORY_DEFAULT)
            val matches = context.packageManager.queryIntentActivities(
                intent,
                PackageManager.MATCH_DEFAULT_ONLY
            )
            assertTrue("No handler for $mime", matches.any {
                it.activityInfo.packageName == context.packageName &&
                    it.activityInfo.name.endsWith(".AnouarXActivity")
            })
        }
        val genericJson = Intent(Intent.ACTION_VIEW)
            .setDataAndType(Uri.parse("content://anouarx-test/document"), "application/json")
            .addCategory(Intent.CATEGORY_DEFAULT)
        val broadMatches = context.packageManager.queryIntentActivities(
            genericJson,
            PackageManager.MATCH_DEFAULT_ONLY
        )
        assertFalse(broadMatches.any { it.activityInfo.packageName == context.packageName })
    }
}
