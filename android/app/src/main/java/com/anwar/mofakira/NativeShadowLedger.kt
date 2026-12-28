package com.anwar.mofakira

import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey

/**
 * Native-only, local integrity ledger for security outcomes.
 *
 * The ledger accepts fixed event codes only. It deliberately has no API for
 * titles, document text, passwords, paths, device identifiers, or timestamps.
 * A non-exportable Android Keystore HMAC key authenticates a chained sequence;
 * the sequence and head MAC are committed atomically with the snapshot in one
 * private SharedPreferences transaction.
 *
 * This detects edits, partial deletion, a missing key, and rollback of only
 * one half of the local state. It cannot prove freshness after an attacker
 * restores both the preference snapshot and its matching anchor together.
 */
internal enum class NativeShadowSignal(
    val code: String,
    val surface: String,
    val severity: String
) {
    VAULT_INTEGRITY_REJECTED("vault-integrity-rejected", "vault", "critical"),
    IMPORT_FORMAT_REJECTED("import-format-rejected", "import", "warning"),
    RESTORE_VERIFICATION_REJECTED("restore-verification-rejected", "restore", "critical"),
    INVALID_COMPONENT_REQUEST("invalid-component-request", "component", "warning"),
    EXTERNAL_DOCUMENT_REJECTED("external-document-rejected", "document", "warning"),
    PRAYER_SETTINGS_REJECTED("prayer-settings-rejected", "adhan", "critical"),
    PRAYER_SCHEDULE_REJECTED("prayer-schedule-rejected", "adhan", "warning"),
    PRAYER_PLAYBACK_REJECTED("prayer-playback-rejected", "adhan", "critical"),
    APP_SIGNATURE_PIN_MISSING("app-signature-pin-missing", "runtime-integrity", "critical"),
    APP_SIGNATURE_UNAVAILABLE("app-signature-unavailable", "runtime-integrity", "critical"),
    APP_SIGNATURE_MISMATCH("app-signature-mismatch", "runtime-integrity", "critical"),
    RELEASE_DEBUGGABLE("release-debuggable", "runtime-integrity", "critical"),
    RELEASE_DEBUGGER_ATTACHED("release-debugger-attached", "runtime-integrity", "warning")
}

internal enum class NativeShadowLedgerStatus {
    INITIALIZED,
    HEALTHY,
    RECORDED,
    CAPACITY_REACHED,
    INTEGRITY_FAILURE,
    KEY_UNAVAILABLE,
    STORAGE_FAILURE
}

internal class NativeShadowLedgerStore(
    context: Context,
    private val preferencesName: String,
    private val keyAlias: String
) {
    private val appContext = context.applicationContext

    private fun preferences(): SharedPreferences =
        appContext.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)

    @Synchronized
    fun verifyOrInitialize(): NativeShadowLedgerStatus {
        return try {
            val prefs = preferences()
            val hasAnyState = prefs.contains(KEY_INITIALIZED) ||
                prefs.contains(KEY_SNAPSHOT) ||
                prefs.contains(KEY_SEQUENCE) ||
                prefs.contains(KEY_HEAD)
            val keyExists = keyExists()

            if (!hasAnyState && !keyExists) {
                initialize(prefs)
            } else {
                if (!prefs.getBoolean(KEY_INITIALIZED, false) ||
                    !prefs.contains(KEY_SNAPSHOT) ||
                    !prefs.contains(KEY_SEQUENCE) ||
                    !prefs.contains(KEY_HEAD)
                ) {
                    return NativeShadowLedgerStatus.INTEGRITY_FAILURE
                }
                if (!keyExists) return NativeShadowLedgerStatus.KEY_UNAVAILABLE

                val key = signingKey() ?: return NativeShadowLedgerStatus.KEY_UNAVAILABLE
                if (verifySnapshot(
                        prefs.getString(KEY_SNAPSHOT, null) ?: return NativeShadowLedgerStatus.INTEGRITY_FAILURE,
                        prefs.getLong(KEY_SEQUENCE, -1L),
                        prefs.getString(KEY_HEAD, null) ?: return NativeShadowLedgerStatus.INTEGRITY_FAILURE,
                        key
                    )
                ) NativeShadowLedgerStatus.HEALTHY
                else NativeShadowLedgerStatus.INTEGRITY_FAILURE
            }
        } catch (_: Exception) {
            NativeShadowLedgerStatus.STORAGE_FAILURE
        }
    }

    @Synchronized
    fun record(signal: NativeShadowSignal): NativeShadowLedgerStatus {
        return try {
            val status = verifyOrInitialize()
            if (status != NativeShadowLedgerStatus.HEALTHY &&
                status != NativeShadowLedgerStatus.INITIALIZED
            ) return status

            val prefs = preferences()
            val snapshotText = prefs.getString(KEY_SNAPSHOT, null)
                ?: return NativeShadowLedgerStatus.INTEGRITY_FAILURE
            val currentSequence = prefs.getLong(KEY_SEQUENCE, -1L)
            val previousMac = prefs.getString(KEY_HEAD, null)
                ?: return NativeShadowLedgerStatus.INTEGRITY_FAILURE
            if (currentSequence < 0L) return NativeShadowLedgerStatus.INTEGRITY_FAILURE
            if (currentSequence == Long.MAX_VALUE) return NativeShadowLedgerStatus.CAPACITY_REACHED

            val snapshot = JSONObject(snapshotText)
            val entries = snapshot.getJSONArray("entries")
            if (entries.length() >= MAX_EVENTS) return NativeShadowLedgerStatus.CAPACITY_REACHED

            val key = signingKey() ?: return NativeShadowLedgerStatus.KEY_UNAVAILABLE
            val nextSequence = currentSequence + 1L
            val canonical = canonicalEvent(nextSequence, signal, previousMac)
            val nextMac = calculateMac(key, canonical)

            val updatedEntries = JSONArray()
            for (index in 0 until entries.length()) {
                updatedEntries.put(entries.getJSONObject(index))
            }
            updatedEntries.put(
                JSONObject()
                    .put("sequence", nextSequence)
                    .put("signal", signal.code)
                    .put("surface", signal.surface)
                    .put("severity", signal.severity)
                    .put("mac", nextMac)
            )
            val updatedSnapshot = JSONObject()
                .put("format", FORMAT)
                .put("version", VERSION)
                .put("entries", updatedEntries)
                .toString()
            if (updatedSnapshot.toByteArray(StandardCharsets.UTF_8).size > MAX_SNAPSHOT_BYTES) {
                return NativeShadowLedgerStatus.CAPACITY_REACHED
            }

            val committed = prefs.edit()
                .putString(KEY_SNAPSHOT, updatedSnapshot)
                .putLong(KEY_SEQUENCE, nextSequence)
                .putString(KEY_HEAD, nextMac)
                .commit()

            // SharedPreferences commits the snapshot and its independent
            // comparison anchor in one transaction. Read-back is still
            // required before reporting success.
            val readBackMatches = verifySnapshot(
                prefs.getString(KEY_SNAPSHOT, null) ?: "",
                prefs.getLong(KEY_SEQUENCE, -1L),
                prefs.getString(KEY_HEAD, null) ?: "",
                key
            )
            when {
                readBackMatches -> NativeShadowLedgerStatus.RECORDED
                !committed -> NativeShadowLedgerStatus.STORAGE_FAILURE
                else -> NativeShadowLedgerStatus.INTEGRITY_FAILURE
            }
        } catch (_: Exception) {
            NativeShadowLedgerStatus.STORAGE_FAILURE
        }
    }

    private fun initialize(prefs: SharedPreferences): NativeShadowLedgerStatus {
        val key = createSigningKey() ?: return NativeShadowLedgerStatus.KEY_UNAVAILABLE
        val rootMac = calculateMac(key, ROOT_CANONICAL)
        val emptySnapshot = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("entries", JSONArray())
            .toString()

        val committed = prefs.edit()
            .putBoolean(KEY_INITIALIZED, true)
            .putString(KEY_SNAPSHOT, emptySnapshot)
            .putLong(KEY_SEQUENCE, 0L)
            .putString(KEY_HEAD, rootMac)
            .commit()

        if (committed && verifySnapshot(emptySnapshot, 0L, rootMac, key)) {
            return NativeShadowLedgerStatus.INITIALIZED
        }

        // A failed first commit can be retried only when no part of the
        // ledger state landed. Never remove a key from an initialized ledger.
        val hasPartialState = prefs.contains(KEY_INITIALIZED) ||
            prefs.contains(KEY_SNAPSHOT) ||
            prefs.contains(KEY_SEQUENCE) ||
            prefs.contains(KEY_HEAD)
        if (!hasPartialState) {
            runCatching { deleteSigningKey() }
            return NativeShadowLedgerStatus.STORAGE_FAILURE
        }
        return if (verifySnapshot(
                prefs.getString(KEY_SNAPSHOT, null) ?: "",
                prefs.getLong(KEY_SEQUENCE, -1L),
                prefs.getString(KEY_HEAD, null) ?: "",
                key
            )
        ) NativeShadowLedgerStatus.HEALTHY
        else NativeShadowLedgerStatus.INTEGRITY_FAILURE
    }

    private fun verifySnapshot(
        snapshotText: String,
        expectedSequence: Long,
        expectedHead: String,
        key: SecretKey
    ): Boolean {
        return try {
            if (snapshotText.toByteArray(StandardCharsets.UTF_8).size > MAX_SNAPSHOT_BYTES) return false
            val snapshot = JSONObject(snapshotText)
            if (snapshot.length() != 3 ||
                snapshot.optString("format") != FORMAT ||
                snapshot.optInt("version", -1) != VERSION
            ) return false

            val entries = snapshot.optJSONArray("entries") ?: return false
            if (entries.length() > MAX_EVENTS || expectedSequence != entries.length().toLong()) return false

            var previousMac = calculateMac(key, ROOT_CANONICAL)
            for (index in 0 until entries.length()) {
                val entry = entries.optJSONObject(index) ?: return false
                if (entry.length() != 5) return false

                val sequence = entry.optLong("sequence", -1L)
                val code = entry.optString("signal", "")
                val surface = entry.optString("surface", "")
                val severity = entry.optString("severity", "")
                val suppliedMac = entry.optString("mac", "")
                val signal = NativeShadowSignal.values().firstOrNull { it.code == code } ?: return false

                if (sequence != index.toLong() + 1L ||
                    surface != signal.surface ||
                    severity != signal.severity ||
                    suppliedMac.length != MAC_HEX_LENGTH
                ) return false

                val expectedMac = calculateMac(key, canonicalEvent(sequence, signal, previousMac))
                if (!constantTimeEquals(expectedMac, suppliedMac)) return false
                previousMac = suppliedMac
            }
            expectedHead.length == MAC_HEX_LENGTH && constantTimeEquals(previousMac, expectedHead)
        } catch (_: Exception) {
            false
        }
    }

    private fun keyExists(): Boolean {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        return keyStore.containsAlias(keyAlias)
    }

    private fun signingKey(): SecretKey? {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        return keyStore.getKey(keyAlias, null) as? SecretKey
    }

    private fun createSigningKey(): SecretKey? {
        if (keyExists()) return signingKey()
        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_HMAC_SHA256,
            ANDROID_KEYSTORE
        )
        val builder = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY
        )
            .setDigests(KeyProperties.DIGEST_SHA256)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                builder.setIsStrongBoxBacked(true)
                generator.init(builder.build())
                return generator.generateKey()
            } catch (_: StrongBoxUnavailableException) {
                // Keep older and non-StrongBox devices fully supported.
                builder.setIsStrongBoxBacked(false)
            }
        }

        generator.init(builder.build())
        return generator.generateKey()
    }

    private fun deleteSigningKey() {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        if (keyStore.containsAlias(keyAlias)) keyStore.deleteEntry(keyAlias)
    }

    private fun calculateMac(key: SecretKey, value: String): String {
        val mac = Mac.getInstance(HMAC_ALGORITHM)
        mac.init(key)
        val bytes = mac.doFinal(value.toByteArray(StandardCharsets.UTF_8))
        return buildString(bytes.size * 2) {
            bytes.forEach { byte ->
                val unsigned = byte.toInt() and 0xff
                append(HEX[unsigned ushr 4])
                append(HEX[unsigned and 0x0f])
            }
        }
    }

    private fun canonicalEvent(
        sequence: Long,
        signal: NativeShadowSignal,
        previousMac: String
    ): String = "$EVENT_PREFIX|$VERSION|$sequence|${signal.code}|${signal.surface}|${signal.severity}|$previousMac"

    private fun constantTimeEquals(expected: String, actual: String): Boolean =
        MessageDigest.isEqual(
            expected.toByteArray(StandardCharsets.US_ASCII),
            actual.toByteArray(StandardCharsets.US_ASCII)
        )

    companion object {
        internal const val PREFERENCES_NAME = "anwar_native_shadow_ledger_v1"
        internal const val KEY_ALIAS = "anwar_native_shadow_hmac_v1"
        internal const val KEY_INITIALIZED = "initialized"
        internal const val KEY_SNAPSHOT = "snapshot"
        internal const val KEY_SEQUENCE = "sequence"
        internal const val KEY_HEAD = "head_mac"

        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val HMAC_ALGORITHM = "HmacSHA256"
        private const val FORMAT = "anwar-native-shadow-ledger"
        private const val VERSION = 1
        private const val MAX_EVENTS = 1024
        private const val MAX_SNAPSHOT_BYTES = 256 * 1024
        private const val MAC_HEX_LENGTH = 64
        private const val ROOT_CANONICAL = "ANWAR-NATIVE-SHADOW-ROOT|1"
        private const val EVENT_PREFIX = "ANWAR-NATIVE-SHADOW-EVENT"
        private const val HEX = "0123456789abcdef"
    }
}

/** Process-wide facade used by native application entry points. */
internal object NativeShadowLedger {
    @Volatile
    private var instance: NativeShadowLedgerStore? = null

    @Synchronized
    private fun store(context: Context): NativeShadowLedgerStore {
        return instance ?: NativeShadowLedgerStore(
            context.applicationContext,
            NativeShadowLedgerStore.PREFERENCES_NAME,
            NativeShadowLedgerStore.KEY_ALIAS
        ).also { instance = it }
    }

    fun verifyOrInitialize(context: Context): NativeShadowLedgerStatus =
        store(context).verifyOrInitialize()

    fun record(context: Context, signal: NativeShadowSignal) {
        // Logging is strictly best-effort and never blocks the writer or the
        // vault recovery path on Keystore hardware work.
        Thread(
            { runCatching { store(context).record(signal) } },
            "AnwarShadowLedgerRecord"
        ).apply {
            isDaemon = true
            start()
        }
    }
}
