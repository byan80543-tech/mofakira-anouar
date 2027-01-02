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
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.SecretKey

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
    fun legacyV1RecoverySnapshotRemainsReadableAndNewWritesUseAadBoundV2() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val directory = File(context.filesDir, "anwar-native-writing-recovery")
        val primary = File(directory, "writing-draft.enc")
        val backup = File(directory, "writing-draft.backup.enc")
        val legacyText = "نسخة استرداد قديمة يجب أن تبقى قابلة للقراءة."
        val replacementText = "نسخة الاسترداد الجديدة مرتبطة بسياق مخزنها."

        try {
            // Create the existing, dedicated Android Keystore key without replacing it.
            NativeWritingRecoveryStore.writeSnapshot(context, "bootstrap")
            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = keyStore.getKey(
                "anwar_native_writing_recovery_aes_gcm_v1", null
            ) as SecretKey

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key)
            val iv = cipher.iv
            val plaintext = legacyText.toByteArray(StandardCharsets.UTF_8)
            val ciphertext = cipher.doFinal(plaintext)
            try {
                primary.outputStream().use { output ->
                    output.write("ANWREC1".toByteArray(StandardCharsets.US_ASCII))
                    output.write(iv)
                    output.write(ciphertext)
                }
            } finally {
                iv.fill(0)
                plaintext.fill(0)
                ciphertext.fill(0)
            }

            assertEquals(legacyText, NativeWritingRecoveryStore.readSnapshot(context))

            NativeWritingRecoveryStore.writeSnapshot(context, replacementText)
            assertEquals(replacementText, NativeWritingRecoveryStore.readSnapshot(context))
            assertTrue(backup.isFile)
            assertTrue(
                "The pre-existing V1 recovery snapshot must remain intact as the backup.",
                backup.readBytes().copyOfRange(0, 7)
                    .contentEquals("ANWREC1".toByteArray(StandardCharsets.US_ASCII))
            )
            assertTrue(
                "New recovery snapshots must use the AAD-bound V2 marker.",
                primary.readBytes().copyOfRange(0, 7)
                    .contentEquals("ANWREC2".toByteArray(StandardCharsets.US_ASCII))
            )

            val validV2 = primary.readBytes()
            val downgraded = validV2.copyOf().apply {
                "ANWREC1".toByteArray(StandardCharsets.US_ASCII).copyInto(this, 0)
            }
            val heldBackup = File(directory, "writing-draft.backup-held")
            assertTrue("The verified legacy backup must be movable for this isolated downgrade probe.", backup.renameTo(heldBackup))
            try {
                primary.writeBytes(downgraded)
                assertTrue(
                    "Removing the V2 marker must not bypass its authenticated associated data.",
                    runCatching { NativeWritingRecoveryStore.readSnapshot(context) }.isFailure
                )
            } finally {
                primary.writeBytes(validV2)
                assertTrue("The verified legacy backup must be restored after the downgrade probe.", heldBackup.renameTo(backup))
                validV2.fill(0)
                downgraded.fill(0)
            }
        } finally {
            runCatching { NativeWritingRecoveryStore.removeSnapshot(context) }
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
