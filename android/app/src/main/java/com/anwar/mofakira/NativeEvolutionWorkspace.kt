package com.anwar.mofakira

/**
 * Offline reference shelf and deterministic review map for the native evolution lab.
 * This catalog is the single source for both the learning shelf and experience audit.
 *
 * The software names below are study references, not bundled executables. Their
 * documentation is opened only after an explicit tap; the lab never downloads
 * binaries, scrapes their products, or claims to have trained a model on them.
 */
internal object NativeEvolutionKnowledgeBase {
    data class SoftwareReference(
        val name: String,
        val field: String,
        val lesson: String,
        val transferToAnouar: String,
        val officialUrl: String
    )

    data class Principle(
        val area: String,
        val title: String,
        val rule: String,
        val verification: String
    )

    data class LearningPath(
        val title: String,
        val sequence: List<String>,
        val outcome: String
    )

    val software: List<SoftwareReference> = listOf(
        SoftwareReference("Material 3 + Jetpack Compose", "واجهات Android الأصلية", "نظام تصميم، مكونات قياسية، ألوان وتباين، حركة، خطوط، حالات، وإمكانية الوصول.", "ترتيب البطاقات والأزرار والنوافذ والساعات وفق Android، بدل تقليد صفحات الويب.", "https://developer.android.com/develop/ui/compose/designsystems/material3"),
        SoftwareReference("Penpot", "أنظمة التصميم والنماذج التفاعلية", "المكونات القابلة لإعادة الاستخدام، الرموز التصميمية، الشبكات المرنة، والنماذج قبل التنفيذ.", "إنشاء لغة مرئية واحدة للمفكرة، مع قواعد موحدة للمسافات والألوان والأزرار والحالات.", "https://penpot.app/design/design-tool"),
        SoftwareReference("Blender", "التصميم ثلاثي الأبعاد والإضاءة والحركة", "التكوين البصري، الإضاءة، الخامات، الهندسة، التحريك، والمحاكاة.", "رفع جودة الساعات والمؤثرات والرسوم الأصلية مع إبقائها خفيفة وقابلة للقراءة.", "https://www.blender.org/"),
        SoftwareReference("FreeCAD", "الهندسة الميكانيكية والتصميم البارامتري", "النمذجة ذات الأبعاد الحقيقية، القيود، العلاقات الهندسية، والتحقق من الأجزاء.", "التفكير بالعلاقات والقيود والقياسات، لا بمجرد زخرفة الشكل.", "https://www.freecad.org/"),
        SoftwareReference("KiCad", "الهندسة الكهربائية والإلكترونية", "المخططات، توصيل الدارات، تخطيط اللوحات، وفحص السلوك الكهربائي.", "تعليم المحرك تحليل الاعتماديات ومسارات الإشارة والاتصال بين الوحدات.", "https://www.kicad.org/about/kicad/"),
        SoftwareReference("OpenSCAD", "الهندسة التوليدية والبارامترية", "تحويل التصميم إلى معلمات وقواعد قابلة للتكرار، بدل التعديل اليدوي العشوائي.", "بناء تخطيطات وساعات قابلة للضبط بمقاييس موحدة وقواعد واضحة.", "https://openscad.org/about.html"),
        SoftwareReference("OpenFOAM", "الفيزياء والمحاكاة العددية", "الشبكات، الشروط الحدية، النماذج، الحل العددي، والتحقق من النتائج.", "تعليم المحرك توثيق الفرضيات والحدود والاختبارات قبل ادعاء صحة نتيجة هندسية.", "https://www.openfoam.com/documentation/"),
        SoftwareReference("OpenModelica", "النمذجة الرياضية والأنظمة الديناميكية", "المعادلات، المتغيرات، الوحدات، الأحداث، والمحاكاة متعددة المجالات.", "تصميم الساعات والمؤقتات والأنظمة ذات الحالة بوصفها نماذج واضحة قابلة للاختبار.", "https://openmodelica.org/"),
        SoftwareReference("Godot", "الأنظمة التفاعلية والحركة", "حلقة التحديث، الحالات، الحركة، المحرر، المصحح، وقياس الأداء.", "تحسين استجابة الأدوات والألعاب والساعات دون خلط حالة العرض بمنطق العمل.", "https://docs.godotengine.org/en/stable/getting_started/introduction/introduction_to_godot.html"),
        SoftwareReference("Inkscape", "الرسوم المتجهية والأيقونات", "المسارات الهندسية، SVG، التناسب، الطباعة، وتصدير الأصول.", "اعتماد رموز متجهية واضحة بدل رموز لوحة المفاتيح أو الإيموجي في الواجهة الأصلية.", "https://inkscape.org/"),
        SoftwareReference("Krita", "الرسم الرقمي والمواد البصرية", "الطبقات، الخامات، الرسم التوضيحي، والاتساق البصري.", "مرجع لصناعة زخارف ومواد بصرية أصلية دون التضحية بسرعة الواجهة أو وضوحها.", "https://docs.krita.org/en/")
    )

    val principles: List<Principle> = listOf(
        Principle("Android UX", "هدف لمس مريح", "اجعل مساحة التفاعل الفعلية لا تقل عن 48dp، مع فصل الأزرار المتجاورة.", "اختبار Compose/Instrumentation لحجم الهدف، وعدم الاكتفاء بحجم الرسم الداخلي للأيقونة."),
        Principle("Android UX", "الأيقونة ليست نصًا زخرفيًا", "استخدم Vector/Material icons مع وصف دلالي وحالة واضحة؛ لا تستعمل الإيموجي كبديل لرمز الواجهة.", "افحص contentDescription، حالة الضغط، الحالة المعطلة، والوجهة الفعلية لكل زر."),
        Principle("Android UX", "التباين وقابلية القراءة", "استهدف تباين 4.5:1 للنص العادي و3:1 للنص الكبير والعناصر الرسومية المهمة.", "احسب الألوان الفعلية في الثيمين الفاتح والداكن، ولا تعتمد على الانطباع البصري وحده."),
        Principle("Android UX", "العربية والتكيف", "احفظ RTL، تكبير الخط، لوحة المفاتيح، ومساحات النظام؛ لا تجعل النص العربي يسبب قصًا أو تمريرًا أفقيًا.", "اختبر أحجام الشاشات الصغيرة، وإعدادات الخط الكبيرة، والوضعين العمودي والأفقي."),
        Principle("Android UX", "هرمية نافذة واحدة", "اجعل لكل نافذة عنوانًا واضحًا وفعلًا أساسيًا واحدًا؛ أزل التكرار ولا تخفِ الإجراءات الثانوية المهمة.", "ارسم خريطة تنقل، وقارن عدد الخطوات والبوابات المتكررة ومسار الرجوع."),
        Principle("Android UX", "حالات الواجهة", "كل عملية غير فورية تحتاج حالات تحميل ونجاح وفراغ وخطأ واستعادة يمكن فهمها.", "اختبر الانتقال بين الحالات، ومنع الضغط المكرر، والرجوع دون فقد بيانات."),
        Principle("Android UX", "الحركة ذات المعنى", "استخدم الحركة لتوضيح التحول والحالة، لا لإضافة ضوضاء أو إبطاء العمل، واحترم تقليل الحركة.", "اختبر الحركة على جهاز متوسط الأداء وعند تعطيل رسوم النظام."),
        Principle("Clocks", "ساعة الوقت الحقيقي", "اعتمد وقت النظام والمنطقة الزمنية والتنسيق المحلي، وأعد الرسم عند تغير الوقت أو المنطقة.", "اختبر تبديل المنطقة والوقت والتاريخ واللغة والانتقال بين اليومين."),
        Principle("Clocks", "المؤقت وساعة الإيقاف", "استخدم ساعة زمنية رتيبة للمدد المنقضية، ولا تحسب المدة من ساعة الحائط القابلة للتغيير.", "اختبر الإيقاف والاستئناف ودوران الشاشة والنوم واستيقاظ الجهاز."),
        Principle("Clocks", "مواقيت الصلاة", "افصل حساب الوقت عن العرض والتنبيه؛ ثبّت الموقع وطريقة الحساب والمنطقة الزمنية، وأعد الجدولة بعد تغير النظام.", "اختبر حدود اليوم والتوقيت الصيفي وإعادة التشغيل وتغير الإذن والتنبيه الفعلي."),
        Principle("Security", "تشفير موثق", "استخدم AES-GCM بمفتاح غير قابل للتصدير في Android Keystore، وIV عشوائي ووسم مصادقة وبيانات AAD مرتبطة بمساحة التخزين.", "اختبر النص المخفي، تغيير النص المشفر، نقل الظرف بين المساحات، وفشل المصادقة."),
        Principle("Security", "لا تكتب فوق بيانات غير مقروءة", "فشل فك التشفير أو التحقق يعني حفظ الحالة كما هي ومنع الاستبدال حتى تتوفر استعادة موثوقة.", "اختبر الاحتفاظ بالبايتات الأصلية بعد فشل القراءة والكتابة، واختبر التراجع بعد فشل commit."),
        Principle("Security", "ترحيل قابل للإثبات", "لا تحذف النسخة القديمة إلا بعد كتابة النسخة المشفرة وقراءتها ثانية ومطابقة المحتوى.", "اختبر انقطاع العملية في كل خطوة وتأكد من بقاء مصدر واحد صالح على الأقل."),
        Principle("Security", "أقل صلاحية وأقل بيانات", "لا تسجل نصوص المستخدم أو كلمات المرور أو مفاتيح التوقيع أو المسارات في سجل الحوادث.", "تحقق من أن سجل الحماية يقبل رموزًا ثابتة، وأن السجلات لا تحتوي أسرارًا."),
        Principle("Software Engineering", "عزل الطبقات", "افصل الواجهة عن الحالة والتخزين والحسابات والتنقل؛ لا تجعل الشاشة مالكة لقواعد المجال.", "اختبر منطق المجال مستقلًا، وراقب اعتماديات الوحدات قبل كل تغيير."),
        Principle("Software Engineering", "مقاييس قبل وبعد", "لا تعتبر عدد الزيارات دليل خلل؛ استخدمه لترتيب الفحص ثم قِس التحسن على خط أساس.", "قارن زمن الاستجابة والخطوات والأخطاء والاختبارات قبل الرقعة وبعدها."),
        Principle("Physics", "تحليل الأبعاد والوحدات", "اكتب الوحدات مع كل مقدار وتحقق من اتساق أبعاد طرفي المعادلة قبل قبول الحساب.", "اختبر التحويل بين SI والوحدات المحلية وحدود التقريب والقيم القصوى."),
        Principle("Physics", "الفرضيات والشروط الحدية", "اذكر فرضيات النموذج والظروف الحدية ومجال الصلاحية، ولا تخلط نتيجة المحاكاة بالحقيقة المقاسة.", "قارن الحالة بحل تحليلي أو مرجع تجريبي، وافحص حساسية النتيجة للشروط."),
        Principle("Numerical Methods", "الثبات وعدم اليقين", "افحص الاستقرار والتقارب والدقة العددية وانتشار الخطأ قبل عرض أرقام كثيرة المنازل.", "نفّذ اختبارات تقارب وحالات حدية ومقارنة مع بيانات مرجعية."),
        Principle("Innovation", "حلقة الابتكار", "حدد المشكلة والفرضية ونتيجة قابلة للقياس، ثم أنشئ نموذجًا صغيرًا واختبره وكرّر أو اتركه.", "احفظ سجل الفرضية والرقعة والاختبارات والقياس وقرار الإبقاء أو التراجع.")
    )

    val learningPaths: List<LearningPath> = listOf(
        LearningPath("من تصميم الفكرة إلى واجهة Android", listOf("Penpot", "Material 3", "Jetpack Compose", "اختبارات الوصول والتفاعل"), "نظام تصميم متماسك يتحول إلى مكونات أصلية قابلة للقياس."),
        LearningPath("من الهندسة إلى الساعة الدقيقة", listOf("OpenModelica", "تحليل الحالة والزمن", "مصادر الوقت المناسبة", "اختبارات المنطقة الزمنية والاستئناف"), "ساعة أو مؤقت صحيح فيزيائيًا وبرمجيًا، لا مجرد قرص جميل."),
        LearningPath("من التصميم الهندسي إلى النموذج", listOf("FreeCAD", "OpenSCAD", "Blender", "تحليل القيود والقياسات"), "نموذج بارامتري واضح قابل للتعديل والتكرار."),
        LearningPath("من الفرضية إلى المحاكاة", listOf("OpenFOAM", "OpenModelica", "الشروط الحدية", "التحقق العددي والتجريبي"), "قرار هندسي موثق بفرضيات وقياسات وحدود صلاحية."),
        LearningPath("من المخطط إلى الأداة الإلكترونية", listOf("KiCad", "مخطط الدارة", "محاكاة SPICE", "اختبارات اللوحة"), "تطوير منظم قائم على الترابط والتحقق.")
    )
}

internal object NativeExperienceAuditor {
    data class ActionProfile(
        val activityName: String,
        val label: String,
        val callback: String,
        val destination: String,
        val conditional: Boolean = false
    )

    data class SurfaceProfile(
        val activityName: String,
        val title: String,
        val group: String,
        val purpose: String,
        val securitySensitive: Boolean = false,
        val timeSensitive: Boolean = false
    )

    data class ObservedSurface(
        val profile: SurfaceProfile,
        val visits: Int,
        val foregroundMillis: Long
    )

    data class AuditAction(
        val title: String,
        val reason: String,
        val area: String,
        val priority: Int
    )

    data class Report(
        val totalKnownSurfaces: Int,
        val observedSurfaceCount: Int,
        val observationCoveragePercent: Int,
        val unregisteredActivityNames: List<String>,
        val leastObservedSurfaces: List<String>,
        val mostUsedSurfaces: List<ObservedSurface>,
        val securitySensitiveSurfaces: List<String>,
        val timeSensitiveSurfaces: List<String>,
        val knownActionCount: Int,
        val actionsBySurface: Map<String, Int>,
        val nextActions: List<AuditAction>,
        val verificationRules: List<NativeEvolutionKnowledgeBase.Principle>
    )

    val surfaces: List<SurfaceProfile> = listOf(
        SurfaceProfile("MainActivity", "الرئيسية", "بوابة", "توجيه المستخدم إلى الوظائف الأساسية دون بوابات مكررة."),
        SurfaceProfile("NativeWritingActivity", "محرر الكتابة", "كتابة", "كتابة النصوص وتنسيقها وحفظها.", securitySensitive = true),
        SurfaceProfile("NativeNotebookActivity", "الخزنة والمفكرة", "كتابة", "إدارة الأعمال المحفوظة والتشفير والاستعادة.", securitySensitive = true),
        SurfaceProfile("NativeLibraryActivity", "مكتبة أنوار", "ملفات", "إدارة الوثائق المحلية."),
        SurfaceProfile("NativePdfLibraryActivity", "مكتبة PDF", "ملفات", "قراءة ملفات PDF وحفظ فهرسها.", securitySensitive = true),
        SurfaceProfile("NativeAudioActivity", "الصوتيات والقرآن", "صوت", "تشغيل الصوت والتنقل بين المحتوى."),
        SurfaceProfile("NativePrayerActivity", "مواقيت الصلاة", "وقت", "حساب المواقيت والتنبيهات المحلية.", timeSensitive = true),
        SurfaceProfile("NativeTasbihActivity", "السبحة", "عبادة", "العد والتغذية الراجعة وحفظ الإعدادات.", securitySensitive = true),
        SurfaceProfile("NativeAdhkarActivity", "الأذكار", "عبادة", "عرض الأذكار وإدارة المحتوى الشخصي.", securitySensitive = true),
        SurfaceProfile("NativeAnouarXActivity", "AnouarX", "ملفات", "استيراد وتصدير الوثائق المحمولة المشفرة.", securitySensitive = true),
        SurfaceProfile("NativeProsodyClockActivity", "ساعة العقارب العروضية", "ساعة", "عرض البحور والتتابع العروضي بدقة واتجاه عربي.", timeSensitive = true),
        SurfaceProfile("NativeSelfEvolutionActivity", "محرك البناء الذاتي", "هندسة", "تدقيق النوافذ والتصميم والأمان وخطط التطوير.")
    )

    private val known = surfaces.associateBy { it.activityName }

    /**
     * Curated source-backed routes, not a runtime claim that every control has
     * been dynamically inspected. The UI and tests keep this list in sync with
     * NativeHomeScreen and NativeProsodyClockScreen action contracts.
     */
    val actions: List<ActionProfile> = listOf(
        ActionProfile("MainActivity", "قفل المفكرة", "onLockApp", "بوابة القفل"),
        ActionProfile("MainActivity", "الخدمات والأدوات", "onToggleServices", "قائمة الخدمات"),
        ActionProfile("MainActivity", "مكتبة AnouarX", "onOpenArchive", "NativeAnouarXActivity"),
        ActionProfile("MainActivity", "تشغيل الإذاعة", "onOpenRadio", "NativeAudioActivity / radio"),
        ActionProfile("MainActivity", "الوضع الليلي والنهاري", "onToggleDarkMode", "حالة المظهر"),
        ActionProfile("MainActivity", "عمل جديد", "onOpenNativeWriting", "NativeWritingActivity"),
        ActionProfile("MainActivity", "مركز أدوات أنوار", "onOpenWritingTools", "مركز الأدوات"),
        ActionProfile("MainActivity", "محرك البناء الذاتي", "onOpenSelfEvolution", "NativeSelfEvolutionActivity"),
        ActionProfile("MainActivity", "القرآن الكريم", "onOpenQuran", "NativeAudioActivity"),
        ActionProfile("MainActivity", "الدروس والمحاضرات", "onOpenLessons", "بوابة الدروس"),
        ActionProfile("MainActivity", "تحديث مفكرة أنوار", "onOpenUpdates", "مدير التحديث", conditional = true),
        ActionProfile("MainActivity", "مواقيت الصلاة والأذان", "onOpenPrayer", "NativePrayerActivity"),
        ActionProfile("MainActivity", "السبحة", "onOpenTasbih", "NativeTasbihActivity"),
        ActionProfile("MainActivity", "الأذكار", "onOpenAdhkar", "NativeAdhkarActivity"),
        ActionProfile("MainActivity", "مكتبة أنوار الأصلية", "onOpenLibrary", "NativePdfLibraryActivity"),
        ActionProfile("MainActivity", "ساعة العقارب العروضية", "onOpenProsodyClock", "NativeProsodyClockActivity"),
        ActionProfile("NativeProsodyClockActivity", "رجوع", "onBack", "MainActivity"),
        ActionProfile("NativeProsodyClockActivity", "اختيار البحر", "onSelectMeter", "تفعيلات البحر"),
        ActionProfile("NativeProsodyClockActivity", "اختيار محطة", "onSelectStation", "محطة القرص"),
        ActionProfile("NativeProsodyClockActivity", "الخطوة التالية", "onNext", "المحطة التالية"),
        ActionProfile("NativeProsodyClockActivity", "الخطوة السابقة", "onPrevious", "المحطة السابقة"),
        ActionProfile("NativeProsodyClockActivity", "تشغيل وإيقاف", "onPlayPause", "حركة الساعة"),
        ActionProfile("NativeProsodyClockActivity", "إعادة الضبط", "onReset", "بداية البحر"),
        ActionProfile("NativeProsodyClockActivity", "التنقل التلقائي", "onToggleAutoJump", "حالة الانتقال"),
        ActionProfile("NativeProsodyClockActivity", "سرعة الحركة", "onSelectPause", "فاصل التوقيت"),
        ActionProfile("NativeProsodyClockActivity", "دليل الساعة", "showGuide", "شرح الرموز والوحدات"),
        ActionProfile("NativeProsodyClockActivity", "قائمة البحور", "showMeters", "كتالوج البحور")
    )

    fun audit(signals: List<SelfEvolutionEngine.ScreenUsageSignal>): Report {
        val safeSignals = signals
            .filter { it.visits >= 0 && it.foregroundMillis >= 0L }
            .groupBy { it.activityName }
            .mapValues { (_, items) ->
                items.fold(0L to 0L) { acc, item ->
                    (acc.first + item.visits.toLong().coerceAtMost(1_000_000L)) to
                        (acc.second + item.foregroundMillis.coerceAtMost(7L * 24L * 60L * 60L * 1000L))
                }
            }

        val observed = surfaces.mapNotNull { profile ->
            safeSignals[profile.activityName]
                ?.takeIf { it.first > 0L }
                ?.let { totals ->
                    ObservedSurface(
                        profile = profile,
                        visits = totals.first.coerceAtMost(Int.MAX_VALUE.toLong()).toInt(),
                        foregroundMillis = totals.second
                    )
                }
        }.sortedWith(compareByDescending<ObservedSurface> { it.visits }
            .thenByDescending { it.foregroundMillis })

        val unregistered = safeSignals.keys.filter { it !in known }.sorted()
        val top = observed.take(5)
        val securitySurfaces = surfaces.filter { it.securitySensitive }.map { it.title }
        val timeSurfaces = surfaces.filter { it.timeSensitive }.map { it.title }
        val actionsBySurface = actions.groupingBy { it.activityName }.eachCount()

        val nextActions = buildList {
            add(
                AuditAction(
                    "مطابقة كتالوج الأفعال ومسارات التنقل",
                    "يوجد " + actions.size + " فعلًا موثقًا من مصادر Android، منها " +
                        (actionsBySurface["NativeProsodyClockActivity"] ?: 0) +
                        " أفعال للساعة. المطابقة ثابتة المصدر وليست فحصًا حيًا لكل زر.",
                    "التفاعل",
                    5
                )
            )
            add(AuditAction("تدقيق وجهات الأزرار ومسارات الرجوع", "راجع الفعل الفعلي لكل زر، والحالات المعطلة، والرجوع، ومنع التكرار.", "التفاعل", 5))
            add(AuditAction("صقل التخطيط والأيقونات", "تحقق من أهداف لمس 48dp والوصف الدلالي وRTL والتباين والتكبير، ثم استبدل أي مظهر ويب بمكون Android أصلي.", "التصميم", 5))
            add(AuditAction("مراجعة التخزين المشفر والاستعادة", "تحقق من AES-GCM وKeystore وAAD وقراءة ما بعد الكتابة، ومنع الكتابة فوق بيانات تعذر فكها.", "الأمن", 5))
            add(AuditAction("مراجعة منطق الساعات", "افصل وقت الحائط عن الزمن المنقضي ومواقيت الصلاة، واختبر المنطقة الزمنية وإعادة التشغيل والاستئناف.", "الساعات", 4))
            add(AuditAction("قياس الأداء وسهولة الوصول", "قارن زمن الاستجابة وعدد الخطوات وحالات الوصول قبل التعديل وبعده.", "الجودة", 4))
            top.take(3).forEachIndexed { index, screen ->
                add(AuditAction(
                    "ابدأ فحص " + screen.profile.title,
                    "هذه من أكثر النوافذ استخدامًا (" + screen.visits + " زيارة). كثرة الزيارة تحدد أولوية الفحص ولا تثبت وجود عيب.",
                    "الأولوية",
                    5 - index.coerceAtMost(2)
                ))
            }
        }.sortedByDescending { it.priority }

        val coverage = if (surfaces.isEmpty()) 0 else {
            (observed.size * 100f / surfaces.size).toInt().coerceIn(0, 100)
        }

        return Report(
            totalKnownSurfaces = surfaces.size,
            observedSurfaceCount = observed.size,
            observationCoveragePercent = coverage,
            unregisteredActivityNames = unregistered,
            leastObservedSurfaces = surfaces
                .filter { profile -> observed.none { it.profile.activityName == profile.activityName } }
                .map { it.title },
            mostUsedSurfaces = top,
            securitySensitiveSurfaces = securitySurfaces,
            timeSensitiveSurfaces = timeSurfaces,
            knownActionCount = actions.size,
            actionsBySurface = actionsBySurface,
            nextActions = nextActions,
            verificationRules = NativeEvolutionKnowledgeBase.principles
        )
    }
}
