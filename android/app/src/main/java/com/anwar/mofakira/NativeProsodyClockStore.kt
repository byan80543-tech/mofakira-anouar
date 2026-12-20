package com.anwar.mofakira

import android.content.Context
import org.json.JSONObject

internal data class NativeProsodyClockState(
    val meterKey: String,
    val stepOffset: Int,
    val motionStep: Int,
    val completedCycles: Int,
    val stepPauseMs: Int,
    val autoJumpMeters: Boolean,
    val legacySnapshot: JSONObject? = null
)

/** Encrypted, validated persistence for the native prosody instrument. */
internal object NativeProsodyClockStore {
    private const val NAMESPACE = "native-prosody-clock-v1"
    private const val LEGACY_PREFERENCES = "anwar_prosody_clock_preferences_v3"
    private const val LEGACY_SNAPSHOT = "_legacy_preferences_snapshot"
    private const val FORMAT = "anwar-native-prosody-clock"
    private const val VERSION = 1
    private const val MAX_CYCLES = 10_000_000
    private const val MAX_MOTION_STEP = 100_000_000
    private val VALID_PAUSES = setOf(1000, 1500, 2000, 3000)

    @Synchronized
    fun read(
        context: Context,
        catalog: NativeProsodyClockCatalog,
        namespace: String = NAMESPACE,
        legacyPreferences: String = LEGACY_PREFERENCES
    ): NativeProsodyClockState? {
        var raw = AnwarEncryptedStore.read(context, namespace)
        if (raw == null) {
            raw = AnwarEncryptedStore.readPreferencesJson(
                context,
                namespace,
                legacyPreferences
            ) ?: return null
        }

        val parsed = JSONObject(raw)
        val state = parseState(parsed, catalog)
        archiveRemainingLegacyPreferences(context, parsed, namespace, legacyPreferences)
        return state
    }

    @Synchronized
    fun write(
        context: Context,
        catalog: NativeProsodyClockCatalog,
        state: NativeProsodyClockState,
        namespace: String = NAMESPACE
    ) {
        val previous = AnwarEncryptedStore.read(context, namespace)
        val legacySnapshot = if (previous == null) {
            null
        } else {
            val prior = JSONObject(previous)
            // Never overwrite malformed or out-of-range saved clock state.
            parseState(prior, catalog)
            prior.optJSONObject(LEGACY_SNAPSHOT)
        }

        val encoded = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("meterKey", state.meterKey)
            .put("stepOffset", state.stepOffset)
            .put("motionStep", state.motionStep)
            .put("completedCycles", state.completedCycles)
            .put("stepPauseMs", state.stepPauseMs)
            .put("autoJumpMeters", state.autoJumpMeters)

        if (legacySnapshot != null) encoded.put(LEGACY_SNAPSHOT, legacySnapshot)
        parseState(encoded, catalog)

        val plaintext = encoded.toString()
        AnwarEncryptedStore.write(context, namespace, plaintext)
        val verified = requireNotNull(AnwarEncryptedStore.read(context, namespace)) {
            "لم نعثر على حالة ساعة العروض بعد الحفظ."
        }
        check(verified == plaintext) {
            "لم تتطابق مراجعة حالة ساعة العروض المشفرة."
        }
        parseState(JSONObject(verified), catalog)
    }

    private fun parseState(
        json: JSONObject,
        catalog: NativeProsodyClockCatalog
    ): NativeProsodyClockState {
        if (json.has("format")) {
            require(json.optString("format") == FORMAT &&
                json.optInt("version", -1) == VERSION
            ) { "صيغة حالة ساعة العروض المشفرة غير مدعومة." }
        }

        val firstMeter = catalog.meters.first()
        val meterKey = json.optString("meterKey", firstMeter.key)
        val range = catalog.ranges[meterKey]
            ?: throw IllegalArgumentException("البحر المحفوظ في ساعة العروض غير معروف.")
        val stepOffset = json.optInt("stepOffset", 0)
        val motionStep = json.optInt("motionStep", stepOffset)
        val completedCycles = json.optInt("completedCycles", 0)
        val stepPauseMs = json.optInt("stepPauseMs", catalog.intervalMs.toInt())
        val autoJumpMeters = json.optBoolean("autoJumpMeters", true)

        require(stepOffset in 0..(range.end - range.start)) {
            "موضع ساعة العروض المحفوظ خارج النطاق الآمن."
        }
        require(motionStep in -MAX_MOTION_STEP..MAX_MOTION_STEP) {
            "حركة ساعة العروض المحفوظة خارج النطاق الآمن."
        }
        require(completedCycles in 0..MAX_CYCLES) {
            "عدد دورات ساعة العروض المحفوظ خارج النطاق الآمن."
        }
        require(stepPauseMs in VALID_PAUSES) {
            "سرعة ساعة العروض المحفوظة غير مدعومة."
        }

        return NativeProsodyClockState(
            meterKey = meterKey,
            stepOffset = stepOffset,
            motionStep = motionStep,
            completedCycles = completedCycles,
            stepPauseMs = stepPauseMs,
            autoJumpMeters = autoJumpMeters,
            legacySnapshot = json.optJSONObject(LEGACY_SNAPSHOT)
        )
    }

    private fun archiveRemainingLegacyPreferences(
        context: Context,
        current: JSONObject,
        namespace: String,
        legacyPreferences: String
    ) {
        val legacy = context.getSharedPreferences(legacyPreferences, Context.MODE_PRIVATE)
        if (legacy.all.isEmpty()) return

        val legacyJson = preferencesToJson(legacy.all)
        val existing = current.optJSONObject(LEGACY_SNAPSHOT)
        if (existing != null) {
            require(existing.toString() == legacyJson.toString()) {
                "توجد إعدادات قديمة مختلفة؛ احتفظنا بها ولم نحذفها."
            }
            check(legacy.edit().clear().commit() && legacy.all.isEmpty()) {
                "تعذّر تنظيف النسخة النصية القديمة من ساعة العروض."
            }
            return
        }

        current.put(LEGACY_SNAPSHOT, legacyJson)
        val plaintext = current.toString()
        AnwarEncryptedStore.write(context, namespace, plaintext)
        check(AnwarEncryptedStore.read(context, namespace) == plaintext) {
            "لم نتحقق من أرشفة إعدادات ساعة العروض القديمة."
        }
        check(legacy.edit().clear().commit() && legacy.all.isEmpty()) {
            "تعذّر تنظيف النسخة النصية القديمة من ساعة العروض."
        }
    }

    private fun preferencesToJson(values: Map<String, *>): JSONObject {
        val json = JSONObject()
        values.forEach { (key, value) ->
            when (value) {
                is String, is Boolean, is Int, is Long, is Float, is Double -> json.put(key, value)
                is Set<*> -> {
                    require(value.all { it is String }) {
                        "نوع إعداد قديم غير مدعوم؛ احتفظنا بالمصدر كما هو."
                    }
                    json.put(key, org.json.JSONArray(value.filterIsInstance<String>()))
                }
                else -> throw IllegalStateException(
                    "نوع إعداد قديم غير مدعوم؛ احتفظنا بالمصدر كما هو."
                )
            }
        }
        return json
    }
}
