package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeExperienceAuditorTest {
    @Test
    fun coverageMeasuresObservedKnownScreensNotScreenQuality() {
        val report = NativeExperienceAuditor.audit(
            listOf(SelfEvolutionEngine.ScreenUsageSignal("الرئيسية", 7, 30_000, "MainActivity"))
        )
        assertEquals(NativeExperienceAuditor.surfaces.size, report.totalKnownSurfaces)
        assertEquals(1, report.observedSurfaceCount)
        assertEquals(100 / report.totalKnownSurfaces, report.observationCoveragePercent)
        assertFalse(report.nextActions.any { it.title.contains("عيب") })
        assertTrue(report.knownActionCount > 0)
    }

    @Test
    fun unknownActivityIsReportedForCatalogReview() {
        val report = NativeExperienceAuditor.audit(
            listOf(SelfEvolutionEngine.ScreenUsageSignal("نشاط جديد", 2, 1_000, "NativeFutureActivity"))
        )
        assertEquals(listOf("NativeFutureActivity"), report.unregisteredActivityNames)
        assertEquals(0, report.observedSurfaceCount)
    }

    @Test
    fun broadHighRiskIdeaPassesAsExperimentInsteadOfBeingVetoed() {
        val candidate = SelfEvolutionEngine.proposalFromText("حصّن التشفير وطوّر الساعات والواجهات")
        val result = SelfEvolutionEngine.runCycle(proposal = candidate)
        assertEquals(candidate.title, result.plan?.title)
        assertTrue(result.consensusReached)
        assertTrue(result.criticAssessment.hardBlockers.isEmpty())
        assertTrue(result.criticAssessment.observations.isNotEmpty())
        assertFalse(result.sandbox.productionSourceChanged)
        assertFalse(result.sandbox.releaseSigningTouched)
    }
}
