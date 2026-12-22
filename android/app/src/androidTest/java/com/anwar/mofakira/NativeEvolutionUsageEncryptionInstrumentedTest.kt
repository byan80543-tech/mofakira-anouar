package com.anwar.mofakira

import android.content.Context
import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeEvolutionUsageEncryptionInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun legacyUsageCountersAreEncryptedBeforePlaintextCleanup() {
        val encryptedPrefs = context.getSharedPreferences(
            "anwar_encrypted_preferences_v1",
            Context.MODE_PRIVATE
        )
        val legacyPrefs = context.getSharedPreferences("native_screen_usage_local", Context.MODE_PRIVATE)
        val previousEnvelope = encryptedPrefs.getString(NativeScreenUsageLedger.NAMESPACE, null)
        val previousLegacy = legacyPrefs.all.toMap()

        try {
            assertTrue(encryptedPrefs.edit().remove(NativeScreenUsageLedger.NAMESPACE).commit())
            assertTrue(
                legacyPrefs.edit().clear()
                    .putInt("screen.NativeEvolutionMigrationProbe.visits", 8)
                    .putLong("screen.NativeEvolutionMigrationProbe.foreground_ms", 42_000L)
                    .commit()
            )

            val snapshot = NativeScreenUsageLedger.snapshotDetailed(context)
            assertTrue(snapshot.encryptedStorageAvailable)
            val home = snapshot.signals.firstOrNull { it.activityName == "NativeEvolutionMigrationProbe" }
            assertNotNull("The legacy Activity counter must survive encrypted migration.", home)
            assertEquals(8, home?.visits)
            assertEquals(42_000L, home?.foregroundMillis)
            val remainingPlaintextUsageKeys = legacyPrefs.all.keys.filter { key ->
                key.startsWith("screen.") && (key.endsWith(".visits") || key.endsWith(".foreground_ms"))
            }
            assertTrue(
                "Legacy plaintext usage counters remain after verified encryption: " +
                    remainingPlaintextUsageKeys.joinToString(),
                remainingPlaintextUsageKeys.isEmpty()
            )

            val envelope = requireNotNull(encryptedPrefs.getString(NativeScreenUsageLedger.NAMESPACE, null))
            assertFalse(envelope.contains("MainActivity"))
            val decrypted = requireNotNull(AnwarEncryptedStore.read(context, NativeScreenUsageLedger.NAMESPACE))
            assertTrue(decrypted.contains("NativeEvolutionMigrationProbe"))
        } finally {
            val restore = encryptedPrefs.edit()
            if (previousEnvelope == null) restore.remove(NativeScreenUsageLedger.NAMESPACE)
            else restore.putString(NativeScreenUsageLedger.NAMESPACE, previousEnvelope)
            assertTrue(restore.commit())

            val legacyRestore = legacyPrefs.edit().clear()
            previousLegacy.forEach { (key, value) ->
                when (value) {
                    is String -> legacyRestore.putString(key, value)
                    is Boolean -> legacyRestore.putBoolean(key, value)
                    is Int -> legacyRestore.putInt(key, value)
                    is Long -> legacyRestore.putLong(key, value)
                    is Float -> legacyRestore.putFloat(key, value)
                    is Set<*> -> legacyRestore.putStringSet(key, value.filterIsInstance<String>().toSet())
                }
            }
            assertTrue(legacyRestore.commit())
        }
    }

    @Test
    fun screenUsageSnapshotIsEncryptedAndTamperFailurePreservesOriginalEnvelope() {
        val encryptedPrefs = context.getSharedPreferences(
            "anwar_encrypted_preferences_v1",
            Context.MODE_PRIVATE
        )
        val legacyPrefs = context.getSharedPreferences("native_screen_usage_local", Context.MODE_PRIVATE)
        val previousEnvelope = encryptedPrefs.getString(NativeScreenUsageLedger.NAMESPACE, null)
        val previousLegacy = legacyPrefs.all.toMap()

        try {
            assertTrue(legacyPrefs.edit().clear().commit())
            assertTrue(encryptedPrefs.edit().remove(NativeScreenUsageLedger.NAMESPACE).commit())

            val snapshot = NativeScreenUsageLedger.snapshotDetailed(context)
            assertTrue("The usage snapshot must be available after encrypted initialization.", snapshot.encryptedStorageAvailable)

            val envelope = encryptedPrefs.getString(NativeScreenUsageLedger.NAMESPACE, null)
            assertNotNull("The observation ledger must be present in the shared AES-GCM encrypted store.", envelope)
            assertFalse("The native screen class must not be stored in plaintext.", envelope!!.contains("NativeWritingActivity"))
            assertFalse("The screen map must not be stored in plaintext.", envelope.contains("\"screens\""))

            val plaintext = AnwarEncryptedStore.read(context, NativeScreenUsageLedger.NAMESPACE)
            assertTrue(plaintext!!.contains("anwar-native-screen-usage"))
            assertTrue(plaintext.contains("\"screens\""))

            val tampered = JSONObject(envelope)
            val ciphertext = Base64.decode(tampered.getString("ciphertext"), Base64.NO_WRAP)
            assertTrue(ciphertext.size > 16)
            ciphertext[ciphertext.lastIndex] = (ciphertext.last().toInt() xor 1).toByte()
            tampered.put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
            val damagedEnvelope = tampered.toString()
            assertTrue(encryptedPrefs.edit().putString(NativeScreenUsageLedger.NAMESPACE, damagedEnvelope).commit())

            val rejected = NativeScreenUsageLedger.snapshotDetailed(context)
            assertFalse("An authenticated-read failure must disable usage telemetry rather than fall back to plaintext.", rejected.encryptedStorageAvailable)
            assertEquals(
                "A damaged encrypted snapshot must remain untouched for diagnosis and recovery.",
                damagedEnvelope,
                encryptedPrefs.getString(NativeScreenUsageLedger.NAMESPACE, null)
            )
        } finally {
            val restore = encryptedPrefs.edit()
            if (previousEnvelope == null) restore.remove(NativeScreenUsageLedger.NAMESPACE)
            else restore.putString(NativeScreenUsageLedger.NAMESPACE, previousEnvelope)
            assertTrue(restore.commit())

            val legacyRestore = legacyPrefs.edit().clear()
            previousLegacy.forEach { (key, value) ->
                when (value) {
                    is String -> legacyRestore.putString(key, value)
                    is Boolean -> legacyRestore.putBoolean(key, value)
                    is Int -> legacyRestore.putInt(key, value)
                    is Long -> legacyRestore.putLong(key, value)
                    is Float -> legacyRestore.putFloat(key, value)
                    is Set<*> -> legacyRestore.putStringSet(key, value.filterIsInstance<String>().toSet())
                }
            }
            assertTrue(legacyRestore.commit())
        }
    }
}
