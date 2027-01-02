package com.anwar.mofakira

import android.content.Context
import android.os.Build
import android.security.keystore.StrongBoxUnavailableException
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
 * Authenticated, file-backed storage for long native documents.
 *
 * Unlike SharedPreferences, this store has no application-defined document
 * byte limit. AES-GCM authenticates the entire file, writes are verified
 * before an atomic replacement, and the previous verified file is retained
 * as a recovery copy. Actual capacity remains subject to device storage and
 * available process memory at the caller's editing boundary.
 */
internal object NativeEncryptedFileStore {
    // V1 files remain readable for in-place, lossless migration. All new writes use V2,
    // which binds authenticated ciphertext to its logical document name.
    private val MAGIC_V1 = byteArrayOf(0x41, 0x4e, 0x57, 0x46, 0x44, 0x4f, 0x43, 0x31)
    private val MAGIC_V2 = byteArrayOf(0x41, 0x4e, 0x57, 0x46, 0x44, 0x4f, 0x43, 0x32)
    private const val KEY_ALIAS = "anwar_native_document_files_aes_gcm_v1"
    private const val IV_LENGTH = 12
    private const val TAG_BITS = 128
    private const val DIRECTORY = "anwar-native-encrypted-documents"

    internal data class ReadResult(
        val plaintext: ByteArray,
        val recoveredFromBackup: Boolean
    )


    fun hasFiles(context: Context, name: String): Boolean {
        validateName(name)
        return documentFile(context, name).exists() || backupFile(context, name).exists()
    }

    fun readBackup(context: Context, name: String, key: SecretKey): ReadResult? {
        validateName(name)
        val backup = backupFile(context, name)
        if (!backup.exists()) return null
        return ReadResult(decryptFile(backup, key, name), recoveredFromBackup = true)
    }

    fun readBackupText(context: Context, name: String): String? {
        val result = readBackup(context, name, getOrCreateKey(context)) ?: return null
        return try {
            String(result.plaintext, StandardCharsets.UTF_8)
        } finally {
            result.plaintext.fill(0)
        }
    }

    /** Reads the active file and exposes whether authenticated fallback was required. */
    fun read(context: Context, name: String): ReadResult? {
        validateName(name)
        if (!hasFiles(context, name)) return null
        return read(context, name, getOrCreateKey(context))
    }

    fun read(context: Context, name: String, key: SecretKey): ReadResult? {
        validateName(name)
        val primary = documentFile(context, name)
        val backup = backupFile(context, name)
        if (!primary.exists() && !backup.exists()) return null

        if (primary.exists()) {
            try {
                return ReadResult(decryptFile(primary, key, name), recoveredFromBackup = false)
            } catch (primaryError: Exception) {
                if (!backup.exists()) throw primaryError
                return ReadResult(decryptFile(backup, key, name), recoveredFromBackup = true)
            }
        }
        return ReadResult(decryptFile(backup, key, name), recoveredFromBackup = true)
    }

    fun write(context: Context, name: String, plaintext: ByteArray, key: SecretKey) {
        validateName(name)
        val directory = directory(context)
        val primary = documentFile(context, name)
        val backup = backupFile(context, name)
        val pending = File(directory, "$name.pending")
        val backupPending = File(directory, "$name.backup-pending")
        val hadPrevious = primary.exists()
        var backupReady = false

        if (hadPrevious) {
            // Do not replace a document unless its current authenticated
            // primary is readable. Recovery copies are never promoted silently.
            val current = decryptFile(primary, key, name)
            current.fill(0)
        }

        try {
            encryptFile(pending, plaintext, key, name)
            val pendingCheck = decryptFile(pending, key, name)
            try {
                check(pendingCheck.contentEquals(plaintext)) {
                    "لم تتطابق مراجعة ملف المستند المشفر قبل التثبيت."
                }
            } finally {
                pendingCheck.fill(0)
            }

            if (hadPrevious) {
                // The previous primary has already passed authenticated decryption above.
                // Moving it is constant-time filesystem metadata work; copying it would
                // duplicate the entire long document on every autosave.
                Os.rename(primary.absolutePath, backup.absolutePath)
                backupReady = true
            }

            // The pending file was fully decrypted and byte-compared with plaintext
            // immediately above. Atomic rename preserves those exact authenticated bytes,
            // so decrypting the same file again after promotion adds cost but no assurance.
            Os.rename(pending.absolutePath, primary.absolutePath)
        } catch (error: Exception) {
            pending.delete()
            backupPending.delete()
            if (backupReady && backup.exists()) {
                runCatching { restorePrevious(primary, backup, true, name, directory) }
            }
            throw error
        }
    }

    fun remove(context: Context, name: String) {
        validateName(name)
        val primary = documentFile(context, name)
        val backup = backupFile(context, name)
        val pending = File(directory(context), "$name.pending")
        val backupPending = File(directory(context), "$name.backup-pending")
        if (primary.exists() && !primary.delete()) {
            throw IOException("تعذّر حذف ملف المستند المشفر.")
        }
        if (backup.exists() && !backup.delete()) {
            throw IOException("تعذّر حذف نسخة استرداد المستند المشفر.")
        }
        pending.delete()
        backupPending.delete()
        File(directory(context), "$name.restore-pending").delete()
        check(!primary.exists() && !backup.exists()) {
            "لم يكتمل تنظيف ملفات المستند المشفر."
        }
    }

    fun readText(context: Context, name: String): String? {
        val result = read(context, name, getOrCreateKey(context))
        if (result == null) return null
        return try {
            String(result.plaintext, StandardCharsets.UTF_8)
        } finally {
            result.plaintext.fill(0)
        }
    }

    fun writeText(context: Context, name: String, text: String) {
        val bytes = text.toByteArray(StandardCharsets.UTF_8)
        try {
            write(context, name, bytes, getOrCreateKey(context))
        } finally {
            bytes.fill(0)
        }
    }

    private fun restorePrevious(
        primary: File,
        backup: File,
        hadPrevious: Boolean,
        name: String,
        directory: File
    ) {
        if (!hadPrevious || !backup.exists()) {
            primary.delete()
            return
        }
        val restore = File(directory, "$name.restore-pending")
        backup.copyTo(restore, overwrite = true)
        Os.rename(restore.absolutePath, primary.absolutePath)
    }

    private fun encryptFile(target: File, plaintext: ByteArray, key: SecretKey, name: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        val aad = documentAad(name)
        try {
            cipher.updateAAD(aad)
        } finally {
            aad.fill(0)
        }
        val iv = cipher.iv
        require(iv.size == IV_LENGTH) { "متجه تهيئة تشفير المستند غير صالح." }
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

    private fun decryptFile(source: File, key: SecretKey, name: String): ByteArray {
        val input = DataInputStream(FileInputStream(source))
        var iv: ByteArray? = null
        try {
            val magic = ByteArray(MAGIC_V1.size)
            input.readFully(magic)
            val version = when {
                magic.contentEquals(MAGIC_V1) -> 1
                magic.contentEquals(MAGIC_V2) -> 2
                else -> throw IllegalArgumentException("صيغة ملف المستند المشفر غير معروفة.")
            }
            val ivBytes = ByteArray(IV_LENGTH)
            input.readFully(ivBytes)
            iv = ivBytes
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, ivBytes))
            if (version == 2) {
                val aad = documentAad(name)
                try {
                    cipher.updateAAD(aad)
                } finally {
                    aad.fill(0)
                }
            }
            // V1 compatibility is read-only; V2 authenticates the logical filename.
            // Do not use CipherInputStream for AEAD/GCM: integrity failures
            // must propagate from doFinal before plaintext is returned.
            return AuthenticatedAesGcmInput.decrypt(input, cipher)
        } finally {
            iv?.fill(0)
            runCatching { input.close() }
        }
    }

    private fun documentAad(name: String): ByteArray =
        ("anwar-native-document-file-v2|" + name)
            .toByteArray(StandardCharsets.UTF_8)

    private fun getOrCreateKey(context: Context): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val directory = directory(context)
        val encryptedFilesRemain = directory.listFiles()?.any { file ->
            file.isFile && (
                file.name.endsWith(".enc") ||
                    file.name.endsWith(".pending") ||
                    file.name.endsWith(".backup-pending") ||
                    file.name.endsWith(".restore-pending")
                )
        } == true
        check(!encryptedFilesRemain) {
            "ملفات كتابة مشفرة موجودة لكن مفتاحها المحلي غير متاح. أوقفنا الفتح ولم ننشئ مفتاحاً بديلاً حتى لا نفقد إمكانية استردادها."
        }

        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )
        val builder = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)

        // Prefer an isolated StrongBox key for new encrypted documents when the
        // device provides it. Existing aliases are returned above and are never
        // rotated here, preserving access to every previously encrypted file.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                builder.setIsStrongBoxBacked(true)
                generator.init(builder.build())
                return generator.generateKey()
            } catch (unavailable: StrongBoxUnavailableException) {
                // Some devices expose StrongBox but cannot create this key there.
                // Remove only a partially created alias, then safely fall back to
                // the ordinary Android Keystore provider.
                runCatching {
                    if (keyStore.containsAlias(KEY_ALIAS)) keyStore.deleteEntry(KEY_ALIAS)
                }
                builder.setIsStrongBoxBacked(false)
            }
        }

        generator.init(builder.build())
        return generator.generateKey()
    }

    private fun documentFile(context: Context, name: String): File =
        File(directory(context), "$name.enc")

    private fun backupFile(context: Context, name: String): File =
        File(directory(context), "$name.backup.enc")

    private fun directory(context: Context): File =
        File(context.filesDir, DIRECTORY).apply {
            if (!exists() && !mkdirs()) {
                throw IOException("تعذّر إنشاء مجلد المستندات المشفرة.")
            }
            require(isDirectory) { "مسار المستندات المشفرة غير صالح." }
        }

    private fun validateName(name: String) {
        require(name.matches(Regex("[A-Za-z0-9._-]{1,80}"))) {
            "اسم ملف المستند غير صالح."
        }
    }

    private class FlushOnlyOutputStream(delegate: OutputStream) : FilterOutputStream(delegate) {
        override fun close() {
            flush()
        }
    }
}
