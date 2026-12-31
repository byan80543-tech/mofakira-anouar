package com.anwar.mofakira.r8witness

data class RuleReview(
    val rule: String,
    val approved: Boolean,
    val reviewer: String,
    val justification: String = ""
)

data class GateResult(
    val passed: Boolean,
    val blockers: List<String>
)

/**
 * Fail-closed human review gate. It evaluates a proposed final rule set but never
 * writes rules or changes the reducer's witness classification.
 */
object ReviewGate {
    private val allowedDirectives = setOf(
        "-keep",
        "-keepclassmembers",
        "-keepclasseswithmembers",
        "-keepclasseswithmembernames",
        "-keepnames",
        "-keepclassmembernames"
    )

    fun evaluate(
        reduction: ReductionResult,
        candidateRules: List<String>,
        reviews: List<RuleReview>
    ): GateResult {
        val blockers = mutableListOf<String>()

        if (reduction.records.any { it.status == "UNCOVERED" }) {
            blockers += "${reduction.uncoveredCount} UNCOVERED request(s) remain; R8 promotion is blocked."
        }

        val reviewByRule = reviews.groupBy { it.rule.trim() }
        if (reviewByRule.any { it.value.size > 1 }) {
            blockers += "Duplicate review entries exist for one or more R8 rules."
        }

        candidateRules.map { it.trim() }.filter { it.isNotEmpty() }.distinct().forEach { rule ->
            val directive = rule.substringBefore(' ').substringBefore(',')
            if (directive !in allowedDirectives) {
                blockers += "Unsupported preservation directive: $rule"
                return@forEach
            }

            val review = reviewByRule[rule]?.singleOrNull()
            if (review == null || !review.approved || review.reviewer.isBlank()) {
                blockers += "Rule lacks an explicit approval and reviewer: $rule"
                return@forEach
            }

            val narrowClassMembers = directive == "-keepclassmembers" &&
                isExactSingleMemberRule(rule)

            if (!narrowClassMembers && review.justification.trim().length < 30) {
                blockers += "Broad preservation rule lacks a specific written justification: $rule"
            }
        }

        return GateResult(passed = blockers.isEmpty(), blockers = blockers)
    }

    private fun isExactSingleMemberRule(rule: String): Boolean {
        if (rule.contains('*') || rule.contains('?') || rule.contains("...")) return false
        return Regex(
            """^-keepclassmembers(?:,[A-Za-z,]+)?\s+class\s+[A-Za-z_$][A-Za-z0-9_$.]*\s*\{\s*[A-Za-z_$][A-Za-z0-9_$.\[\]]*\s+[A-Za-z_$][A-Za-z0-9_$]*\([A-Za-z0-9_$.\[\],\s]*\);\s*}$"""
        ).matches(rule)
    }
}
