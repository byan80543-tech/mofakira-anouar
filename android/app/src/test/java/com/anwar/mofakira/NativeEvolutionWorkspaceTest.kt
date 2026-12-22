package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeEvolutionWorkspaceTest {
    @Test
    fun allNativePrimarySurfacesAreCataloguedOnce() {
        val ids = NativeExperienceAuditor.surfaces.map { it.activityName }
        assertEquals(ids.size, ids.distinct().size)
        assertTrue(ids.contains("MainActivity"))
        assertTrue(ids.contains("NativeWritingActivity"))
        assertTrue(ids.contains("NativeProsodyClockActivity"))
        assertTrue(ids.contains("NativeSelfEvolutionActivity"))
    }

    @Test
    fun observationCoverageIsNotMisrepresentedAsAQualityScore() {
        val report = NativeExperienceAuditor.audit(
            listOf(
                SelfEvolutionEngine.ScreenUsageSignal("محرر الكتابة", 8, 90_000L, "NativeWritingActivity"),
                SelfEvolutionEngine.ScreenUsageSignal("الرئيسية", 3, 20_000L, "MainActivity")
            )
        )
        assertEquals(NativeExperienceAuditor.surfaces.size, report.totalKnownSurfaces)
        assertEquals(2, report.observedSurfaceCount)
        assertEquals(16, report.observationCoveragePercent)
        assertEquals("NativeWritingActivity", report.mostUsedSurfaces.first().profile.activityName)
        assertTrue(report.leastObservedSurfaces.contains("السبحة"))
        assertTrue(report.nextActions.any { it.area == "الأمن" })
    }

    @Test
    fun unknownActivitiesAreReportedWithoutInventingSurfaceDetails() {
        val report = NativeExperienceAuditor.audit(
            listOf(SelfEvolutionEngine.ScreenUsageSignal("شاشة مستقبلية", 5, 1_000L, "NativeFutureActivity"))
        )
        assertEquals(listOf("NativeFutureActivity"), report.unregisteredActivityNames)
        assertEquals(0, report.observedSurfaceCount)
    }

    @Test
    fun highUsagePrioritizesInspectionButDoesNotClaimTheScreenIsBroken() {
        val report = NativeExperienceAuditor.audit(
            listOf(SelfEvolutionEngine.ScreenUsageSignal("محرر الكتابة", 100, 500_000L, "NativeWritingActivity"))
        )
        val action = report.nextActions.first { it.title.contains("محرر الكتابة") }
        assertTrue(action.reason.contains("لا تثبت وجود عيب"))
    }

    @Test
    fun referenceShelfContainsDesignEngineeringPhysicsAndSoftwareLearning() {
        val categories = NativeEvolutionKnowledgeBase.software.map { it.field }
        assertTrue(categories.any { it.contains("Android") })
        assertTrue(categories.any { it.contains("الهندسة") })
        assertTrue(categories.any { it.contains("الفيزياء") } || categories.any { it.contains("المحاكاة") })
        assertTrue(NativeEvolutionKnowledgeBase.software.all { it.officialUrl.startsWith("https://") })
        assertTrue(NativeEvolutionKnowledgeBase.learningPaths.size >= 4)
        assertTrue(NativeEvolutionKnowledgeBase.principles.any { it.area == "Security" })
        assertTrue(NativeEvolutionKnowledgeBase.principles.any { it.area == "Physics" })
    }

    @Test
    fun clockAndSecurityRulesAreExplicitlyRepresented() {
        val rules = NativeEvolutionKnowledgeBase.principles
        assertTrue(rules.any { it.title.contains("المؤقت") })
        assertTrue(rules.any { it.title.contains("الوقت الحقيقي") })
        assertTrue(rules.any { it.title.contains("تشفير") })
        assertTrue(rules.any { it.title.contains("لا تكتب فوق") })
    }

    @Test
    fun sourceBackedActionCatalogIncludesHomeRoutesAndClockControls() {
        val report = NativeExperienceAuditor.audit(emptyList())

        assertEquals(NativeExperienceAuditor.actions.size, report.knownActionCount)
        assertTrue((report.actionsBySurface["MainActivity"] ?: 0) >= 15)
        assertTrue((report.actionsBySurface["NativeProsodyClockActivity"] ?: 0) >= 10)
        assertTrue(NativeExperienceAuditor.actions.any { it.callback == "onLockApp" })
        assertTrue(NativeExperienceAuditor.actions.any { it.callback == "onOpenSelfEvolution" })
        assertTrue(NativeExperienceAuditor.actions.any { it.callback == "onSelectStation" })
        assertTrue(NativeExperienceAuditor.actions.any { it.callback == "onPlayPause" })
        assertTrue(NativeExperienceAuditor.actions.any { it.conditional })
    }
}
