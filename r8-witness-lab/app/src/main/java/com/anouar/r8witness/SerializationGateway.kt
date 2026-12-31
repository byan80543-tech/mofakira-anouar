package com.anouar.r8witness

import android.content.Context
import org.json.JSONObject

data class WitnessPayload(val value: String)

object SerializationGateway {
    const val TARGET = "org.json.JSONObject"
    const val DESCRIPTOR = "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;"

    fun encode(context: Context, payload: WitnessPayload, scenario: String): String {
        RuntimeWitness.record(
            context = context,
            mechanism = "serialization",
            target = TARGET,
            descriptor = DESCRIPTOR,
            scenario = scenario,
            member = "put"
        )
        return JSONObject().put("value", payload.value).toString()
    }
}
