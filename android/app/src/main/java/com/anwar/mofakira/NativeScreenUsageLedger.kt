package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.os.SystemClock
import org.json.JSONObject

/**
 * Privacy-preserving screen counters encrypted by AnwarEncryptedStore.
 *
 * Only native Activity class names, visit counts and foreground durations are
 * stored. No note text, filenames, passwords, clipboard values, audio or URLs
 * enter this ledger. The old metadata-only preferences are migrated only after
 * an authenticated AES-GCM write and exact read-back verification.
 */
internal object NativeScreenUsageLedger {
    internal const val NAMESPACE = "native-screen-usage-ledger-v1"
    private const val FORMAT = "anwar-native-screen-usage"
    private const val VERSION = 1
    private const val LEGACY_PREFS = "native_screen_usage_local"
    private const val LEGACY_PREFIX = "screen."
    private const val MAX_SCREEN_IDS = 32
    private const val MAX_VISITS = 1_000_000L
    private const val MAX_DURATION_MS = 7L * 24L * 60L * 60L * 1000L

    internal data class Snapshot(
        val signals: List<SelfEvolutionEngine.ScreenUsageSignal>,
        val encryptedStorageAvailable: Boolean
    )

    private data class PendingUsage(
        var visits: Long = 0L,
        var foregroundMillis: Long = 0L
    )

    private var appContext: Context? = null
    private var activeScreenId: String? = null
    private var activeStartedAt: Long = 0L
    private val pending = linkedMapOf<String, PendingUsage>()

    @Synchronized
    fun onActivityResumed(activity: Activity) {
        val simpleName = activity.javaClass.simpleName
        if (!activity.javaClass.name.startsWith("com.anwar.mofakira.")) return
        if (simpleName.endsWith("GateActivity") ||
            simpleName == "NativeRadioQuickLaunchActivity" ||
            simpleName == "NativeSelfEvolutionActivity"
        ) return

        val context = activity.applicationContext
        flushActiveIntoPending()
        persistPending(context)
        appContext = context
        activeScreenId = simpleName
        activeStartedAt = SystemClock.elapsedRealtime()
        pending.getOrPut(simpleName) { PendingUsage() }.visits =
            (pending[simpleName]?.visits ?: 0L).plus(1L).coerceAtMost(MAX_VISITS)
    }

    @Synchronized
    fun onActivityPaused(activity: Activity) {
        if (activeScreenId == activity.javaClass.simpleName) {
            flushActiveIntoPending()
            appContext?.let(::persistPending)
        }
    }

    @Synchronized
    fun snapshot(context: Context): List<SelfEvolutionEngine.ScreenUsageSignal> =
        snapshotDetailed(context).signals

    @Synchronized
    fun snapshotDetailed(context: Context): Snapshot {
        val app = context.applicationContext
        return try {
            flushActiveIntoPending()
            persistPending(app)
            val document = readDocument(app)
            val screens = document.getJSONObject("screens")
            val signals = screens.keys().asSequence().mapNotNull { id ->
                val item = screens.optJSONObject(id) ?: return@mapNotNull null
                val visits = item.optLong("visits", 0L).coerceIn(0L, MAX_VISITS)
                val duration = item.optLong("foreground_ms", 0L).coerceIn(0L, MAX_DURATION_MS * MAX_VISITS)
                if (visits <= 0L) return@mapNotNull null
                SelfEvolutionEngine.ScreenUsageSignal(
                    screenId = displayName(id),
                    visits = visits.coerceAtMost(Int.MAX_VALUE.toLong()).toInt(),
                    foregroundMillis = duration,
                    activityName = id
                )
            }.sortedWith(compareByDescending<SelfEvolutionEngine.ScreenUsageSignal> { it.visits }
                .thenByDescending { it.foregroundMillis })
                .take(12)
                .toList()
            Snapshot(signals = signals, encryptedStorageAvailable = true)
        } catch (_: Exception) {
            NativeShadowLedger.record(app, NativeShadowSignal.EVOLUTION_USAGE_STORAGE_REJECTED)
            Snapshot(signals = emptyList(), encryptedStorageAvailable = false)
        }
    }

    private fun flushActiveIntoPending() {
        val id = activeScreenId ?: return
        val elapsed = (SystemClock.elapsedRealtime() - activeStartedAt).coerceAtLeast(0L)
        val state = pending.getOrPut(id) { PendingUsage() }
        state.foregroundMillis = (state.foregroundMillis + elapsed).coerceAtMost(MAX_DURATION_MS)
        activeScreenId = null
        activeStartedAt = 0L
    }

    private fun persistPending(context: Context): Boolean {
        if (pending.isEmpty()) return true
        return try {
            val document = readDocument(context)
            val screens = document.getJSONObject("screens")
            pending.forEach { (id, delta) ->
                if (id.length !in 1..96 || !id.matches(Regex("[A-Za-z0-9_]+"))) {
                    throw IllegalArgumentException("Invalid native screen identifier.")
                }
                if (!screens.has(id) && screens.length() >= MAX_SCREEN_IDS) {
                    throw IllegalStateException("Screen usage ledger reached its bounded capacity.")
                }
                val current = screens.optJSONObject(id) ?: JSONObject()
                val visits = (current.optLong("visits", 0L) + delta.visits).coerceAtMost(MAX_VISITS)
                val duration = (current.optLong("foreground_ms", 0L) + delta.foregroundMillis)
                    .coerceAtMost(MAX_DURATION_MS * MAX_VISITS)
                screens.put(
                    id,
                    JSONObject()
                        .put("visits", visits)
                        .put("foreground_ms", duration)
                )
            }
            val serialized = document.toString()
            AnwarEncryptedStore.write(context, NAMESPACE, serialized)
            if (AnwarEncryptedStore.read(context, NAMESPACE) != serialized) {
                throw IllegalStateException("Encrypted usage ledger did not verify after write.")
            }
            pending.clear()
            true
        } catch (_: Exception) {
            NativeShadowLedger.record(context, NativeShadowSignal.EVOLUTION_USAGE_STORAGE_REJECTED)
            false
        }
    }

    private fun readDocument(context: Context): JSONObject {
        val legacy = context.getSharedPreferences(LEGACY_PREFS, Context.MODE_PRIVATE)
        val encrypted = AnwarEncryptedStore.read(context, NAMESPACE)
        if (encrypted != null) {
            val document = validateDocument(encrypted)
            if (legacy.all.isNotEmpty()) {
                val old = legacyDocument(legacy.all)
                if (old.getJSONObject("screens").toString() == document.getJSONObject("screens").toString()) {
                    if (!legacy.edit().clear().commit() || legacy.all.isNotEmpty()) {
                        throw IllegalStateException("Legacy usage metadata remains after verified encrypted migration.")
                    }
                } else {
                    // Do not delete a different legacy snapshot. Preserve both
                    // copies for diagnosis rather than choosing one silently.
                    NativeShadowLedger.record(context, NativeShadowSignal.EVOLUTION_USAGE_STORAGE_REJECTED)
                }
            }
            return document
        }

        val migrated = legacyDocument(legacy.all)
        val serialized = migrated.toString()
        AnwarEncryptedStore.write(context, NAMESPACE, serialized)
        if (AnwarEncryptedStore.read(context, NAMESPACE) != serialized) {
            throw IllegalStateException("Initial screen usage encryption did not verify.")
        }
        if (legacy.all.isNotEmpty() &&
            (!legacy.edit().clear().commit() || legacy.all.isNotEmpty())
        ) {
            throw IllegalStateException("Encrypted screen usage was verified but legacy metadata remains.")
        }
        return migrated
    }

    private fun validateDocument(serialized: String): JSONObject {
        val json = JSONObject(serialized)
        require(json.optString("format") == FORMAT && json.optInt("version", -1) == VERSION) {
            "Unsupported native screen usage format."
        }
        require(json.optJSONObject("screens") != null) {
            "Native screen usage map is missing."
        }
        require(json.getJSONObject("screens").length() <= MAX_SCREEN_IDS) {
            "Native screen usage map exceeds its limit."
        }
        return json
    }

    private fun legacyDocument(values: Map<String, *>): JSONObject {
        val screens = JSONObject()
        val ids = values.keys
            .filter { it.startsWith(LEGACY_PREFIX) && it.endsWith(".visits") }
            .map { it.removePrefix(LEGACY_PREFIX).removeSuffix(".visits") }
            .filter { it.matches(Regex("[A-Za-z0-9_]+")) }
            .distinct()
            .take(MAX_SCREEN_IDS)
        ids.forEach { id ->
            val visits = (values[legacyKey(id, "visits")] as? Number)?.toLong()
                ?.coerceIn(0L, MAX_VISITS) ?: 0L
            val duration = (values[legacyKey(id, "foreground_ms")] as? Number)?.toLong()
                ?.coerceIn(0L, MAX_DURATION_MS * MAX_VISITS) ?: 0L
            if (visits > 0L) {
                screens.put(
                    id,
                    JSONObject()
                        .put("visits", visits)
                        .put("foreground_ms", duration)
                )
            }
        }
        return JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("screens", screens)
    }

    private fun legacyKey(id: String, field: String) = LEGACY_PREFIX + id + "." + field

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
