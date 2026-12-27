package com.anwar.mofakira

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.security.keystore.UserNotAuthenticatedException
import android.util.Base64
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal data class NativeNotebookLoadResult(
    val notes: List<NativeNotebookNote>,
    val writable: Boolean,
    val message: String? = null
)

internal data class NativeNotebookSaveResult(
    val saved: Boolean,
    val message: String,
    val requiresReauthentication: Boolean = false
)

/**
 * Owns encrypted notebook persistence, Android Keystore lifecycle and the
 * legacy-key migration protocol. The UI layer receives validated domain
 * snapshots only; plaintext buffers are wiped before each operation returns.
 *
 * The primary/backup preference names, key aliases, envelope version and
 * read-back verification order intentionally remain unchanged.
 */
internal class AndroidNativeNotebookRepository(
    context: Context,
    private val codec: NativeNotebookCodec
) : NativeNotebookDataSource {
    private val appContext = context.applicationContext
    private val preferences = appContext.getSharedPreferences(
        AnwarUiPreferences.PREFERENCES_NAME,
        Context.MODE_PRIVATE
    )

    override fun ensureAuthBoundKeystoreKey() {
        ensureAuthBoundKeystoreKeyInternal()
    }

    override fun load(): NativeNotebookLoadResult {
        recoverInterruptedKeyMigration()
        val primary = preferences.getString(PRIMARY_KEY, null)
        if (primary != null) {
            try {
                val plain = decryptState(primary)
                try {
                    val parsed = codec.decodeNotes(plain)
                    if (!isAuthBoundStateEnvelope(primary)) {
                        migrateLegacyNotebookRecords(primary, plain)
                    }
                    return NativeNotebookLoadResult(parsed, writable = true)
                } finally {
                    plain.fill(0)
                }
            } catch (primaryError: Exception) {
                NativeShadowLedger.record(appContext, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
                val backup = preferences.getString(BACKUP_KEY, null)
                if (backup != null) {
                    try {
                        val parsed = withDecryptedState(backup) { codec.decodeNotes(it) }
                        return NativeNotebookLoadResult(
                            notes = parsed,
                            writable = false,
                            message = "تعذّر التحقق من السجل الرئيسي، فعرضنا النسخة الاحتياطية المشفرة بوضع القراءة فقط. لم نكتب فوق أي سجل."
                        )
                    } catch (backupError: Exception) {
                        NativeShadowLedger.record(appContext, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
                        throw IllegalStateException("تعذّر التحقق من السجلين المشفرين.", backupError)
                    }
                }
                throw IllegalStateException("تعذّر فك السجل الرئيسي المشفر.", primaryError)
            }
        }

        val backup = preferences.getString(BACKUP_KEY, null)
        if (backup != null) {
            try {
                val parsed = withDecryptedState(backup) { codec.decodeNotes(it) }
                return NativeNotebookLoadResult(
                    notes = parsed,
                    writable = false,
                    message = "لم نعثر على السجل الرئيسي، لكن توجد نسخة احتياطية مشفرة. عُرضت للقراءة فقط حمايةً للبيانات."
                )
            } catch (backupError: Exception) {
                NativeShadowLedger.record(appContext, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
                throw backupError
            }
        }
        return NativeNotebookLoadResult(emptyList(), writable = true)
    }

    override fun save(
        notes: List<NativeNotebookNote>,
        storageWritable: Boolean,
        notebookOpened: Boolean
    ): NativeNotebookSaveResult {
        if (!storageWritable) {
            return NativeNotebookSaveResult(
                saved = false,
                message = "الحفظ متوقف حمايةً للسجل المشفر. لم نغيّر البيانات السابقة."
            )
        }
        var oldPrimary: String? = null
        var primaryMayHaveChanged = false
        var plain: ByteArray? = null
        val decryptedBuffers = mutableListOf<ByteArray>()
        return try {
            val plainBytes = codec.encodeNotes(notes)
            plain = plainBytes
            require(plainBytes.size <= NativeNotebookLimits.MAX_PLAINTEXT_BYTES) {
                "بلغ دفتر الكتابة حد التخزين الآمن. احتفظ بنسخة من أعمالك قبل إضافة المزيد."
            }

            oldPrimary = preferences.getString(PRIMARY_KEY, null)
            if (oldPrimary != null) {
                val oldPlain = decryptState(oldPrimary).also { decryptedBuffers.add(it) }
                codec.decodeNotes(oldPlain)
                if (!preferences.edit().putString(BACKUP_KEY, oldPrimary).commit()) {
                    throw IllegalStateException("تعذّر تثبيت النسخة الاحتياطية المشفرة.")
                }
                val backupReadBack = preferences.getString(BACKUP_KEY, null)
                    ?: throw IllegalStateException("لم نعثر على النسخة الاحتياطية بعد حفظها.")
                val verifiedBackup = decryptState(backupReadBack).also { decryptedBuffers.add(it) }
                if (!verifiedBackup.contentEquals(oldPlain)) {
                    throw IllegalStateException("لم تتطابق مراجعة النسخة الاحتياطية.")
                }
            }

            val encrypted = encryptState(plainBytes)
            primaryMayHaveChanged = true
            if (!preferences.edit().putString(PRIMARY_KEY, encrypted).commit()) {
                throw IllegalStateException("تعذّر تثبيت سجل الكتابة المشفر.")
            }
            val saved = preferences.getString(PRIMARY_KEY, null)
                ?: throw IllegalStateException("لم نعثر على سجل الكتابة بعد الحفظ.")
            val verified = decryptState(saved).also { decryptedBuffers.add(it) }
            if (!verified.contentEquals(plainBytes)) {
                throw IllegalStateException("لم تتطابق مراجعة السجل المشفر مع النص الأصلي.")
            }
            NativeNotebookSaveResult(saved = true, message = "")
        } catch (error: Exception) {
            if (primaryMayHaveChanged && oldPrimary != null) {
                runCatching { preferences.edit().putString(PRIMARY_KEY, oldPrimary).commit() }
            }
            val authExpired = isUserAuthenticationExpired(error)
            val message = if (authExpired) {
                "انتهت مهلة التحقق المؤقتة لمفتاح الخزنة. أعد التحقق ببصمة الجهاز أو PIN/النمط، ثم أعد الحفظ. بقيت النسخة السابقة كما هي."
            } else {
                error.message
                    ?.takeIf { it.isNotBlank() }
                    ?.let { "تعذّر إكمال الحفظ المشفر: " + it + " لم نحذف النسخة السابقة." }
                    ?: "تعذّر إكمال الحفظ المشفر. لم نحذف النسخة السابقة."
            }
            NativeNotebookSaveResult(
                saved = false,
                message = message,
                requiresReauthentication = authExpired && notebookOpened
            )
        } finally {
            plain?.fill(0)
            decryptedBuffers.forEach { it.fill(0) }
        }
    }

    override fun clearLocalRecords() {
        val keys = listOf(
            PRIMARY_KEY,
            BACKUP_KEY,
            MIGRATION_OLD_PRIMARY_KEY,
            MIGRATION_OLD_BACKUP_KEY
        )
        val previous = keys.associateWith { preferences.getString(it, null) }
        val editor = preferences.edit()
        keys.forEach { editor.remove(it) }
        val committed = editor.commit()
        val anythingRemains = keys.any { preferences.contains(it) }
        if (!committed || anythingRemains) {
            val rollback = preferences.edit()
            previous.forEach { (key, value) ->
                if (value == null) rollback.remove(key) else rollback.putString(key, value)
            }
            rollback.commit()
            throw IllegalStateException("لم يكتمل تنظيف سجل المفكرة المشفر؛ لم نحذف مفاتيحه.")
        }
    }

    override fun deleteNotebookKeystoreKeys(): Boolean = runCatching {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        listOf(KEY_ALIAS, LEGACY_KEY_ALIAS).forEach { alias ->
            if (keyStore.containsAlias(alias)) keyStore.deleteEntry(alias)
        }
        listOf(KEY_ALIAS, LEGACY_KEY_ALIAS).none { keyStore.containsAlias(it) }
    }.getOrDefault(false)

    private fun parseNotes(plain: ByteArray): List<NativeNotebookNote> =
        codec.decodeNotes(plain)

    private fun ensureAuthBoundKeystoreKeyInternal() {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (keyStore.containsAlias(KEY_ALIAS)) {
            try {
                val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
                if (existing == null) {
                    throw IllegalStateException("مفتاح حماية دفتر الكتابة غير صالح.")
                }
            } catch (error: Exception) {
                if (isKeyPermanentlyInvalidated(error)) {
                    throw IllegalStateException(
                        "تغيّر قفل شاشة الجهاز أو أُعيد ضبطه، فأصبح مفتاح الخزنة غير صالح. لا تحذف بيانات التطبيق؛ استعد نسخة الإنقاذ المشفرة على جهاز موثوق.",
                        error
                    )
                }
                throw error
            }
            return
        }

        val primary = preferences.getString(PRIMARY_KEY, null)
        val backup = preferences.getString(BACKUP_KEY, null)
        val hasStoredRecords = primary != null || backup != null
        val hasV2Records = isAuthBoundStateEnvelope(primary) || isAuthBoundStateEnvelope(backup)
        if (hasV2Records) {
            throw IllegalStateException(
                "سجل دفتر الكتابة يحتاج إلى مفتاح الحماية الأصلي غير المتاح. لم ننشئ مفتاحاً بديلاً ولم نكتب فوق بياناتك؛ استخدم نسخة الإنقاذ المشفرة."
            )
        }
        if (hasStoredRecords && !keyStore.containsAlias(LEGACY_KEY_ALIAS)) {
            throw IllegalStateException(
                "لم نعثر على مفتاح السجل القديم اللازم لترحيل أعمالك. لم نغيّر أي بيانات؛ استخدم نسخة الإنقاذ المشفرة."
            )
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
            .setUserAuthenticationRequired(true)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(
                KEY_AUTH_VALIDITY_SECONDS,
                KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL
            )
        } else {
            @Suppress("DEPRECATION")
            builder.setUserAuthenticationValidityDurationSeconds(KEY_AUTH_VALIDITY_SECONDS)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                builder.setIsStrongBoxBacked(true)
                generator.init(builder.build())
                generator.generateKey()
                return
            } catch (unavailable: StrongBoxUnavailableException) {
                runCatching {
                    if (keyStore.containsAlias(KEY_ALIAS)) keyStore.deleteEntry(KEY_ALIAS)
                }
                builder.setIsStrongBoxBacked(false)
            }
        }
        generator.init(builder.build())
        generator.generateKey()
    }

    private fun getAuthBoundKeystoreKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return keyStore.getKey(KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException("مفتاح حماية دفتر الكتابة غير متاح.")
    }

    private fun getLegacyKeystoreKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return keyStore.getKey(LEGACY_KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException("مفتاح السجل القديم غير متاح؛ لم نحذف أي نسخة احتياطية.")
    }

    private fun isKeyPermanentlyInvalidated(error: Throwable?): Boolean {
        var current = error
        while (current != null) {
            if (current is KeyPermanentlyInvalidatedException) return true
            current = current.cause
        }
        return false
    }

    private fun isUserAuthenticationExpired(error: Throwable?): Boolean {
        var current = error
        while (current != null) {
            if (current is UserNotAuthenticatedException) return true
            current = current.cause
        }
        return false
    }

    private fun isAuthBoundStateEnvelope(encoded: String?): Boolean {
        if (encoded.isNullOrBlank()) return false
        return runCatching {
            val bytes = Base64.decode(encoded, Base64.NO_WRAP)
            bytes.isNotEmpty() && (bytes[0].toInt() and 0xff) == STATE_ENVELOPE_VERSION
        }.getOrDefault(false)
    }

    private fun encryptState(plain: ByteArray): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getAuthBoundKeystoreKey())
        val encrypted = cipher.doFinal(plain)
        val iv = cipher.iv
        try {
            require(iv.size == 12) { "متجه التهيئة الخاص بالتشفير غير صالح." }
            val envelope = ByteBuffer.allocate(2 + iv.size + encrypted.size)
                .put(STATE_ENVELOPE_VERSION.toByte())
                .put(iv.size.toByte())
                .put(iv)
                .put(encrypted)
                .array()
            try {
                return Base64.encodeToString(envelope, Base64.NO_WRAP)
            } finally {
                envelope.fill(0)
            }
        } finally {
            encrypted.fill(0)
            iv.fill(0)
        }
    }

    private fun decryptState(encoded: String): ByteArray {
        return if (isAuthBoundStateEnvelope(encoded)) {
            decryptAuthBoundState(encoded)
        } else {
            decryptLegacyState(encoded)
        }
    }

    private inline fun <T> withDecryptedState(encoded: String, block: (ByteArray) -> T): T {
        val plaintext = decryptState(encoded)
        return try {
            block(plaintext)
        } finally {
            plaintext.fill(0)
        }
    }

    private fun decryptAuthBoundState(encoded: String): ByteArray {
        val envelope = Base64.decode(encoded, Base64.NO_WRAP)
        var iv: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            require(envelope.size > 15 && (envelope[0].toInt() and 0xff) == STATE_ENVELOPE_VERSION) {
                "صيغة سجل دفتر الكتابة المحمي بقفل الجهاز غير صحيحة."
            }
            val ivLength = envelope[1].toInt() and 0xff
            require(ivLength == 12 && envelope.size > 2 + ivLength + 16) {
                "بيانات سجل دفتر الكتابة المحمي بقفل الجهاز غير مكتملة."
            }
            val ivBytes = envelope.copyOfRange(2, 2 + ivLength)
            iv = ivBytes
            val ciphertextBytes = envelope.copyOfRange(2 + ivLength, envelope.size)
            ciphertext = ciphertextBytes
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                getAuthBoundKeystoreKey(),
                GCMParameterSpec(128, ivBytes)
            )
            return cipher.doFinal(ciphertextBytes)
        } finally {
            envelope.fill(0)
            iv?.fill(0)
            ciphertext?.fill(0)
        }
    }

    private fun decryptLegacyState(encoded: String): ByteArray {
        val envelope = Base64.decode(encoded, Base64.NO_WRAP)
        var iv: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            require(envelope.size > 14) { "سجل دفتر الكتابة المشفر غير مكتمل." }
            val ivLength = envelope[0].toInt() and 0xff
            require(ivLength in 12..32 && envelope.size > 1 + ivLength + 16) {
                "صيغة سجل دفتر الكتابة المشفر غير صحيحة."
            }
            val ivBytes = envelope.copyOfRange(1, 1 + ivLength)
            iv = ivBytes
            val ciphertextBytes = envelope.copyOfRange(1 + ivLength, envelope.size)
            ciphertext = ciphertextBytes
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                getLegacyKeystoreKey(),
                GCMParameterSpec(128, ivBytes)
            )
            return cipher.doFinal(ciphertextBytes)
        } finally {
            envelope.fill(0)
            iv?.fill(0)
            ciphertext?.fill(0)
        }
    }

    private fun recoverInterruptedKeyMigration() {
        val stagedPrimary = preferences.getString(MIGRATION_OLD_PRIMARY_KEY, null) ?: return
        val stagedBackup = preferences.getString(MIGRATION_OLD_BACKUP_KEY, null)
            ?: throw IllegalStateException("توجد عملية ترحيل غير مكتملة؛ احتفظنا بنسختها الأصلية ولم نفتح الدفتر.")

        val decryptedBuffers = mutableListOf<ByteArray>()
        val migratedPairIsValid = try {
            runCatching {
                // Compare the new pair to the exact plaintext represented by the staged
                // ciphertexts; valid authentication tags alone are not enough.
                val expectedPrimary = decryptLegacyState(stagedPrimary).also { decryptedBuffers.add(it) }
                val expectedBackup = if (stagedBackup == MIGRATION_BACKUP_ABSENT) {
                    expectedPrimary
                } else {
                    runCatching { decryptState(stagedBackup).also { decryptedBuffers.add(it) } }
                        .getOrElse { expectedPrimary }
                }
                val currentPrimary = preferences.getString(PRIMARY_KEY, null)
                    ?: throw IllegalStateException("السجل الرئيسي غير موجود.")
                val currentBackup = preferences.getString(BACKUP_KEY, null)
                    ?: throw IllegalStateException("النسخة الاحتياطية غير موجودة.")
                require(isAuthBoundStateEnvelope(currentPrimary) && isAuthBoundStateEnvelope(currentBackup))
                val actualPrimary = decryptAuthBoundState(currentPrimary).also { decryptedBuffers.add(it) }
                val actualBackup = decryptAuthBoundState(currentBackup).also { decryptedBuffers.add(it) }
                parseNotes(actualPrimary)
                parseNotes(actualBackup)
                actualPrimary.contentEquals(expectedPrimary) && actualBackup.contentEquals(expectedBackup)
            }.getOrDefault(false)
        } finally {
            decryptedBuffers.forEach { it.fill(0) }
        }

        if (!migratedPairIsValid) {
            val rollback = preferences.edit().putString(PRIMARY_KEY, stagedPrimary)
            if (stagedBackup == MIGRATION_BACKUP_ABSENT) {
                rollback.remove(BACKUP_KEY)
            } else {
                rollback.putString(BACKUP_KEY, stagedBackup)
            }
            if (!rollback.commit()) {
                throw IllegalStateException("تعذّر إكمال استرداد السجل القديم. بقيت نسخته الأصلية داخل بيانات التطبيق ولم نحذف مفتاحها.")
            }
        }

        if (!preferences.edit()
                .remove(MIGRATION_OLD_PRIMARY_KEY)
                .remove(MIGRATION_OLD_BACKUP_KEY)
                .commit()
        ) {
            throw IllegalStateException("تعذّر تنظيف سجل الترحيل بعد التحقق. لم نحذف مفتاح التشفير القديم.")
        }
        if (migratedPairIsValid) deleteLegacyKeystoreKey()
    }

    private fun migrateLegacyNotebookRecords(legacyPrimary: String, primaryPlain: ByteArray) {
        val oldBackup = preferences.getString(BACKUP_KEY, null)
        var ownedBackupPlain: ByteArray? = null
        val backupPlain = oldBackup?.let { encoded ->
            runCatching {
                decryptState(encoded).also {
                    ownedBackupPlain = it
                    parseNotes(it)
                }
            }.getOrNull()
        } ?: primaryPlain

        try {
            // Produce and verify both v2 envelopes before changing the stored records.
            val newPrimary = encryptState(primaryPlain)
            val newBackup = encryptState(backupPlain)
            val staged = preferences.edit()
                .putString(MIGRATION_OLD_PRIMARY_KEY, legacyPrimary)
                .putString(MIGRATION_OLD_BACKUP_KEY, oldBackup ?: MIGRATION_BACKUP_ABSENT)
            if (!staged.commit()) {
                throw IllegalStateException("تعذّر تجهيز ترحيل آمن. بقي السجل القديم دون تغيير.")
            }

            if (!preferences.edit()
                    .putString(PRIMARY_KEY, newPrimary)
                    .putString(BACKUP_KEY, newBackup)
                    .commit()
            ) {
                recoverInterruptedKeyMigration()
                throw IllegalStateException("تعذّر تثبيت السجل الجديد. أعدنا النسخة القديمة دون حذفها.")
            }

            try {
                val primaryReadBack = preferences.getString(PRIMARY_KEY, null)
                    ?: throw IllegalStateException("السجل الجديد غير موجود بعد التثبيت.")
                val backupReadBack = preferences.getString(BACKUP_KEY, null)
                    ?: throw IllegalStateException("النسخة الاحتياطية الجديدة غير موجودة بعد التثبيت.")
                val verifiedPrimary = decryptAuthBoundState(primaryReadBack)
                try {
                    val verifiedBackup = decryptAuthBoundState(backupReadBack)
                    try {
                        if (!verifiedPrimary.contentEquals(primaryPlain) ||
                            !verifiedBackup.contentEquals(backupPlain)
                        ) {
                            throw IllegalStateException("لم تتطابق مراجعة الترحيل المشفر.")
                        }
                    } finally {
                        verifiedBackup.fill(0)
                    }
                } finally {
                    verifiedPrimary.fill(0)
                }
            } catch (error: Exception) {
                recoverInterruptedKeyMigration()
                throw IllegalStateException("فشل التحقق من الترحيل؛ أعدنا السجل القديم أو أبقينا نسخة استرداده.", error)
            }

            // If cleanup fails, the next open verifies the v2 pair and finishes cleanup.
            val cleaned = preferences.edit()
                .remove(MIGRATION_OLD_PRIMARY_KEY)
                .remove(MIGRATION_OLD_BACKUP_KEY)
                .commit()
            if (cleaned) deleteLegacyKeystoreKey()
        } finally {
            ownedBackupPlain?.fill(0)
        }
    }

    private fun deleteLegacyKeystoreKey() {
        runCatching {
            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            if (keyStore.containsAlias(LEGACY_KEY_ALIAS)) keyStore.deleteEntry(LEGACY_KEY_ALIAS)
        }
    }

    companion object {
        private const val PRIMARY_KEY = "notes_primary_v1"
        private const val BACKUP_KEY = "notes_backup_v1"
        private const val KEY_ALIAS = "anwar_mofakira_notebook_aes_gcm_v2"
        private const val LEGACY_KEY_ALIAS = "anwar_mofakira_notebook_aes_gcm_v1"
        private const val MIGRATION_OLD_PRIMARY_KEY = "notes_key_migration_old_primary_v2"
        private const val MIGRATION_OLD_BACKUP_KEY = "notes_key_migration_old_backup_v2"
        private const val MIGRATION_BACKUP_ABSENT = "__ANWAR_MIGRATION_BACKUP_ABSENT__"
        private const val STATE_ENVELOPE_VERSION = 0xA2
        private const val KEY_AUTH_VALIDITY_SECONDS = 300
    }
}
