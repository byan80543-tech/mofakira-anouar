package com.anwar.mofakira.alarm

import android.content.Context
import com.anwar.mofakira.PrayerConfig
import com.anwar.mofakira.PrayerSettings
import com.anwar.mofakira.playback.VoiceCatalog
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest

/**
 * Local-only adhan event boundary.
 *
 * The calculator publishes prayer-time messages here. The messenger stores the
 * compact calendar in the encrypted prayer namespace and hands only the next
 * prayer event to Android AlarmManager. It deliberately has no location API,
 * coordinate fields, network client, or permission of its own.
 */
data class AdhanPrayerEvent(
    val timestamp: Long,
    val prayerKey: String,
    val prayerName: String,
    val date: String
)

object AdhanEventMessenger {
    private const val MAX_CALENDAR_EVENTS = 400
    private val allowedPrayerNames = mapOf(
        "Fajr" to "الفجر",
        "Dhuhr" to "الظهر",
        "Asr" to "العصر",
        "Maghrib" to "المغرب",
        "Isha" to "العشاء"
    )
    private val isoDatePattern = Regex("\\d{4}-\\d{2}-\\d{2}")

    /** Stable, compact event identity bound to the city and calculation settings. */
    fun createEventId(date: String, prayerKey: String, config: PrayerConfig): String {
        val context = listOf(
            config.country,
            config.city,
            config.method,
            config.school,
            config.timeZone
        ).joinToString("\u001f")
        val fingerprint = MessageDigest.getInstance("SHA-256")
            .digest(context.toByteArray(Charsets.UTF_8))
            .take(8)
            .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
        return "$date|$prayerKey|$fingerprint"
    }

    /**
     * Publishes a complete, validated calendar. Invalid input is rejected
     * before replacing the previously verified encrypted calendar.
     */
    fun publishCalendar(context: Context, events: List<AdhanPrayerEvent>): Boolean {
        val config = PrayerSettings.read(context)
        if (config.city.isBlank()) {
            cancel(context)
            PrayerSettings.saveEvents(context, "[]")
            return false
        }
        if (events.isEmpty()) {
            cancel(context)
            PrayerSettings.saveEvents(context, "[]")
            return false
        }
        if (events.size > MAX_CALENDAR_EVENTS) return false

        val seen = HashSet<String>()
        val payload = JSONArray()
        for (event in events.sortedBy { it.timestamp }) {
            val canonicalName = allowedPrayerNames[event.prayerKey] ?: return false
            if (event.timestamp <= 0L ||
                event.prayerName != canonicalName ||
                !isoDatePattern.matches(event.date)
            ) return false

            val eventId = createEventId(event.date, event.prayerKey, config)
            if (!seen.add(eventId)) return false

            payload.put(
                JSONObject()
                    .put("timestamp", event.timestamp)
                    .put("prayerKey", event.prayerKey)
                    .put("prayerName", event.prayerName)
                    .put("date", event.date)
                    // Bind every event to the settings that produced its solar calculation.
                    .put("city", config.city)
                    .put("country", config.country)
                    .put("method", config.method)
                    .put("school", config.school)
                    .put("timeZone", config.timeZone)
            )
        }

        // PrayerSettings persists this payload through AnwarEncryptedStore.
        PrayerSettings.saveEvents(context, payload.toString())

        return if (config.enabled && VoiceCatalog.supports(config.voiceKey)) {
            PrayerAlarmScheduler.scheduleNext(context)
        } else {
            PrayerAlarmScheduler.cancel(context)
            true
        }
    }

    /** Re-publishes the next already-saved event after boot or clock changes. */
    fun scheduleNext(context: Context): Boolean =
        PrayerAlarmScheduler.scheduleNext(context)

    fun cancel(context: Context) {
        PrayerAlarmScheduler.cancel(context)
    }

    /**
     * Rejects a delayed alarm belonging to a previous city/calendar revision.
     * Only the current encrypted event with the exact ID and timestamp may play.
     */
    fun isCurrentEvent(
        context: Context,
        eventId: String,
        prayerKey: String,
        timestamp: Long
    ): Boolean {
        if (eventId.isBlank() || prayerKey !in allowedPrayerNames || timestamp <= 0L) return false
        val config = PrayerSettings.read(context)
        if (config.city.isBlank()) return false
        val raw = PrayerSettings.eventJson(context) ?: return false
        val events = runCatching { JSONArray(raw) }.getOrNull() ?: return false
        for (index in 0 until events.length()) {
            val item = events.optJSONObject(index) ?: continue
            val currentId = createEventId(item.optString("date"), item.optString("prayerKey"), config)
            if (currentId == eventId &&
                item.optString("prayerKey") == prayerKey &&
                item.optLong("timestamp", -1L) == timestamp &&
                item.optString("city") == config.city &&
                item.optString("country") == config.country &&
                item.optString("method") == config.method &&
                item.optString("school") == config.school &&
                item.optString("timeZone") == config.timeZone
            ) return true
        }
        return false
    }
}
