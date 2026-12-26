package com.anwar.mofakira

import android.content.Context
import org.json.JSONObject
import java.time.ZoneId

data class PrayerConfig(
    val enabled: Boolean,
    val city: String,
    val country: String,
    val method: String,
    val school: String,
    val timeZone: String,
    val voiceKey: String,
    val volume: Float
)

object PrayerSettings {
    private const val KEY_ENABLED = "enabled"
    private const val KEY_CITY = "city"
    private const val KEY_COUNTRY = "country"
    private const val KEY_METHOD = "method"
    private const val KEY_SCHOOL = "school"
    private const val KEY_TIME_ZONE = "time_zone"
    private const val KEY_VOICE = "voice"
    private const val KEY_VOLUME = "volume"
    private const val KEY_EVENTS = "schedule_events"
    private const val KEY_LAST_FIRED = "last_fired"
    private const val KEY_SCHEDULE_SIGNATURE = "schedule_signature"
    private const val SCHEDULE_RULE_VERSION = "morocco-fixed-gmt-2026-v2"

    private fun state(context: Context): JSONObject {
        val raw = PrayerSettingsVault.read(context)
        return if (raw.isNullOrBlank()) JSONObject() else JSONObject(raw)
    }

    private fun saveState(context: Context, value: JSONObject) {
        PrayerSettingsVault.write(context, value.toString())
    }

    fun read(context: Context): PrayerConfig {
        val p = state(context)
        val country = safeText(p.optString(KEY_COUNTRY, "Morocco"), "Morocco")
        val rawZone = p.optString(KEY_TIME_ZONE, "Africa/Casablanca")
        val zone = normalizedTimeZone(country, rawZone, "Africa/Casablanca")
        return PrayerConfig(
            enabled = p.optBoolean(KEY_ENABLED, false),
            city = safeText(p.optString(KEY_CITY, "Meknes"), "Meknes"),
            country = country,
            method = safeText(p.optString(KEY_METHOD, "21"), "21"),
            school = if (p.optString(KEY_SCHOOL, "0") == "1") "1" else "0",
            timeZone = zone,
            voiceKey = "calm",
            volume = p.optDouble(KEY_VOLUME, 0.9).toFloat().coerceIn(0f, 1f)
        )
    }

    fun updateNative(
        context: Context,
        enabled: Boolean,
        city: String,
        country: String,
        method: String,
        timeZone: String,
        voiceKey: String,
        volume: Float,
        school: String = "0"
    ): PrayerConfig {
        val fallback = read(context)
        val cleanCountry = safeText(country, fallback.country)
        val validZone = normalizedTimeZone(cleanCountry, timeZone, fallback.timeZone)
        val config = PrayerConfig(
            enabled = enabled,
            city = safeText(city, fallback.city),
            country = cleanCountry,
            method = safeText(method, fallback.method),
            school = if (school == "1") "1" else "0",
            timeZone = validZone,
            voiceKey = "calm",
            volume = volume.takeIf { it.isFinite() }?.coerceIn(0f, 1f) ?: fallback.volume
        )
        val saved = state(context)
            .put(KEY_ENABLED, config.enabled)
            .put(KEY_CITY, config.city)
            .put(KEY_COUNTRY, config.country)
            .put(KEY_METHOD, config.method)
            .put(KEY_SCHOOL, config.school)
            .put(KEY_TIME_ZONE, config.timeZone)
            .put(KEY_VOICE, config.voiceKey)
            .put(KEY_VOLUME, config.volume.toDouble())
        saveState(context, saved)
        return config
    }

    fun updateFromWeb(context: Context, rawJson: String): PrayerConfig {
        require(rawJson.length <= 8_000) { "Settings payload is too large" }
        val json = JSONObject(rawJson)
        val fallback = read(context)
        val cleanCountry = safeText(json.optString("country", fallback.country), fallback.country)
        val rawZone = safeText(json.optString("timezone", fallback.timeZone), fallback.timeZone)
        val config = PrayerConfig(
            enabled = json.optBoolean("enabled", fallback.enabled),
            city = safeText(json.optString("city", fallback.city), fallback.city),
            country = cleanCountry,
            method = safeText(json.optString("method", fallback.method), fallback.method),
            school = if (json.optString("school", fallback.school) == "1") "1" else "0",
            timeZone = normalizedTimeZone(cleanCountry, rawZone, fallback.timeZone),
            voiceKey = "calm",
            volume = json.optDouble("volume", fallback.volume.toDouble())
                .toFloat().takeIf { it.isFinite() }?.coerceIn(0f, 1f) ?: fallback.volume
        )
        val saved = state(context)
            .put(KEY_ENABLED, config.enabled)
            .put(KEY_CITY, config.city)
            .put(KEY_COUNTRY, config.country)
            .put(KEY_METHOD, config.method)
            .put(KEY_SCHOOL, config.school)
            .put(KEY_TIME_ZONE, config.timeZone)
            .put(KEY_VOICE, config.voiceKey)
            .put(KEY_VOLUME, config.volume.toDouble())
        saveState(context, saved)
        return config
    }

    fun eventJson(context: Context): String? =
        state(context).let { if (it.has(KEY_EVENTS) && !it.isNull(KEY_EVENTS)) it.optString(KEY_EVENTS) else null }

    fun saveEvents(context: Context, eventsJson: String) {
        saveEvents(context, eventsJson, read(context))
    }

    fun saveEvents(context: Context, eventsJson: String, config: PrayerConfig) {
        require(eventsJson.length <= 1_000_000) { "Schedule payload is too large" }
        saveState(
            context,
            state(context)
                .put(KEY_EVENTS, eventsJson)
                .put(KEY_SCHEDULE_SIGNATURE, scheduleSignature(config))
        )
    }

    fun hasCurrentSchedule(context: Context, config: PrayerConfig = read(context)): Boolean {
        val saved = runCatching { state(context).optString(KEY_SCHEDULE_SIGNATURE) }.getOrNull()
        return !saved.isNullOrBlank() && saved == scheduleSignature(config)
    }

    private fun scheduleSignature(config: PrayerConfig): String = listOf(
        SCHEDULE_RULE_VERSION,
        config.country.trim().lowercase(),
        config.city.trim().lowercase(),
        config.method.trim(),
        config.school,
        config.timeZone
    ).joinToString("|")

    private fun normalizedTimeZone(country: String, requested: String, fallback: String): String {
        val countryKey = country.trim().lowercase()
            .replace('ة', 'ه')
            .replace(Regex("\\s+"), " ")
        if (countryKey in setOf("morocco", "المغرب", "المملكه المغربيه")) return "UTC"
        return runCatching { ZoneId.of(requested).id }.getOrElse { fallback }
    }

    fun lastFired(context: Context): String? =
        state(context).let { if (it.has(KEY_LAST_FIRED) && !it.isNull(KEY_LAST_FIRED)) it.optString(KEY_LAST_FIRED) else null }

    fun setLastFired(context: Context, key: String) {
        saveState(context, state(context).put(KEY_LAST_FIRED, key.take(180)))
    }

    private fun safeText(value: String?, fallback: String): String {
        val cleaned = value.orEmpty().trim()
        return if (cleaned.isNotEmpty()) cleaned.take(90) else fallback
    }
}
