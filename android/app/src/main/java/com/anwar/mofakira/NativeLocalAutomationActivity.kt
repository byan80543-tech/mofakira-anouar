package com.anwar.mofakira

import android.Manifest
import android.app.Activity
import android.app.TimePickerDialog
import android.content.pm.PackageManager
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import java.util.Calendar
import java.util.Locale

/** A deterministic daily on-device reminder; not a general automation engine. */
class NativeLocalAutomationActivity : Activity() {
    private var hour = 9
    private var minute = 0
    private var pendingSave = false
    private lateinit var timeLabel: TextView
    private lateinit var statusLabel: TextView
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark; window.navigationBarColor = AnwarAndroidPalette.Background; window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        NativeReminderNotification.ensureChannel(this)
        val saved = NativeLocalReminderStore.read(this)
        if (saved != null) { hour = saved.hour; minute = saved.minute } else { val now = Calendar.getInstance(); hour = now.get(Calendar.HOUR_OF_DAY); minute = now.get(Calendar.MINUTE) }
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL; gravity = Gravity.TOP; setPadding(dp(20), dp(18), dp(20), dp(24)); setBackgroundColor(AnwarAndroidPalette.Background) }
        root.addView(TextView(this).apply { text = "رجوع"; textSize = 14f; setTextColor(AnwarAndroidPalette.Primary); setPadding(0, dp(8), 0, dp(16)); setOnClickListener { finish() } })
        root.addView(TextView(this).apply { text = "التذكير اليومي المحلي"; textSize = 23f; typeface = android.graphics.Typeface.DEFAULT_BOLD; setTextColor(AnwarAndroidPalette.OnSurface) })
        root.addView(TextView(this).apply { text = "تذكير يومي تختار وقته. يُحفظ الإعداد مشفراً بمفتاح Android Keystore ويُنفذ محلياً؛ لا اتصال ولا حساب ولا قراءة لمحتوى ملاحظاتك."; textSize = 14f; setTextColor(AnwarAndroidPalette.Muted); setPadding(0, dp(8), 0, dp(20)) })
        timeLabel = TextView(this).apply { textSize = 18f; typeface = android.graphics.Typeface.DEFAULT_BOLD; setTextColor(AnwarAndroidPalette.OnSurface); gravity = Gravity.CENTER; setPadding(dp(12), dp(16), dp(12), dp(16)); setBackgroundColor(AnwarAndroidPalette.Surface) }
        root.addView(timeLabel); updateTime()
        root.addView(button("اختيار وقت التذكير") { TimePickerDialog(this, { _, h, m -> hour = h; minute = m; updateTime() }, hour, minute, true).show() })
        statusLabel = TextView(this).apply { textSize = 13f; setTextColor(AnwarAndroidPalette.Muted); setPadding(0, dp(18), 0, dp(16)) }; root.addView(statusLabel); updateStatus()
        root.addView(button("حفظ وتشغيل التذكير اليومي") { saveReminder() })
        root.addView(button("إيقاف التذكير") { runCatching { NativeLocalReminderStore.clear(this) }.onSuccess { pendingSave = false; updateStatus(); Toast.makeText(this, "تم إيقاف التذكير المحلي.", Toast.LENGTH_SHORT).show() }.onFailure { Toast.makeText(this, it.message ?: "تعذّر إيقاف التذكير.", Toast.LENGTH_LONG).show() } })
        root.addView(TextView(this).apply { text = "هذا تذكير يومي غير دقيق؛ قد تؤخر قيود توفير الطاقة وقت ظهوره. لا يعتمد على منبه دقيق ولا يشغّل أوامر عامة."; textSize = 11f; setTextColor(AnwarAndroidPalette.Muted); setPadding(0, dp(22), 0, 0) })
        setContentView(root)
    }
    private fun button(label: String, action: () -> Unit) = Button(this).apply { text = label; isAllCaps = false; setOnClickListener { action() } }
    private fun updateTime() { timeLabel.text = "وقت التذكير اليومي: " + "%02d:%02d".format(Locale.ROOT, hour, minute) }
    override fun onResume() {
        super.onResume()
        if (::statusLabel.isInitialized) updateStatus()
    }

    private fun updateStatus() {
        val saved = NativeLocalReminderStore.read(this)
        statusLabel.setOnClickListener(null)
        statusLabel.isClickable = false
        statusLabel.isFocusable = false
        when {
            saved == null -> statusLabel.text = "لا يوجد تذكير يومي مفعّل حالياً."
            NativeReminderNotification.areEnabled(this) ->
                statusLabel.text = "التذكير مفعّل يومياً عند " + "%02d:%02d".format(Locale.ROOT, saved.hour, saved.minute) + "."
            else -> {
                statusLabel.text = "التذكير محفوظ عند " + "%02d:%02d".format(Locale.ROOT, saved.hour, saved.minute) +
                    "، لكن إشعارات مفكرة أنوار متوقفة. اضغط هنا لفتح إعدادات الإشعارات."
                statusLabel.isClickable = true
                statusLabel.isFocusable = true
                statusLabel.setOnClickListener { openNotificationSettings() }
            }
        }
    }

    private fun openNotificationSettings() {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))
        }
        runCatching { startActivity(intent) }.onFailure {
            Toast.makeText(this, "تعذّر فتح إعدادات إشعارات مفكرة أنوار.", Toast.LENGTH_LONG).show()
        }
    }
    private fun saveReminder() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) { pendingSave = true; requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_NOTIFICATIONS); return }
        applyReminder()
    }
    private fun applyReminder() { runCatching { NativeLocalReminderScheduler.saveAndSchedule(this, NativeDailyReminderRule(hour, minute)) }.onSuccess { pendingSave = false; updateStatus(); Toast.makeText(this, "حُفظ التذكير مشفراً وشُغّلت جدولته.", Toast.LENGTH_LONG).show() }.onFailure { pendingSave = false; Toast.makeText(this, it.message ?: "تعذّر حفظ التذكير.", Toast.LENGTH_LONG).show() } }
    @Deprecated("Android runtime permission callback kept for broad device compatibility.")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) { super.onRequestPermissionsResult(requestCode, permissions, grantResults); if (requestCode != REQUEST_NOTIFICATIONS || !pendingSave) return; if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) applyReminder() else { pendingSave = false; Toast.makeText(this, "لم يُفعّل التذكير لأن إذن الإشعارات لم يُمنح.", Toast.LENGTH_LONG).show() } }
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
    companion object { private const val REQUEST_NOTIFICATIONS = 881 }
}
