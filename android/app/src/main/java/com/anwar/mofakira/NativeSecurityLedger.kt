package com.anwar.mofakira

import android.content.Context
import com.anwar.anwarx.AnwarShadowLedger

/** App-side policy around the isolated metadata-only HMAC journal. */
internal object NativeSecurityLedger {
    private const val NAMESPACE = "golden"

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

    fun recordIncident(
        context: Context,
        event: AnwarShadowLedger.Event,
        component: AnwarShadowLedger.Component,
        outcome: AnwarShadowLedger.Outcome
    ) {
        runCatching { record(context, event, component, outcome) }
    }
}
