package com.anwar.mofakira.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import com.anwar.mofakira.NativeShadowLedger
import com.anwar.mofakira.NativeShadowSignal
import com.anwar.mofakira.PrayerSettings

/** Rebuilds only the next local prayer alarm after OS clock/lifecycle changes. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        when (intent?.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            ACTION_EXACT_ALARM_ACCESS_CHANGED -> {
                val enabled = try {
                    PrayerSettings.read(context).enabled
                } catch (error: Exception) {
                    NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SETTINGS_REJECTED)
                    Log.e(TAG, "Cannot read encrypted local prayer settings after OS event", error)
                    false
                }
                if (!enabled) return

                runCatching { PrayerAlarmScheduler.scheduleNext(context) }
                    .onFailure {
                        NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SCHEDULE_REJECTED)
                        Log.e(TAG, "Unable to restore the next local prayer alarm", it)
                    }
                runCatching { PrayerRefreshWorker.ensurePeriodic(context) }
                    .onFailure {
                        NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SCHEDULE_REJECTED)
                        Log.e(TAG, "Unable to register local prayer calendar maintenance", it)
                    }
                runCatching { PrayerRefreshWorker.enqueueNow(context) }
                    .onFailure {
                        NativeShadowLedger.record(context, NativeShadowSignal.PRAYER_SCHEDULE_REJECTED)
                        Log.e(TAG, "Unable to refresh the local prayer calendar after OS event", it)
                    }
            }
        }
    }

    companion object {
        private const val TAG = "AnwarAdhan"
        private const val ACTION_EXACT_ALARM_ACCESS_CHANGED =
            "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"
    }
}
