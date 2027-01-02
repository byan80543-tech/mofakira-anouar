package com.anwar.mofakira

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Authenticated local encryption for the native Tasbih state.
 *
 * V1 envelopes remain readable for upgrade compatibility. New V2 envelopes bind
 * their ciphertext to the exact preferences file and key with AES-GCM AAD.
 */
internal object NativeTasbihStateCipher {
    internal const val PREFERENCES_NAME = "anwar_tasbih_secure_v1"
    internal const val STATE_KEY = "tasbih_envelope_v1"
    internal const val KEY_ALIAS = "anwar_mofakira_tasbih_aes_gcm_v1"

    private val MAGIC_V2 = "ANWTASB2".toByteArray(StandardCharsets.US_ASCII)
    private const val IV_LENGTH = 12
    private const val TAG_BITS = 128
    private const val FORMAT = "anwar-native-tasbih-state"
    private const val VERSION_V2 = 2

    internal fun encrypt(
        plaintext: ByteArray,
        preferencesName: String = PREFERENCES_NAME,
        stateKey: String = STATE_KEY
    ): String {
        require(preferencesName.isNotBlank() && stateKey.isNotBlank())
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getKey(createIfMissing = true))
        val aad = associatedData(preferencesName, stateKey)
        try {
            cipher.updateAAD(aad)
        } finally {
            aad.fill(0)
        }

        val iv = cipher.iv
        require(iv.size == IV_LENGTH) { "متجه تهيئة تشفير السبحة غير صالح." }
        val ciphertext = cipher.doFinal(plaintext)
        try {
            val envelope = ByteBuffer.allocate(MAGIC_V2.size + 1 + iv.size + ciphertext.size)
                .put(MAGIC_V2)
                .put(iv.size.toByte())
                .put(iv)
                .put(ciphertext)
                .array()
            try {
                return Base64.encodeToString(envelope, Base64.NO_WRAP)
            } finally {
                envelope.fill(0)
            }
        } finally {
            iv.fill(0)
            ciphertext.fill(0)
        }
    }

    internal fun decrypt(
        encoded: String,
        preferencesName: String = PREFERENCES_NAME,
        stateKey: String = STATE_KEY
    ): ByteArray {
        require(preferencesName.isNotBlank() && stateKey.isNotBlank())
        val envelope = Base64.decode(encoded, Base64.NO_WRAP)
        var iv: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            val isV2 = envelope.size >= MAGIC_V2.size &&
                envelope.copyOfRange(0, MAGIC_V2.size).contentEquals(MAGIC_V2)
            val headerSize = if (isV2) MAGIC_V2.size else 0
            require(envelope.size > headerSize + 1) {
                "سجل السبحة المشفر غير مكتمل."
            }
            if (isV2 && (envelope[headerSize + 0].toInt() and 0xff) == 0) {
                throw IllegalArgumentException("طول متجه تهيئة سجل السبحة غير صالح.")
            }
            val ivLength = envelope[headerSize].toInt() and 0xff
            require(ivLength == IV_LENGTH &&
                envelope.size > headerSize + 1 + ivLength + 16
            ) { "صيغة سجل السبحة المشفر غير صحيحة." }

            val ivBytes = envelope.copyOfRange(
                headerSize + 1,
                headerSize + 1 + ivLength
            )
            iv = ivBytes
            val ciphertextBytes = envelope.copyOfRange(
                headerSize + 1 + ivLength,
                envelope.size
            )
            ciphertext = ciphertextBytes

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                getKey(createIfMissing = false),
                GCMParameterSpec(TAG_BITS, ivBytes)
            )
            if (isV2) {
                val aad = associatedData(preferencesName, stateKey)
                try {
                    cipher.updateAAD(aad)
                } finally {
                    aad.fill(0)
                }
            }
            // V1 is read-only compatibility. Every new write is authenticated as V2.
            return cipher.doFinal(ciphertextBytes)
        } finally {
            envelope.fill(0)
            iv?.fill(0)
            ciphertext?.fill(0)
        }
    }

    private fun associatedData(preferencesName: String, stateKey: String): ByteArray =
        "$FORMAT|$VERSION_V2|$preferencesName|$stateKey"
            .toByteArray(StandardCharsets.UTF_8)

    private fun getKey(createIfMissing: Boolean): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing
        if (!createIfMissing) throw IllegalStateException("مفتاح تشفير السبحة غير متاح.")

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
}
