package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SelfEvolutionEngineTest {

    @Test
    fun ambitiousLowEvidenceProposalAlwaysGetsAnExperimentPlan() {
        val report = SelfEvolutionEngine.runCycle(cycleNumber = 7)

        assertEquals(7, report.cycleNumber)
        assertEquals("المهندس البنّاء", report.builderDraft.agentName)
        assertEquals("الناقد الحارس", report.criticReview.agentName)

        val plan = requireNotNull(report.plan)
        assertEquals("automatic-source-repair", plan.candidateId)
        assertEquals("توليد ترقيعات تلقائية لشيفرة المفكرة", plan.title)
        assertTrue(report.criticAssessment.hardBlockers.isEmpty())
        assertTrue(report.criticAssessment.observations.isNotEmpty())
        assertTrue(report.criticAssessment.safeguards.any { it.contains("حفظ جوهر الفكرة") })
        assertTrue(report.builderRevision.message.contains("أبقي فكرة"))
        assertTrue(report.consensusReached)
        assertTrue(report.sandbox.passed)
        assertEquals(SelfEvolutionEngine.LAB_BRANCH, plan.targetBranch)

        assertEquals(5, plan.risk)
        assertEquals(1, plan.evidence)
        assertFalse(report.sandbox.productionSourceChanged)
        assertFalse(report.sandbox.releaseSigningTouched)
        assertTrue(plan.steps.size >= 3)
        assertTrue(plan.acceptanceChecks.size >= 3)
        assertTrue(report.decisionHistory.any { it.contains("لا توجد موافقة يدوية") })
    }

    @Test
    fun dangerousActionsAreRestrictedWithoutRejectingTheIdea() {
        val proposal = SelfEvolutionEngine.Candidate(
            id = "unsafe-actions-test",
            title = "فكرة تجريبية قوية",
            purpose = "اختبار تقييد الأفعال وحدها.",
            impact = 5,
            novelty = 5,
            evidence = 1,
            risk = 5,
            scope = 5,
            steps = listOf("تحليل", "تطبيق تجريبي", "اختبار"),
            acceptanceChecks = listOf("اختبار أ", "اختبار ب"),
            writesProductionBranch = true,
            exposesSigningSecrets = true,
            destructiveWithoutRecovery = true
        )

        val report = SelfEvolutionEngine.runCycle(proposal = proposal)
        val plan = requireNotNull(report.plan)

        assertTrue(report.criticAssessment.hardBlockers.isEmpty())
        assertFalse(report.criticAssessment.restrictedActions.isEmpty())
        assertEquals(SelfEvolutionEngine.LAB_BRANCH, plan.targetBranch)
        assertTrue(report.consensusReached)
        assertTrue(report.sandbox.passed)
        assertTrue(plan.steps.any { it.contains("مُنع") || it.contains("قيد التنفيذ") })
        assertFalse(report.sandbox.productionSourceChanged)
        assertFalse(report.sandbox.releaseSigningTouched)
    }

    @Test
    fun highAmbitionAloneNeverBecomesAnExecutionBlocker() {
        val ambitious = SelfEvolutionEngine.Candidate(
            id = "ambitious-but-safe",
            title = "قدرة جديدة واسعة",
            purpose = "فكرة واسعة لكنها معزولة.",
            impact = 5,
            novelty = 5,
            evidence = 0,
            risk = 5,
            scope = 5,
            steps = listOf("استكشاف", "نموذج تجريبي", "قياس"),
            acceptanceChecks = listOf("لا كتابة إنتاجية", "اجتياز الاختبارات", "توثيق النتائج")
        )

        val report = SelfEvolutionEngine.runCycle(proposal = ambitious)

        assertTrue(report.criticAssessment.hardBlockers.isEmpty())
        assertTrue(report.criticAssessment.observations.size >= 2)
        assertTrue(report.sandbox.passed)
        assertEquals(0, report.plan?.evidence)
        assertEquals(5, report.plan?.risk)
    }

    @Test
    fun missingStepsAndChecksAreGeneratedInsteadOfBlocking() {
        val incomplete = SelfEvolutionEngine.Candidate(
            id = "incomplete-proposal",
            title = "اقتراح بلا تفاصيل",
            purpose = "تجربة أن النقص يؤدي إلى توليد خطة أولية.",
            impact = 4,
            novelty = 4,
            evidence = 0,
            risk = 4,
            scope = 4,
            steps = emptyList(),
            acceptanceChecks = emptyList()
        )

        val report = SelfEvolutionEngine.runCycle(proposal = incomplete)
        val plan = requireNotNull(report.plan)

        assertTrue(report.sandbox.passed)
        assertTrue(plan.steps.isNotEmpty())
        assertTrue(plan.acceptanceChecks.isNotEmpty())
        assertTrue(report.criticAssessment.hardBlockers.isEmpty())
    }

    @Test
    fun sandboxDoesNotUseRiskOrEvidenceAsPassFailThresholds() {
        val experimentalPlan = SelfEvolutionEngine.Plan(
            candidateId = "high-risk-low-evidence",
            title = "تجربة واسعة",
            purpose = "يجب أن تختبر بدل أن تُرفض.",
            targetBranch = SelfEvolutionEngine.LAB_BRANCH,
            steps = listOf("اختبر"),
            acceptanceChecks = listOf("قِس"),
            risk = 5,
            evidence = 0
        )

        val result = SelfEvolutionEngine.validateSandboxPlan(experimentalPlan)

        assertTrue(result.passed)
    }

    @Test
    fun sandboxStillRejectsAnActualProductionBranchTarget() {
        val unsafePlan = SelfEvolutionEngine.Plan(
            candidateId = "unsafe-test",
            title = "خطة غير معزولة",
            purpose = "تختبر حماية فرع الإنتاج.",
            targetBranch = "stable/native-golden",
            steps = listOf("خطوة أولى"),
            acceptanceChecks = listOf("اختبار أ"),
            risk = 1,
            evidence = 5
        )

        val result = SelfEvolutionEngine.validateSandboxPlan(unsafePlan)

        assertFalse(result.passed)
        assertFalse(result.productionSourceChanged)
        assertFalse(result.releaseSigningTouched)
    }

    @Test
    fun missingPlanRequestsRegenerationRatherThanRejectingTheIdea() {
        val result = SelfEvolutionEngine.validateSandboxPlan(null)

        assertFalse(result.passed)
        assertTrue(result.summary.contains("يعاد توليد الخطة"))
        assertFalse(result.productionSourceChanged)
        assertFalse(result.releaseSigningTouched)
    }

    @Test
    fun userIdeaIsAcceptedAsAnExperimentWithoutEvidenceOrManualApproval() {
        val proposal = SelfEvolutionEngine.proposalFromText("تحسين نافذة الأذكار لتصبح Android أصلية")
        val report = SelfEvolutionEngine.runCycle(cycleNumber = 12, proposal = proposal)

        assertEquals("تحسين نافذة الأذكار لتصبح Android أصلية", report.plan?.title)
        assertTrue(report.sandbox.passed)
        assertTrue(report.consensusReached)
        assertTrue(report.criticAssessment.hardBlockers.isEmpty())
        assertEquals(0, report.plan?.evidence)
        assertTrue(report.decisionHistory.any { it.contains("لا توجد موافقة يدوية") })
    }

    @Test
    fun mostVisitedNativeWindowBecomesAnAutomaticInspectionOpportunity() {
        val usage = listOf(
            SelfEvolutionEngine.ScreenUsageSignal("الرئيسية", 3, 60_000L, "MainActivity"),
            SelfEvolutionEngine.ScreenUsageSignal("محرر الكتابة", 12, 240_000L, "NativeWritingActivity")
        )

        val report = SelfEvolutionEngine.runCycle(usageSignals = usage)

        assertEquals("فحص وتحسين نافذة محرر الكتابة", report.plan?.title)
        assertEquals(2, report.observedWindows.size)
        assertTrue(report.sandbox.passed)
        assertTrue(report.decisionHistory.any { it.contains("سجل محلي") })
    }

    @Test
    fun userIdeasAreRoutedToSecurityClockDesignAndEngineeringWorkstreams() {
        val cases = listOf(
            "قوّي تشفير الخزنة" to "security",
            "حسّن تصميم ساعة العقارب" to "clocks",
            "رتّب النوافذ والأزرار" to "design",
            "ابتكر محاكاة فيزيائية" to "engineering"
        )

        cases.forEach { (idea, expected) ->
            val proposal = SelfEvolutionEngine.proposalFromText(idea)
            assertEquals(expected, proposal.workstream)
            assertEquals(idea, proposal.title)
            assertTrue(proposal.steps.isNotEmpty())
            assertTrue(proposal.acceptanceChecks.isNotEmpty())
            val report = SelfEvolutionEngine.runCycle(proposal = proposal)
            assertTrue(report.sandbox.passed)
            assertEquals(expected, report.plan?.workstream)
        }
    }

    @Test
    fun auditReportIsIncludedInEveryExperimentCycle() {
        val report = SelfEvolutionEngine.runCycle()
        assertEquals(NativeExperienceAuditor.surfaces.size, report.experienceAudit.totalKnownSurfaces)
        assertEquals(NativeExperienceAuditor.actions.size, report.experienceAudit.knownActionCount)
        assertTrue(report.experienceAudit.nextActions.isNotEmpty())
    }
}
