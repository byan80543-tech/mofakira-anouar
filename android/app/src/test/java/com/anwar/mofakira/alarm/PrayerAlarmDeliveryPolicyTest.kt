package com.anwar.mofakira.alarm

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId

class PrayerAlarmDeliveryPolicyTest {
    private val zone = ZoneId.of("Africa/Casablanca")

    private fun instant(date: LocalDate, hour: Int, minute: Int): Long =
        date.atTime(hour, minute).atZone(zone).toInstant().toEpochMilli()

    @Test
    fun delayedInexactAlarmStillPlaysOnItsLocalPrayerDay() {
        val day = LocalDate.of(2026, 12, 20)
        val timestamp = instant(day, 12, 10)
        val now = instant(day, 12, 52)

        assertTrue(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = "$day|Dhuhr",
                prayerKey = "Dhuhr",
                timestamp = timestamp,
                timeZone = zone.id,
                now = now
            )
        )
    }

    @Test
    fun delayedAlarmIsRejectedAfterLocalMidnight() {
        val yesterday = LocalDate.of(2026, 12, 20)
        val today = yesterday.plusDays(1)
        assertFalse(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = "$yesterday|Isha",
                prayerKey = "Isha",
                timestamp = instant(yesterday, 20, 0),
                timeZone = zone.id,
                now = instant(today, 0, 10)
            )
        )
    }

    @Test
    fun duplicatePrayerEventIsRejected() {
        val day = LocalDate.of(2026, 12, 20)
        val eventId = "$day|Asr"
        assertFalse(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = eventId,
                prayerKey = "Asr",
                timestamp = instant(day, 15, 0),
                timeZone = zone.id,
                now = instant(day, 15, 1),
                lastFired = eventId
            )
        )
    }

    @Test
    fun eventTooFarInTheFutureIsRejected() {
        val day = LocalDate.of(2026, 12, 20)
        assertFalse(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = "$day|Fajr",
                prayerKey = "Fajr",
                timestamp = instant(day, 6, 0),
                timeZone = zone.id,
                now = instant(day, 5, 30)
            )
        )
    }

    @Test
    fun invalidPrayerKeyDateAndTimeZoneAreRejected() {
        val day = LocalDate.of(2026, 12, 20)
        val now = instant(day, 12, 10)
        assertFalse(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = "$day|Suhoor",
                prayerKey = "Suhoor",
                timestamp = now,
                timeZone = zone.id,
                now = now
            )
        )
        assertFalse(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = "not-a-date|Dhuhr",
                prayerKey = "Dhuhr",
                timestamp = now,
                timeZone = zone.id,
                now = now
            )
        )
        assertFalse(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = "$day|Dhuhr",
                prayerKey = "Dhuhr",
                timestamp = now,
                timeZone = "Unknown/TimeZone",
                now = now
            )
        )
    }

    @Test
    fun timestampMustBelongToEventDateInTheConfiguredZone() {
        val day = LocalDate.of(2026, 12, 20)
        val nextDay = day.plusDays(1)
        assertFalse(
            PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId = "$day|Fajr",
                prayerKey = "Fajr",
                timestamp = instant(nextDay, 5, 30),
                timeZone = zone.id,
                now = instant(day, 5, 31)
            )
        )
    }
}
