package com.anwar.mofakira

/**
 * Static inventory of native Activity surfaces and expected interaction areas.
 * Usage observations rank inspection priority; they are never treated as proof
 * of a defect. Actual click correctness still requires UI/instrumentation tests.
 */
internal object NativeExperienceAuditor {
    data class SurfaceProfile(
        val activityName: String,
        val title: String,
        val expectedActions: Int,
        val focus: String
    )
    data class ObservedSurface(val profile: SurfaceProfile, val visits: Int, val foregroundMillis: Long)
    data class PriorityAction(val title: String, val reason: String)
    data class Report(
        val totalKnownSurfaces: Int,
        val observedSurfaceCount: Int,
        val observationCoveragePercent: Int,
        val knownActionCount: Int,
        val actionsBySurface: Map<String, Int>,
        val mostUsedSurfaces: List<ObservedSurface>,
        val unregisteredActivityNames: List<String>,
        val nextActions: List<PriorityAction>
    )

    val surfaces = listOf(
        SurfaceProfile("MainActivity", "الرئيسية", 8, "بوابة الأدوات والتنقل"),
        SurfaceProfile("NativeWritingActivity", "محرر الكتابة", 9, "الكتابة والحفظ المحلي"),
        SurfaceProfile("NativeNotebookActivity", "الخزنة والمفكرة", 8, "الوثائق والاستعادة"),
        SurfaceProfile("NativeLibraryActivity", "مكتبة أنوار", 7, "إدارة المكتبة"),
        SurfaceProfile("NativePdfLibraryActivity", "مكتبة PDF", 6, "قراءة المستندات"),
        SurfaceProfile("NativeAudioActivity", "الصوتيات والقرآن", 8, "التشغيل والتحكم"),
        SurfaceProfile("NativePrayerActivity", "مواقيت الصلاة", 5, "الوقت والتنبيهات"),
        SurfaceProfile("NativeTasbihActivity", "السبحة", 5, "العدّ والإيقاع"),
        SurfaceProfile("NativeAdhkarActivity", "الأذكار", 5, "الأذكار والتنقل"),
        SurfaceProfile("NativeAnouarXActivity", "AnouarX", 7, "الأرشيف المحمول"),
        SurfaceProfile("NativeProsodyClockActivity", "ساعة العقارب العروضية", 6, "العروض والساعة"),
        SurfaceProfile("NativeSelfEvolutionActivity", "محرك البناء الذاتي", 4, "التدقيق والتجربة")
    )

    fun audit(signals: List<SelfEvolutionEngine.ScreenUsageSignal>): Report {
        val byName = signals.associateBy { it.activityName }
        val known = surfaces.mapNotNull { profile ->
            byName[profile.activityName]?.let { ObservedSurface(profile, it.visits, it.foregroundMillis) }
        }.sortedWith(compareByDescending<ObservedSurface> { it.visits }.thenByDescending { it.foregroundMillis })
        val unknown = signals.map { it.activityName }.filter { name ->
            surfaces.none { it.activityName == name }
        }.distinct().sorted()
        val actions = surfaces.associate { it.activityName to it.expectedActions }
        val priorities = buildList {
            add(PriorityAction("اختبار وجهات الأزرار والتنقل الخلفي", "يثبت أن كل منطقة تفاعل تصل إلى وجهتها الصحيحة ولا تترك مسارًا معطوبًا."))
            add(PriorityAction("مراجعة RTL وأهداف اللمس", "فحص وضوح النصوص واتجاهها وحجم أهداف اللمس على الشاشات الصغيرة."))
            add(PriorityAction("فحص الحفظ والتشفير والاستعادة", "اختبار سلامة البيانات عند الانقطاع والعبث وفشل فك التشفير."))
            add(PriorityAction("مراجعة دقة الساعات والمؤقتات", "التحقق من مصدر الزمن وتغير المنطقة الزمنية والخلفية والاستئناف."))
            if (unknown.isNotEmpty()) add(PriorityAction("توسيع كتالوج الأنشطة", "ظهرت أنشطة غير مفهرسة وتحتاج إلى تعريف قبل ترتيب التدقيق."))
        }
        return Report(
            totalKnownSurfaces = surfaces.size,
            observedSurfaceCount = known.size,
            observationCoveragePercent = if (surfaces.isEmpty()) 0 else known.size * 100 / surfaces.size,
            knownActionCount = actions.values.sum(),
            actionsBySurface = actions,
            mostUsedSurfaces = known.take(8),
            unregisteredActivityNames = unknown,
            nextActions = priorities
        )
    }
}
