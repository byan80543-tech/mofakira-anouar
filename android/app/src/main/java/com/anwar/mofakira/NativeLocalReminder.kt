package com.anwar.mofakira

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal object NativeReminderNotification {
    const val CHANNEL_ID = "anwar-local-reminders"
    const val NOTIFICATION_ID = 8803

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                manager.createNotificationChannel(
                    NotificationChannel(CHANNEL_ID, "تذكيرات مفكرة أنوار", NotificationManager.IMPORTANCE_DEFAULT)
                )
            }
        }
    }

    fun areEnabled(context: Context): Boolean {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channel = manager.getNotificationChannel(CHANNEL_ID) ?: return false
            if (channel.importance == NotificationManager.IMPORTANCE_NONE) return false
        }
        return true
    }
}

internal data class NativeDailyReminderRule(val hour: Int, val minute: Int)

internal object NativeReminderSchedule {
    fun nextDelayMillis(nowMillis: Long, hour: Int, minute: Int, timeZone: TimeZone = TimeZone.getDefault()): Long {
        require(hour in 0..23 && minute in 0..59)
        val next = Calendar.getInstance(timeZone).apply { timeInMillis = nowMillis; set(Calendar.HOUR_OF_DAY, hour); set(Calendar.MINUTE, minute); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0); if (timeInMillis <= nowMillis) add(Calendar.DAY_OF_MONTH, 1) }
        return (next.timeInMillis - nowMillis).coerceAtLeast(1L)
    }
}

internal object NativeLocalReminderStore {
    private const val PREFS = "anwar_local_reminder_ciphertext"
    private const val KEY = "rule"
    private const val KEY_ALIAS = "anwar_local_reminder_keystore_aes_gcm_v1"
    fun save(context: Context, rule: NativeDailyReminderRule) {
        require(rule.hour in 0..23 && rule.minute in 0..59)
        val plain = ("%02d:%02d".format(Locale.ROOT, rule.hour, rule.minute)).toByteArray(StandardCharsets.UTF_8)
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key()); val encrypted = cipher.doFinal(plain); val stored = cipher.iv + encrypted
            val encoded = android.util.Base64.encodeToString(stored, android.util.Base64.NO_WRAP)
            check(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, encoded).commit()) { "تعذّر حفظ التذكير المشفر." }
            stored.fill(0); encrypted.fill(0)
        } finally { plain.fill(0) }
    }
    fun read(context: Context): NativeDailyReminderRule? = runCatching {
        val encoded = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return null
        val stored = android.util.Base64.decode(encoded, android.util.Base64.NO_WRAP); require(stored.size >= 28)
        val iv = stored.copyOfRange(0, 12); val encrypted = stored.copyOfRange(12, stored.size); stored.fill(0)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv)); val plain = cipher.doFinal(encrypted)
        try { val parts = plain.toString(StandardCharsets.UTF_8).split(':'); require(parts.size == 2); val h = parts[0].toInt(); val m = parts[1].toInt(); require(h in 0..23 && m in 0..59); NativeDailyReminderRule(h, m) }
        finally { plain.fill(0); encrypted.fill(0); iv.fill(0) }
    }.getOrNull()
    fun clear(context: Context) { check(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY).commit()); WorkManager.getInstance(context).cancelUniqueWork(NativeLocalReminderScheduler.WORK_NAME) }
    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }; (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).setRandomizedEncryptionRequired(true).build())
        return generator.generateKey()
    }
}

internal object NativeLocalReminderScheduler {
    const val WORK_NAME = "anwar-local-daily-reminder"
    fun saveAndSchedule(context: Context, rule: NativeDailyReminderRule) { NativeLocalReminderStore.save(context, rule); enqueueNext(context, rule, false) }
    fun rescheduleFromEncryptedStore(context: Context) { val rule = NativeLocalReminderStore.read(context); if (rule == null) WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME) else enqueueNext(context, rule, false) }
    internal fun enqueueNext(context: Context, rule: NativeDailyReminderRule, append: Boolean) {
        val delay = NativeReminderSchedule.nextDelayMillis(System.currentTimeMillis(), rule.hour, rule.minute, TimeZone.getDefault())
        val request = OneTimeWorkRequestBuilder<NativeLocalReminderWorker>().setInitialDelay(delay, TimeUnit.MILLISECONDS).build()
        WorkManager.getInstance(context).enqueueUniqueWork(WORK_NAME, if (append) ExistingWorkPolicy.APPEND_OR_REPLACE else ExistingWorkPolicy.REPLACE, request)
    }
}

internal class NativeLocalReminderWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val rule = NativeLocalReminderStore.read(applicationContext) ?: return Result.success()
        NativeReminderNotification.ensureChannel(applicationContext)
        try {
            val allowed = Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(applicationContext, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            if (allowed) {
                if (NativeReminderNotification.areEnabled(applicationContext)) {
                    val openApp = PendingIntent.getActivity(applicationContext, NativeReminderNotification.NOTIFICATION_ID, Intent(applicationContext, NativeAppGateActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                    val notification = NotificationCompat.Builder(applicationContext, NativeReminderNotification.CHANNEL_ID).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("مفكرة أنوار").setContentText("حان وقت مراجعة مفكرتك.").setContentIntent(openApp).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_DEFAULT).build()
                    NotificationManagerCompat.from(applicationContext).notify(NativeReminderNotification.NOTIFICATION_ID, notification)
                }
            }
        } catch (_: SecurityException) { }
        NativeLocalReminderScheduler.enqueueNext(applicationContext, rule, true)
        return Result.success()
    }

}

internal class NativeLocalReminderRescheduleReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        when (intent?.action) { Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_MY_PACKAGE_REPLACED -> NativeLocalReminderScheduler.rescheduleFromEncryptedStore(context) }
    }
}
