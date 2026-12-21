package com.anwar.mofakira

import android.content.Context
import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.assertThrows
import org.junit.Test
import org.junit.runner.RunWith
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class NativeProsodyClockStoreInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun legacyClockPreferencesAreEncryptedBeforePlaintextCleanup() {
        withStorage { namespace, legacyName ->
            val catalog = NativeProsodyClockCatalog.load(context)
            val meter = catalog.meters.first()
            val legacy = context.getSharedPreferences(legacyName, Context.MODE_PRIVATE)
            legacy.edit()
                .putString("meterKey", meter.key)
                .putInt("stepOffset", 2)
                .putInt("motionStep", 7)
                .putInt("completedCycles", 4)
                .putInt("stepPauseMs", 1500)
                .putBoolean("autoJumpMeters", false)
                .commit()

            val migrated = requireNotNull(
                NativeProsodyClockStore.read(context, catalog, namespace, legacyName)
            )
            assertEquals(meter.key, migrated.meterKey)
            assertEquals(2, migrated.stepOffset)
            assertEquals(7, migrated.motionStep)
            assertEquals(4, migrated.completedCycles)
            assertEquals(1500, migrated.stepPauseMs)
            assertFalse(migrated.autoJumpMeters)
            assertTrue("Legacy clock preferences must be removed only after encryption verification.", legacy.all.isEmpty())

            val envelope = requireNotNull(
                context.getSharedPreferences("anwar_encrypted_preferences_v1", Context.MODE_PRIVATE)
                    .getString(namespace, null)
            )
            assertFalse(envelope.contains("meterKey"))
            assertFalse(envelope.contains(meter.key))
            assertFalse(envelope.contains("completedCycles"))

            val updated = migrated.copy(motionStep = 8, completedCycles = 5)
            NativeProsodyClockStore.write(context, catalog, updated, namespace)
            val restored = requireNotNull(
                NativeProsodyClockStore.read(context, catalog, namespace, legacyName)
            )
            assertEquals(updated.copy(legacySnapshot = null), restored.copy(legacySnapshot = null))
        }
    }

    @Test
    fun damagedEncryptedClockStateCannotBeOverwritten() {
        withStorage { namespace, legacyName ->
            val catalog = NativeProsodyClockCatalog.load(context)
            val first = catalog.meters.first()
            val initial = NativeProsodyClockState(
                meterKey = first.key,
                stepOffset = 0,
                motionStep = 0,
                completedCycles = 0,
                stepPauseMs = catalog.intervalMs.toInt(),
                autoJumpMeters = true
            )
            NativeProsodyClockStore.write(context, catalog, initial, namespace)
            val prefs = context.getSharedPreferences("anwar_encrypted_preferences_v1", Context.MODE_PRIVATE)
            val original = requireNotNull(prefs.getString(namespace, null))
            val envelope = JSONObject(original)
            val bytes = Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP)
            bytes[bytes.lastIndex] = (bytes.last().toInt() xor 1).toByte()
            envelope.put("ciphertext", Base64.encodeToString(bytes, Base64.NO_WRAP))
            val damaged = envelope.toString()
            assertTrue(prefs.edit().putString(namespace, damaged).commit())

            assertThrows(Exception::class.java) { NativeProsodyClockStore.read(context, catalog, namespace, legacyName) }
            assertThrows(Exception::class.java) {
                NativeProsodyClockStore.write(
                    context, catalog, initial.copy(motionStep = 99), namespace
                )
            }
            assertEquals(damaged, prefs.getString(namespace, null))
        }
    }

    private fun withStorage(test: (String, String) -> Unit) {
        val suffix = UUID.randomUUID().toString().replace("-", "")
        val namespace = "native-prosody-clock-test-$suffix"
        val legacyName = "anwar-prosody-clock-legacy-$suffix"
        val encrypted = context.getSharedPreferences("anwar_encrypted_preferences_v1", Context.MODE_PRIVATE)
        val legacy = context.getSharedPreferences(legacyName, Context.MODE_PRIVATE)
        try {
            encrypted.edit().remove(namespace).commit()
            legacy.edit().clear().commit()
            test(namespace, legacyName)
        } finally {
            encrypted.edit().remove(namespace).commit()
            legacy.edit().clear().commit()
        }
    }
}
