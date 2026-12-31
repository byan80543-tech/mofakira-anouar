package com.anouar.r8witness

import android.content.Context

object JniGateway {
    const val TARGET = "com.anouar.r8witness.NativeBridge"
    const val DESCRIPTOR = "(Ljava/lang/String;)Ljava/lang/String;"

    fun echo(context: Context, value: String, scenario: String): String {
        RuntimeWitness.record(
            context = context,
            mechanism = "jni",
            target = TARGET,
            descriptor = DESCRIPTOR,
            scenario = scenario,
            member = "echo"
        )
        return NativeBridge().echo(value)
    }
}
