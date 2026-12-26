package com.anwar.mofakira

import android.content.Context
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativePrayerScheduleVersionInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun moroccoAlwaysUsesFixedGmtAndOldPrayerEventsMustBeRegenerated() {
        val original = PrayerSettingsVault.read(context)
        try {
            val config = PrayerSettings.updateNative(
                context = context,
                enabled = false,
                city = "Meknes",
                country = "Morocco",
                method = "21",
                timeZone = "Africa/Casablanca",
                voiceKey = "calm",
                volume = 0.9f
            )
            assertEquals("UTC", config.timeZone)
            assertEquals("UTC", PrayerSettings.read(context).timeZone)
            assertFalse(
                "A pre-migration schedule must not be accepted as current.",
                PrayerSettings.hasCurrentSchedule(context, config)
            )

            PrayerSettings.saveEvents(context, "[]", config)
            assertTrue(PrayerSettings.hasCurrentSchedule(context, config))

            val changedCity = PrayerSettings.updateNative(
                context = context,
                enabled = false,
                city = "Agadir",
                country = "Morocco",
                method = "21",
                timeZone = "Africa/Casablanca",
                voiceKey = "calm",
                volume = 0.9f
            )
            assertEquals("UTC", changedCity.timeZone)
            assertFalse(
                "Changing the city invalidates the previous event table before the next alarm.",
                PrayerSettings.hasCurrentSchedule(context, changedCity)
            )

            val webConfig = PrayerSettings.updateFromWeb(
                context,
                JSONObject()
                    .put("enabled", false)
                    .put("city", "Meknes")
                    .put("country", "المغرب")
                    .put("method", "21")
                    .put("timezone", "Africa/Casablanca")
                    .toString()
            )
            assertEquals("UTC", webConfig.timeZone)
        } finally {
            PrayerSettingsVault.write(context, original ?: "{}")
        }
    }
}
