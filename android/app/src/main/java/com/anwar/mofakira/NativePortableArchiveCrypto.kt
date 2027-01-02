package com.anwar.mofakira

import android.util.Base64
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
 * Versioned password-based encryption for portable notebook archives.
 *
 * New writes use Argon2id v1.3. Version 1 PBKDF2 envelopes remain read-only
 * compatibility input; their parameters and AAD are preserved byte-for-byte.
 * These routines must run on a worker thread because Argon2id is deliberately
 * memory-hard.
 */
internal object NativePortableArchiveCrypto {
    const val FORMAT = "anwar-vault"
    const val CIPHER = "AES-256-GCM"

    const val LEGACY_VERSION = 1
    const val LEGACY_KDF = "PBKDF2-HMAC-SHA-256"
    const val LEGACY_ITERATIONS = 600_000

    const val CURRENT_VERSION = 2
    const val CURRENT_KDF = "Argon2id-v1.3"
    const val ARGON2_MEMORY_KIB = 65_536
    const val ARGON2_PASSES = 3
    const val ARGON2_PARALLELISM = 4

    private const val KEY_BYTES = 32
    private const val SALT_BYTES = 16
    private const val IV_BYTES = 12
    private const val TAG_BITS = 128
    private const val MIN_PASSWORD_CHARS = 12
    private const val MAX_PASSWORD_CHARS = 2_048

    private data class ParsedEnvelope(
        val version: Int,
        val saltText: String,
        val salt: ByteArray,
        val iv: ByteArray,
        val ciphertext: ByteArray,
        val aad: ByteArray
    ) {
        fun clear() {
            salt.fill(0)
            iv.fill(0)
            ciphertext.fill(0)
            aad.fill(0)
        }
    }

    /** Creates only the current Argon2id envelope. */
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

        val salt = ByteArray(SALT_BYTES).also(SecureRandom()::nextBytes)
        val iv = ByteArray(IV_BYTES).also(SecureRandom()::nextBytes)
        val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
        var keyBytes: ByteArray? = null
        var aad: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            keyBytes = deriveArgon2id(password, salt)
            aad = currentAad(saltText)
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
                .put("version", CURRENT_VERSION)
                .put("kdf", CURRENT_KDF)
                .put("cipher", CIPHER)
                .put("memoryKiB", ARGON2_MEMORY_KIB)
                .put("passes", ARGON2_PASSES)
                .put("parallelism", ARGON2_PARALLELISM)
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
     * Keeps the established rescue-transfer wire format readable by its
     * already deployed recipient. This is intentionally NOT used for normal
     * portable notebook exports; those always use Argon2id through encrypt().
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
        val iv = ByteArray(IV_BYTES).also(SecureRandom()::nextBytes)
        val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
        var keyBytes: ByteArray? = null
        var aad: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            keyBytes = deriveLegacyPbkdf2(password, salt)
            aad = listOf(
                FORMAT, LEGACY_VERSION, LEGACY_KDF, CIPHER, LEGACY_ITERATIONS, saltText
            ).joinToString("|").toByteArray(StandardCharsets.UTF_8)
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
                .put("cipher", CIPHER)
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
     * Decrypts v1 PBKDF2 or v2 Argon2id envelopes. Unknown KDFs and non-canonical
     * parameters are rejected before any expensive derivation is attempted.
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
            keyBytes = when (parsed.version) {
                LEGACY_VERSION -> deriveLegacyPbkdf2(password, parsed.salt)
                CURRENT_VERSION -> deriveArgon2id(password, parsed.salt)
                else -> throw IllegalArgumentException("إصدار النسخة الاحتياطية غير مدعوم.")
            }
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                SecretKeySpec(keyBytes, "AES"),
                GCMParameterSpec(TAG_BITS, parsed.iv)
            )
            cipher.updateAAD(parsed.aad)
            val plaintext = cipher.doFinal(parsed.ciphertext)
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

    /** Structural validation for readers that must inspect a wrapper before opening it. */
    fun validateEnvelope(envelope: JSONObject, maxCiphertextBytes: Int) {
        parseEnvelope(envelope, maxCiphertextBytes).clear()
    }

    private fun parseEnvelope(envelope: JSONObject, maxCiphertextBytes: Int): ParsedEnvelope {
        require(envelope.optString("format") == FORMAT &&
            envelope.optString("cipher") == CIPHER
        ) { "صيغة التشفير أو الخوارزمية غير مدعومة." }

        val version = envelope.optInt("version", -1)
        val kdf: String
        val aad: ByteArray
        when (version) {
            LEGACY_VERSION -> {
                kdf = envelope.optString("kdf")
                require(kdf == LEGACY_KDF &&
                    envelope.optInt("iterations", -1) == LEGACY_ITERATIONS
                ) { "إعدادات تشفير النسخة القديمة غير مدعومة." }
            }
            CURRENT_VERSION -> {
                kdf = envelope.optString("kdf")
                require(kdf == CURRENT_KDF &&
                    envelope.optInt("memoryKiB", -1) == ARGON2_MEMORY_KIB &&
                    envelope.optInt("passes", -1) == ARGON2_PASSES &&
                    envelope.optInt("parallelism", -1) == ARGON2_PARALLELISM
                ) { "إعدادات Argon2id غير معتمدة أو غير مدعومة." }
            }
            else -> throw IllegalArgumentException("إصدار النسخة الاحتياطية غير مدعوم.")
        }

        val saltText = envelope.optString("salt")
        val ivText = envelope.optString("iv")
        val ciphertextText = envelope.optString("ciphertext")
        require(saltText.isNotBlank() && ivText.isNotBlank() && ciphertextText.isNotBlank()) {
            "غلاف النسخة الاحتياطية غير مكتمل."
        }
        require(saltText.length <= 64 && ivText.length <= 48) {
            "أطوال الملح أو متجه التهيئة غير صالحة."
        }
        // Historical Base64.DEFAULT readers accept wrapped Base64. Ignore only
        // whitespace for the pre-decode size bound; authentication still uses
        // the exact original salt text in the AAD.
        val compactCiphertextLength = ciphertextText.count { !it.isWhitespace() }
        val maximumEncodedLength = ((maxCiphertextBytes.toLong() + 2L) / 3L * 4L + 8L)
        require(compactCiphertextLength.toLong() <= maximumEncodedLength) {
            "حجم النص المشفر يتجاوز الحد الآمن."
        }

        var salt: ByteArray? = null
        var iv: ByteArray? = null
        var ciphertext: ByteArray? = null
        try {
            val saltBytes = Base64.decode(saltText, Base64.DEFAULT).also { salt = it }
            val ivBytes = Base64.decode(ivText, Base64.DEFAULT).also { iv = it }
            val ciphertextBytes = Base64.decode(ciphertextText, Base64.DEFAULT).also { ciphertext = it }
            require(saltBytes.size == SALT_BYTES && ivBytes.size == IV_BYTES &&
                ciphertextBytes.size in 16..maxCiphertextBytes
            ) { "بنية ملف النسخة الاحتياطية غير صالحة أو يتجاوز حجمها الحد الآمن." }

            val aad = when (version) {
                // This is deliberately the exact v1 AAD used by all historical
                // Golden, PWA and AnouarX portable archives.
                LEGACY_VERSION -> listOf(
                    FORMAT, LEGACY_VERSION, LEGACY_KDF, CIPHER, LEGACY_ITERATIONS, saltText
                ).joinToString("|").toByteArray(StandardCharsets.UTF_8)
                CURRENT_VERSION -> currentAad(saltText)
                else -> error("Unreachable archive version")
            }
            return ParsedEnvelope(version, saltText, saltBytes, ivBytes, ciphertextBytes, aad)
        } catch (error: Exception) {
            salt?.fill(0)
            iv?.fill(0)
            ciphertext?.fill(0)
            throw error
        }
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

    /** Read-only compatibility path for historical v1 PBKDF2 archives. */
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

    private fun currentAad(saltText: String): ByteArray =
        listOf(
            FORMAT, CURRENT_VERSION, CURRENT_KDF, CIPHER,
            ARGON2_MEMORY_KIB, ARGON2_PASSES, ARGON2_PARALLELISM, saltText
        ).joinToString("|").toByteArray(StandardCharsets.UTF_8)
}
