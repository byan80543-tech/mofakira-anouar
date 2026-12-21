package com.anwar.mofakira

import android.content.Context
import android.os.SystemClock
import com.anwar.anwarx.AnwarShadowLedger

/** App-side policy around the isolated metadata-only HMAC journal. */
internal object NativeSecurityLedger {
    private const val NAMESPACE = "golden"
    private const val INCIDENT_COALESCE_MS = 60L * 60L * 1000L
    private const val SAVE_COALESCE_MS = 6L * 60L * 60L * 1000L
    private val lastCoalescedAt = mutableMapOf<String, Long>()

    @Synchronized
    fun assertHealthy(context: Context) {
        val verification = AnwarShadowLedger(context.applicationContext, NAMESPACE).verify()
        require(verification.isHealthy()) {
            "توقّف الحفظ والاستعادة لأن سجل سلامة الحماية يحتاج إلى تحقق. لم نغيّر أي بيانات."
        }
    }

    @Synchronized
    fun record(
        context: Context,
        event: AnwarShadowLedger.Event,
        component: AnwarShadowLedger.Component,
        outcome: AnwarShadowLedger.Outcome
    ) {
        val ledger = AnwarShadowLedger(context.applicationContext, NAMESPACE)
        val before = ledger.verify()
        require(before.isHealthy()) {
            "سجل سلامة الحماية غير سليم؛ لم نضف سجلًا جديدًا ولم نستبدل البيانات."
        }
        ledger.record(event, component, outcome)
    }

    @Synchronized
    fun recordCoalesced(
        context: Context,
        event: AnwarShadowLedger.Event,
        component: AnwarShadowLedger.Component,
        outcome: AnwarShadowLedger.Outcome,
        minimumIntervalMs: Long
    ) {
        require(minimumIntervalMs >= 0L)
        val key = "${event.name}:${component.name}:${outcome.name}"
        val now = SystemClock.elapsedRealtime()
        val previous = lastCoalescedAt[key]
        if (previous != null && now - previous < minimumIntervalMs) return
        // Throttle even when the bounded journal cannot append (for example,
        // at capacity); otherwise a busy autosave could repeatedly scan a full log.
        lastCoalescedAt[key] = now
        record(context, event, component, outcome)
    }

    fun recordVerifiedSave(
        context: Context,
        component: AnwarShadowLedger.Component
    ) {
        runCatching {
            recordCoalesced(
                context,
                AnwarShadowLedger.Event.WRITING_SAVE_VERIFIED,
                component,
                AnwarShadowLedger.Outcome.SAVED,
                SAVE_COALESCE_MS
            )
        }
    }

    fun recordIncident(
        context: Context,
        event: AnwarShadowLedger.Event,
        component: AnwarShadowLedger.Component,
        outcome: AnwarShadowLedger.Outcome
    ) {
        runCatching {
            recordCoalesced(
                context,
                event,
                component,
                outcome,
                INCIDENT_COALESCE_MS
            )
        }
    }
}
