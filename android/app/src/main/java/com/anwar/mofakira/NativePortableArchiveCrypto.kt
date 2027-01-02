package com.anwar.mofakira

import android.util.Base64
import org.bouncycastle.crypto.InvalidCipherTextException
import org.bouncycastle.crypto.modes.XChaCha20Poly1305
import org.bouncycastle.crypto.params.AEADParameters
import org.bouncycastle.crypto.params.KeyParameter
import org.bouncycastle.crypto.generators.Argon2BytesGenerator
import org.bouncycastle.crypto.params.Argon2Parameters
import org.json.JSONObject
import java.nio.CharBuffer
import java.nio.charset.CodingErrorAction
import java.nio.charset.StandardCharsets
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * Versioned password-based encryption for portable Golden notebook archives.
 *
 * New exports use Argon2id v1.3 + XChaCha20-Poly1305. V1 PBKDF2/AES-GCM and
 * V2 Argon2id/AES-GCM envelopes remain readable. The rescue handoff can emit
 * the established V1 format until its receiving contract is upgraded.
 *
 * Run these functions on a worker thread: Argon2id is deliberately memory-hard.
 */
internal object NativePortableArchiveCrypto {
    const val FORMAT = "anwar-vault"

    const val LEGACY_VERSION = 1
    const val LEGACY_KDF = "PBKDF2-HMAC-SHA-256"
    const val LEGACY_ITERATIONS = 600_000

    const val AES_GCM_ARGON2_VERSION = 2
    const val CURRENT_VERSION = 3
    const val ARGON2_KDF = "Argon2id-v1.3"
    const val AES_GCM_CIPHER = "AES-256-GCM"
    const val CURRENT_CIPHER = "XChaCha20-Poly1305"

    const val ARGON2_MEMORY_KIB = 65_536
    const val ARGON2_PASSES = 3
    const val ARGON2_PARALLELISM = 4

    private const val KEY_BYTES = 32
    private const val SALT_BYTES = 16
    private const val AES_GCM_NONCE_BYTES = 12
    private const val XCHACHA_NONCE_BYTES = 24
    private const val TAG_BYTES = 16
    private const val TAG_BITS = TAG_BYTES * 8
    private const val MIN_PASSWORD_CHARS = 12
    private const val MAX_PASSWORD_CHARS = 2_048

    private data class ParsedEnvelope(
        val version: Int,
        val saltText: String,
        val salt: ByteArray,
        val nonce: ByteArray,
        val ciphertext: ByteArray,
        val aad: ByteArray
    ) {
        fun clear() {
            salt.fill(0)
            nonce.fill(0)
            ciphertext.fill(0)
            aad.fill(0)
        }
    }

    /** New ordinary portable exports use Argon2id + XChaCha20-Poly1305 (V3). */
    fun encrypt(
        password: CharArray,
        plaintext: ByteArray,
        maxPlaintextBytes: Int,
        maxCiphertextBytes: Int
    ): JSONObject {
        validatePassword(password)
        require(plaintext.size <= maxPlaintextBytes) {
            "حجم النسخة الاحتياطية يتجاوز الحد الآمن."
        }
        require(maxCiphertextBytes >= TAG_BYTES) {
            "حد حجم النص المشفر غير صالح."
        }

        val salt = ByteArray(SALT_BYTES).also(SecureRandom()::nextBytes)
        val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
        var keyBytes: ByteArray? = null
        var aad: ByteArray? = null
        var nonce: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            keyBytes = deriveArgon2id(password, salt)
            aad = currentAad(saltText)

            nonce = ByteArray(XCHACHA_NONCE_BYTES).also(SecureRandom()::nextBytes)
            ciphertext = encryptXChaCha20Poly1305(keyBytes, nonce, plaintext, aad)
            require(ciphertext.size == plaintext.size + TAG_BYTES) {
                "بنية خرج XChaCha20-Poly1305 غير متوقعة."
            }
            require(ciphertext.size <= maxCiphertextBytes) {
                "حجم النسخة المشفرة يتجاوز الحد الآمن."
            }

            return JSONObject()
                .put("format", FORMAT)
                .put("version", CURRENT_VERSION)
                .put("kdf", ARGON2_KDF)
                .put("cipher", CURRENT_CIPHER)
                .put("memoryKiB", ARGON2_MEMORY_KIB)
                .put("passes", ARGON2_PASSES)
                .put("parallelism", ARGON2_PARALLELISM)
                .put("salt", saltText)
                .put("nonce", Base64.encodeToString(nonce, Base64.NO_WRAP))
                .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
        } finally {
            keyBytes?.fill(0)
            aad?.fill(0)
            nonce?.fill(0)
            ciphertext?.fill(0)
            salt.fill(0)
        }
    }

    /**
     * Keeps the established rescue-transfer wire format readable by its
     * already deployed recipient. This exception is not used for ordinary
     * portable notebook exports; those always use the current V3 writer.
     */
    internal fun encryptLegacyCompatibility(
        password: CharArray,
        plaintext: ByteArray,
        maxPlaintextBytes: Int,
        maxCiphertextBytes: Int
    ): JSONObject {
        validatePassword(password)
        require(plaintext.size <= maxPlaintextBytes) {
            "حجم النسخة الاحتياطية يتجاوز الحد الآمن."
        }

        val salt = ByteArray(SALT_BYTES).also(SecureRandom()::nextBytes)
        val iv = ByteArray(AES_GCM_NONCE_BYTES).also(SecureRandom()::nextBytes)
        val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
        var keyBytes: ByteArray? = null
        var aad: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            keyBytes = deriveLegacyPbkdf2(password, salt)
            aad = legacyAad(saltText)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.ENCRYPT_MODE,
                SecretKeySpec(keyBytes, "AES"),
                GCMParameterSpec(TAG_BITS, iv)
            )
            cipher.updateAAD(aad)
            ciphertext = cipher.doFinal(plaintext)
            require(ciphertext.size <= maxCiphertextBytes) {
                "حجم النسخة المشفرة يتجاوز الحد الآمن."
            }

            return JSONObject()
                .put("format", FORMAT)
                .put("version", LEGACY_VERSION)
                .put("kdf", LEGACY_KDF)
                .put("iterations", LEGACY_ITERATIONS)
                .put("cipher", AES_GCM_CIPHER)
                .put("salt", saltText)
                .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
        } finally {
            keyBytes?.fill(0)
            aad?.fill(0)
            ciphertext?.fill(0)
            salt.fill(0)
            iv.fill(0)
        }
    }

    /**
     * Reads V1 PBKDF2/AES-GCM, V2 Argon2id/AES-GCM, or V3 Argon2id/XChaCha.
     * KDF parameters and cipher metadata are exact-validated before derivation.
     */
    fun decrypt(
        password: CharArray,
        envelope: JSONObject,
        maxPlaintextBytes: Int,
        maxCiphertextBytes: Int
    ): ByteArray {
        validatePassword(password)
        val parsed = parseEnvelope(envelope, maxCiphertextBytes)
        var keyBytes: ByteArray? = null
        try {
            val plaintext = when (parsed.version) {
                LEGACY_VERSION -> {
                    keyBytes = deriveLegacyPbkdf2(password, parsed.salt)
                    decryptAesGcm(keyBytes, parsed)
                }
                AES_GCM_ARGON2_VERSION -> {
                    keyBytes = deriveArgon2id(password, parsed.salt)
                    decryptAesGcm(keyBytes, parsed)
                }
                CURRENT_VERSION -> {
                    keyBytes = deriveArgon2id(password, parsed.salt)
                    decryptXChaCha20Poly1305(keyBytes, parsed)
                }
                else -> throw IllegalArgumentException("إصدار النسخة الاحتياطية غير مدعوم.")
            }
            if (plaintext.size > maxPlaintextBytes) {
                plaintext.fill(0)
                throw IllegalArgumentException("محتوى النسخة الاحتياطية يتجاوز الحد الآمن.")
            }
            return plaintext
        } finally {
            keyBytes?.fill(0)
            parsed.clear()
        }
    }

    /** Structural validation without starting the expensive password KDF. */
    fun validateEnvelope(envelope: JSONObject, maxCiphertextBytes: Int) {
        parseEnvelope(envelope, maxCiphertextBytes).clear()
    }

    private fun decryptAesGcm(keyBytes: ByteArray, parsed: ParsedEnvelope): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            SecretKeySpec(keyBytes, "AES"),
            GCMParameterSpec(TAG_BITS, parsed.nonce)
        )
        cipher.updateAAD(parsed.aad)
        return cipher.doFinal(parsed.ciphertext)
    }

    private fun encryptXChaCha20Poly1305(
        keyBytes: ByteArray,
        nonce: ByteArray,
        plaintext: ByteArray,
        aad: ByteArray
    ): ByteArray {
        val keyParameter = KeyParameter(keyBytes)
        val cipher = XChaCha20Poly1305()
        try {
            cipher.init(true, AEADParameters(keyParameter, TAG_BITS, nonce, aad))
            val output = ByteArray(cipher.getOutputSize(plaintext.size))
            try {
                var written = cipher.processBytes(plaintext, 0, plaintext.size, output, 0)
                written += cipher.doFinal(output, written)
                require(written == output.size) {
                    "بنية خرج XChaCha20-Poly1305 غير متوقعة."
                }
                return output
            } catch (error: Exception) {
                output.fill(0)
                throw error
            }
        } finally {
            keyParameter.key.fill(0)
        }
    }

    private fun decryptXChaCha20Poly1305(keyBytes: ByteArray, parsed: ParsedEnvelope): ByteArray {
        val keyParameter = KeyParameter(keyBytes)
        val cipher = XChaCha20Poly1305()
        try {
            cipher.init(
                false,
                AEADParameters(keyParameter, TAG_BITS, parsed.nonce, parsed.aad)
            )
            val output = ByteArray(cipher.getOutputSize(parsed.ciphertext.size))
            try {
                var written = cipher.processBytes(
                    parsed.ciphertext,
                    0,
                    parsed.ciphertext.size,
                    output,
                    0
                )
                written += cipher.doFinal(output, written)
                return if (written == output.size) output
                else output.copyOf(written).also { output.fill(0) }
            } catch (error: InvalidCipherTextException) {
                output.fill(0)
                throw error
            } catch (error: Exception) {
                output.fill(0)
                throw error
            }
        } finally {
            keyParameter.key.fill(0)
        }
    }

    private fun parseEnvelope(envelope: JSONObject, maxCiphertextBytes: Int): ParsedEnvelope {
        require(maxCiphertextBytes >= TAG_BYTES)
        require(envelope.optString("format") == FORMAT) {
            "صيغة النسخة الاحتياطية غير مدعومة."
        }

        val version = envelope.optInt("version", -1)
        val expectedKdf: String
        val expectedCipher: String
        val nonceField: String
        val expectedNonceBytes: Int
        val aad: ByteArray
        when (version) {
            LEGACY_VERSION -> {
                expectedKdf = LEGACY_KDF
                expectedCipher = AES_GCM_CIPHER
                nonceField = "iv"
                expectedNonceBytes = AES_GCM_NONCE_BYTES
                require(envelope.optInt("iterations", -1) == LEGACY_ITERATIONS) {
                    "إعدادات تشفير النسخة القديمة غير مدعومة."
                }
            }
            AES_GCM_ARGON2_VERSION -> {
                expectedKdf = ARGON2_KDF
                expectedCipher = AES_GCM_CIPHER
                nonceField = "iv"
                expectedNonceBytes = AES_GCM_NONCE_BYTES
                validateArgon2Metadata(envelope)
            }
            CURRENT_VERSION -> {
                expectedKdf = ARGON2_KDF
                expectedCipher = CURRENT_CIPHER
                nonceField = "nonce"
                expectedNonceBytes = XCHACHA_NONCE_BYTES
                validateArgon2Metadata(envelope)
            }
            else -> throw IllegalArgumentException("إصدار النسخة الاحتياطية غير مدعوم.")
        }
        require(envelope.optString("kdf") == expectedKdf &&
            envelope.optString("cipher") == expectedCipher
        ) { "إعدادات التشفير أو خوارزمية النسخة غير معتمدة." }

        val saltText = envelope.optString("salt")
        val nonceText = envelope.optString(nonceField)
        val ciphertextText = envelope.optString("ciphertext")
        require(saltText.isNotBlank() && nonceText.isNotBlank() && ciphertextText.isNotBlank()) {
            "غلاف النسخة الاحتياطية غير مكتمل."
        }
        require(if (nonceField == "nonce") !envelope.has("iv") else !envelope.has("nonce")) {
            "غلاف النسخة يحتوي حقول nonce متعارضة."
        }
        require(saltText.length <= 64 && nonceText.length <= 64) {
            "أطوال الملح أو nonce غير صالحة."
        }

        val compactCiphertextLength = ciphertextText.count { !it.isWhitespace() }
        val maximumEncodedLength = ((maxCiphertextBytes.toLong() + 2L) / 3L * 4L + 8L)
        require(compactCiphertextLength.toLong() <= maximumEncodedLength) {
            "حجم النص المشفر يتجاوز الحد الآمن."
        }

        var salt: ByteArray? = null
        var nonce: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            val saltBytes = Base64.decode(saltText, Base64.DEFAULT).also { salt = it }
            val nonceBytes = Base64.decode(nonceText, Base64.DEFAULT).also { nonce = it }
            val ciphertextBytes = Base64.decode(ciphertextText, Base64.DEFAULT).also { ciphertext = it }
            require(saltBytes.size == SALT_BYTES &&
                nonceBytes.size == expectedNonceBytes &&
                ciphertextBytes.size in TAG_BYTES..maxCiphertextBytes
            ) { "بنية ملف النسخة الاحتياطية غير صالحة أو يتجاوز حجمها الحد الآمن." }

            val aadBytes = when (version) {
                LEGACY_VERSION -> legacyAad(saltText)
                AES_GCM_ARGON2_VERSION -> argon2AesGcmAad(saltText)
                CURRENT_VERSION -> currentAad(saltText)
                else -> error("Unreachable archive version")
            }
            return ParsedEnvelope(version, saltText, saltBytes, nonceBytes, ciphertextBytes, aadBytes)
        } catch (error: Exception) {
            salt?.fill(0)
            nonce?.fill(0)
            ciphertext?.fill(0)
            throw error
        }
    }

    private fun validateArgon2Metadata(envelope: JSONObject) {
        require(envelope.optInt("memoryKiB", -1) == ARGON2_MEMORY_KIB &&
            envelope.optInt("passes", -1) == ARGON2_PASSES &&
            envelope.optInt("parallelism", -1) == ARGON2_PARALLELISM
        ) { "إعدادات Argon2id غير معتمدة أو غير مدعومة." }
    }

    // Argon2id reserves 64 MiB per operation. Serialize derivations within
    // each process so rapid export/import actions cannot multiply that peak.
    @Synchronized
    private fun deriveArgon2id(password: CharArray, salt: ByteArray): ByteArray {
        val passwordBytes = encodePassword(password)
        val builder = Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)
            .withVersion(Argon2Parameters.ARGON2_VERSION_13)
            .withSalt(salt)
            .withIterations(ARGON2_PASSES)
            .withMemoryAsKB(ARGON2_MEMORY_KIB)
            .withParallelism(ARGON2_PARALLELISM)
        val parameters = builder.build()
        val output = ByteArray(KEY_BYTES)
        try {
            Argon2BytesGenerator().apply { init(parameters) }
                .generateBytes(passwordBytes, output)
            return output
        } catch (error: Exception) {
            output.fill(0)
            throw error
        } finally {
            passwordBytes.fill(0)
            parameters.clear()
            builder.clear()
        }
    }

    /** Read-only compatibility path for historical V1 PBKDF2 archives. */
    private fun deriveLegacyPbkdf2(password: CharArray, salt: ByteArray): ByteArray {
        val passwordBytes = encodePassword(password)
        val mac = Mac.getInstance("HmacSHA256")
        val blockInput = ByteArray(salt.size + 4)
        val u: ByteArray
        val derived: ByteArray
        try {
            mac.init(SecretKeySpec(passwordBytes, "HmacSHA256"))
            salt.copyInto(blockInput)
            blockInput[blockInput.lastIndex] = 1
            u = mac.doFinal(blockInput)
            derived = u.copyOf()
            var current = u
            try {
                repeat(LEGACY_ITERATIONS - 1) {
                    val next = mac.doFinal(current)
                    if (current !== u) current.fill(0)
                    current = next
                    for (index in derived.indices) {
                        derived[index] = (derived[index].toInt() xor current[index].toInt()).toByte()
                    }
                }
                return derived
            } catch (error: Exception) {
                derived.fill(0)
                throw error
            } finally {
                current.fill(0)
                if (current !== u) u.fill(0)
            }
        } finally {
            passwordBytes.fill(0)
            blockInput.fill(0)
        }
    }

    private fun encodePassword(password: CharArray): ByteArray {
        // Match the established TextEncoder replacement semantics for Unicode.
        val encoded = StandardCharsets.UTF_8.newEncoder()
            .onMalformedInput(CodingErrorAction.REPLACE)
            .onUnmappableCharacter(CodingErrorAction.REPLACE)
            .replaceWith(byteArrayOf(0xEF.toByte(), 0xBF.toByte(), 0xBD.toByte()))
            .encode(CharBuffer.wrap(password))
        val bytes = ByteArray(encoded.remaining())
        try {
            encoded.get(bytes)
            return bytes
        } catch (error: Exception) {
            bytes.fill(0)
            throw error
        } finally {
            if (encoded.hasArray()) encoded.array().fill(0)
        }
    }

    private fun validatePassword(password: CharArray) {
        require(password.size in MIN_PASSWORD_CHARS..MAX_PASSWORD_CHARS) {
            "عبارة المرور يجب أن تتراوح بين 12 و2048 محرفًا."
        }
    }

    private fun legacyAad(saltText: String): ByteArray =
        listOf(
            FORMAT, LEGACY_VERSION, LEGACY_KDF, AES_GCM_CIPHER, LEGACY_ITERATIONS, saltText
        ).joinToString("|").toByteArray(StandardCharsets.UTF_8)

    /** V2 AES-GCM AAD is retained byte-for-byte for archives created by the earlier candidate. */
    private fun argon2AesGcmAad(saltText: String): ByteArray =
        listOf(
            FORMAT, AES_GCM_ARGON2_VERSION, ARGON2_KDF, AES_GCM_CIPHER,
            ARGON2_MEMORY_KIB, ARGON2_PASSES, ARGON2_PARALLELISM, saltText
        ).joinToString("|").toByteArray(StandardCharsets.UTF_8)

    private fun currentAad(saltText: String): ByteArray =
        listOf(
            FORMAT, CURRENT_VERSION, ARGON2_KDF, CURRENT_CIPHER,
            ARGON2_MEMORY_KIB, ARGON2_PASSES, ARGON2_PARALLELISM, saltText
        ).joinToString("|").toByteArray(StandardCharsets.UTF_8)
}
