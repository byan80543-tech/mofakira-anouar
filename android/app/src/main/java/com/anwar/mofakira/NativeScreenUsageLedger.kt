package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.os.SystemClock

/**
 * Privacy-preserving, on-device screen-usage counters for the evolution lab.
 *
 * It records only this app's Activity screen name, visit count and foreground
 * duration. It never reads text fields, documents, keys, audio or web content,
 * and it does not send data over the network.
 */
internal object NativeScreenUsageLedger {
    private const val PREFS = "native_screen_usage_local"
    private const val PREFIX = "screen."
    private var appContext: Context? = null
    private var activeScreenId: String? = null
    private var activeStartedAt: Long = 0L

    @Synchronized
    fun onActivityResumed(activity: Activity) {
        val simpleName = activity.javaClass.simpleName
        if (!activity.javaClass.name.startsWith("com.anwar.mofakira.")) return
        if (simpleName.endsWith("GateActivity") || simpleName == "NativeRadioQuickLaunchActivity" || simpleName == "NativeSelfEvolutionActivity") return

        flushActive()
        appContext = activity.applicationContext
        activeScreenId = simpleName
        activeStartedAt = SystemClock.elapsedRealtime()
    }

    @Synchronized
    fun onActivityPaused(activity: Activity) {
        if (activeScreenId == activity.javaClass.simpleName) flushActive()
    }

    @Synchronized
    fun snapshot(context: Context): List<SelfEvolutionEngine.ScreenUsageSignal> {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val ids = prefs.all.keys
            .filter { it.startsWith(PREFIX) && it.endsWith(".visits") }
            .map { it.removePrefix(PREFIX).removeSuffix(".visits") }
            .toMutableSet()

        activeScreenId?.let { ids.add(it) }
        return ids.mapNotNull { id ->
            val visits = prefs.getInt(key(id, "visits"), 0) +
                if (id == activeScreenId) 1 else 0
            val storedDuration = prefs.getLong(key(id, "foreground_ms"), 0L)
            val activeDuration = if (id == activeScreenId) {
                (SystemClock.elapsedRealtime() - activeStartedAt).coerceAtLeast(0L)
            } else 0L
            val duration = storedDuration + activeDuration
            if (visits <= 0) null else SelfEvolutionEngine.ScreenUsageSignal(
                screenId = displayName(id),
                visits = visits,
                foregroundMillis = duration
            )
        }.sortedWith(compareByDescending<SelfEvolutionEngine.ScreenUsageSignal> { it.visits }
            .thenByDescending { it.foregroundMillis })
            .take(8)
    }

    private fun flushActive() {
        val id = activeScreenId ?: return
        val context = appContext ?: return
        val elapsed = (SystemClock.elapsedRealtime() - activeStartedAt).coerceAtLeast(0L)
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.edit()
            .putInt(key(id, "visits"), prefs.getInt(key(id, "visits"), 0) + 1)
            .putLong(key(id, "foreground_ms"), prefs.getLong(key(id, "foreground_ms"), 0L) + elapsed)
            .putLong(key(id, "last_seen"), System.currentTimeMillis())
            .apply()
        activeScreenId = null
        activeStartedAt = 0L
    }

    private fun key(id: String, field: String) = PREFIX + id + "." + field

    private fun displayName(id: String): String = when (id) {
        "MainActivity" -> "الرئيسية"
        "NativeWritingActivity" -> "محرر الكتابة"
        "NativeNotebookActivity" -> "الخزنة والمفكرة"
        "NativeLibraryActivity" -> "مكتبة أنوار"
        "NativePdfLibraryActivity" -> "مكتبة PDF"
        "NativeAudioActivity" -> "الصوتيات والقرآن"
        "NativePrayerActivity" -> "مواقيت الصلاة"
        "NativeTasbihActivity" -> "السبحة"
        "NativeAdhkarActivity" -> "الأذكار"
        "NativeAnouarXActivity" -> "AnouarX"
        "NativeProsodyClockActivity" -> "ساعة العقارب العروضية"
        "NativeSelfEvolutionActivity" -> "محرك البناء الذاتي"
        else -> id.removePrefix("Native").removeSuffix("Activity")
    }
}
