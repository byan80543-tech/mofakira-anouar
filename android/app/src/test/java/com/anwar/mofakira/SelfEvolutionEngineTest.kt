package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SelfEvolutionEngineTest {

    @Test
    fun criticPreservesTheAmbitiousIdeaAndTurnsConcernsIntoSafeguards() {
        val report = SelfEvolutionEngine.runCycle(cycleNumber = 7)

        assertEquals(7, report.cycleNumber)
        assertEquals("المهندس البنّاء", report.builderDraft.agentName)
        assertEquals("الناقد الحارس", report.criticReview.agentName)

        // The ambitious idea remains the selected plan; it is not replaced
        // with a smaller side task because its scope or evidence is high-risk.
        val plan = requireNotNull(report.plan)
        assertEquals("automatic-source-repair", plan.candidateId)
        assertEquals("توليد ترقيعات تلقائية لشيفرة المفكرة", plan.title)
        assertFalse(report.criticAssessment.blocksExecution)
        assertTrue(report.criticAssessment.observations.isNotEmpty())
        assertTrue(report.criticAssessment.safeguards.any { it.contains("حفظ جوهر الفكرة") })
        assertTrue(report.builderRevision.message.contains("أحتفظ بعنوان الفكرة"))
        assertTrue(report.consensusReached)
        assertTrue(report.sandbox.passed)
        assertEquals(SelfEvolutionEngine.LAB_BRANCH, plan.targetBranch)
        assertEquals(2, plan.risk)
        assertTrue(plan.evidence >= 3)
        assertFalse(report.sandbox.productionSourceChanged)
        assertFalse(report.sandbox.releaseSigningTouched)
        assertTrue(plan.steps.size >= 3)
        assertTrue(plan.acceptanceChecks.size >= 3)
    }

    @Test
    fun criticBlocksOnlyAnExplicitProductionWriteHazard() {
        val unsafeCandidate = SelfEvolutionEngine.Candidate(
            id = "unsafe-test",
            title = "فكرة اختبارية قوية",
            purpose = "نختبر الاعتراض على تجاوز إنتاجي مثبت.",
            impact = 5,
            novelty = 5,
            evidence = 4,
            risk = 1,
            scope = 2,
            steps = listOf("تحليل", "تطبيق تجريبي", "اختبار"),
            acceptanceChecks = listOf("اختبار أ", "اختبار ب", "اختبار ج"),
            writesProductionBranch = true
        )

        val review = SelfEvolutionEngine.assessCandidate(unsafeCandidate)

        assertTrue(review.blocksExecution)
        assertTrue(review.hardBlockers.any { it.contains("فرع إنتاجي") })
        assertTrue(review.note.position == "مانع محدد")
        assertTrue(review.note.message.contains("لا أرفض الفكرة"))
    }

    @Test
    fun highAmbitionAloneNeverBecomesAHardBlocker() {
        val ambitious = SelfEvolutionEngine.Candidate(
            id = "ambitious-but-safe",
            title = "قدرة جديدة واسعة",
            purpose = "فكرة واسعة لكنها معزولة.",
            impact = 5,
            novelty = 5,
            evidence = 1,
            risk = 5,
            scope = 5,
            steps = listOf("استكشاف", "نموذج تجريبي", "قياس"),
            acceptanceChecks = listOf("لا كتابة إنتاجية", "اجتياز الاختبارات", "توثيق النتائج")
        )

        val review = SelfEvolutionEngine.assessCandidate(ambitious)

        assertFalse(review.blocksExecution)
        assertTrue(review.observations.size >= 2)
        assertTrue(review.safeguards.size >= 4)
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
