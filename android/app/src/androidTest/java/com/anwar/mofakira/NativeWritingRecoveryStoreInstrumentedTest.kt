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

    @Test
    fun gcmAuthenticationFailureRestoresOnlyTheLastVerifiedRecoverySnapshot() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val first = "المسودة الأولى التي اجتازت التحقق."
        val second = "المسودة الثانية التي سنفسد تشفيرها عمداً."
        val primary = File(
            File(context.filesDir, "anwar-native-writing-recovery"),
            "writing-draft.enc"
        )

        try {
            NativeWritingRecoveryStore.writeSnapshot(context, first)
            NativeWritingRecoveryStore.writeSnapshot(context, second)
            val damaged = primary.readBytes()
            val payloadOffset = 7 + 12
            assertTrue(damaged.size > payloadOffset + 16)
            damaged[payloadOffset + 2] = (damaged[payloadOffset + 2].toInt() xor 0x04).toByte()
            primary.writeBytes(damaged)

            assertEquals(first, NativeWritingRecoveryStore.readSnapshot(context))
            assertArrayEquals(
                "Recovery must not silently rewrite or promote the unauthenticated primary.",
                damaged,
                primary.readBytes()
            )
            assertTrue(
                "A failed primary authentication must block a new recovery write.",
                runCatching {
                    NativeWritingRecoveryStore.writeSnapshot(context, "مسودة ثالثة")
                }.isFailure
            )
            assertEquals(first, NativeWritingRecoveryStore.readSnapshot(context))
        } finally {
            runCatching { NativeWritingRecoveryStore.removeSnapshot(context) }
        }
    }
}
