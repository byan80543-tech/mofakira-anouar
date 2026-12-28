package com.anwar.mofakira

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class NativeEncryptedFileStoreInstrumentedTest {
    @Test
    fun largeDocumentIsEncryptedVerifiedAndRecoversItsPreviousCopy() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val name = "instrumented-long-writing-document"
        val first = buildString {
            repeat(4_000) { append("سطر عربي طويل للاختبار والتحقق من سلامة الحفظ المشفر\n") }
        }
        val second = first + "النهاية الجديدة\n"

        try {
            NativeEncryptedFileStore.writeText(context, name, first)
            assertEquals(first, NativeEncryptedFileStore.readText(context, name))

            NativeEncryptedFileStore.writeText(context, name, second)
            assertEquals(second, NativeEncryptedFileStore.readText(context, name))
            assertEquals(first, NativeEncryptedFileStore.readBackupText(context, name))

            val primary = File(
                File(context.filesDir, "anwar-native-encrypted-documents"),
                "$name.enc"
            )
            primary.writeText("ملف تالف عمداً")

            // A failed primary authentication exposes only the last verified
            // encrypted copy; it never treats corruption as an empty document.
            assertEquals(first, NativeEncryptedFileStore.readText(context, name))
        } finally {
            NativeEncryptedFileStore.remove(context, name)
        }

        assertFalse(
            File(
                File(context.filesDir, "anwar-native-encrypted-documents"),
                "$name.enc"
            ).exists()
        )
    }
}
