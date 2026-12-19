package com.anwar.mofakira

import android.content.Context
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.CharBuffer
import java.nio.charset.StandardCharsets
import java.security.SecureRandom
import java.util.Arrays
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

internal data class NativePrivateVaultCard(
    val id: String,
    val title: String,
    val preview: String,
    val updatedAt: Long,
    val kind: NativeWritingKind
)

internal class NativePrivateVaultSession internal constructor(
    key: ByteArray,
    salt: ByteArray
) : AutoCloseable {
    private val keyMaterial = key
    private val saltMaterial = salt
    private var closed = false

    @Synchronized
    internal fun copyKey(): ByteArray {
        check(!closed) { "الخزنة مقفلة؛ تحقق لفتحها من جديد." }
        return keyMaterial.copyOf()
    }

    @Synchronized
    internal fun matchesSalt(candidate: ByteArray): Boolean =
        !closed && constantTimeEquals(saltMaterial, candidate)

    @Synchronized
    override fun close() {
        if (closed) return
        Arrays.fill(keyMaterial, 0)
        Arrays.fill(saltMaterial, 0)
        closed = true
    }

    private fun constantTimeEquals(left: ByteArray, right: ByteArray): Boolean {
        if (left.size != right.size) return false
        var difference = 0
        for (index in left.indices) {
            difference = difference or (left[index].toInt() xor right[index].toInt())
        }
        return difference == 0
    }
}

internal object NativePrivateVaultStore {
    private const val ENVELOPE_FORMAT = "anwar-private-writing-vault"
    private const val PAYLOAD_FORMAT = "anwar-private-writing-vault-data"
    private const val VERSION = 1
    private const val LEGACY_KDF_ITERATIONS = 310_000
    private const val KDF_ITERATIONS = 600_000
    private const val MIN_NEW_PASSPHRASE_CHARS = 12
    private const val MIN_LEGACY_PASSPHRASE_CHARS = 10
    private const val MAX_PASSPHRASE_CHARS = 128
    private const val MAX_VAULT_PLAINTEXT_BYTES = 1_350_000
    private const val MAX_WORKS = 160
    private val aad = "ANWAR_PRIVATE_WRITING_VAULT_V1".toByteArray(StandardCharsets.UTF_8)
    private val random = SecureRandom()
    private val idPattern =
        Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")

    fun isConfigured(context: Context): Boolean =
        NativeWritingLibraryStore.readPrivateVaultEnvelope(context) != null

    @Synchronized
    fun create(context: Context, passphrase: CharArray): NativePrivateVaultSession {
        validatePassphrase(passphrase, MIN_NEW_PASSPHRASE_CHARS)
        require(!isConfigured(context)) {
            "الخزنة مهيأة بالفعل؛ لم نستبدل أي محتوى."
        }
        val salt = ByteArray(16).also(random::nextBytes)
        val key = deriveKey(passphrase, salt, KDF_ITERATIONS)
        try {
            val emptyPayload = emptyPayload().toString()
            val envelope = encryptPayload(emptyPayload, key, salt, revision = 1L)
            NativeWritingLibraryStore.initializePrivateVault(context, envelope)
            val stored = NativeWritingLibraryStore.readPrivateVaultEnvelope(context)
                ?: throw IllegalStateException("لم نعثر على الخزنة بعد إنشائها.")
            check(decryptPayload(stored, key.copyOf()) == emptyPayload) {
                "لم تتطابق مراجعة الخزنة بعد إنشائها؛ احتفظنا بالنسخة السابقة."
            }
            return NativePrivateVaultSession(key, salt)
        } catch (error: Exception) {
            Arrays.fill(key, 0)
            throw error
        }
    }

    @Synchronized
    fun unlock(context: Context, passphrase: CharArray): NativePrivateVaultSession {
        // Keep opening older vaults (created with 10–11 characters) backward compatible.
        validatePassphrase(passphrase, MIN_LEGACY_PASSPHRASE_CHARS)
        val envelope = NativeWritingLibraryStore.readPrivateVaultEnvelope(context)
            ?: throw IllegalStateException("لم تُنشأ الخزنة الخاصة بعد.")
        validateEnvelope(envelope)
        val legacySalt = decode(envelope.getString("salt"), 16, 16)
        val storedIterations = envelope.getInt("iterations")
        val legacyKey = deriveKey(passphrase, legacySalt, storedIterations)
        var upgradedKey: ByteArray? = null
        try {
            // Authenticate and parse the old payload before attempting any migration.
            val plaintext = decryptPayload(envelope, legacyKey.copyOf())
            if (storedIterations == KDF_ITERATIONS) {
                return NativePrivateVaultSession(legacyKey, legacySalt)
            }

            // Upgrade only after successful authentication. Use a fresh salt and
            // the current work factor; persist and read back before opening a session.
            val upgradedSalt = ByteArray(16).also(random::nextBytes)
            val replacementKey = deriveKey(passphrase, upgradedSalt, KDF_ITERATIONS)
            upgradedKey = replacementKey
            val replacement = encryptPayload(
                plaintext,
                replacementKey,
                upgradedSalt,
                revision = envelope.getLong("revision") + 1L
            )
            NativeWritingLibraryStore.replacePrivateVaultEnvelope(
                context, envelope, replacement
            )
            val verified = NativeWritingLibraryStore.readPrivateVaultEnvelope(context)
                ?: throw IllegalStateException("تعذّر التحقق من ترقية الخزنة؛ بقيت النسخة السابقة محفوظة.")
            check(verified.toString() == replacement.toString()) {
                "لم تتطابق مراجعة ترقية الخزنة؛ احتفظنا بالنسخة السابقة."
            }
            upgradedKey = null
            Arrays.fill(legacyKey, 0)
            Arrays.fill(legacySalt, 0)
            return NativePrivateVaultSession(replacementKey, upgradedSalt)
        } catch (error: Exception) {
            Arrays.fill(legacyKey, 0)
            Arrays.fill(legacySalt, 0)
            upgradedKey?.let { Arrays.fill(it, 0) }
            throw error
        }
    }

    @Synchronized
    fun listWorks(context: Context, session: NativePrivateVaultSession): List<NativePrivateVaultCard> {
        val envelope = requireCurrentEnvelope(context, session)
        val payload = decryptPayload(envelope, session.copyKey())
        return parsePayload(payload).mapNotNull { (id, snapshot) ->
            val draft = NativeWritingStore.parseSnapshot(snapshot)
            if (draft.text.isBlank() && draft.tables.isEmpty()) return@mapNotNull null
            NativePrivateVaultCard(
                id = id,
                title = draft.title.ifBlank { "عمل خاص" },
                preview = draft.text.replace(Regex("\\s+"), " ").trim().take(180)
                    .ifBlank { "يتضمن هذا العمل جداول أو تنسيقات محفوظة." },
                updatedAt = draft.updatedAt,
                kind = NativeWritingClassifier.resolve(draft.text, draft.workType).kind
            )
        }.sortedByDescending { it.updatedAt }
    }

    @Synchronized
    fun loadWork(
        context: Context,
        id: String,
        session: NativePrivateVaultSession
    ): NativeWritingDraft {
        requireValidId(id)
        val envelope = requireCurrentEnvelope(context, session)
        val snapshot = parsePayload(decryptPayload(envelope, session.copyKey()))[id]
            ?: throw IllegalArgumentException("لم نعثر على هذا العمل في الخزنة.")
        return NativeWritingStore.parseSnapshot(snapshot)
    }

    @Synchronized
    fun moveWorkToVault(context: Context, id: String, session: NativePrivateVaultSession) {
        requireValidId(id)
        val sourceSnapshot = NativeWritingLibraryStore.getWorkSnapshot(context, id)
            ?: throw IllegalArgumentException("لم نعثر على العمل المحدد في المفكرة.")
        NativeWritingStore.parseSnapshot(sourceSnapshot)
        val current = requireCurrentEnvelope(context, session)
        val key = session.copyKey()
        try {
            val salt = decode(current.getString("salt"), 16, 16)
            val records = parsePayload(decryptPayload(current, key.copyOf()))
            require(id !in records) { "هذا العمل موجود بالفعل داخل الخزنة." }
            require(records.size < MAX_WORKS) { "بلغت الخزنة الحد الآمن لعدد الأعمال." }
            records[id] = sourceSnapshot
            val replacement = encryptPayload(
                encodePayload(records), key, salt, current.optLong("revision", 0L) + 1L
            )
            NativeWritingLibraryStore.moveWorkToPrivateVault(
                context, id, sourceSnapshot, current, replacement
            )
        } finally {
            Arrays.fill(key, 0)
        }
    }

    @Synchronized
    fun restoreWork(context: Context, id: String, session: NativePrivateVaultSession) {
        requireValidId(id)
        val current = requireCurrentEnvelope(context, session)
        val key = session.copyKey()
        try {
            val salt = decode(current.getString("salt"), 16, 16)
            val records = parsePayload(decryptPayload(current, key.copyOf()))
            val snapshot = records[id]
                ?: throw IllegalArgumentException("لم نعثر على هذا العمل في الخزنة.")
            NativeWritingStore.parseSnapshot(snapshot)
            records.remove(id)
            val replacement = encryptPayload(
                encodePayload(records), key, salt, current.optLong("revision", 0L) + 1L
            )
            NativeWritingLibraryStore.restoreWorkFromPrivateVault(
                context, id, snapshot, current, replacement
            )
        } finally {
            Arrays.fill(key, 0)
        }
    }

    private fun requireCurrentEnvelope(
        context: Context,
        session: NativePrivateVaultSession
    ): JSONObject {
        val envelope = NativeWritingLibraryStore.readPrivateVaultEnvelope(context)
            ?: throw IllegalStateException("الخزنة غير موجودة.")
        validateEnvelope(envelope)
        require(session.matchesSalt(decode(envelope.getString("salt"), 16, 16))) {
            "جلسة الخزنة لم تعد صالحة؛ أعد إدخال كلمة المرور."
        }
        return envelope
    }

    private fun validatePassphrase(passphrase: CharArray, minimumChars: Int) {
        require(passphrase.size in minimumChars..MAX_PASSPHRASE_CHARS &&
            passphrase.any { !it.isWhitespace() }) {
            "استخدم عبارة مرور من $minimumChars محرفًا على الأقل، ولا تتركها فارغة."
        }
    }

    private fun validateEnvelope(envelope: JSONObject) {
        require(
            envelope.optString("format") == ENVELOPE_FORMAT &&
                envelope.optInt("version", -1) == VERSION &&
                envelope.optString("kdf") == "PBKDF2-HMAC-SHA256" &&
                envelope.optInt("iterations", -1) in setOf(LEGACY_KDF_ITERATIONS, KDF_ITERATIONS)
        ) { "صيغة الخزنة أو إعدادات التشفير غير مدعومة؛ لم نغيّر البيانات." }
        decode(envelope.getString("salt"), 16, 16)
        decode(envelope.getString("iv"), 12, 12)
        val ciphertext = Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP)
        require(ciphertext.size in 16..(MAX_VAULT_PLAINTEXT_BYTES + 16)) {
            "بيانات الخزنة غير مكتملة؛ لم نغيّر البيانات."
        }
        require(envelope.optLong("revision", -1L) > 0L) {
            "رقم مراجعة الخزنة غير صالح؛ لم نغيّر البيانات."
        }
    }

    private fun encryptPayload(
        plaintext: String,
        keyBytes: ByteArray,
        salt: ByteArray,
        revision: Long
    ): JSONObject {
        val bytes = plaintext.toByteArray(StandardCharsets.UTF_8)
        require(bytes.size <= MAX_VAULT_PLAINTEXT_BYTES) {
            "تجاوزت الخزنة الحد الآمن؛ لم ننقل العمل ولم نحذف الأصل."
        }
        val iv = ByteArray(12).also(random::nextBytes)
        val ciphertext = try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.ENCRYPT_MODE,
                SecretKeySpec(keyBytes, "AES"),
                GCMParameterSpec(128, iv)
            )
            cipher.updateAAD(aad)
            cipher.doFinal(bytes)
        } finally {
            Arrays.fill(bytes, 0)
        }
        return JSONObject()
            .put("format", ENVELOPE_FORMAT)
            .put("version", VERSION)
            .put("kdf", "PBKDF2-HMAC-SHA256")
            .put("iterations", KDF_ITERATIONS)
            .put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
            .put("revision", revision)
    }

    private fun decryptPayload(envelope: JSONObject, keyBytes: ByteArray): String {
        try {
            validateEnvelope(envelope)
            val plaintext = run {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(
                    Cipher.DECRYPT_MODE,
                    SecretKeySpec(keyBytes, "AES"),
                    GCMParameterSpec(128, decode(envelope.getString("iv"), 12, 12))
                )
                cipher.updateAAD(aad)
                try {
                    cipher.doFinal(Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP))
                } catch (error: AEADBadTagException) {
                    throw IllegalArgumentException(
                        "عبارة المرور غير صحيحة أو تعذّر التحقق من سلامة محتوى الخزنة.", error
                    )
                }
            }
            try {
                val value = String(plaintext, StandardCharsets.UTF_8)
                parsePayload(value)
                return value
            } finally {
                Arrays.fill(plaintext, 0)
            }
        } finally {
            Arrays.fill(keyBytes, 0)
        }
    }

    /** PBKDF2-HMAC-SHA256 via platform HMAC, compatible with Android API 23+. */
    private fun deriveKey(
        passphrase: CharArray,
        salt: ByteArray,
        iterations: Int
    ): ByteArray {
        require(iterations == LEGACY_KDF_ITERATIONS || iterations == KDF_ITERATIONS) {
            "عدد دورات اشتقاق مفتاح الخزنة غير مدعوم."
        }
        val encodedPassword = StandardCharsets.UTF_8.encode(CharBuffer.wrap(passphrase))
        val passwordBytes = ByteArray(encodedPassword.remaining())
        encodedPassword.get(passwordBytes)
        if (encodedPassword.hasArray()) Arrays.fill(encodedPassword.array(), 0)
        var u = ByteArray(0)
        var output = ByteArray(0)
        try {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(passwordBytes, "HmacSHA256"))
            u = mac.doFinal(ByteBuffer.allocate(salt.size + 4).put(salt).putInt(1).array())
            output = u.copyOf()
            repeat(iterations - 1) {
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

    private fun emptyPayload(): JSONObject =
        JSONObject().put("format", PAYLOAD_FORMAT).put("version", VERSION).put("works", JSONArray())

    private fun encodePayload(records: Map<String, String>): String {
        require(records.size <= MAX_WORKS && records.keys.all(idPattern::matches)) {
            "قائمة الأعمال الخاصة غير صالحة."
        }
        return JSONObject()
            .put("format", PAYLOAD_FORMAT)
            .put("version", VERSION)
            .put("works", JSONArray().apply {
                records.forEach { (id, snapshot) ->
                    NativeWritingStore.parseSnapshot(snapshot)
                    put(JSONObject().put("id", id).put("draft", JSONObject(snapshot)))
                }
            })
            .toString()
            .also {
                require(it.toByteArray(StandardCharsets.UTF_8).size <= MAX_VAULT_PLAINTEXT_BYTES) {
                    "بلغت الخزنة حد التخزين الآمن؛ لم ننقل العمل."
                }
            }
    }

    private fun parsePayload(snapshot: String): LinkedHashMap<String, String> {
        require(snapshot.toByteArray(StandardCharsets.UTF_8).size <= MAX_VAULT_PLAINTEXT_BYTES) {
            "تجاوز محتوى الخزنة الحد الآمن؛ لم نغيّر البيانات."
        }
        val root = JSONObject(snapshot)
        require(root.optString("format") == PAYLOAD_FORMAT && root.optInt("version", -1) == VERSION) {
            "صيغة محتوى الخزنة غير مدعومة؛ لم نغيّر البيانات."
        }
        val array = root.optJSONArray("works")
            ?: throw IllegalArgumentException("قائمة الأعمال الخاصة غير مكتملة.")
        require(array.length() <= MAX_WORKS) { "عدد الأعمال الخاصة يتجاوز الحد الآمن." }
        val result = linkedMapOf<String, String>()
        for (index in 0 until array.length()) {
            val item = array.optJSONObject(index)
                ?: throw IllegalArgumentException("توجد بطاقة غير مكتملة داخل الخزنة.")
            val id = item.optString("id")
            requireValidId(id)
            require(id !in result) { "يوجد معرّف مكرر داخل الخزنة." }
            val draft = item.optJSONObject("draft")
                ?: throw IllegalArgumentException("محتوى إحدى بطاقات الخزنة غير مكتمل.")
            val encoded = draft.toString()
            NativeWritingStore.parseSnapshot(encoded)
            result[id] = encoded
        }
        return result
    }

    private fun decode(value: String, min: Int, max: Int): ByteArray {
        val bytes = Base64.decode(value, Base64.NO_WRAP)
        require(bytes.size in min..max) { "بيانات التشفير غير صالحة." }
        return bytes
    }

    private fun requireValidId(id: String) {
        require(idPattern.matches(id)) { "معرّف العمل غير صالح." }
    }
}
