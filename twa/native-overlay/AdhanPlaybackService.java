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

import java.io.File;
import java.io.InputStream;
import java.security.MessageDigest;

import org.json.JSONObject;

public final class AdhanPlaybackService extends Service {
    static final String ACTION_PLAY = "com.anwar.mofakira.twa.action.PLAY_ADHAN";
    static final String ACTION_STOP = "com.anwar.mofakira.twa.action.STOP_ADHAN";
    static final String EXTRA_TEST = "native_test_playback";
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
        boolean testPlayback = intent.getBooleanExtra(EXTRA_TEST, false);
        if (state == null || (!state.optBoolean("enabled", false) && !testPlayback)) {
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
            File adhanFile = verifiedLocalAdhanFile();
            if (adhanFile == null) throw new IllegalStateException("Bundled adhan asset failed verification.");
            player.setDataSource(adhanFile.getAbsolutePath());
            player.prepareAsync();
        } catch (Exception error) {
            Log.e(TAG, "Unable to prepare the bundled local adhan file.", error);
            stopPlayback();
            stopSelf(startId);
        }
        return START_NOT_STICKY;
    }

    private File verifiedLocalAdhanFile() throws Exception {
        final long expectedBytes = 1_229_032L;
        final String expectedSha1 = "a1fa4fd942401922c5c3301816384aae86956522";
        File directory = new File(getFilesDir(), "adhan");
        if (!directory.exists() && !directory.mkdirs()) return null;
        File target = new File(directory, "beautiful-adhan.ogg");
        if (isVerified(target, expectedBytes, expectedSha1)) return target;
        File temporary = new File(directory, "beautiful-adhan.ogg.part");
        MessageDigest digest = MessageDigest.getInstance("SHA-1");
        long count = 0L;
        try (InputStream input = getAssets().open("beautiful-adhan.ogg");
             java.io.FileOutputStream output = new java.io.FileOutputStream(temporary)) {
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = input.read(buffer)) != -1) {
                count += read;
                if (count > expectedBytes) throw new IllegalStateException("Unexpected adhan asset size.");
                digest.update(buffer, 0, read);
                output.write(buffer, 0, read);
            }
            output.getFD().sync();
        } catch (Exception error) {
            temporary.delete();
            throw error;
        }
        String actual = toHex(digest.digest());
        if (count != expectedBytes || !expectedSha1.equals(actual)) {
            temporary.delete();
            return null;
        }
        if (target.exists() && !target.delete()) {
            temporary.delete();
            return null;
        }
        if (!temporary.renameTo(target)) {
            try (InputStream input = new java.io.FileInputStream(temporary);
                 java.io.FileOutputStream output = new java.io.FileOutputStream(target)) {
                byte[] buffer = new byte[16 * 1024];
                int read;
                while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
                output.getFD().sync();
            } finally {
                temporary.delete();
            }
        }
        return isVerified(target, expectedBytes, expectedSha1) ? target : null;
    }

    private boolean isVerified(File file, long expectedBytes, String expectedSha1) {
        if (!file.isFile() || file.length() != expectedBytes) return false;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-1");
            try (InputStream input = new java.io.FileInputStream(file)) {
                byte[] buffer = new byte[16 * 1024];
                int read;
                while ((read = input.read(buffer)) != -1) digest.update(buffer, 0, read);
            }
            return expectedSha1.equals(toHex(digest.digest()));
        } catch (Exception error) {
            return false;
        }
    }

    private static String toHex(byte[] bytes) {
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) out.append(String.format(java.util.Locale.ROOT, "%02x", value & 0xff));
        return out.toString();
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