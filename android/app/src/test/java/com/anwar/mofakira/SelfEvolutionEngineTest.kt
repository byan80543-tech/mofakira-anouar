package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SelfEvolutionEngineTest {

    @Test
    fun builderAndCriticNegotiateAContainedPlan() {
        val report = SelfEvolutionEngine.runCycle(cycleNumber = 7)

        assertEquals(7, report.cycleNumber)
        assertEquals("المهندس البنّاء", report.builderDraft.agentName)
        assertEquals("الناقد الحارس", report.criticReview.agentName)
        assertTrue("The critic must challenge the broad first proposal", report.criticReview.message.contains("أعترض"))
        assertTrue("The builder must revise its first proposal", report.builderRevision.message.contains("قبلت الاعتراض"))

        val plan = requireNotNull(report.plan)
        assertEquals("native-interaction-audit", plan.candidateId)
        assertEquals(SelfEvolutionEngine.LAB_BRANCH, plan.targetBranch)
        assertTrue(report.consensusReached)
        assertTrue(report.sandbox.passed)
        assertFalse(report.sandbox.productionSourceChanged)
        assertFalse(report.sandbox.releaseSigningTouched)
        assertTrue(plan.steps.size >= 3)
        assertTrue(plan.acceptanceChecks.size >= 3)
    }

    @Test
    fun sandboxRejectsAnyProductionBranchTarget() {
        val unsafePlan = SelfEvolutionEngine.Plan(
            candidateId = "unsafe-test",
            title = "خطة غير مسموح بها",
            purpose = "تختبر حظر الكتابة إلى فرع الإنتاج.",
            targetBranch = "stable/native-golden",
            steps = listOf("خطوة أولى", "خطوة ثانية", "خطوة ثالثة"),
            acceptanceChecks = listOf("اختبار أ", "اختبار ب", "اختبار ج"),
            risk = 1,
            evidence = 5
        )

        val result = SelfEvolutionEngine.validateSandboxPlan(unsafePlan)

        assertFalse(result.passed)
        assertFalse(result.productionSourceChanged)
        assertFalse(result.releaseSigningTouched)
    }

    @Test
    fun sandboxStopsWhenThereIsNoAgreedPlan() {
        val result = SelfEvolutionEngine.validateSandboxPlan(null)

        assertFalse(result.passed)
        assertTrue(result.summary.contains("لم يبدأ التنفيذ"))
        assertFalse(result.productionSourceChanged)
        assertFalse(result.releaseSigningTouched)
    }
}
