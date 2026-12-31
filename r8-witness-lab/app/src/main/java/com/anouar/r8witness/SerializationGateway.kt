package com.anouar.r8witness

import android.content.Context
import org.json.JSONObject

data class WitnessPayload(val value: String)

object SerializationGateway {
    const val TARGET = "com.anouar.r8witness.WitnessPayload"
    const val DESCRIPTOR = "Lcom/anouar/r8witness/WitnessPayload;"

    fun encode(context: Context, payload: WitnessPayload, scenario: String): String {
        RuntimeWitness.record(
            context = context,
            mechanism = "serialization",
            target = TARGET,
            descriptor = DESCRIPTOR,
            scenario = scenario
        )
        return JSONObject().put("value", payload.value).toString()
    }
}
