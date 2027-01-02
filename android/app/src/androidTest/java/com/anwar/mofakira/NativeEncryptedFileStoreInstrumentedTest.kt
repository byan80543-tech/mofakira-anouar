package com.anwar.mofakira

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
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

    @Test
    fun ciphertextBitFlipFailsAuthenticationAndUsesOnlyTheVerifiedBackup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val name = "instrumented-gcm-payload-tamper"
        val first = buildString {
            repeat(2_000) { append("النص الأصلي الذي يجب ألا يتغير عند فشل المصادقة.\\n") }
        }
        val second = first + "نسخة أحدث."
        val primary = File(
            File(context.filesDir, "anwar-native-encrypted-documents"),
            "$name.enc"
        )

        try {
            NativeEncryptedFileStore.writeText(context, name, first)
            NativeEncryptedFileStore.writeText(context, name, second)
            val damaged = primary.readBytes()
            val payloadOffset = 8 + 12
            assertTrue("The encrypted file must contain payload and a GCM tag.", damaged.size > payloadOffset + 16)
            damaged[payloadOffset + 3] = (damaged[payloadOffset + 3].toInt() xor 0x01).toByte()
            primary.writeBytes(damaged)

            assertEquals("Only the prior authenticated generation may be returned.", first,
                NativeEncryptedFileStore.readText(context, name))
            assertTrue("A read must not rewrite the rejected primary.", damaged.contentEquals(primary.readBytes()))
            assertTrue(
                "A new save must not promote or overwrite a primary that failed GCM authentication.",
                runCatching { NativeEncryptedFileStore.writeText(context, name, "نسخة غير معتمدة") }.isFailure
            )
            assertEquals(first, NativeEncryptedFileStore.readText(context, name))
        } finally {
            NativeEncryptedFileStore.remove(context, name)
        }
    }


    @Test
    fun ciphertextCannotBeMovedToAnotherLogicalDocumentName() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val sourceName = "instrumented-aad-source"
        val destinationName = "instrumented-aad-destination"
        val root = File(context.filesDir, "anwar-native-encrypted-documents")
        val source = File(root, "$sourceName.enc")
        val destination = File(root, "$destinationName.enc")

        try {
            NativeEncryptedFileStore.writeText(context, sourceName, "محتوى خاص مرتبط باسم المستند")
            source.copyTo(destination, overwrite = true)
            val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = store.getKey("anwar_native_document_files_aes_gcm_v1", null) as SecretKey

            assertTrue(
                "Ciphertext copied to a different logical name must fail AAD authentication.",
                runCatching {
                    NativeEncryptedFileStore.read(context, destinationName, key)
                }.isFailure
            )
            assertEquals(
                "محتوى خاص مرتبط باسم المستند",
                NativeEncryptedFileStore.readText(context, sourceName)
            )
        } finally {
            NativeEncryptedFileStore.remove(context, sourceName)
            NativeEncryptedFileStore.remove(context, destinationName)
        }
    }

    @Test
    fun legacyV1FilesRemainReadableAndNewWritesUpgradeToAadBoundV2() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val name = "instrumented-v1-to-v2-migration"
        val root = File(context.filesDir, "anwar-native-encrypted-documents")
        val primary = File(root, "$name.enc")
        val legacyText = "مسودة قديمة يجب أن تبقى قابلة للقراءة بعد التحديث."
        val replacementText = "المسودة الجديدة تستخدم تنسيق V2 المرتبط باسم المستند."

        try {
            // Create the dedicated Keystore key using the production path.
            NativeEncryptedFileStore.writeText(context, name, "bootstrap")
            val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = store.getKey("anwar_native_document_files_aes_gcm_v1", null) as SecretKey

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key)
            val iv = cipher.iv
            val plaintext = legacyText.toByteArray(StandardCharsets.UTF_8)
            val ciphertext = cipher.doFinal(plaintext)
            try {
                primary.outputStream().use { output ->
                    output.write("ANWFDOC1".toByteArray(StandardCharsets.US_ASCII))
                    output.write(iv)
                    output.write(ciphertext)
                }
            } finally {
                iv.fill(0)
                plaintext.fill(0)
                ciphertext.fill(0)
            }

            assertEquals(legacyText, NativeEncryptedFileStore.readText(context, name))

            NativeEncryptedFileStore.writeText(context, name, replacementText)
            assertEquals(replacementText, NativeEncryptedFileStore.readText(context, name))
            assertEquals(legacyText, NativeEncryptedFileStore.readBackupText(context, name))
            assertTrue(
                "Every newly written document must use the AAD-bound V2 file marker.",
                primary.readBytes().copyOfRange(0, 8)
                    .contentEquals("ANWFDOC2".toByteArray(StandardCharsets.US_ASCII))
            )
        } finally {
            NativeEncryptedFileStore.remove(context, name)
        }
    }

    @Test
    fun truncatedGcmTagIsRejectedAndFallsBackToTheVerifiedBackup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val name = "instrumented-gcm-truncated-tag"
        val first = "نسخة سليمة سابقة محفوظة بتشفير موثّق."
        val second = "نسخة أحدث يجب ألا تُقرأ بعد قطع وسم المصادقة."
        val primary = File(
            File(context.filesDir, "anwar-native-encrypted-documents"),
            "$name.enc"
        )

        try {
            NativeEncryptedFileStore.writeText(context, name, first)
            NativeEncryptedFileStore.writeText(context, name, second)
            val complete = primary.readBytes()
            assertTrue(complete.size > 8 + 12 + 16)
            primary.writeBytes(complete.copyOf(complete.size - 1))

            assertEquals(first, NativeEncryptedFileStore.readText(context, name))
        } finally {
            NativeEncryptedFileStore.remove(context, name)
        }
    }
}
