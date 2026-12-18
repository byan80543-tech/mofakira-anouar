package com.anwar.mofakira

import android.content.Context
import android.util.Base64
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Arrays
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * Independent in-app passphrase gate.
 *
 * The passphrase verifier is stored inside AnwarEncryptedStore (Android
 * Keystore AES-GCM). It is not the Android screen credential and it is not
 * the separate selected-work private vault.
 */
internal object NativeInnerLockStore {
    private const val FORMAT = "anwar-native-inner-lock"
    private const val VERSION = 1
    private const val KDF = "PBKDF2-HMAC-SHA256"
    private const val ITERATIONS = 310_000
    private const val MIN_PASSPHRASE_CHARS = 12
    private const val MAX_PASSPHRASE_CHARS = 128
    private const val NAMESPACE = "native_app_inner_lock_v1"
    private val random = SecureRandom()

    private const val PATTERN_FORMAT = "anwar-native-inner-pattern"
    private const val PATTERN_NAMESPACE = "native_app_inner_pattern_v1"

    fun isConfigured(context: Context): Boolean =
        isPatternConfigured(context) || hasLegacyPassphrase(context)

    fun isPatternConfigured(context: Context): Boolean =
        AnwarEncryptedStore.read(context, PATTERN_NAMESPACE) != null

    fun hasLegacyPassphrase(context: Context): Boolean =
        AnwarEncryptedStore.read(context, NAMESPACE) != null

    @Synchronized
    fun createPattern(context: Context, pattern: IntArray) {
        val secret = encodePattern(pattern)
        val salt = ByteArray(16).also(random::nextBytes)
        val verifier = deriveVerifier(secret, salt)
        try {
            val encoded = JSONObject()
                .put("format", PATTERN_FORMAT)
                .put("version", VERSION)
                .put("kdf", KDF)
                .put("iterations", ITERATIONS)
                .put("patternLength", secret.size)
                .put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
                .put("verifier", Base64.encodeToString(verifier, Base64.NO_WRAP))
                .toString()
            AnwarEncryptedStore.write(context, PATTERN_NAMESPACE, encoded)
            check(AnwarEncryptedStore.read(context, PATTERN_NAMESPACE) == encoded) {
                "لم تتطابق مراجعة نمط القفل الداخلي؛ لم نعتبره مفعّلًا."
            }
        } finally {
            Arrays.fill(secret, '\u0000')
            Arrays.fill(verifier, 0)
            Arrays.fill(salt, 0)
        }
    }

    @Synchronized
    fun verifyPattern(context: Context, pattern: IntArray): Boolean {
        val secret = encodePattern(pattern)
        var salt = ByteArray(0)
        var expected = ByteArray(0)
        var actual = ByteArray(0)
        try {
            val encoded = AnwarEncryptedStore.read(context, PATTERN_NAMESPACE)
                ?: throw IllegalStateException("لم يُنشأ نمط القفل الداخلي بعد.")
            val record = JSONObject(encoded)
            require(
                record.optString("format") == PATTERN_FORMAT &&
                    record.optInt("version", -1) == VERSION &&
                    record.optString("kdf") == KDF &&
                    record.optInt("iterations", -1) == ITERATIONS &&
                    record.optInt("patternLength", -1) == secret.size
            ) { "إعداد نمط القفل الداخلي غير صالح؛ أبقينا مساحة الكتابة مقفلة." }

            salt = decode(record.getString("salt"), 16)
            expected = decode(record.getString("verifier"), 32)
            actual = deriveVerifier(secret, salt)
            return MessageDigest.isEqual(expected, actual)
        } finally {
            Arrays.fill(secret, '\u0000')
            Arrays.fill(salt, 0)
            Arrays.fill(expected, 0)
            Arrays.fill(actual, 0)
        }
    }

    @Synchronized
    fun verifyLegacy(context: Context, passphrase: CharArray): Boolean =
        verify(context, passphrase)

    private fun encodePattern(pattern: IntArray): CharArray {
        require(pattern.size in 4..9 && pattern.all { it in 0..8 } &&
            pattern.toSet().size == pattern.size) {
            "ارسم نمطًا يتكون من أربع نقاط مختلفة على الأقل."
        }
        return CharArray(pattern.size) { index -> ('0'.code + pattern[index]).toChar() }
    }

    @Synchronized
    fun create(context: Context, passphrase: CharArray) {
        validatePassphrase(passphrase)
        require(!isConfigured(context)) {
            "القفل الداخلي مفعّل بالفعل؛ لم نستبدل عبارة المرور."
        }
        val salt = ByteArray(16).also(random::nextBytes)
        val verifier = deriveVerifier(passphrase, salt)
        try {
            val encoded = JSONObject()
                .put("format", FORMAT)
                .put("version", VERSION)
                .put("kdf", KDF)
                .put("iterations", ITERATIONS)
                .put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
                .put("verifier", Base64.encodeToString(verifier, Base64.NO_WRAP))
                .toString()
            AnwarEncryptedStore.write(context, NAMESPACE, encoded)
            check(AnwarEncryptedStore.read(context, NAMESPACE) == encoded) {
                "لم تتطابق مراجعة إعداد القفل الداخلي؛ لم نعتبره مفعّلًا."
            }
        } finally {
            Arrays.fill(verifier, 0)
            Arrays.fill(salt, 0)
        }
    }

    @Synchronized
    fun verify(context: Context, passphrase: CharArray): Boolean {
        validatePassphrase(passphrase)
        val encoded = AnwarEncryptedStore.read(context, NAMESPACE)
            ?: throw IllegalStateException("لم يُنشأ القفل الداخلي بعد.")
        val record = JSONObject(encoded)
        require(
            record.optString("format") == FORMAT &&
                record.optInt("version", -1) == VERSION &&
                record.optString("kdf") == KDF &&
                record.optInt("iterations", -1) == ITERATIONS
        ) { "إعداد القفل الداخلي غير صالح؛ أبقينا المفكرة مقفلة." }

        val salt = decode(record.getString("salt"), 16)
        val expected = decode(record.getString("verifier"), 32)
        val actual = deriveVerifier(passphrase, salt)
        return try {
            MessageDigest.isEqual(expected, actual)
        } finally {
            Arrays.fill(salt, 0)
            Arrays.fill(expected, 0)
            Arrays.fill(actual, 0)
        }
    }

    private fun validatePassphrase(passphrase: CharArray) {
        val value = String(passphrase)
        val length = value.codePointCount(0, value.length)
        require(length in MIN_PASSPHRASE_CHARS..MAX_PASSPHRASE_CHARS &&
            value.any { !it.isWhitespace() }) {
            "استخدم عبارة مرور من 12 إلى 128 محرفًا، ولا تتركها فارغة."
        }
    }

    /** PBKDF2-HMAC-SHA256 implemented with platform HMAC for Android API 23+. */
    private fun deriveVerifier(passphrase: CharArray, salt: ByteArray): ByteArray {
        val passwordBytes = String(passphrase).toByteArray(StandardCharsets.UTF_8)
        var u = ByteArray(0)
        var output = ByteArray(0)
        try {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(passwordBytes, "HmacSHA256"))
            u = mac.doFinal(
                ByteBuffer.allocate(salt.size + 4).put(salt).putInt(1).array()
            )
            output = u.copyOf()
            repeat(ITERATIONS - 1) {
                val next = mac.doFinal(u)
                Arrays.fill(u, 0)
                u = next
                for (index in output.indices) {
                    output[index] = (output[index].toInt() xor u[index].toInt()).toByte()
                }
            }
            return output.copyOf(32)
        } finally {
            Arrays.fill(passwordBytes, 0)
            Arrays.fill(u, 0)
            Arrays.fill(output, 0)
        }
    }

    private fun decode(value: String, expectedSize: Int): ByteArray {
        val decoded = Base64.decode(value, Base64.NO_WRAP)
        require(decoded.size == expectedSize) {
            "بيانات القفل الداخلي غير مكتملة؛ أبقينا المفكرة مقفلة."
        }
        return decoded
    }
}
