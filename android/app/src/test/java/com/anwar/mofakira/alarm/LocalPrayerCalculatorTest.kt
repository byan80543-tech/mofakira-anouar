package com.anwar.mofakira.alarm

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalTime

class LocalPrayerCalculatorTest {
    private fun minutes(value: LocalTime): Int = value.hour * 60 + value.minute

    @Test
    fun meknesMatchesPublishedNovember2026TimesWithinOneMinute() {
        val official = listOf(
            "05:12,06:36,12:11,15:07,17:36,18:49",
            "05:13,06:37,12:11,15:06,17:35,18:49",
            "05:13,06:38,12:11,15:06,17:34,18:48",
            "05:14,06:39,12:11,15:05,17:33,18:47",
            "05:15,06:40,12:11,15:04,17:32,18:46",
            "05:16,06:41,12:11,15:04,17:31,18:46",
            "05:16,06:42,12:11,15:03,17:31,18:45",
            "05:17,06:43,12:11,15:02,17:30,18:44",
            "05:18,06:44,12:11,15:02,17:29,18:44",
            "05:19,06:45,12:11,15:01,17:28,18:43",
            "05:20,06:45,12:11,15:01,17:28,18:42",
            "05:20,06:46,12:11,15:00,17:27,18:42",
            "05:21,06:47,12:12,15:00,17:26,18:41",
            "05:22,06:48,12:12,14:59,17:26,18:41",
            "05:23,06:49,12:12,14:59,17:25,18:40",
            "05:24,06:50,12:12,14:58,17:24,18:40",
            "05:24,06:51,12:12,14:58,17:24,18:40",
            "05:25,06:52,12:12,14:57,17:23,18:39",
            "05:26,06:53,12:13,14:57,17:23,18:39",
            "05:27,06:54,12:13,14:57,17:22,18:38",
            "05:28,06:55,12:13,14:56,17:22,18:38",
            "05:28,06:56,12:13,14:56,17:22,18:38",
            "05:29,06:57,12:14,14:56,17:21,18:38",
            "05:30,06:58,12:14,14:56,17:21,18:37",
            "05:31,06:58,12:14,14:55,17:21,18:37",
            "05:32,06:59,12:15,14:55,17:20,18:37",
            "05:32,07:00,12:15,14:55,17:20,18:37",
            "05:33,07:01,12:15,14:55,17:20,18:37",
            "05:34,07:02,12:16,14:55,17:20,18:37",
            "05:35,07:03,12:16,14:55,17:20,18:37"
        )
        val keys = listOf("Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha")
        var worst = 0
        official.forEachIndexed { index, row ->
            val date = LocalDate.of(2026, 11, index + 1)
            val actual = LocalPrayerCalculator.calculateDay("Morocco", "Meknes", "21", "0", date)
            val expected = row.split(",").map { LocalTime.parse(it) }
            keys.forEachIndexed { column, key ->
                val difference = kotlin.math.abs(minutes(actual.getValue(key)) - minutes(expected[column]))
                worst = maxOf(worst, difference)
            }
        }
        assertTrue("Maximum difference was $worst minute(s)", worst <= 1)
    }

    @Test
    fun arabicCityAliasesResolveLocally() {
        val english = LocalPrayerCalculator.calculateDay("Morocco", "Meknes", "21", "0", LocalDate.of(2026, 11, 26))
        val arabic = LocalPrayerCalculator.calculateDay("المغرب", "مكناس", "21", "0", LocalDate.of(2026, 11, 26))
        assertEquals(english, arabic)
        assertEquals("UTC", LocalPrayerCalculator.timeZone("Morocco", "Meknes")?.id)
    }


    @Test
    fun moroccoUsesFixedGmtAndEveryBundledCityCalculatesAllPrayerTimes() {
        val moroccanCities = LocalPrayerCalculator.supportedCities()
            .filter { it.first == "Morocco" }
        assertTrue("The offline Morocco catalog must include the full official 77-city list.", moroccanCities.size >= 77)

        val date = LocalDate.of(2026, 12, 26)
        val keys = listOf("Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha")
        moroccanCities.forEach { (country, city) ->
            assertEquals("Every Moroccan city uses the official fixed GMT clock: $city", "UTC",
                LocalPrayerCalculator.timeZone(country, city)?.id)
            val times = LocalPrayerCalculator.calculateDay(country, city, "21", "0", date)
            val ordered = keys.map { times.getValue(it) }
            assertTrue("Prayer times must be chronologically ordered for $city", ordered.zipWithNext().all { it.first.isBefore(it.second) })
        }
        assertTrue(LocalPrayerCalculator.isSupportedCity("Morocco", "الجديدة"))
        assertTrue(LocalPrayerCalculator.isSupportedCity("Morocco", "العيون"))
        assertTrue(LocalPrayerCalculator.isSupportedCity("Morocco", "بن سليمان"))
        assertTrue(LocalPrayerCalculator.isSupportedCity("Morocco", "المضيق"))
        assertTrue(LocalPrayerCalculator.isSupportedCity("Morocco", "قلعة السراغنة"))
        assertTrue(LocalPrayerCalculator.isSupportedCity("Morocco", "قصبة تادلة"))
        assertTrue(LocalPrayerCalculator.isSupportedCity("Morocco", "بوعرفة"))

        val selectableCities = LocalPrayerCalculator.supportedCities("Morocco")
        assertTrue(selectableCities.any { it.first == "Meknes" && it.second == "مكناس" })
        assertTrue(selectableCities.any { it.first == "دار بوعزة" && it.second == "دار بوعزة" })
        val casablanca = LocalPrayerCalculator.calculateDay(
            "Morocco", "Casablanca", "21", "0", date
        )
        val darBouazza = LocalPrayerCalculator.calculateDay(
            "Morocco", "دار بوعزة", "21", "0", date
        )
        assertEquals("Ministry-listed Casablanca suburbs inherit the published Casablanca timetable.", casablanca, darBouazza)
    }

    @Test
    fun majorMoroccanCitiesStayWithinThreeMinutesOfPublishedDecemberSchedule() {
        // Published Moroccan Habous timetable for 26 December 2026:
        // https://www.cartecadeaux.ma/ar/horaires-priere-maroc/
        val references = listOf(
            "Meknes" to "05:51,07:20,12:28,15:02,17:26,18:45",
            "Fes" to "05:49,07:19,12:26,15:00,17:23,18:42",
            "Casablanca" to "05:59,07:29,12:36,15:11,17:34,18:53",
            "Rabat" to "05:56,07:28,12:33,15:07,17:29,18:49",
            "Tangier" to "05:54,07:27,12:29,14:59,17:21,18:43",
            "Marrakech" to "05:57,07:24,12:38,15:17,17:42,18:58",
            "Agadir" to "06:02,07:29,12:44,15:26,17:50,19:06",
            "Oujda" to "05:37,07:07,12:13,14:46,17:10,18:29",
            "Tetouan" to "05:52,07:24,12:27,14:57,17:21,18:41",
            "Kenitra" to "05:55,07:27,12:32,15:06,17:28,18:48",
            "El Jadida" to "06:02,07:33,12:40,15:16,17:37,18:57"
        )
        val keys = listOf("Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha")
        val date = LocalDate.of(2026, 12, 26)
        var worst = 0
        references.forEach { (city, reference) ->
            val actual = LocalPrayerCalculator.calculateDay("Morocco", city, "21", "0", date)
            val expected = reference.split(",").map { LocalTime.parse(it) }
            keys.forEachIndexed { index, key ->
                val difference = kotlin.math.abs(minutes(actual.getValue(key)) - minutes(expected[index]))
                worst = maxOf(worst, difference)
            }
        }
        assertTrue("Maximum December city timetable difference was $worst minute(s)", worst <= 3)
    }

    @Test(expected = IllegalArgumentException::class)
    fun unsupportedCityFailsClosedInsteadOfRequestingNetworkFallback() {
        LocalPrayerCalculator.calculateDay("Morocco", "مدينة غير مدرجة", "21", "0", LocalDate.of(2026, 11, 26))
    }
}
