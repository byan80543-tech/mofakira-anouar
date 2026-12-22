package com.anwar.mofakira

/**
 * Source-declared inventory for native Android surfaces.
 * Usage counters are navigation signals, never a quality score.
 */
internal object NativeExperienceAuditor {
    data class SurfaceProfile(
        val activityName: String,
        val title: String,
        val priority: Int,
        val indexedInteractionAreas: Int
    )
    data class ObservedSurface(
        val profile: SurfaceProfile,
        val visits: Int,
        val foregroundMillis: Long
    )
    data class NextAction(val title: String, val reason: String)
    data class Report(
        val totalKnownSurfaces: Int,
        val observedSurfaceCount: Int,
        val observationCoveragePercent: Int,
        val knownActionCount: Int,
        val actionsBySurface: Map<String, Int>,
        val mostUsedSurfaces: List<ObservedSurface>,
        val unregisteredActivityNames: List<String>,
        val nextActions: List<NextAction>
    )

    /** User-facing native Activities declared by AndroidManifest.xml. */
    val surfaces = listOf(
        SurfaceProfile("MainActivity", "الرئيسية", 5, 8),
        SurfaceProfile("ReligiousGateActivity", "بوابة الخدمات الدينية", 3, 4),
        SurfaceProfile("NativeAudioActivity", "الصوتيات والقرآن", 4, 6),
        SurfaceProfile("NativePrayerActivity", "مواقيت الصلاة والأذان", 4, 6),
        SurfaceProfile("NativeTasbihActivity", "السبحة", 5, 5),
        SurfaceProfile("NativeNotebookActivity", "الخزنة والمفكرة", 5, 7),
        SurfaceProfile("NativePdfLibraryActivity", "مكتبة PDF", 3, 5),
        SurfaceProfile("NativeLibraryActivity", "مكتبة أنوار", 3, 5),
        SurfaceProfile("NativeWritingActivity", "محرر الكتابة", 5, 7),
        SurfaceProfile("NativeAnouarXActivity", "AnouarX", 4, 6),
        SurfaceProfile("NativeProsodyClockActivity", "ساعة العقارب العروضية", 4, 6),
        SurfaceProfile("NativeAdhkarActivity", "الأذكار", 4, 5)
    )

    fun audit(signals: List<SelfEvolutionEngine.ScreenUsageSignal>): Report {
        val knownByName = surfaces.associateBy { it.activityName }
        val normalizedSignals = signals
            .filter { it.visits > 0 && it.activityName.isNotBlank() }
            .groupBy { it.activityName }
            .mapValues { (_, values) ->
                values.fold(0L to 0L) { acc, signal ->
                    (acc.first + signal.visits.toLong()) to
                        (acc.second + signal.foregroundMillis.coerceAtLeast(0L))
                }
            }

        val observed = normalizedSignals.mapNotNull { (name, totals) ->
            val profile = knownByName[name] ?: return@mapNotNull null
            ObservedSurface(
                profile = profile,
                visits = totals.first.coerceAtMost(Int.MAX_VALUE.toLong()).toInt(),
                foregroundMillis = totals.second
            )
        }.sortedWith(
            compareByDescending<ObservedSurface> { it.visits }
                .thenByDescending { it.foregroundMillis }
        )

        val observedNames = observed.mapTo(mutableSetOf()) { it.profile.activityName }
        val unregistered = normalizedSignals.keys.filterNot { it in knownByName }.sorted()
        val actionInventory = surfaces.associate { it.activityName to it.indexedInteractionAreas }
        val knownCount = surfaces.size
        val coverage = if (knownCount == 0) 0
            else ((observedNames.size * 100f) / knownCount).toInt().coerceIn(0, 100)

        val priorities = buildList {
            unregistered.forEach { name ->
                add(NextAction(
                    title = "إدراج نشاط غير مفهرس: $name",
                    reason = "ظهر اسم نشاط Android في سجل الزيارات لكنه غير موجود في كتالوج الشاشات."
                ))
            }
            surfaces.sortedByDescending { it.priority }
                .filterNot { it.activityName in observedNames }
                .take(8)
                .forEach { profile ->
                    add(NextAction(
                        title = "فحص ${profile.title}",
                        reason = "لم تُسجل زيارة لهذه الشاشة بعد؛ يلزم فتحها ومراجعة وجهاتها وحالاتها، ولا يعني ذلك وجود عيب."
                    ))
                }
            observed.take(3).forEach { item ->
                add(NextAction(
                    title = "اختبار تفاعل ${item.profile.title}",
                    reason = "هذه من أكثر الشاشات زيارة؛ راجع الاستجابة والرجوع والحالات النشطة دون افتراض أن كثرة الاستخدام خلل."
                ))
            }
        }

        return Report(
            totalKnownSurfaces = knownCount,
            observedSurfaceCount = observedNames.size,
            observationCoveragePercent = coverage,
            knownActionCount = actionInventory.values.sum(),
            actionsBySurface = actionInventory,
            mostUsedSurfaces = observed.take(8),
            unregisteredActivityNames = unregistered,
            nextActions = priorities.take(12)
        )
    }
}
