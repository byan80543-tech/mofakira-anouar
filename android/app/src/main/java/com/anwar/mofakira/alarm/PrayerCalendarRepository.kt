package com.anwar.mofakira.alarm

import android.content.Context
import com.anwar.mofakira.PrayerSettings
import java.time.LocalDate
import java.time.YearMonth

/** Builds the Android prayer calendar entirely on-device; no HTTP endpoint is used. */
object PrayerCalendarRepository {
    fun refreshAndSchedule(context: Context): Boolean {
        val config = PrayerSettings.read(context)
        val zone = LocalPrayerCalculator.timeZone(config.country, config.city) ?: run {
            // An empty or unsupported city must invalidate old alarms rather than replay them.
            AdhanEventMessenger.cancel(context)
            PrayerSettings.saveEvents(context, "[]")
            return false
        }
        val firstMonth = YearMonth.now(zone)
        val events = ArrayList<AdhanPrayerEvent>()

        listOf(firstMonth, firstMonth.plusMonths(1)).forEach { month ->
            var date: LocalDate = month.atDay(1)
            while (date.month == month.month) {
                val times = LocalPrayerCalculator.calculateDay(
                    country = config.country,
                    city = config.city,
                    method = config.method,
                    school = config.school,
                    date = date
                )
                val prayerEntries = listOf(
                    Triple("Fajr", "الفجر", "Fajr"),
                    Triple("Dhuhr", "الظهر", "Dhuhr"),
                    Triple("Asr", "العصر", "Asr"),
                    Triple("Maghrib", "المغرب", "Maghrib"),
                    Triple("Isha", "العشاء", "Isha")
                )
                for ((key, name, timeKey) in prayerEntries) {
                    val time = times[timeKey] ?: continue
                    val timestamp = date.atTime(time).atZone(zone).toInstant().toEpochMilli()
                    events += AdhanPrayerEvent(
                        timestamp = timestamp,
                        prayerKey = key,
                        prayerName = name,
                        date = date.toString()
                    )
                }
                date = date.plusDays(1)
            }
        }

        if (events.isEmpty()) {
            AdhanEventMessenger.cancel(context)
            PrayerSettings.saveEvents(context, "[]")
            return false
        }
        return AdhanEventMessenger.publishCalendar(context, events)
    }
}
