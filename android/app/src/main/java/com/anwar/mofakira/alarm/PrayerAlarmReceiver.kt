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

/**
 * Receives the local OS alarm and performs the encrypted calendar read on a
 * worker thread. goAsync keeps the broadcast execution window alive while the
 * same-day policy and foreground playback request are processed.
 */
class PrayerAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val pending = goAsync()
        val appContext = context.applicationContext
        val copiedIntent = intent?.let(::Intent)
        Thread(
            {
                try {
                    handleAlarm(appContext, copiedIntent)
                } catch (error: Exception) {
                    NativeShadowLedger.record(appContext, NativeShadowSignal.PRAYER_PLAYBACK_REJECTED)
                    Log.e(TAG, "Unexpected failure while handling local prayer alarm", error)
                } finally {
                    pending.finish()
                }
            },
            "AnwarPrayerAlarmReceiver"
        ).apply {
            isDaemon = true
            start()
        }
    }

    private fun handleAlarm(context: Context, intent: Intent?) {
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
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SETTINGS_REJECTED)
            Log.e(TAG, "Encrypted prayer settings could not be read", error)
            return
        }

        // Queue the following event before attempting playback. A failure to
        // prepare the next alarm must not silence the current prayer.
        runCatching { PrayerAlarmScheduler.scheduleNext(context) }
            .onFailure {
                NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SCHEDULE_REJECTED)
                Log.e(TAG, "Unable to queue the next local prayer event", it)
            }

        if (!config.enabled || !VoiceCatalog.supports(config.voiceKey)) {
            Log.i(TAG, "Playback skipped because the user disabled the adhan or the local voice is unavailable")
            return
        }

        val lastFired = try {
            PrayerSettings.lastFired(context)
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SETTINGS_REJECTED)
            Log.e(TAG, "Unable to read the encrypted adhan duplicate marker", error)
            return
        }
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
            Log.i(TAG, "Local foreground adhan playback request accepted")
        } catch (error: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_PLAYBACK_REJECTED)
            Log.e(TAG, "Unable to start local background adhan playback", error)
        }
    }

    companion object {
        private const val TAG = "AnwarAdhan"
        private val VALID_PRAYERS = setOf("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")
    }
}
