package com.anouar.r8witness

import android.content.Context
import org.json.JSONObject

data class WitnessPipelineResult(
    val reduction: ReductionResult,
    val gate: GateResult
)

/**
 * Runs the Reducer over one explicitly named scenario from the actual app-private
 * runtime log. The review gate is fail-closed and never writes R8 configuration.
 */
object WitnessPipeline {
    fun inspect(
        context: Context,
        scenario: String,
        catalog: CoverageCatalog = CoverageCatalog(),
        reviewedRules: List<String> = emptyList(),
        reviews: List<RuleReview> = emptyList()
    ): WitnessPipelineResult {
        require(scenario.isNotBlank()) { "scenario must not be blank" }
        val scenarioLines = RuntimeWitness.readLines(context).filter { line ->
            JSONObject(line).optString("scenario") == scenario
        }
        require(scenarioLines.isNotEmpty()) {
            "No runtime witness records found for scenario '$scenario'"
        }

        val reduction = WitnessReducer.reduce(
            scenarioLines.joinToString("\n"),
            catalog
        )
        val candidateRules = (reduction.proposedRules + reviewedRules).distinct()
        val gate = ReviewGate.evaluate(reduction, candidateRules, reviews)
        return WitnessPipelineResult(reduction, gate)
    }
}
