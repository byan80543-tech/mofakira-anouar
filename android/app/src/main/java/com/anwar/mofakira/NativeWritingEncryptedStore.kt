package com.anwar.mofakira

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Authenticated storage for the native writing library.
 *
 * This key is deliberately separate from AnwarEncryptedStore: the latter is
 * also used by services that must not inherit the writing-screen auth policy.
 * Legacy writing data is kept in place until the new auth-bound envelope has
 * been decrypted, validated by its caller, and compared byte-for-byte.
 */
internal object NativeWritingEncryptedStore {
    internal const val PREFERENCES_FILE = "anwar_native_writing_authenticated_store_v1"
    internal const val KEY_ALIAS = "anwar_native_writing_authenticated_aes_gcm_v1"
    private const val FORMAT = "anwar-authenticated-native-writing"
    private const val VERSION = 1
    private const val AUTH_VALIDITY_SECONDS = 300
    private const val MAX_PLAINTEXT_BYTES = 2 * 1024 * 1024

    @Synchronized
    fun read(
        context: Context,
        namespace: String,
        validate: (String) -> Unit
    ): String? {
        require(namespace.isNotBlank()) { "Private writing namespace is required." }
        val preferences = context.getSharedPreferences(PREFERENCES_FILE, Context.MODE_PRIVATE)
        val currentEnvelope = preferences.getString(namespace, null)
        if (currentEnvelope != null) {
            val current = decrypt(context, namespace, currentEnvelope)
            validate(current)
            removeMatchingLegacyCopy(context, namespace, current)
            return current
        }

        // The old key is intentionally used only for a one-way, verified
        // migration. Never remove the old copy before the new key succeeds.
        val legacy = AnwarEncryptedStore.read(context, namespace) ?: return null
        validate(legacy)
        writeNewEnvelope(context, namespace, legacy, validate)
        val migratedEnvelope = preferences.getString(namespace, null)
            ?: throw IllegalStateException("لم نعثر على سجل الكتابة بعد الترحيل.")
        val verified = decrypt(context, namespace, migratedEnvelope)
        validate(verified)
        check(verified == legacy) {
            "لم تتطابق مراجعة سجل الكتابة بعد الترحيل؛ أبقينا النسخة الأصلية."
        }
        // If this removal fails, both verified copies remain and the next read
        // can finish cleanup without losing the new authenticated record.
        AnwarEncryptedStore.remove(context, namespace)
        return verified
    }

    @Synchronized
    fun write(
        context: Context,
        namespace: String,
        plaintext: String,
        validate: (String) -> Unit
    ) {
        require(namespace.isNotBlank()) { "Private writing namespace is required." }
        val plainBytes = plaintext.toByteArray(StandardCharsets.UTF_8)
        try {
            require(plainBytes.size <= MAX_PLAINTEXT_BYTES) {
                "حجم سجل الكتابة يتجاوز الحد الآمن."
            }
            validate(plaintext)
            val preferences = context.getSharedPreferences(PREFERENCES_FILE, Context.MODE_PRIVATE)

            // If an older installation has not yet passed through read(), migrate
            // and validate that exact source before replacing it.
            if (!preferences.contains(namespace) &&
                AnwarEncryptedStore.read(context, namespace) != null
            ) {
                read(context, namespace, validate)
            }

            val previousEnvelope = preferences.getString(namespace, null)
            if (previousEnvelope != null) {
                validate(decrypt(context, namespace, previousEnvelope))
            }
            val encryptedEnvelope = encrypt(context, namespace, plainBytes)
            if (!preferences.edit().putString(namespace, encryptedEnvelope).commit()) {
                throw IllegalStateException("تعذّر تثبيت سجل الكتابة المحمي بقفل الجهاز.")
            }
            try {
                val stored = preferences.getString(namespace, null)
                    ?: throw IllegalStateException("اختفى سجل الكتابة بعد الحفظ.")
                val verified = decrypt(context, namespace, stored)
                validate(verified)
                check(verified == plaintext) {
                    "لم تتطابق مراجعة سجل الكتابة المحمي بقفل الجهاز."
                }
                removeMatchingLegacyCopy(context, namespace, verified)
            } catch (error: Exception) {
                val rollback = preferences.edit()
                if (previousEnvelope == null) rollback.remove(namespace)
                else rollback.putString(namespace, previousEnvelope)
                rollback.commit()
                throw error
            }
        } finally {
            plainBytes.fill(0)
        }
    }

    @Synchronized
    fun remove(context: Context, namespace: String) {
        require(namespace.isNotBlank()) { "Private writing namespace is required." }
        val preferences = context.getSharedPreferences(PREFERENCES_FILE, Context.MODE_PRIVATE)
        val previousEnvelope = preferences.getString(namespace, null)
        val previousLegacy = AnwarEncryptedStore.read(context, namespace)
        if (previousEnvelope == null && previousLegacy == null) return
        if (previousEnvelope == null && previousLegacy != null) {
            throw IllegalStateException(
                "يجب التحقق من سجل الكتابة القديم وترحيله قبل حذفه؛ لم نحذف أي نسخة."
            )
        }
        val authenticatedPlaintext = decrypt(
            context,
            namespace,
            requireNotNull(previousEnvelope)
        )
        if (previousLegacy != null && previousLegacy != authenticatedPlaintext) {
            throw IllegalStateException(
                "توجد نسخة كتابة قديمة مختلفة؛ احتفظنا بالنسختين ولم نحذف أيًّا منهما."
            )
        }

        if (!preferences.edit().remove(namespace).commit() || preferences.contains(namespace)) {
            preferences.edit().putString(namespace, previousEnvelope).commit()
            throw IllegalStateException("تعذّر تنظيف سجل الكتابة المحمي بأمان.")
        }
        try {
            if (previousLegacy != null) AnwarEncryptedStore.remove(context, namespace)
        } catch (error: Exception) {
            if (previousEnvelope != null) {
                preferences.edit().putString(namespace, previousEnvelope).commit()
            }
            throw error
        }
    }

    internal fun isAuthenticationExpired(error: Throwable?): Boolean {
        var current = error
        while (current != null) {
            if (current is android.security.keystore.UserNotAuthenticatedException) return true
            current = current.cause
        }
        return false
    }

    private fun removeMatchingLegacyCopy(context: Context, namespace: String, verified: String) {
        val legacy = runCatching { AnwarEncryptedStore.read(context, namespace) }.getOrNull()
        if (legacy == null) return
        require(legacy == verified) {
            "توجد نسخة كتابة قديمة مختلفة؛ احتفظنا بالنسختين وأوقفنا الاستبدال."
        }
        AnwarEncryptedStore.remove(context, namespace)
    }

    private fun writeNewEnvelope(
        context: Context,
        namespace: String,
        plaintext: String,
        validate: (String) -> Unit
    ) {
        val bytes = plaintext.toByteArray(StandardCharsets.UTF_8)
        require(bytes.size <= MAX_PLAINTEXT_BYTES) {
            "حجم سجل الكتابة يتجاوز الحد الآمن."
        }
        val preferences = context.getSharedPreferences(PREFERENCES_FILE, Context.MODE_PRIVATE)
        val previousEnvelope = preferences.getString(namespace, null)
        try {
            val envelope = encrypt(context, namespace, bytes)
            if (!preferences.edit().putString(namespace, envelope).commit()) {
                throw IllegalStateException("تعذّر تثبيت سجل الكتابة المحمي بقفل الجهاز.")
            }
            val stored = preferences.getString(namespace, null)
                ?: throw IllegalStateException("اختفى سجل الكتابة بعد الترحيل.")
            val verified = decrypt(context, namespace, stored)
            validate(verified)
            check(verified == plaintext) {
                "لم تتطابق مراجعة سجل الكتابة بعد الترحيل."
            }
        } catch (error: Exception) {
            val rollback = preferences.edit()
            if (previousEnvelope == null) rollback.remove(namespace)
            else rollback.putString(namespace, previousEnvelope)
            rollback.commit()
            throw error
        } finally {
            bytes.fill(0)
        }
    }

    private fun encrypt(context: Context, namespace: String, plaintext: ByteArray): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey(context))
        cipher.updateAAD(namespace.toByteArray(StandardCharsets.UTF_8))
        val ciphertext = cipher.doFinal(plaintext)
        val iv = cipher.iv
        require(iv.size == 12) { "متجه التهيئة الخاص بتشفير الكتابة غير صالح." }
        return JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
            .toString()
    }

    private fun decrypt(context: Context, namespace: String, encoded: String): String {
        val envelope = JSONObject(encoded)
        require(
            envelope.optString("format") == FORMAT &&
                envelope.optInt("version", -1) == VERSION
        ) { "صيغة سجل الكتابة المحمي بقفل الجهاز غير مدعومة." }
        val iv = Base64.decode(envelope.getString("iv"), Base64.NO_WRAP)
        val ciphertext = Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP)
        require(iv.size == 12 && ciphertext.size in 16..(MAX_PLAINTEXT_BYTES + 16)) {
            "بيانات سجل الكتابة المحمي بقفل الجهاز غير صالحة."
        }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            getExistingKey(context),
            GCMParameterSpec(128, iv)
        )
        cipher.updateAAD(namespace.toByteArray(StandardCharsets.UTF_8))
        val plaintext = cipher.doFinal(ciphertext)
        return try {
            String(plaintext, StandardCharsets.UTF_8)
        } finally {
            plaintext.fill(0)
        }
    }

    private fun getExistingKey(context: Context): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return keyStore.getKey(KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException(
                "مفتاح سجل الكتابة المشفر غير موجود. احتفظنا بالملف كما هو ولم ننشئ مفتاحًا بديلًا؛ استعد نسخة الإنقاذ على جهاز موثوق."
            )
    }

    private fun getOrCreateKey(context: Context): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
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
                AUTH_VALIDITY_SECONDS,
                KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL
            )
        } else {
            @Suppress("DEPRECATION")
            builder.setUserAuthenticationValidityDurationSeconds(AUTH_VALIDITY_SECONDS)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                builder.setIsStrongBoxBacked(true)
                generator.init(builder.build())
                return generator.generateKey()
            } catch (unavailable: StrongBoxUnavailableException) {
                runCatching {
                    if (keyStore.containsAlias(KEY_ALIAS)) keyStore.deleteEntry(KEY_ALIAS)
                }
                builder.setIsStrongBoxBacked(false)
            }
        }
        generator.init(builder.build())
        return generator.generateKey()
    }
}
