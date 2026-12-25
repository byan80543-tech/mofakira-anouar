package com.anwar.mofakira

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnwarClipboardGuardInstrumentedTest {
    @Test
    fun copiedTextIsClearedAfterItsRetentionWindow() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager

        AnwarClipboardGuard.copy(context, "نص خاص", clearAfterMs = 100L)
        assertEquals("نص خاص", clipboard.primaryClip?.getItemAt(0)?.text?.toString())

        SystemClock.sleep(350L)
        InstrumentationRegistry.getInstrumentation().waitForIdleSync()

        assertNull("The app-owned clipboard item should expire.", clipboard.primaryClip)
    }

    @Test
    fun delayedCleanupDoesNotEraseNewerClipboardContent() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager

        AnwarClipboardGuard.copy(context, "نص قديم", clearAfterMs = 150L)
        SystemClock.sleep(30L)
        clipboard.setPrimaryClip(ClipData.newPlainText("external", "احتفظ بهذا النص"))

        SystemClock.sleep(350L)
        InstrumentationRegistry.getInstrumentation().waitForIdleSync()

        assertEquals(
            "احتفظ بهذا النص",
            clipboard.primaryClip?.getItemAt(0)?.text?.toString()
        )
    }
}
