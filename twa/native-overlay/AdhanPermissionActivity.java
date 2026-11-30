package com.anwar.mofakira.twa;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.AlertDialog;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONObject;

public final class AdhanPermissionActivity extends Activity {
    private static final String CHANNEL_ID = "anwar_twa_adhan_setup";
    private static final int NOTIFICATION_ID = 7411;
    private static final int REQUEST_EXACT_ALARM = 7417;
    private boolean waitingForSettings;

    static boolean requestFromTwa(Context context) {
        createSetupChannel(context);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) {
            LauncherActivity.sendStatus("تعذّر الوصول إلى خدمة إشعارات Android.", "error");
            return false;
        }
        if (Build.VERSION.SDK_INT >= 33 &&
                context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
            LauncherActivity.sendStatus(
                    "اسمح بإشعارات مفكرة أنوار أولًا، ثم أعد الضغط لتفعيل الأذان بالخلفية.",
                    "pending");
            return false;
        }
        Intent open = new Intent(context, AdhanPermissionActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(
                context, NOTIFICATION_ID, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);
        builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("استكمال تفعيل الأذان")
                .setContentText("اضغط هنا لمنح إذن المنبهات والتذكيرات في Android.")
                .setCategory(Notification.CATEGORY_ALARM)
                .setAutoCancel(true)
                .setContentIntent(content);
        if (Build.VERSION.SDK_INT < 26) builder.setPriority(Notification.PRIORITY_HIGH);
        try {
            manager.notify(NOTIFICATION_ID, builder.build());
            return true;
        } catch (SecurityException error) {
            LauncherActivity.sendStatus(
                    "إشعارات مفكرة أنوار غير مسموح بها من Android. فعّلها من إعدادات التطبيق ثم أعد المحاولة.",
                    "error");
            return false;
        }
    }

    private static void createSetupChannel(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null || manager.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "إعداد أذان مفكرة أنوار", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("تنبيه لمرة واحدة لاستكمال إذن الأذان بالخلفية");
        manager.createNotificationChannel(channel);
    }

    static boolean hasExactAlarmAccess(Context context) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager manager = context.getSystemService(AlarmManager.class);
        return manager != null && manager.canScheduleExactAlarms();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        createSetupChannel(this);
        continuePermissionFlow();
    }

    private void continuePermissionFlow() {
        if (!hasExactAlarmAccess(this)) {
            new AlertDialog.Builder(this)
                    .setTitle("السماح بالأذان في وقته")
                    .setMessage(
                            "افتح إعدادات Android وفعّل «المنبهات والتذكيرات» لتطبيق مفكرة أنوار. " +
                            "هذا الإذن يسمح بجدولة الأذان في موعد الصلاة حتى بعد إغلاق المفكرة.")
                    .setPositiveButton("فتح الإعدادات", (dialog, which) -> openExactAlarmSettings())
                    .setNegativeButton("لاحقًا", (dialog, which) -> finishWithoutExactPermission())
                    .setOnCancelListener(dialog -> finishWithApproximateStatus())
                    .show();
            return;
        }
        finishWithSchedule();
    }

    private void openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT < 31) {
            finishWithSchedule();
            return;
        }
        try {
            waitingForSettings = true;
            Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
                    .setData(Uri.parse("package:" + getPackageName()));
            startActivityForResult(intent, REQUEST_EXACT_ALARM);
        } catch (Exception error) {
            waitingForSettings = false;
            Toast.makeText(this,
                    "تعذّر فتح صفحة الإذن. افتح إعدادات التطبيق ثم «المنبهات والتذكيرات».",
                    Toast.LENGTH_LONG).show();
            finishWithApproximateStatus();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQUEST_EXACT_ALARM) return;
        waitingForSettings = false;
        if (hasExactAlarmAccess(this)) finishWithSchedule();
        else finishWithApproximateStatus();
    }

    private void finishWithSchedule() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.cancel(NOTIFICATION_ID);
        String result = AdhanAlarmScheduler.scheduleNext(this);
        if ("exact".equals(result)) {
            LauncherActivity.sendStatus("تم منح الإذن. جرى جدولة الأذان التالي بدقة على Android.", "success");
        } else {
            LauncherActivity.sendStatus("مُنح الإذن، لكن تعذّرت جدولة موعد صالح. حدّث مواقيت الصلاة.", "error");
        }
        finish();
    }

    private void finishWithApproximateStatus() {
        String result = AdhanAlarmScheduler.scheduleNext(this);
        LauncherActivity.sendStatus(
                "لم يُمنح إذن «المنبهات والتذكيرات»؛ لن يُشغَّل الأذان تلقائيًا بالخلفية حتى تفعّله من إعدادات Android.",
                "pending");
        finish();
    }
}