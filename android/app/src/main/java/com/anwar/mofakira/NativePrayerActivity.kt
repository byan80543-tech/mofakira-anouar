package com.anwar.mofakira

import android.app.AlarmManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.core.content.ContextCompat
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.anwar.mofakira.alarm.LocalPrayerCalculator
import com.anwar.mofakira.alarm.PrayerAlarmScheduler
import com.anwar.mofakira.alarm.PrayerCalendarRepository
import com.anwar.mofakira.alarm.PrayerRefreshWorker
import com.anwar.mofakira.playback.AdhanPlaybackService
import com.anwar.mofakira.playback.VoiceCatalog
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.time.ZoneId
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** Native Android prayer calendar and exact background adhan. */
class NativePrayerActivity : ComponentActivity() {
    private val handler = Handler(Looper.getMainLooper())
    private var refreshing = false
    private var waitingForExactAlarmSettings = false
    private var nextPrayerTimestamp: Long? = null
    private var uiState by mutableStateOf(NativePrayerScreenState())

    private val countries = listOf(
        NativePrayerCountryOption("Morocco", "المغرب", "Meknes", "21", "UTC"),
        NativePrayerCountryOption("Algeria", "الجزائر", "Algiers", "19", "Africa/Algiers"),
        NativePrayerCountryOption("Tunisia", "تونس", "Tunis", "18", "Africa/Tunis"),
        NativePrayerCountryOption("Libya", "ليبيا", "Tripoli", "auto", "Africa/Tripoli"),
        NativePrayerCountryOption("Egypt", "مصر", "Cairo", "5", "Africa/Cairo"),
        NativePrayerCountryOption("Sudan", "السودان", "Khartoum", "auto", "Africa/Khartoum"),
        NativePrayerCountryOption("Mauritania", "موريتانيا", "Nouakchott", "auto", "Africa/Nouakchott"),
        NativePrayerCountryOption("Somalia", "الصومال", "Mogadishu", "auto", "Africa/Mogadishu"),
        NativePrayerCountryOption("Djibouti", "جيبوتي", "Djibouti", "auto", "Africa/Djibouti"),
        NativePrayerCountryOption("Comoros", "جزر القمر", "Moroni", "auto", "Indian/Comoro"),
        NativePrayerCountryOption("Saudi Arabia", "السعودية", "Riyadh", "4", "Asia/Riyadh"),
        NativePrayerCountryOption("Yemen", "اليمن", "Sanaa", "auto", "Asia/Aden"),
        NativePrayerCountryOption("Oman", "عمان", "Muscat", "8", "Asia/Muscat"),
        NativePrayerCountryOption("United Arab Emirates", "الإمارات", "Abu Dhabi", "8", "Asia/Dubai"),
        NativePrayerCountryOption("Qatar", "قطر", "Doha", "10", "Asia/Qatar"),
        NativePrayerCountryOption("Bahrain", "البحرين", "Manama", "8", "Asia/Bahrain"),
        NativePrayerCountryOption("Kuwait", "الكويت", "Kuwait City", "9", "Asia/Kuwait"),
        NativePrayerCountryOption("Iraq", "العراق", "Baghdad", "auto", "Asia/Baghdad"),
        NativePrayerCountryOption("Syria", "سوريا", "Damascus", "auto", "Asia/Damascus"),
        NativePrayerCountryOption("Lebanon", "لبنان", "Beirut", "auto", "Asia/Beirut"),
        NativePrayerCountryOption("Jordan", "الأردن", "Amman", "23", "Asia/Amman"),
        NativePrayerCountryOption("Palestine", "فلسطين", "Gaza", "auto", "Asia/Gaza"),
        NativePrayerCountryOption("Turkey", "تركيا", "Ankara", "13", "Europe/Istanbul"),
        NativePrayerCountryOption("France", "فرنسا", "Paris", "12", "Europe/Paris"),
        NativePrayerCountryOption("Germany", "ألمانيا", "Berlin", "auto", "Europe/Berlin"),
        NativePrayerCountryOption("United Kingdom", "بريطانيا", "London", "auto", "Europe/London"),
        NativePrayerCountryOption("United States", "الولايات المتحدة", "Washington", "2", "America/New_York"),
        NativePrayerCountryOption("Canada", "كندا", "Ottawa", "2", "America/Toronto"),
        NativePrayerCountryOption("Pakistan", "باكستان", "Islamabad", "1", "Asia/Karachi"),
        NativePrayerCountryOption("India", "الهند", "New Delhi", "auto", "Asia/Kolkata"),
        NativePrayerCountryOption("Malaysia", "ماليزيا", "Kuala Lumpur", "17", "Asia/Kuala_Lumpur"),
        NativePrayerCountryOption("Indonesia", "إندونيسيا", "Jakarta", "20", "Asia/Jakarta")
    )

    private val countdownTicker = object : Runnable {
        override fun run() {
            updateCountdown()
            handler.postDelayed(this, 1_000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)

        val saved = PrayerSettings.read(this)
        val country = countryOption(saved.country)
        val cities = LocalPrayerCalculator.supportedCities(country.api)
        val city = cities.firstOrNull { it.first.equals(saved.city, ignoreCase = true) }?.first
            ?: country.defaultCity.takeIf { LocalPrayerCalculator.isSupportedCity(country.api, it) }
            ?: cities.firstOrNull()?.first
            ?: saved.city
        uiState = NativePrayerScreenState(
            country = country.api,
            countryLabel = country.label,
            city = city,
            cityLabel = LocalPrayerCalculator.cityLabel(country.api, city),
            volume = saved.volume,
            adhanEnabled = saved.enabled,
            status = "تُحفظ إعدادات الأذان مشفّرة على هذا الجهاز."
        )
        if (city != saved.city || saved.timeZone != country.timeZone) {
            PrayerSettings.updateNative(
                context = this,
                enabled = saved.enabled,
                city = city,
                country = country.api,
                method = country.method,
                timeZone = country.timeZone,
                voiceKey = saved.voiceKey,
                volume = saved.volume,
                school = saved.school
            )
        }

        setContent {
            AnwarNativeTheme {
                NativePrayerScreen(
                    state = uiState,
                    countries = countries,
                    cities = LocalPrayerCalculator.supportedCities(uiState.country),
                    onBack = { finish() },
                    onCountrySelected = ::selectCountry,
                    onCitySelected = ::selectCity,
                    onVolumeChanged = { value -> uiState = uiState.copy(volume = value) },
                    onAdhanEnabledChanged = ::setAdhanEnabled,
                    onSaveAndRefresh = ::saveAndRefresh,
                    onTestAudio = ::testAdhanAudio,
                    onRequestBackgroundAccess = ::requestRequiredAccess,
                    onOpenServices = { startActivity(Intent(this, ReligiousGateActivity::class.java)) }
                )
            }
        }

        renderSchedule()
        if (!hasCurrentDaySchedule()) refreshCalendar()
    }

    override fun onResume() {
        super.onResume()
        handler.removeCallbacks(countdownTicker)
        handler.post(countdownTicker)
        if (waitingForExactAlarmSettings) {
            waitingForExactAlarmSettings = false
            if (hasExactAlarmAccess()) {
                PrayerAlarmScheduler.scheduleNext(this)
                PrayerRefreshWorker.ensurePeriodic(this)
                PrayerRefreshWorker.enqueueNow(this)
                setStatus("اكتمل تفعيل أذان الخلفية. يجري تحديث جدول المواقيت.")
            } else {
                setStatus("لم يُمنح إذن المنبّهات الدقيقة؛ بقي الإعداد محفوظاً ولم يُجدول الأذان.")
            }
        }
        if (PrayerSettings.read(this).enabled) {
            if (hasExactAlarmAccess()) {
                PrayerAlarmScheduler.scheduleNext(this)
                PrayerRefreshWorker.ensurePeriodic(this)
            } else {
                setStatus("الأذان محفوظ، لكن تشغيله الدقيق ينتظر إذن «المنبهات والتذكيرات» من Android.")
            }
        }
    }

    override fun onPause() {
        handler.removeCallbacks(countdownTicker)
        super.onPause()
    }

    override fun onDestroy() {
        handler.removeCallbacks(countdownTicker)
        super.onDestroy()
    }

    private fun countryOption(country: String): NativePrayerCountryOption =
        countries.firstOrNull { it.api.equals(country, ignoreCase = true) } ?: countries.first()

    private fun selectCountry(countryApi: String) {
        val option = countryOption(countryApi)
        val available = LocalPrayerCalculator.supportedCities(option.api)
        val city = available.firstOrNull { it.first == option.defaultCity }?.first
            ?: available.firstOrNull()?.first
            ?: option.defaultCity
        uiState = uiState.copy(
            country = option.api,
            countryLabel = option.label,
            city = city,
            cityLabel = LocalPrayerCalculator.cityLabel(option.api, city),
            prayerTimes = emptyList(),
            nextPrayerName = "بانتظار تحديث المواقيت",
            nextPrayerTime = "--:--",
            countdown = "--:--:--",
            status = "اختر المدينة ثم احفظ لتحديث جدول الصلاة."
        )
    }

    private fun selectCity(city: String) {
        if (!LocalPrayerCalculator.isSupportedCity(uiState.country, city)) {
            setStatus("هذه المدينة غير مدرجة في قاعدة الحساب المحلي.")
            return
        }
        uiState = uiState.copy(
            city = city,
            cityLabel = LocalPrayerCalculator.cityLabel(uiState.country, city),
            prayerTimes = emptyList(),
            nextPrayerName = "بانتظار تحديث المواقيت",
            nextPrayerTime = "--:--",
            countdown = "--:--:--",
            status = "تم اختيار " + LocalPrayerCalculator.cityLabel(uiState.country, city) + ". احفظ لتحديث المواقيت."
        )
    }

    private fun currentCountry(): NativePrayerCountryOption = countryOption(uiState.country)

    private fun saveSettings(): PrayerConfig? {
        val country = currentCountry()
        val city = uiState.city.trim()
        if (!LocalPrayerCalculator.isSupportedCity(country.api, city)) {
            setStatus("اختر مدينة من القائمة المدعومة قبل حفظ المواقيت.")
            return null
        }
        return runCatching {
            PrayerSettings.updateNative(
                context = this,
                enabled = uiState.adhanEnabled,
                city = city,
                country = country.api,
                method = country.method,
                timeZone = country.timeZone,
                voiceKey = "calm",
                volume = uiState.volume.coerceIn(0f, 1f),
                school = "0"
            ).also { config ->
                if (config.enabled) PrayerRefreshWorker.ensurePeriodic(this)
                else {
                    PrayerAlarmScheduler.cancel(this)
                    stopService(Intent(this, AdhanPlaybackService::class.java))
                }
            }
        }.getOrElse { error ->
            setStatus("تعذّر حفظ إعدادات الصلاة المشفّرة: " + (error.localizedMessage ?: "خطأ غير معروف"))
            null
        }
    }

    private fun setAdhanEnabled(enabled: Boolean) {
        uiState = uiState.copy(adhanEnabled = enabled)
        val config = saveSettings() ?: run {
            uiState = uiState.copy(adhanEnabled = false)
            return
        }
        if (enabled) {
            setStatus("حُفظ الإعداد. يجري تحديث المواقيت وتجهيز أذان الخلفية.")
            refreshCalendar()
            if (!hasExactAlarmAccess()) requestExactAlarmAccess()
        } else {
            PrayerAlarmScheduler.cancel(this)
            stopService(Intent(this, AdhanPlaybackService::class.java))
            setStatus("تم إيقاف الأذان التلقائي. تظل مواقيت الصلاة ظاهرة.")
        }
    }

    private fun saveAndRefresh() {
        val config = saveSettings() ?: return
        setStatus("حُفظت الإعدادات. يجري تحديث مواقيت المدينة محلياً...")
        refreshCalendar()
        if (config.enabled && !hasExactAlarmAccess()) requestExactAlarmAccess()
    }

    private fun testAdhanAudio() {
        if (saveSettings() == null) return
        if (!VoiceCatalog.supports("calm")) {
            setStatus("ملف الأذان المحلي غير متاح حالياً.")
            return
        }
        val testIntent = Intent(this, AdhanPlaybackService::class.java)
            .setAction(AdhanPlaybackService.ACTION_PLAY)
            .putExtra(AdhanPlaybackService.EXTRA_PRAYER_NAME, "اختبار الصوت")
            .putExtra(AdhanPlaybackService.EXTRA_TEST_MODE, true)
        try {
            ContextCompat.startForegroundService(this, testIntent)
            setStatus("بدأ تشغيل تسجيل الأذان المحلي. استمع الآن للتحقق من الصوت.")
        } catch (error: Exception) {
            setStatus("تعذّر بدء اختبار الأذان: " + (error.localizedMessage ?: "خطأ في خدمة التشغيل"))
        }
    }

    private fun refreshCalendar() {
        if (refreshing) {
            setStatus("يجري تحديث المواقيت بالفعل...")
            return
        }
        if (!LocalPrayerCalculator.isSupportedCity(uiState.country, uiState.city)) {
            setStatus("اختر مدينة مدعومة حتى يمكن حساب مواقيتها بدقة.")
            return
        }
        refreshing = true
        uiState = uiState.copy(refreshing = true, status = "جارٍ حساب مواقيت الشهر الحالي والقادم محلياً...")
        Thread({
            val result = runCatching { PrayerCalendarRepository.refreshAndSchedule(this) }
            runOnUiThread {
                refreshing = false
                if (isFinishing || isDestroyed) return@runOnUiThread
                uiState = uiState.copy(refreshing = false)
                if (result.getOrNull() == true) {
                    setStatus("تم تحديث مواقيت " + uiState.cityLabel + " وحفظ الجدول الجديد على الجهاز.")
                    renderSchedule()
                    if (uiState.adhanEnabled && hasExactAlarmAccess()) {
                        PrayerAlarmScheduler.scheduleNext(this)
                    }
                } else {
                    setStatus("تعذّر الحساب المحلي لهذه المدينة. اختر مدينة أخرى من القائمة ثم أعد المحاولة.")
                }
            }
        }, "Anwar-Native-Prayer-Refresh").start()
    }

    private fun renderSchedule() {
        val config = PrayerSettings.read(this)
        val raw = PrayerSettings.eventJson(this)
        val events = if (PrayerSettings.hasCurrentSchedule(this, config)) {
            runCatching { JSONArray(raw ?: "[]") }.getOrNull() ?: JSONArray()
        } else {
            JSONArray()
        }
        val zone = runCatching { ZoneId.of(config.timeZone) }.getOrElse { ZoneId.of("UTC") }
        val zoneObject = TimeZone.getTimeZone(zone)
        val zoneFormat = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = zoneObject }
        val clockFormat = SimpleDateFormat("HH:mm", Locale.US).apply { timeZone = zoneObject }
        val today = zoneFormat.format(Date())
        val todayLabel = SimpleDateFormat("EEEE، d MMMM yyyy", Locale("ar", "MA"))
            .apply { timeZone = zoneObject }
            .format(Date())

        val todayEvents = ArrayList<JSONObject>()
        val futureEvents = ArrayList<JSONObject>()
        val now = System.currentTimeMillis()
        for (index in 0 until events.length()) {
            val item = events.optJSONObject(index) ?: continue
            val timestamp = item.optLong("timestamp", -1L)
            if (timestamp <= 0L) continue
            if (item.optString("date") == today) todayEvents.add(item)
            if (timestamp > now) futureEvents.add(item)
        }
        todayEvents.sortBy { it.optLong("timestamp") }
        futureEvents.sortBy { it.optLong("timestamp") }
        val next = futureEvents.firstOrNull()
        nextPrayerTimestamp = next?.optLong("timestamp")
        val nextKey = next?.optString("prayerKey")
        val nextDate = next?.optString("date")
        val rows = todayEvents.map { event ->
            NativePrayerTimeRow(
                key = event.optString("prayerKey"),
                name = event.optString("prayerName", "الصلاة"),
                time = clockFormat.format(Date(event.optLong("timestamp"))),
                isNext = event.optString("prayerKey") == nextKey && event.optString("date") == today && nextDate == today
            )
        }
        uiState = uiState.copy(
            todayLabel = todayLabel,
            prayerTimes = rows,
            nextPrayerName = next?.optString("prayerName", "الصلاة") ?: "بانتظار المواقيت",
            nextPrayerTime = next?.let { clockFormat.format(Date(it.optLong("timestamp"))) } ?: "--:--"
        )
        updateCountdown()
    }

    private fun updateCountdown() {
        val timestamp = nextPrayerTimestamp ?: return
        val remaining = timestamp - System.currentTimeMillis()
        if (remaining <= 0L) {
            nextPrayerTimestamp = null
            uiState = uiState.copy(nextPrayerName = "حان وقت الصلاة", countdown = "00:00:00")
            refreshCalendar()
            return
        }
        val totalSeconds = remaining / 1_000L
        val hours = totalSeconds / 3_600L
        val minutes = (totalSeconds % 3_600L) / 60L
        val seconds = totalSeconds % 60L
        uiState = uiState.copy(
            countdown = String.format(Locale.US, "%02d:%02d:%02d", hours, minutes, seconds)
        )
    }

    private fun hasCurrentDaySchedule(): Boolean {
        val config = PrayerSettings.read(this)
        if (!PrayerSettings.hasCurrentSchedule(this, config)) return false
        val raw = PrayerSettings.eventJson(this) ?: return false
        val events = runCatching { JSONArray(raw) }.getOrNull() ?: return false
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US)
            .apply { timeZone = TimeZone.getTimeZone(config.timeZone) }
            .format(Date())
        var count = 0
        for (index in 0 until events.length()) {
            val item = events.optJSONObject(index) ?: continue
            if (item.optString("date") == today && item.optLong("timestamp", 0L) > 0L) count++
        }
        return count >= 5
    }

    private fun hasExactAlarmAccess(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val alarmManager = getSystemService(ALARM_SERVICE) as AlarmManager
        return alarmManager.canScheduleExactAlarms()
    }

    private fun requestRequiredAccess() {
        if (hasExactAlarmAccess()) {
            setStatus("إذن المنبّهات الدقيقة مفعّل. يجري تجهيز الأذان المحلي.")
            PrayerAlarmScheduler.scheduleNext(this)
            PrayerRefreshWorker.ensurePeriodic(this)
            return
        }
        requestExactAlarmAccess()
    }

    private fun requestExactAlarmAccess() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || hasExactAlarmAccess()) {
            PrayerAlarmScheduler.scheduleNext(this)
            PrayerRefreshWorker.ensurePeriodic(this)
            PrayerRefreshWorker.enqueueNow(this)
            setStatus("أذان الخلفية جاهز. يجري تحديث جدول الصلاة المحلي.")
            return
        }

        val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
            .setData(Uri.parse("package:$packageName"))
        waitingForExactAlarmSettings = true
        setStatus("يفتح Android صفحة إذن المنبّهات الدقيقة. فعّل الإذن مرة واحدة ثم عُد إلى المفكرة.")
        try {
            startActivity(intent)
        } catch (_: Exception) {
            waitingForExactAlarmSettings = false
            setStatus("تعذّر فتح صفحة الإذن تلقائياً. افتح إعدادات التطبيق ثم فعّل «المنبهات والتذكيرات».")
            runCatching {
                startActivity(
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                        .setData(Uri.parse("package:$packageName"))
                )
            }
        }
    }

    private fun setStatus(message: String) {
        uiState = uiState.copy(status = message)
    }
}
