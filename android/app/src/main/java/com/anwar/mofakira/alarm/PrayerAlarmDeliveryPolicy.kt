package com.anwar.mofakira.alarm

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** Pure same-local-day delivery policy for exact and inexact Android alarms. */
internal object PrayerAlarmDeliveryPolicy {
    private const val EARLY_TOLERANCE_MS = 15_000L
    private val VALID_PRAYERS = setOf("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")

    fun shouldDeliver(
        eventId: String,
        prayerKey: String,
        timestamp: Long,
        timeZone: String,
        now: Long,
        lastFired: String? = null
    ): Boolean {
        if (timestamp <= 0L || timestamp > now + EARLY_TOLERANCE_MS) return false
        if (prayerKey !in VALID_PRAYERS || lastFired == eventId) return false

        val eventDate = runCatching { LocalDate.parse(eventId.substringBefore('|')) }.getOrNull()
            ?: return false
        if (eventId != "$eventDate|$prayerKey") return false

        val zone = runCatching { ZoneId.of(timeZone) }.getOrNull() ?: return false
        val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
        val scheduledDay = Instant.ofEpochMilli(timestamp).atZone(zone).toLocalDate()
        return eventDate == today && eventDate == scheduledDay
    }
}
