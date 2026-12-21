package com.anwar.mofakira

import android.content.Context
import org.json.JSONObject
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.security.KeyStore
import java.util.UUID
import javax.crypto.SecretKey

@RunWith(AndroidJUnit4::class)
class NativePrayerSettingsVaultInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun localPrayerSettingsUseTheirOwnNonExportableKeystoreKey() {
        withVault { prefsName, alias, vault ->
            val privateJson = JSONObject()
                .put("enabled", true)
                .put("city", "Al Hoceima")
                .put("schedule_events", "[{\"timestamp\":1890000000000,\"prayerKey\":\"Fajr\"}]")
                .put("private-canary", "PRAYER-SETTINGS-PLAINTEXT-CANARY")
                .toString()

            vault.write(privateJson)
            assertEquals(privateJson, vault.read())

            val envelope = requireNotNull(
                context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
                    .getString("sealed_prayer_state", null)
            )
            assertFalse(envelope.contains("PRAYER-SETTINGS-PLAINTEXT-CANARY"))
            assertFalse(envelope.contains("Al Hoceima"))
            assertFalse(envelope.contains("schedule_events"))

            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = keyStore.getKey(alias, null) as? SecretKey
            assertTrue("The dedicated adhan AES key must exist.", key != null)
            assertNull("The dedicated adhan AES key must not be exportable.", key?.encoded)
            assertFalse(
                "The adhan key must not reuse the general notebook preference key.",
                alias == "anwar_private_preferences_aes_gcm_v1"
            )
        }
    }

    @Test
    fun prayerEnvelopeCannotBeMovedToAnotherSettingsFile() {
        withVault { prefsName, alias, vault ->
            vault.write("{\"enabled\":true,\"city\":\"Meknes\"}")
            val envelope = requireNotNull(
                context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
                    .getString("sealed_prayer_state", null)
            )
            val otherName = prefsName + "_other"
            context.getSharedPreferences(otherName, Context.MODE_PRIVATE)
                .edit().putString("sealed_prayer_state", envelope).commit()

            val moved = NativePrayerSettingsVault(context, otherName, alias)
            assertThrows(Exception::class.java) { moved.read() }
            context.getSharedPreferences(otherName, Context.MODE_PRIVATE)
                .edit().clear().commit()
        }
    }

    @Test
    fun damagedPrayerEnvelopeCannotBeSilentlyOverwritten() {
        withVault { prefsName, _, vault ->
            vault.write("{\"enabled\":true,\"city\":\"Meknes\"}")
            val prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
            val original = requireNotNull(prefs.getString("sealed_prayer_state", null))
            val tampered = JSONObject(original)
            val bytes = android.util.Base64.decode(
                tampered.getString("ciphertext"),
                android.util.Base64.NO_WRAP
            )
            bytes[bytes.lastIndex] = (bytes.last().toInt() xor 1).toByte()
            tampered.put(
                "ciphertext",
                android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
            )
            val damaged = tampered.toString()
            assertTrue(prefs.edit().putString("sealed_prayer_state", damaged).commit())

            assertThrows(Exception::class.java) { vault.read() }
            assertThrows(Exception::class.java) { vault.write("{\"enabled\":false}") }
            assertEquals(damaged, prefs.getString("sealed_prayer_state", null))
        }
    }

    private fun withVault(test: (String, String, NativePrayerSettingsVault) -> Unit) {
        val suffix = UUID.randomUUID().toString().replace("-", "")
        val prefsName = "anwar_prayer_vault_test_$suffix"
        val alias = "anwar_prayer_vault_test_$suffix"
        val vault = NativePrayerSettingsVault(context, prefsName, alias)
        try {
            test(prefsName, alias, vault)
        } finally {
            context.getSharedPreferences(prefsName, Context.MODE_PRIVATE).edit().clear().commit()
            runCatching {
                KeyStore.getInstance("AndroidKeyStore").apply {
                    load(null)
                    deleteEntry(alias)
                }
            }
        }
    }
}
