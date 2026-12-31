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
