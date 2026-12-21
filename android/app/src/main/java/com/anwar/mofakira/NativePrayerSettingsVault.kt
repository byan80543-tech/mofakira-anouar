package com.anwar.mofakira

import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Dedicated encrypted store for the automatic adhan subsystem.
 *
 * Prayer preferences and its two-month event calendar use a key alias and a
 * preferences file that are independent from the notebook/editor preferences.
 * The only accepted payload is the local prayer configuration JSON.
 */
internal class NativePrayerSettingsVault(
    context: Context,
    private val preferencesName: String = PREFERENCES_NAME,
    private val keyAlias: String = KEY_ALIAS
) {
    private val appContext = context.applicationContext

    private fun preferences(): SharedPreferences =
        appContext.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)

    @Synchronized
    fun read(): String? {
        val envelope = preferences().getString(STORE_KEY, null) ?: return null
        val json = JSONObject(envelope)
        require(json.optString("format") == FORMAT && json.optInt("version", -1) == VERSION) {
            "صيغة إعدادات الأذان المشفرة غير مدعومة."
        }
        val iv = Base64.decode(json.getString("iv"), Base64.NO_WRAP)
        val ciphertext = Base64.decode(json.getString("ciphertext"), Base64.NO_WRAP)
        require(iv.size == IV_BYTES && ciphertext.size in TAG_BYTES..(MAX_PLAINTEXT_BYTES + TAG_BYTES)) {
            "غلاف إعدادات الأذان المشفرة غير صالح."
        }
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, getKey(), GCMParameterSpec(TAG_BITS, iv))
        cipher.updateAAD(aad())
        val plain = cipher.doFinal(ciphertext)
        try {
            return String(plain, StandardCharsets.UTF_8)
        } finally {
            plain.fill(0)
        }
    }

    @Synchronized
    fun write(plaintext: String) {
        val bytes = plaintext.toByteArray(StandardCharsets.UTF_8)
        require(bytes.size <= MAX_PLAINTEXT_BYTES) {
            "حجم إعدادات الأذان وجدوله يتجاوز الحد الآمن."
        }

        val prefs = preferences()
        val previous = prefs.getString(STORE_KEY, null)
        try {
            // Never overwrite an unreadable existing schedule/configuration.
            if (previous != null) read()
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, getKey())
            cipher.updateAAD(aad())
            val envelope = JSONObject()
                .put("format", FORMAT)
                .put("version", VERSION)
                .put("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                .put("ciphertext", Base64.encodeToString(cipher.doFinal(bytes), Base64.NO_WRAP))
                .toString()

            check(prefs.edit().putString(STORE_KEY, envelope).commit()) {
                "تعذّر تثبيت إعدادات الأذان المشفرة."
            }
            check(read() == plaintext) {
                "لم تتطابق مراجعة إعدادات الأذان بعد الحفظ."
            }
        } catch (error: Exception) {
            val rollback = prefs.edit()
            if (previous == null) rollback.remove(STORE_KEY) else rollback.putString(STORE_KEY, previous)
            rollback.commit()
            throw error
        } finally {
            bytes.fill(0)
        }
    }

    private fun aad(): ByteArray =
        "$FORMAT|$VERSION|$preferencesName".toByteArray(StandardCharsets.UTF_8)

    private fun getKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getKey(keyAlias, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        val builder = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                builder.setIsStrongBoxBacked(true)
                generator.init(builder.build())
                return generator.generateKey()
            } catch (_: StrongBoxUnavailableException) {
                builder.setIsStrongBoxBacked(false)
            }
        }
        generator.init(builder.build())
        return generator.generateKey()
    }

    companion object {
        internal const val PREFERENCES_NAME = "anwar_prayer_private_v2"
        internal const val KEY_ALIAS = "anwar_prayer_settings_aes_gcm_v2"
        private const val STORE_KEY = "sealed_prayer_state"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val FORMAT = "anwar-prayer-private-state"
        private const val VERSION = 2
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val IV_BYTES = 12
        private const val TAG_BITS = 128
        private const val TAG_BYTES = 16
        private const val MAX_PLAINTEXT_BYTES = 2 * 1024 * 1024
    }
}

/**
 * Safe one-time migration from the former shared encrypted namespace.
 * Any conflicting old preferences are first copied into an encrypted
 * compatibility snapshot; plaintext is removed only after read-back.
 */
internal object PrayerSettingsVault {
    private const val LEGACY_PREFS = "anwar_native_adhan"
    private const val LEGACY_NAMESPACE = "prayer.settings.v1"
    private const val LEGACY_SNAPSHOT_FIELD = "_legacy_shared_preferences_snapshot"

    @Volatile
    private var instance: NativePrayerSettingsVault? = null

    @Synchronized
    private fun store(context: Context): NativePrayerSettingsVault =
        instance ?: NativePrayerSettingsVault(context.applicationContext).also { instance = it }

    @Synchronized
    fun read(context: Context): String? {
        val target = store(context)
        val current = target.read()
        if (current != null) {
            cleanupLegacyCopies(context, current)
            return target.read()
        }

        // readPreferencesJson first checks the old encrypted namespace and
        // removes its identical plaintext mirror only after comparison.
        val oldEncryptedState = AnwarEncryptedStore.readPreferencesJson(
            context, LEGACY_NAMESPACE, LEGACY_PREFS
        ) ?: return null

        val legacyPreferences = context.getSharedPreferences(LEGACY_PREFS, Context.MODE_PRIVATE)
        val remainingPlaintext = preferencesToJson(legacyPreferences.all)
        val merged = JSONObject(oldEncryptedState)
        if (remainingPlaintext.length() > 0) {
            // Preserve any conflicting old values encrypted, rather than
            // choosing one version and silently discarding the other.
            merged.put(LEGACY_SNAPSHOT_FIELD, remainingPlaintext)
        }

        val migrated = merged.toString()
        target.write(migrated)
        check(target.read() == migrated) {
            "فشل التحقق من عزل إعدادات الأذان؛ احتفظنا بالمصدر القديم."
        }

        if (legacyPreferences.all.isNotEmpty()) {
            check(
                legacyPreferences.edit().clear().commit() && legacyPreferences.all.isEmpty()
            ) {
                "شُفّرت إعدادات الأذان القديمة، لكن بقيت نسخة نصية لم يكتمل تنظيفها."
            }
        }

        runCatching { AnwarEncryptedStore.remove(context, LEGACY_NAMESPACE) }
        return migrated
    }

    @Synchronized
    fun write(context: Context, plaintext: String) {
        store(context).write(plaintext)
    }

    private fun cleanupLegacyCopies(context: Context, current: String) {
        val legacy = runCatching {
            AnwarEncryptedStore.readPreferencesJson(context, LEGACY_NAMESPACE, LEGACY_PREFS)
        }.getOrNull()
        if (legacy != null && containsAllValues(current, legacy)) {
            runCatching { AnwarEncryptedStore.remove(context, LEGACY_NAMESPACE) }
        }

        val remaining = context.getSharedPreferences(LEGACY_PREFS, Context.MODE_PRIVATE)
        if (remaining.all.isNotEmpty()) {
            val archived = runCatching {
                JSONObject(current).optJSONObject(LEGACY_SNAPSHOT_FIELD)
            }.getOrNull()
            val plaintextSnapshot = runCatching { preferencesToJson(remaining.all) }.getOrNull()
            if (archived != null && plaintextSnapshot != null &&
                archived.toString() == plaintextSnapshot.toString()
            ) {
                runCatching { remaining.edit().clear().commit() && remaining.all.isEmpty() }
            }
        }
    }

    private fun containsAllValues(current: String, legacy: String): Boolean = runCatching {
        val currentJson = JSONObject(current)
        val legacyJson = JSONObject(legacy)
        legacyJson.keys().asSequence().all { key ->
            currentJson.has(key) && valuesEqual(currentJson.opt(key), legacyJson.opt(key))
        }
    }.getOrDefault(false)

    private fun valuesEqual(first: Any?, second: Any?): Boolean = when {
        first is Number && second is Number -> first.toDouble() == second.toDouble()
        first is JSONObject && second is JSONObject -> first.toString() == second.toString()
        first is JSONArray && second is JSONArray -> first.toString() == second.toString()
        else -> first == second
    }

    private fun preferencesToJson(values: Map<String, *>): JSONObject {
        val snapshot = JSONObject()
        values.forEach { (key, value) ->
            when (value) {
                is String, is Boolean, is Int, is Long, is Float, is Double ->
                    snapshot.put(key, value)
                is Set<*> -> {
                    require(value.all { it is String }) {
                        "نوع إعداد قديم غير مدعوم؛ احتفظنا بالمصدر كما هو."
                    }
                    snapshot.put(key, JSONArray(value.filterIsInstance<String>()))
                }
                else -> throw IllegalStateException(
                    "نوع إعداد قديم غير مدعوم؛ احتفظنا بالمصدر كما هو."
                )
            }
        }
        return snapshot
    }
}
