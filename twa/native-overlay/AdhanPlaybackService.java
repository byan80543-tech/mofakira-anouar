package com.anwar.mofakira.twa;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

import org.json.JSONObject;

public final class AdhanPlaybackService extends Service {
    static final String ACTION_PLAY = "com.anwar.mofakira.twa.action.PLAY_ADHAN";
    static final String ACTION_STOP = "com.anwar.mofakira.twa.action.STOP_ADHAN";
    private static final String CHANNEL_ID = "anwar_twa_adhan_playback";
    private static final int NOTIFICATION_ID = 7414;
    private static final String TAG = "AnwarTwaAdhan";

    private MediaPlayer player;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopPlayback();
            stopSelf(startId);
            return START_NOT_STICKY;
        }
        if (!ACTION_PLAY.equals(intent.getAction())) {
            stopSelf(startId);
            return START_NOT_STICKY;
        }

        JSONObject state = AdhanSettingsStore.read(this);
        if (state == null || !state.optBoolean("enabled", false)) {
            stopSelf(startId);
            return START_NOT_STICKY;
        }

        String prayerName = intent.getStringExtra(AdhanAlarmScheduler.EXTRA_PRAYER_NAME);
        if (prayerName == null || prayerName.length() > 30) prayerName = "الصلاة";
        float volume = (float) state.optDouble("volume", 0.9);
        volume = Math.max(0f, Math.min(1f, volume));

        createNotificationChannel();
        startForegroundCompat(buildNotification(prayerName));
        releasePlayer();
        try {
            player = new MediaPlayer();
            player.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
            player.setVolume(volume, volume);
            player.setOnPreparedListener(MediaPlayer::start);
            player.setOnCompletionListener(mp -> {
                stopPlayback();
                stopSelf();
            });
            player.setOnErrorListener((mp, what, extra) -> {
                Log.e(TAG, "Adhan audio failed: " + what + "/" + extra);
                stopPlayback();
                stopSelf();
                return true;
            });
            try (android.content.res.AssetFileDescriptor afd =
                         getAssets().openFd("beautiful-adhan.ogg")) {
                player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            }
            player.prepareAsync();
        } catch (Exception error) {
            Log.e(TAG, "Unable to prepare the bundled local adhan file.", error);
            stopPlayback();
            stopSelf(startId);
        }
        return START_NOT_STICKY;
    }

    private Notification buildNotification(String prayerName) {
        Intent stopIntent = new Intent(this, AdhanPlaybackService.class).setAction(ACTION_STOP);
        PendingIntent stop = PendingIntent.getService(
                this, 7415, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent openIntent = new Intent(this, LauncherActivity.class);
        PendingIntent open = PendingIntent.getActivity(
                this, 7416, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("حان وقت صلاة " + prayerName)
                .setContentText("مفكرة أنوار تشغّل الأذان")
                .setCategory(Notification.CATEGORY_ALARM)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(open)
                .addAction(android.R.drawable.ic_media_pause, "إيقاف الأذان", stop);
        if (Build.VERSION.SDK_INT < 26) builder.setPriority(Notification.PRIORITY_LOW);
        return builder.build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null || manager.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "أذان مفكرة أنوار", NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("إشعار أثناء تشغيل الأذان المحلي");
        channel.setSound(null, null);
        manager.createNotificationChannel(channel);
    }

    private void startForegroundCompat(Notification notification) {
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private void releasePlayer() {
        MediaPlayer current = player;
        player = null;
        if (current != null) {
            try { current.setOnPreparedListener(null); } catch (Exception ignored) {}
            try { current.stop(); } catch (Exception ignored) {}
            try { current.release(); } catch (Exception ignored) {}
        }
    }

    private void stopPlayback() {
        releasePlayer();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
        else {
            //noinspection deprecation
            stopForeground(true);
        }
    }

    @Override
    public void onDestroy() {
        stopPlayback();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}