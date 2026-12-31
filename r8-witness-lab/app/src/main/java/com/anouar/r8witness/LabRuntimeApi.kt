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

        val serializationKey = SymbolKey(
            "org.json.JSONObject",
            "put",
            "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;"
        )
        val jniKey = SymbolKey(
            "com.anouar.r8witness.NativeBridge",
            "echo",
            "(Ljava/lang/String;)Ljava/lang/String;"
        )
        val directEvidence = setOf(serializationKey, jniKey)

        val firstPass = WitnessPipeline.inspect(
            context = context,
            scenario = scenario,
            catalog = CoverageCatalog(directBytecodeReferences = directEvidence)
        )
        val reflectionRecord = firstPass.reduction.records.single { it.mechanism == "reflection" }
        val proposal = firstPass.reduction.proposedRules.singleOrNull()
            ?: error("Expected one narrow reflected-entrypoint proposal")

        val approvedReview = RuleReview(
            rule = proposal,
            approved = true,
            reviewer = "runtime-witness-test-reviewer",
            justification = "The class name is loaded from a resource string and R8 removed it; this exact rule retains only the reflected class and echo signature without renaming the externally addressed class."
        )
        val approvedPass = WitnessPipeline.inspect(
            context = context,
            scenario = scenario,
            catalog = CoverageCatalog(
                approvedRules = setOf(SymbolKey.from(reflectionRecord)),
                directBytecodeReferences = directEvidence
            ),
            reviewedRules = listOf(proposal),
            reviews = listOf(approvedReview)
        )

        val recordsJson = JSONArray()
        lines.forEach { recordsJson.put(JSONObject(it)) }

        return JSONObject()
            .put("reflectionOutcome", reflectionOutcome)
            .put("serializationOutput", serializationOutput)
            .put("jniOutput", jniOutput)
            .put("records", recordsJson)
            .put("uncoveredCount", firstPass.reduction.uncoveredCount)
            .put("proposal", proposal)
            .put("blockedWithoutReview", !firstPass.gate.passed)
            .put("passedWithReview", approvedPass.gate.passed)
            .toString()
    }
}
