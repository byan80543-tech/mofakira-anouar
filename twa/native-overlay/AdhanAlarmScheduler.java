package com.anwar.mofakira.twa;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

final class AdhanAlarmScheduler {
    static final String ACTION_FIRE = "com.anwar.mofakira.twa.action.FIRE_ADHAN";
    static final String EXTRA_EVENT_ID = "event_id";
    static final String EXTRA_PRAYER_KEY = "prayer_key";
    static final String EXTRA_PRAYER_NAME = "prayer_name";
    static final String EXTRA_TIMESTAMP = "timestamp";
    private static final int REQUEST_ALARM = 7412;
    private static final int REQUEST_SHOW = 7413;
    private static final String TAG = "AnwarTwaAdhan";

    private AdhanAlarmScheduler() {}

    static String scheduleNext(Context context) {
        JSONObject state = AdhanSettingsStore.read(context);
        if (state == null || !state.optBoolean("enabled", false)) {
            cancel(context);
            return "disabled";
        }
        JSONArray events = state.optJSONArray("events");
        if (events == null || events.length() == 0) {
            cancel(context);
            return "no-events";
        }

        long now = System.currentTimeMillis();
        JSONObject next = null;
        long nextTime = Long.MAX_VALUE;
        for (int i = 0; i < events.length(); i++) {
            JSONObject item = events.optJSONObject(i);
            if (item == null) continue;
            long timestamp = item.optLong("timestamp", -1L);
            if (timestamp > now + 2_000L && timestamp < nextTime) {
                next = item;
                nextTime = timestamp;
            }
        }
        if (next == null) {
            cancel(context);
            return "no-events";
        }

        String prayerKey = next.optString("prayerKey", "");
        String prayerName = AdhanSettingsStore.prayerName(prayerKey);
        String eventId = next.optString("date", "") + "|" + prayerKey;
        Intent fireIntent = new Intent(context, AdhanAlarmReceiver.class)
                .setAction(ACTION_FIRE)
                .putExtra(EXTRA_EVENT_ID, eventId)
                .putExtra(EXTRA_PRAYER_KEY, prayerKey)
                .putExtra(EXTRA_PRAYER_NAME, prayerName)
                .putExtra(EXTRA_TIMESTAMP, nextTime);
        PendingIntent alarm = PendingIntent.getBroadcast(
                context, REQUEST_ALARM, fireIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return "error";
        boolean exact = Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms();
        try {
            if (exact) {
                Intent showIntent = new Intent(context, LauncherActivity.class);
                PendingIntent show = PendingIntent.getActivity(
                        context, REQUEST_SHOW, showIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                manager.setAlarmClock(new AlarmManager.AlarmClockInfo(nextTime, show), alarm);
                Log.i(TAG, "Exact prayer alarm scheduled: " + eventId);
                return "exact";
            }
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, nextTime, alarm);
            Log.w(TAG, "Inexact fallback scheduled; exact-alarm access is not granted.");
            return "approximate";
        } catch (SecurityException error) {
            Log.e(TAG, "Alarm scheduling access was denied.", error);
            return "denied";
        } catch (Exception error) {
            Log.e(TAG, "Unable to schedule the next prayer.", error);
            return "error";
        }
    }

    static void cancel(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        Intent intent = new Intent(context, AdhanAlarmReceiver.class).setAction(ACTION_FIRE);
        PendingIntent existing = PendingIntent.getBroadcast(
                context, REQUEST_ALARM, intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (existing != null) manager.cancel(existing);
    }
}