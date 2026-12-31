package com.anwar.mofakira.r8witness

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ReviewGateTest {
    private val cleanReduction = ReductionResult(records = emptyList(), proposedRules = emptyList())

    @Test
    fun rejectsBroadKeepWithoutExplicitReviewAndJustification() {
        val rule = "-keep class com.example.NativeBridge { *; }"
        val result = ReviewGate.evaluate(cleanReduction, listOf(rule), emptyList())
        assertFalse(result.passed)
        assertTrue(result.blockers.any { it.contains("explicit approval") })
    }

    @Test
    fun acceptsBroadRuleOnlyWithNamedReviewerAndSpecificJustification() {
        val rule = "-keep,allowoptimization class com.example.NativeBridge { native <methods>; }"
        val review = RuleReview(
            rule = rule,
            approved = true,
            reviewer = "test-fixture-reviewer",
            justification = "Preserves the exact JNI bridge class and its native method names required by the exported native symbol."
        )
        val result = ReviewGate.evaluate(cleanReduction, listOf(rule), listOf(review))
        assertTrue(result.blockers.toString(), result.passed)
    }

    @Test
    fun exactKeepClassMembersRuleNeedsApprovalButNotBroadRuleJustification() {
        val rule = "-keepclassmembers class com.example.Target { java.lang.String echo(java.lang.String); }"
        val review = RuleReview(rule, approved = true, reviewer = "test-fixture-reviewer")
        assertTrue(ReviewGate.evaluate(cleanReduction, listOf(rule), listOf(review)).passed)
    }

    @Test
    fun uncoveredRuntimeEvidenceBlocksPromotionEvenWhenRulesWereReviewed() {
        val record = WitnessRecord(
            id = "u-001",
            mechanism = "reflection",
            target = "com.example.DynamicTarget",
            descriptor = "()V",
            scenario = "gate-test",
            status = "UNCOVERED",
            member = "run"
        )
        val reduction = ReductionResult(listOf(record), emptyList())
        val rule = "-keepclassmembers class com.example.DynamicTarget { void run(); }"
        val review = RuleReview(rule, approved = true, reviewer = "test-fixture-reviewer")
        val result = ReviewGate.evaluate(reduction, listOf(rule), listOf(review))
        assertFalse(result.passed)
        assertTrue(result.blockers.any { it.contains("UNCOVERED") })
    }

    @Test
    fun wildcardKeepClassMembersRuleIsTreatedAsBroad() {
        val rule = "-keepclassmembers class * { *; }"
        val review = RuleReview(rule, approved = true, reviewer = "test-fixture-reviewer")
        val result = ReviewGate.evaluate(cleanReduction, listOf(rule), listOf(review))
        assertFalse(result.passed)
        assertTrue(result.blockers.any { it.contains("justification") })
    }
}
