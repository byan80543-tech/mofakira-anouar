package com.anwar.mofakira

import android.content.Context
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.security.KeyStore

@RunWith(AndroidJUnit4::class)
class NativePrayerSettingsMigrationInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun conflictingLegacyPrayerPreferencesAreEncryptedBeforePlaintextCleanup() {
        val oldNamespace = "prayer.settings.v1"
        val oldPrefs = context.getSharedPreferences("anwar_native_adhan", Context.MODE_PRIVATE)
        val newPrefs = context.getSharedPreferences(
            NativePrayerSettingsVault.PREFERENCES_NAME,
            Context.MODE_PRIVATE
        )
        val legacyJson = JSONObject()
            .put("enabled", true)
            .put("city", "Meknes")
            .put("country", "Morocco")
            .put("time_zone", "Africa/Casablanca")
            .toString()
        try {
            AnwarEncryptedStore.remove(context, oldNamespace)
            newPrefs.edit().clear().commit()
            oldPrefs.edit().clear().commit()

            // Simulate an encrypted former state alongside an older but
            // different plaintext preferences snapshot.
            AnwarEncryptedStore.write(context, oldNamespace, legacyJson)
            oldPrefs.edit()
                .putBoolean("enabled", false)
                .putString("city", "Al Hoceima")
                .putString("country", "Morocco")
                .commit()

            val migratedPlaintext = requireNotNull(PrayerSettingsVault.read(context))
            val migrated = JSONObject(migratedPlaintext)
            assertEquals(true, migrated.getBoolean("enabled"))
            assertEquals("Meknes", migrated.getString("city"))

            val preservedLegacy = migrated.getJSONObject("_legacy_shared_preferences_snapshot")
            assertEquals(false, preservedLegacy.getBoolean("enabled"))
            assertEquals("Al Hoceima", preservedLegacy.getString("city"))

            assertTrue(
                "Legacy plaintext preferences are removed only after they have been captured in the new encrypted state.",
                oldPrefs.all.isEmpty()
            )
            assertNull(
                "The former shared encrypted namespace is removed after successful migration.",
                AnwarEncryptedStore.read(context, oldNamespace)
            )

            val target = NativePrayerSettingsVault(context)
            assertEquals(migratedPlaintext, target.read())
            val envelope = requireNotNull(newPrefs.getString("sealed_prayer_state", null))
            assertTrue(envelope.isNotBlank())
            assertTrue("The new dedicated store must have its own KeyStore key.",
                KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
                    .containsAlias(NativePrayerSettingsVault.KEY_ALIAS))
        } finally {
            oldPrefs.edit().clear().commit()
            newPrefs.edit().clear().commit()
            runCatching { AnwarEncryptedStore.remove(context, oldNamespace) }
            runCatching {
                KeyStore.getInstance("AndroidKeyStore").apply {
                    load(null)
                    deleteEntry(NativePrayerSettingsVault.KEY_ALIAS)
                }
            }
        }
    }
}
