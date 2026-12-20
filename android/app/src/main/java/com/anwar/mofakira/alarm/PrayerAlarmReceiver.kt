package com.anwar.mofakira.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat
import com.anwar.mofakira.NativeShadowLedger
import com.anwar.mofakira.NativeShadowSignal
import com.anwar.mofakira.PrayerSettings
import com.anwar.mofakira.playback.AdhanPlaybackService
import com.anwar.mofakira.playback.VoiceCatalog

class PrayerAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != PrayerAlarmScheduler.ACTION_PRAYER_ALARM) {
            NativeShadowLedger.record(context, NativeShadowSignal.INVALID_COMPONENT_REQUEST)
            return
        }

        val eventId = intent.getStringExtra(PrayerAlarmScheduler.EXTRA_EVENT_ID) ?: run {
            NativeShadowLedger.record(context, NativeShadowSignal.INVALID_COMPONENT_REQUEST)
            return
        }
        val prayerKey = intent.getStringExtra(PrayerAlarmScheduler.EXTRA_PRAYER_KEY) ?: run {
            NativeShadowLedger.record(context, NativeShadowSignal.INVALID_COMPONENT_REQUEST)
            return
        }
        val prayerName = intent.getStringExtra(PrayerAlarmScheduler.EXTRA_PRAYER_NAME) ?: "الصلاة"
        val timestamp = intent.getLongExtra(PrayerAlarmScheduler.EXTRA_TIMESTAMP, -1L)

        if (prayerKey !in VALID_PRAYERS || eventId != "${eventId.substringBefore('|')}|$prayerKey") {
            NativeShadowLedger.record(context, NativeShadowSignal.INVALID_COMPONENT_REQUEST)
            return
        }

        val config = try {
            PrayerSettings.read(context)
        } catch (_: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SETTINGS_REJECTED)
            Log.e(TAG, "Encrypted prayer settings could not be read")
            return
        }

        // Queue the next event first. Failure to queue it must not silence the
        // event that has just arrived.
        runCatching { PrayerAlarmScheduler.scheduleNext(context) }
            .onFailure {
                NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SCHEDULE_REJECTED)
                Log.e(TAG, "Unable to queue the next local prayer event", it)
            }

        if (!config.enabled || !VoiceCatalog.supports(config.voiceKey)) {
            Log.i(TAG, "Playback skipped because the user disabled the adhan or the local voice is unavailable")
            return
        }

        val lastFired = runCatching { PrayerSettings.lastFired(context) }.getOrNull()
        if (lastFired == eventId) {
            Log.i(TAG, "Duplicate prayer event ignored")
            return
        }

        if (!PrayerAlarmDeliveryPolicy.shouldDeliver(
                eventId, prayerKey, timestamp, config.timeZone, System.currentTimeMillis(), lastFired
            )
        ) {
            NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SCHEDULE_REJECTED)
            Log.w(TAG, "Prayer event rejected because its date or timestamp is invalid or no longer current")
            return
        }

        val serviceIntent = Intent(context, AdhanPlaybackService::class.java)
            .setAction(AdhanPlaybackService.ACTION_PLAY)
            .putExtra(AdhanPlaybackService.EXTRA_PRAYER_NAME, prayerName.take(48))
            .putExtra(AdhanPlaybackService.EXTRA_PRAYER_KEY, prayerKey)
            .putExtra(AdhanPlaybackService.EXTRA_EVENT_ID, eventId)
        try {
            ContextCompat.startForegroundService(context, serviceIntent)
            Log.i(TAG, "Foreground adhan playback requested")
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_PLAYBACK_REJECTED)
            Log.e(TAG, "Unable to start the local adhan playback service", error)
        }
    }

    companion object {
        private const val TAG = "AnwarAdhan"
        private val VALID_PRAYERS = setOf("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")
    }
}
