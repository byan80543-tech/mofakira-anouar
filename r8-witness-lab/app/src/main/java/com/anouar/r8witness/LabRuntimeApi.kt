package com.anouar.r8witness

import android.content.Context
import androidx.annotation.Keep
import org.json.JSONArray
import org.json.JSONObject

/**
 * The single stable ABI called by the separately minified AndroidTest APK.
 * Internal runtime, Reducer, and Gate classes remain free for normal R8 shrinking.
 */
@Keep
object LabRuntimeApi {
    @JvmStatic
    fun execute(context: Context, scenario: String): String {
        require(scenario.isNotBlank()) { "scenario must not be blank" }

        val reflectionOutcome = ReflectionGateway.attempt(context, scenario)
        val serializationOutput = SerializationGateway.encode(
            context,
            WitnessPayload("instrumentation-sample"),
            scenario
        )
        val jniOutput = JniGateway.echo(context, "jni-ok", scenario)

        val lines = RuntimeWitness.readLines(context).filter { line ->
            JSONObject(line).optString("scenario") == scenario
        }
        require(lines.size == 3) {
            "Expected exactly three runtime observations for '$scenario', found ${lines.size}"
        }

        val firstPass = WitnessPipeline.inspect(
            context = context,
            scenario = scenario
        )
        val proposal = firstPass.reduction.proposedRules.singleOrNull()
            ?: error("Expected one narrow reflected-entrypoint proposal")

        val recordsJson = JSONArray()
        lines.forEach { recordsJson.put(JSONObject(it)) }
        val classificationsJson = JSONArray()
        firstPass.reduction.records.forEach { record ->
            classificationsJson.put(
                JSONObject()
                    .put("id", record.id)
                    .put("mechanism", record.mechanism)
                    .put("status", record.status)
                    .put("reason", record.reason.orEmpty())
            )
        }

        return JSONObject()
            .put("reflectionOutcome", reflectionOutcome)
            .put("serializationOutput", serializationOutput)
            .put("jniOutput", jniOutput)
            .put("records", recordsJson)
            .put("classifications", classificationsJson)
            .put("uncoveredCount", firstPass.reduction.uncoveredCount)
            .put("proposal", proposal)
            .put("blockedWithoutReview", !firstPass.gate.passed)
            .put("gateBlockers", JSONArray(firstPass.gate.blockers))
            .toString()
    }
}
