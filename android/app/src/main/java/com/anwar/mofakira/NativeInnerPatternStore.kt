package com.anwar.mofakira

import android.content.Context
import android.os.SystemClock
import android.util.Base64
import org.json.JSONObject
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Arrays
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/** A separate, local pattern gate for the writing space. */
internal object NativeInnerPatternStore {
    const val MIN_PATTERN_POINTS = 6
    const val MAX_PATTERN_POINTS = 9

    private const val FORMAT = "anwar-native-inner-pattern"
    private const val VERSION = 1
    private const val KDF = "PBKDF2-HMAC-SHA256"
    private const val ITERATIONS = 310_000
    private const val NAMESPACE = "native_app_inner_pattern_v1"
    private const val ATTEMPTS_NAMESPACE = "native_app_inner_pattern_attempts_v1"
    private const val MAX_FAILURES_BEFORE_DELAY = 5
    private const val MAX_LOCKOUT_MS = 30L * 60L * 1000L
    private val random = SecureRandom()

    fun isConfigured(context: Context): Boolean =
        AnwarEncryptedStore.read(context, NAMESPACE) != null

    @Synchronized
    fun create(context: Context, pattern: List<Int>) {
        val password = encodePattern(pattern)
        val salt = ByteArray(16).also(random::nextBytes)
        val verifier = deriveVerifier(password, salt)
        try {
            require(!isConfigured(context)) {
                "نمط مساحة الكتابة مفعّل بالفعل؛ لم نستبدله."
            }
            val encoded = JSONObject()
                .put("format", FORMAT)
                .put("version", VERSION)
                .put("kdf", KDF)
                .put("iterations", ITERATIONS)
                .put("minPoints", MIN_PATTERN_POINTS)
                .put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
                .put("verifier", Base64.encodeToString(verifier, Base64.NO_WRAP))
                .toString()
            AnwarEncryptedStore.write(context, NAMESPACE, encoded)
            check(AnwarEncryptedStore.read(context, NAMESPACE) == encoded) {
                "لم تتطابق مراجعة نمط مساحة الكتابة؛ لم نعتبره مفعّلًا."
            }
            resetFailures(context)
        } finally {
            Arrays.fill(password, 0)
            Arrays.fill(salt, 0)
            Arrays.fill(verifier, 0)
        }
    }

    @Synchronized
    fun verify(context: Context, pattern: List<Int>): Boolean {
        enforceLockout(context)
        val password = encodePattern(pattern)
        try {
            val encoded = AnwarEncryptedStore.read(context, NAMESPACE)
                ?: throw IllegalStateException("لم يُنشأ نمط مساحة الكتابة بعد.")
            val record = JSONObject(encoded)
            require(
                record.optString("format") == FORMAT &&
                    record.optInt("version", -1) == VERSION &&
                    record.optString("kdf") == KDF &&
                    record.optInt("iterations", -1) == ITERATIONS &&
                    record.optInt("minPoints", -1) == MIN_PATTERN_POINTS
            ) { "إعداد نمط مساحة الكتابة غير صالح؛ أبقينا النصوص مقفلة." }

            val salt = decode(record.getString("salt"), 16)
            val expected = decode(record.getString("verifier"), 32)
            val actual = deriveVerifier(password, salt)
            return try {
                val valid = MessageDigest.isEqual(expected, actual)
                if (valid) {
                    resetFailures(context)
                } else {
                    registerFailure(context)
                    NativeSecurityLedger.recordIncident(
                        context,
                        com.anwar.anwarx.AnwarShadowLedger.Event.RECOVERY_AUTH_REJECTED,
                        com.anwar.anwarx.AnwarShadowLedger.Component.NATIVE_PATTERN_GATE,
                        com.anwar.anwarx.AnwarShadowLedger.Outcome.AUTH_DENIED
                    )
                }
                valid
            } finally {
                Arrays.fill(salt, 0)
                Arrays.fill(expected, 0)
                Arrays.fill(actual, 0)
            }
        } finally {
            Arrays.fill(password, 0)
        }
    }

    private fun enforceLockout(context: Context) {
        val state = readFailures(context)
        val remaining = state.optLong("lockedUntil", 0L) - System.currentTimeMillis()
        require(remaining <= 0L) {
            val seconds = ((remaining * -1L) + 999L) / 1000L
            "تكررت محاولات النمط غير الصحيحة. أعد المحاولة بعد $seconds ثانية."
        }
    }

    private fun registerFailure(context: Context) {
        val old = readFailures(context)
        val failures = (old.optInt("failures", 0) + 1).coerceAtMost(20)
        val delay = if (failures < MAX_FAILURES_BEFORE_DELAY) 0L else {
            val exponent = (failures - MAX_FAILURES_BEFORE_DELAY).coerceAtMost(7)
            minOf(MAX_LOCKOUT_MS, 15_000L shl exponent)
        }
        val encoded = JSONObject()
            .put("failures", failures)
            .put("lockedUntil", if (delay == 0L) 0L else System.currentTimeMillis() + delay)
            .toString()
        AnwarEncryptedStore.write(context, ATTEMPTS_NAMESPACE, encoded)
    }

    private fun resetFailures(context: Context) {
        AnwarEncryptedStore.remove(context, ATTEMPTS_NAMESPACE)
    }

    private fun readFailures(context: Context): JSONObject {
        val encoded = AnwarEncryptedStore.read(context, ATTEMPTS_NAMESPACE) ?: return JSONObject()
        val state = JSONObject(encoded)
        require(state.optInt("failures", 0) in 0..20 && state.optLong("lockedUntil", 0L) >= 0L) {
            "تعذّر التحقق من سجل محاولات النمط؛ بقيت الكتابة مقفلة."
        }
        return state
    }

    private fun encodePattern(pattern: List<Int>): ByteArray {
        require(pattern.size in MIN_PATTERN_POINTS..MAX_PATTERN_POINTS) {
            "ارسم نمطًا يمر بست نقاط مختلفة على الأقل."
        }
        require(pattern.all { it in 0..8 } && pattern.distinct().size == pattern.size) {
            "النمط غير صالح؛ استخدم نقاطًا مختلفة من الشبكة."
        }
        return pattern.joinToString(separator = "-").toByteArray(Charsets.UTF_8)
    }

    private fun deriveVerifier(password: ByteArray, salt: ByteArray): ByteArray {
        var u = ByteArray(0)
        var output = ByteArray(0)
        try {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(password, "HmacSHA256"))
            u = mac.doFinal(ByteBuffer.allocate(salt.size + 4).put(salt).putInt(1).array())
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
            Arrays.fill(u, 0)
            Arrays.fill(output, 0)
        }
    }

    private fun decode(value: String, expectedSize: Int): ByteArray {
        val decoded = Base64.decode(value, Base64.NO_WRAP)
        require(decoded.size == expectedSize) {
            "بيانات نمط مساحة الكتابة غير مكتملة؛ أبقينا النصوص مقفلة."
        }
        return decoded
    }
}
