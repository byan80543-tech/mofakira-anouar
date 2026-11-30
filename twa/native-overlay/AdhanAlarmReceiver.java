package com.anwar.mofakira.twa;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

public final class AdhanAlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "AnwarTwaAdhan";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !AdhanAlarmScheduler.ACTION_FIRE.equals(intent.getAction())) return;
        JSONObject state = AdhanSettingsStore.read(context);
        if (state == null || !state.optBoolean("enabled", false)) return;

        String eventId = intent.getStringExtra(AdhanAlarmScheduler.EXTRA_EVENT_ID);
        String prayerKey = intent.getStringExtra(AdhanAlarmScheduler.EXTRA_PRAYER_KEY);
        String prayerName = intent.getStringExtra(AdhanAlarmScheduler.EXTRA_PRAYER_NAME);
        long timestamp = intent.getLongExtra(AdhanAlarmScheduler.EXTRA_TIMESTAMP, -1L);
        if (eventId == null || prayerKey == null || timestamp <= 0L) return;
        if (!eventExists(state.optJSONArray("events"), eventId, timestamp)) {
            Log.w(TAG, "Ignored an alarm that was not present in the encrypted schedule.");
            return;
        }
        if (eventId.equals(state.optString("last_fired", ""))) {
            Log.i(TAG, "Duplicate prayer alarm ignored: " + eventId);
            return;
        }

        // Persist and queue the next alarm before starting audio playback.
        AdhanSettingsStore.setLastFired(context, eventId);
        AdhanAlarmScheduler.scheduleNext(context);

        if (System.currentTimeMillis() - timestamp > 10 * 60 * 1000L) {
            Log.w(TAG, "Skipped an alarm that arrived more than ten minutes late.");
            return;
        }
        Intent playback = new Intent(context, AdhanPlaybackService.class)
                .setAction(AdhanPlaybackService.ACTION_PLAY)
                .putExtra(AdhanAlarmScheduler.EXTRA_PRAYER_NAME,
                        prayerName == null ? AdhanSettingsStore.prayerName(prayerKey) : prayerName)
                .putExtra(AdhanAlarmScheduler.EXTRA_PRAYER_KEY, prayerKey)
                .putExtra(AdhanAlarmScheduler.EXTRA_EVENT_ID, eventId);
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(playback);
            else context.startService(playback);
            Log.i(TAG, "Background adhan playback requested for " + eventId);
        } catch (Exception error) {
            Log.e(TAG, "Unable to start the background adhan service.", error);
        }
    }

    private boolean eventExists(JSONArray events, String eventId, long timestamp) {
        if (events == null) return false;
        for (int i = 0; i < events.length(); i++) {
            JSONObject event = events.optJSONObject(i);
            if (event == null) continue;
            String candidate = event.optString("date", "") + "|" + event.optString("prayerKey", "");
            if (eventId.equals(candidate) && timestamp == event.optLong("timestamp", -2L)) return true;
        }
        return false;
    }
}