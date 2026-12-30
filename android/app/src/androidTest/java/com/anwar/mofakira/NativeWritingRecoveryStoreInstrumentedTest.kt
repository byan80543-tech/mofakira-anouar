package com.anwar.mofakira

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class NativeWritingRecoveryStoreInstrumentedTest {
    @Test
    fun isolatedRecoverySnapshotLeavesExistingEncryptedDocumentBytesUntouched() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val originalName = "writing-recovery-isolation-test"
        val originalDirectory = File(context.filesDir, "anwar-native-encrypted-documents")
        val originalFile = File(originalDirectory, "$originalName.enc")
        val originalBackup = File(originalDirectory, "$originalName.backup.enc")
        val originalText = "المسودة الأصلية التي يجب أن تبقى كما هي."
        val recoveryText = "مساحة كتابة مستقلة بمفتاح محلي منفصل."

        try {
            NativeEncryptedFileStore.writeText(context, originalName, originalText)
            assertEquals(originalText, NativeEncryptedFileStore.readText(context, originalName))
            val before = originalFile.readBytes()

            NativeWritingRecoveryStore.writeSnapshot(context, recoveryText)

            assertEquals(recoveryText, NativeWritingRecoveryStore.readSnapshot(context))
            assertArrayEquals(
                "The isolated recovery store must never rewrite the original encrypted file.",
                before,
                originalFile.readBytes()
            )
            assertTrue(
                "The original encrypted document must not be renamed or removed.",
                originalFile.exists()
            )
            if (originalBackup.exists()) {
                assertEquals(originalText, NativeEncryptedFileStore.readBackupText(context, originalName))
            }
        } finally {
            runCatching { NativeWritingRecoveryStore.removeSnapshot(context) }
            runCatching { NativeEncryptedFileStore.remove(context, originalName) }
        }
    }

    @Test
    fun emptyRecoverySpaceCanBeOpenedWithoutReplacingAnyOriginalStore() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        NativeWritingRecoveryStore.removeSnapshot(context)

        assertFalse(NativeWritingRecoveryStore.hasSnapshot(context))
        assertEquals(null, NativeWritingRecoveryStore.readSnapshot(context))
        assertFalse(NativeWritingRecoveryStore.hasSnapshot(context))
    }
}
