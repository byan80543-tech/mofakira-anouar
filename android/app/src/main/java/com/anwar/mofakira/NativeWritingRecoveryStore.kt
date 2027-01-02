package com.anwar.mofakira

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.system.Os
import java.io.DataInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.FilterOutputStream
import java.io.IOException
import java.io.OutputStream
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.CipherOutputStream
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * A physically and cryptographically separate writing space used only after
 * the original editor key is unavailable. It never reads, renames, or deletes
 * the original encrypted-document directory.
 */
internal object NativeWritingRecoveryStore {
    // V1 remains readable for existing recovery snapshots; all new writes use V2.
    private val MAGIC_V1 = byteArrayOf(0x41, 0x4e, 0x57, 0x52, 0x45, 0x43, 0x31)
    private val MAGIC_V2 = byteArrayOf(0x41, 0x4e, 0x57, 0x52, 0x45, 0x43, 0x32)
    private const val KEY_ALIAS = "anwar_native_writing_recovery_aes_gcm_v1"
    private const val DIRECTORY = "anwar-native-writing-recovery"
    private const val FILE_NAME = "writing-draft"
    private const val IV_LENGTH = 12
    private const val TAG_BITS = 128

    fun hasSnapshot(context: Context): Boolean =
        primaryFile(context).exists() || backupFile(context).exists() ||
            pendingFile(context).exists() || restoreFile(context).exists()

    /** Does not create a key when the recovery space is empty. */
    fun readSnapshot(context: Context): String? {
        val primary = primaryFile(context)
        val backup = backupFile(context)
        if (!primary.exists() && !backup.exists()) return null

        val key = getExistingKey(context)
        val plaintext = if (primary.exists()) {
            try {
                decryptFile(primary, key)
            } catch (primaryError: Exception) {
                if (!backup.exists()) throw primaryError
                decryptFile(backup, key)
            }
        } else {
            decryptFile(backup, key)
        }
        return try {
            String(plaintext, StandardCharsets.UTF_8)
        } finally {
            plaintext.fill(0)
        }
    }

    fun writeSnapshot(context: Context, snapshot: String) {
        directory(context)
        val primary = primaryFile(context)
        val backup = backupFile(context)
        val pending = pendingFile(context)
        val key = getOrCreateKey(context)

        if (primary.exists()) {
            val previous = decryptFile(primary, key)
            previous.fill(0)
        } else if (backup.exists()) {
            val previous = decryptFile(backup, key)
            previous.fill(0)
        }

        val bytes = snapshot.toByteArray(StandardCharsets.UTF_8)
        var backupReady = false
        try {
            encryptFile(pending, bytes, key)
            val verified = decryptFile(pending, key)
            try {
                check(verified.contentEquals(bytes)) {
                    "لم تتطابق مراجعة مساحة الكتابة المستقلة."
                }
            } finally {
                verified.fill(0)
            }

            if (primary.exists()) {
                if (backup.exists() && !backup.delete()) {
                    throw IOException("تعذّر تجهيز نسخة استرداد مساحة الكتابة المستقلة.")
                }
                Os.rename(primary.absolutePath, backup.absolutePath)
                backupReady = true
            }
            Os.rename(pending.absolutePath, primary.absolutePath)
        } catch (error: Exception) {
            pending.delete()
            if (backupReady && backup.exists() && !primary.exists()) {
                runCatching {
                    val restore = restoreFile(context)
                    backup.copyTo(restore, overwrite = true)
                    Os.rename(restore.absolutePath, primary.absolutePath)
                }
            }
            throw error
        } finally {
            bytes.fill(0)
        }
    }

    fun removeSnapshot(context: Context) {
        val primary = primaryFile(context)
        val backup = backupFile(context)
        val pending = pendingFile(context)
        val restore = restoreFile(context)
        if (primary.exists() && !primary.delete()) {
            throw IOException("تعذّر حذف ملف مساحة الكتابة المستقلة.")
        }
        if (backup.exists() && !backup.delete()) {
            throw IOException("تعذّر حذف نسخة استرداد مساحة الكتابة المستقلة.")
        }
        pending.delete()
        restore.delete()
        check(!primary.exists() && !backup.exists()) {
            "لم يكتمل تنظيف مساحة الكتابة المستقلة."
        }
    }

    private fun getExistingKey(context: Context): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return keyStore.getKey(KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException(
                "مفتاح مساحة الكتابة المستقلة غير متاح؛ أبقينا ملفاتها كما هي."
            )
    }

    private fun getOrCreateKey(context: Context): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val directory = directory(context)
        val encryptedFilesRemain = directory.listFiles()?.any { file ->
            file.isFile && (
                file.name.endsWith(".enc") ||
                    file.name.endsWith(".pending") ||
                    file.name.endsWith(".restore-pending")
                )
        } == true
        check(!encryptedFilesRemain) {
            "ملفات مساحة الكتابة المستقلة موجودة لكن مفتاحها المحلي غير متاح؛ لم ننشئ مفتاحاً بديلاً."
        }

        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build()
        generator.init(spec)
        return generator.generateKey()
    }

    private fun encryptFile(target: File, plaintext: ByteArray, key: SecretKey) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        val aad = recoveryAad()
        try {
            cipher.updateAAD(aad)
        } finally {
            aad.fill(0)
        }
        val iv = cipher.iv
        require(iv.size == IV_LENGTH) { "متجه تشفير مساحة الكتابة المستقلة غير صالح." }
        val output = FileOutputStream(target)
        try {
            output.write(MAGIC_V2)
            output.write(iv)
            CipherOutputStream(FlushOnlyOutputStream(output), cipher).use { stream ->
                stream.write(plaintext)
            }
            output.fd.sync()
        } finally {
            output.close()
            iv.fill(0)
        }
    }

    private fun decryptFile(source: File, key: SecretKey): ByteArray {
        val input = DataInputStream(FileInputStream(source))
        var iv: ByteArray? = null
        try {
            val magic = ByteArray(MAGIC_V1.size)
            input.readFully(magic)
            val version = when {
                magic.contentEquals(MAGIC_V1) -> 1
                magic.contentEquals(MAGIC_V2) -> 2
                else -> throw IllegalArgumentException(
                    "صيغة ملف مساحة الكتابة المستقلة غير معروفة."
                )
            }
            val ivBytes = ByteArray(IV_LENGTH)
            input.readFully(ivBytes)
            iv = ivBytes
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, ivBytes))
            if (version == 2) {
                val aad = recoveryAad()
                try {
                    cipher.updateAAD(aad)
                } finally {
                    aad.fill(0)
                }
            }
            // V1 is read-only compatibility; V2 authenticates the recovery-store context.
            // Do not use CipherInputStream for AEAD/GCM: integrity failures
            // must propagate from doFinal before plaintext is returned.
            return AuthenticatedAesGcmInput.decrypt(input, cipher)
        } finally {
            iv?.fill(0)
            runCatching { input.close() }
        }
    }

    private fun recoveryAad(): ByteArray =
        ("anwar-native-writing-recovery-v2|" + DIRECTORY + "|" + FILE_NAME)
            .toByteArray(StandardCharsets.UTF_8)

    private fun directory(context: Context): File =
        File(context.filesDir, DIRECTORY).apply {
            if (!exists() && !mkdirs()) {
                throw IOException("تعذّر إنشاء مساحة الكتابة المستقلة.")
            }
            require(isDirectory) { "مسار مساحة الكتابة المستقلة غير صالح." }
        }

    private fun primaryFile(context: Context): File =
        File(directory(context), "$FILE_NAME.enc")

    private fun backupFile(context: Context): File =
        File(directory(context), "$FILE_NAME.backup.enc")

    private fun pendingFile(context: Context): File =
        File(directory(context), "$FILE_NAME.pending")

    private fun restoreFile(context: Context): File =
        File(directory(context), "$FILE_NAME.restore-pending")

    private class FlushOnlyOutputStream(delegate: OutputStream) :
        FilterOutputStream(delegate) {
        override fun close() {
            flush()
        }
    }
}
