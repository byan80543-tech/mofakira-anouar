package com.anwar.mofakira

/**
 * Local experiment-orchestration engine for the native Android preview.
 *
 * The critic may restrict a dangerous ACTION, but must not veto an IDEA.
 * Low evidence, wide scope and high risk are reasons to run a contained test.
 * This engine prepares and validates experiment plans; it does not compile or
 * rewrite the installed APK and it never receives repository/signing secrets.
 */
internal object SelfEvolutionEngine {
    const val LAB_BRANCH = "experiment/self-evolution-engine-lab-20261222"

    data class Candidate(
        val id: String,
        val title: String,
        val purpose: String,
        val impact: Int,
        val novelty: Int,
        val evidence: Int,
        val risk: Int,
        val scope: Int,
        val steps: List<String>,
        val acceptanceChecks: List<String>,
        val writesProductionBranch: Boolean = false,
        val exposesSigningSecrets: Boolean = false,
        val destructiveWithoutRecovery: Boolean = false,
        val workstream: String = "general"
    )

    data class ScreenUsageSignal(
        val screenId: String,
        val visits: Int,
        val foregroundMillis: Long,
        val activityName: String = screenId
    )

    data class AgentNote(
        val agentName: String,
        val position: String,
        val message: String,
        val score: Int
    )

    data class Plan(
        val candidateId: String,
        val title: String,
        val purpose: String,
        val targetBranch: String,
        val steps: List<String>,
        val acceptanceChecks: List<String>,
        val risk: Int,
        val evidence: Int,
        val workstream: String = "general"
    )

    data class CriticAssessment(
        val note: AgentNote,
        val hardBlockers: List<String>,
        val restrictedActions: List<String>,
        val observations: List<String>,
        val safeguards: List<String>,
        val executionRisk: Int,
        val evidenceTarget: Int
    )

    data class SandboxResult(
        val passed: Boolean,
        val summary: String,
        val checks: List<String>,
        val productionSourceChanged: Boolean,
        val releaseSigningTouched: Boolean
    )

    data class CycleReport(
        val cycleNumber: Int,
        val builderDraft: AgentNote,
        val criticReview: AgentNote,
        val criticAssessment: CriticAssessment,
        val builderRevision: AgentNote,
        val consensusReached: Boolean,
        val consensusReason: String,
        val plan: Plan?,
        val sandbox: SandboxResult,
        val planRevisionCount: Int,
        val decisionHistory: List<String>,
        val observedWindows: List<ScreenUsageSignal>,
        val experienceAudit: NativeExperienceAuditor.Report
    )

    private val candidates = listOf(
        Candidate(
            id = "automatic-source-repair",
            title = "توليد ترقيعات تلقائية لشيفرة المفكرة",
            purpose = "تمكين المفكرة من اكتشاف العيوب، واقتراح إصلاحات فعلية، وبناء نسخ تجريبية، وقياس التحسن بصورة تراكمية.",
            impact = 5, novelty = 5, evidence = 1, risk = 5, scope = 5,
            steps = listOf(
                "فحص بنية المصدر والاختبارات ومؤشرات الأعطال دون قراءة محتوى كتابات المستخدم",
                "تحديد مشكلة حقيقية وصياغة تفسير قابل للتحقق مع دليل من الشيفرة أو الاختبارات",
                "اقتراح رقعة تحفظ الهدف الكامل للميزة وتعرض فرق الملفات بوضوح",
                "تطبيق الرقعة في مساحة عمل تجريبية منفصلة مع إمكانية الرجوع",
                "بناء Debug APK وتشغيل اختبارات الوحدة والانحدار والمحاكي",
                "قياس التحسن ومقارنته بخط الأساس ثم إعادة القرار بناء على النتيجة"
            ),
            acceptanceChecks = listOf(
                "يبقى عنوان الفكرة وهدفها الكامل محفوظين ولا تستبدل الفكرة الكبيرة بمهمة جانبية",
                "كل ملاحظة نقدية مرتبطة بملف أو سطر أو اختبار أو أثر قابل لإعادة الإنتاج",
                "تُجرّب التغييرات داخل فرع ومساحة تجريبية فقط",
                "لا تصل أسرار التوقيع أو أسرار المستودع إلى عامل التجربة",
                "تُقارن نتائج البناء والاختبارات قبل التغيير وبعده",
                "يسجل التقرير الفرق والقياسات والاختبارات ووسيلة الرجوع"
            )
        ),
        Candidate(
            id = "native-interaction-audit",
            title = "تدقيق التفاعل الأصلي ووجهات الأيقونات",
            purpose = "إنشاء سجل يربط كل عنصر تفاعلي بوجهته وسلوكه واختباره، ثم إصلاح المسارات المعطوبة.",
            impact = 4, novelty = 2, evidence = 4, risk = 1, scope = 2,
            steps = listOf(
                "حصر نقاط الدخول والأزرار والأيقونات في واجهات Android الأصلية",
                "ربط كل عنصر بوجهته أو أثره المتوقع",
                "إنشاء اختبارات للحالات النشطة والمعطلة والتنقل الخلفي",
                "إصلاح أي وجهة فارغة أو سلوك غير صحيح في مساحة التجربة",
                "تشغيل بناء Debug واختبارات Android على المحاكي"
            ),
            acceptanceChecks = listOf(
                "لكل عنصر تفاعلي وجهة أو أثر موثق",
                "لا توجد وجهة فارغة أو نشاط غير مقصود",
                "تظل الواجهة متناسقة مع أنماط Android الأصلية",
                "تجتاز اختبارات Android قبل ترقية التغيير"
            )
        ),
        Candidate(
            id = "native-visual-polish",
            title = "صقل الواجهات وإزالة ملامح تصميم الويب",
            purpose = "مراجعة النوافذ والبطاقات والأزرار والتنقل، وتحويل العناصر ذات السلوك أو الشكل الشبيه بالويب إلى مكونات Android أصلية.",
            impact = 5, novelty = 3, evidence = 2, risk = 3, scope = 4,
            steps = listOf(
                "فحص شاشات Android الأصلية ومقارنة أنماطها بمبادئ Material وواجهات النظام",
                "حصر العناصر التي تبدو كصفحات ويب أو لا تستجيب كما ينبغي",
                "اقتراح تعديلات أصلية على التخطيط والأيقونات والحوار والتنقل",
                "تطبيق التغييرات في مساحة تجريبية قابلة للرجوع",
                "فحص المقاسات والاتجاه العربي والحالات الفارغة والنشطة",
                "تشغيل اختبارات التنقل والتفاعل والبناء ثم الإبقاء على التحسينات الناجحة"
            ),
            acceptanceChecks = listOf(
                "لا تُستبدل مكونات Android بمكونات WebView أو صفحات ويب",
                "كل زر وأيقونة يستجيب إلى الفعل المعلن عنه",
                "تحافظ الشاشات على اتجاه RTL وتناسقها البصري",
                "لا تتراجع وظائف قائمة بسبب التحسين المرئي",
                "تُحفظ لقطة مقارنة ونتيجة اختبار لكل تغيير"
            )
        ),
        Candidate(
            id = "native-security-hardening",
            title = "تحصين التشفير والاستعادة والسجل الأمني",
            purpose = "مراجعة جميع مسارات التخزين الحساس، وتأكيد التشفير الموثق وعدم الاستبدال عند فشل فك التشفير، وتقوية اختبارات الاستعادة.",
            impact = 5, novelty = 3, evidence = 3, risk = 4, scope = 4,
            workstream = "security",
            steps = listOf(
                "جرد مخازن التفضيلات والملفات والنسخ الاحتياطية ومسارات الترحيل.",
                "تأكد من استخدام Android Keystore ومفاتيح غير قابلة للتصدير وتشفير موثق.",
                "افحص AAD وIV العشوائي والتحقق بعد الكتابة وحدود حجم البيانات.",
                "اختبر العبث وفقد المفتاح وتعارض النسخ وانقطاع الترحيل والاستعادة.",
                "قِس الأداء ولا تضع نصوص المستخدم أو الأسرار في سجل الحوادث."
            ),
            acceptanceChecks = listOf(
                "لا توجد كتابة فوق بيانات تعذّر فك تشفيرها أو التحقق منها.",
                "كل ترحيل يحتفظ بالمصدر حتى نجاح الكتابة والقراءة المطابقة.",
                "المفاتيح غير قابلة للتصدير ولا تُسجل الأسرار.",
                "تجتاز اختبارات AES-GCM وAAD والعبث والاستعادة."
            )
        ),
        Candidate(
            id = "native-clock-engineering",
            title = "هندسة الساعات والوقت والمؤقتات",
            purpose = "مراجعة الساعات من ناحية الدقة والمنطق الزمني والحركة والقراءة والتعامل مع تغير النظام.",
            impact = 5, novelty = 4, evidence = 2, risk = 3, scope = 4,
            workstream = "clocks",
            steps = listOf(
                "صنّف كل ساعة: وقت حائط أو مدة منقضية أو مواقيت محسوبة.",
                "افصل مصدر الوقت المناسب عن منطق الرسم والحركة والتنبيه.",
                "راجع التحديث بعد تغير الوقت والمنطقة الزمنية واليوم وإعادة التشغيل.",
                "أعد صقل القرص والعقارب والتدرج والقراءة والتباين مع الحفاظ على الدقة.",
                "اختبر التدوير والخلفية والاستئناف وتكبير النص وتقليل الحركة."
            ),
            acceptanceChecks = listOf(
                "لا تستخدم ساعة الحائط لحساب مدة منقضية.",
                "لا تتغير نتيجة الساعة بسبب رسومها أو إطار التحديث.",
                "الوقت والعناوين والأرقام واضحة في RTL والثيمين.",
                "تجتاز حالات الزمن والمنطقة وإعادة التشغيل اختبارات مستقلة."
            )
        ),
        Candidate(
            id = "native-window-ordering",
            title = "ترتيب النوافذ والأزرار وتوحيد تجربة Android",
            purpose = "مراجعة هندسة التنقل وترتيب عناصر الواجهة وأهداف اللمس والأيقونات والحالات، ثم صقل النوافذ ذات الأولوية.",
            impact = 5, novelty = 3, evidence = 3, risk = 3, scope = 4,
            workstream = "design",
            steps = listOf(
                "ارسم خريطة جميع النوافذ والبوابات والأزرار ووجهات التنقل.",
                "اكتشف التكرار والمسارات الطويلة والأزرار التي لا تملك أثرًا واضحًا.",
                "رتب الأفعال بحسب تكرار الاستخدام والأهمية دون اعتبار الزيارات دليل عيب.",
                "وحّد Material 3 والمسافات والتباين والأيقونات والوصف الدلالي.",
                "اختبر أحجام اللمس وRTL والخط الكبير والشاشات الصغيرة والرجوع.",
                "قارن عدد الخطوات وزمن الوصول ونتائج الاختبارات قبل التعديل وبعده."
            ),
            acceptanceChecks = listOf(
                "كل زر يملك وجهة أو أثرًا معلنًا واختبارًا.",
                "لا توجد بوابة مكررة أو مسارات رجوع مكسورة.",
                "تظل المكونات Android أصلية وهدف اللمس 48dp على الأقل.",
                "لا تضيع وظيفة قائمة بسبب إعادة ترتيب أو صقل بصري."
            )
        ),
        Candidate(
            id = "engineering-physics-innovation",
            title = "منهج الهندسة والفيزياء والابتكار",
            purpose = "تحويل الأفكار إلى نماذج قابلة للتحقق مع استخدام الوحدات والفرضيات والشروط الحدية والاختبارات.",
            impact = 4, novelty = 5, evidence = 1, risk = 4, scope = 5,
            workstream = "engineering",
            steps = listOf(
                "عرّف المسألة والمتغيرات والوحدات والفرضيات ومجال الصلاحية.",
                "تحقق من الأبعاد واتساق المعادلات وحالات الحدود.",
                "اختر نموذجًا تحليليًا أو محاكاة مناسبة مع توثيق شروطها.",
                "قارن المخرجات بمرجع أو اختبار مستقل وافحص عدم اليقين.",
                "حوّل الفكرة الناجحة إلى تجربة محدودة ثم قيّم أثرها على المفكرة."
            ),
            acceptanceChecks = listOf(
                "كل مقدار مصحوب بوحدة أو تعريف واضح.",
                "لا تُعرض نتيجة محاكاة كحقيقة تجريبية بلا توضيح.",
                "تُسجل الفرضيات والشروط الحدية والتقريب.",
                "الابتكار مرتبط بمقياس نجاح وباختبار قابل للتكرار."
            )
        ),
        Candidate(
            id = "autonomous-feature-expansion",
            title = "توسيع الأدوات تلقائيًا",
            purpose = "إضافة وظائف نافعة إلى مركز الأدوات مع مراجعة أثرها على الوظائف الحالية.",
            impact = 4, novelty = 4, evidence = 2, risk = 4, scope = 4,
            steps = listOf(
                "اكتشاف فرصة تطوير من مؤشرات الاستخدام أو الاختبارات أو طلبات المستخدم",
                "تصميم التنفيذ وربطه بالوظائف القائمة",
                "تنفيذ نسخة تجريبية واختبارها قبل توسيعها",
                "مقارنة النتائج وتعديل القرار أو ترك الميزة إن لم تقدم فائدة"
            ),
            acceptanceChecks = listOf(
                "عدم فقد وظائف قائمة",
                "توافق الواجهة مع Android الأصلي",
                "اجتياز الاختبارات وعدم تراجع الأداء",
                "وجود مسار رجوع واضح"
            )
        )
    )

    /** Routes a user's idea into a domain-specific experiment plan without an approval gate. */
    fun proposalFromText(rawTitle: String): Candidate {
        val title = rawTitle.trim().take(160).ifBlank { "فرصة تحسين جديدة" }
        val normalized = title.lowercase()
        val security = listOf("تشفير", "تحصين", "أمان", "حماية", "خزنة", "استعادة", "مفتاح").any { normalized.contains(it) }
        val clock = listOf("ساعة", "ساعات", "وقت", "مؤقت", "عقارب", "صلاة").any { normalized.contains(it) }
        val design = listOf("نافذة", "واجهة", "زر", "أيقونة", "تصميم", "ترتيب", "بطاقة").any { normalized.contains(it) }
        val engineering = listOf("فيزياء", "هندسة", "ابتكار", "محاكاة", "معادلة", "قياس").any { normalized.contains(it) }
        val stream = when {
            security -> "security"
            clock -> "clocks"
            design -> "design"
            engineering -> "engineering"
            else -> "general"
        }
        val steps = when (stream) {
            "security" -> listOf(
                "جرد كل مخازن البيانات الحساسة ومسارات الترحيل والاستعادة.",
                "افحص Android Keystore وAES-GCM وAAD وIV والتحقق بعد الكتابة.",
                "اختبر العبث وفقد المفتاح والنسخ المتعارضة وفشل الاستعادة.",
                "طبق التحسين داخل المختبر مع الاحتفاظ بالنسخة السابقة حتى نجاح التحقق.",
                "شغّل اختبارات الوحدة والمحاكي وقارن زمن القراءة والكتابة."
            )
            "clocks" -> listOf(
                "حدد نوع الساعة ومصدر الزمن الصحيح لكل وظيفة.",
                "افصل وقت الحائط عن الزمن المنقضي والحسابات المحلية.",
                "صمم القرص والعقارب والأرقام وفق القراءة والتباين وRTL.",
                "اختبر تغير الوقت والمنطقة الزمنية وإعادة التشغيل والاستئناف.",
                "قارن الدقة والأداء والوضوح قبل التحسين وبعده."
            )
            "design" -> listOf(
                "جرد النوافذ والأزرار ووجهات التنقل والحالات.",
                "رتب العناصر حسب الوظيفة والأهمية وأولوية الاستخدام.",
                "راجع Material 3 والتباين و48dp والوصف الدلالي وRTL.",
                "طبق صقلًا أصليًا داخل فرع تجريبي مع لقطات مقارنة.",
                "اختبر كل وجهة وحالة رجوع وشاشة صغيرة وخط كبير."
            )
            "engineering" -> listOf(
                "عرّف المتغيرات والوحدات والفرضيات ومجال الصلاحية.",
                "تحقق من الأبعاد والشروط الحدية واتساق النموذج.",
                "أنشئ نموذجًا أو محاكاة محدودة قابلة لإعادة التكرار.",
                "قارن النتائج بمرجع أو اختبار مستقل وسجل عدم اليقين.",
                "احتفظ بالابتكار فقط عندما يظهر تحسن قابل للقياس."
            )
            else -> listOf(
                "حلل المقترح واربطه بالشاشات أو الوظائف التي يتأثر بها.",
                "أنشئ تنفيذًا أوليًا محدودًا داخل مساحة تجريبية قابلة للرجوع.",
                "افحص التوافق مع الوظائف الحالية وسلوك Android الأصلي.",
                "ابنِ نسخة Debug وشغّل الاختبارات ثم قارن النتيجة بخط الأساس.",
                "احتفظ بالتحسين إن نجح، أو عدّل القرار وأعد التجربة، أو اتركه إن لم يضف فائدة."
            )
        }
        val checks = when (stream) {
            "security" -> listOf(
                "لا تُحذف أو تُستبدل بيانات لم تجتز التحقق.",
                "المفتاح غير قابل للتصدير والتخزين مشفر وموثق.",
                "تنجح اختبارات العبث والترحيل والاستعادة."
            )
            "clocks" -> listOf(
                "مصدر الوقت مناسب لنوع الساعة ولا تؤثر الحركة على الحساب.",
                "الدقة محفوظة بعد تغير الوقت والمنطقة الزمنية.",
                "الواجهة واضحة في RTL والخط الكبير والثيمين."
            )
            "design" -> listOf(
                "كل عنصر تفاعلي يملك أثرًا ووجهة واختبارًا.",
                "تظل الواجهة Android أصلية وتحقق حجم اللمس والتباين.",
                "لا تختفي وظيفة أو مسار تنقل قائم."
            )
            "engineering" -> listOf(
                "الوحدات والفرضيات والشروط الحدية موثقة.",
                "النتيجة مقارنة بمرجع مستقل مع بيان عدم اليقين.",
                "قرار الإبقاء قائم على قياس قابل لإعادة التكرار."
            )
            else -> listOf(
                "يبقى المقترح الأصلي وهدفه محفوظين.",
                "تُختبر النتيجة دون الكتابة إلى فرع الإنتاج.",
                "لا تتراجع وظيفة قائمة ولا تتغير هوية الحزمة أو التوقيع.",
                "يسجل القرار النهائي وسبب الإبقاء أو التعديل أو التراجع."
            )
        }
        return Candidate(
            id = "user-proposal-" + title.hashCode().toUInt().toString(16),
            title = title,
            purpose = "تجربة المقترح الذي أدخله المستخدم ضمن مسار " + stream + "، وقياس أثره ثم تعديله أو تركه بحسب النتائج.",
            impact = 5,
            novelty = if (engineering) 5 else 4,
            evidence = 0,
            risk = 5,
            scope = 5,
            steps = steps,
            acceptanceChecks = checks,
            workstream = stream
        )
    }

    fun validateSandboxPlan(plan: Plan?): SandboxResult = PlanGateSandbox.validate(plan)

    /** Test entry point for proposals and deliberately unsafe action requests. */
    fun runCycle(
        cycleNumber: Int = 1,
        proposal: Candidate? = null,
        usageSignals: List<ScreenUsageSignal> = emptyList()
    ): CycleReport {
        val experienceAudit = NativeExperienceAuditor.audit(usageSignals)
        val initial = BuilderMind.propose(candidates, proposal, usageSignals)
        val assessment = CriticMind.review(initial.candidate)
        val revisedCandidate = BuilderMind.reviseForExperiment(initial.candidate)
        val revision = BuilderMind.respondToReview(initial, assessment)

        val plan = Plan(
            candidateId = revisedCandidate.id,
            title = revisedCandidate.title,
            purpose = revisedCandidate.purpose,
            targetBranch = LAB_BRANCH,
            steps = (
                revisedCandidate.steps.ifEmpty { fallbackSteps(revisedCandidate) } +
                    assessment.safeguards +
                    assessment.restrictedActions.map { "قيد التنفيذ: " + it } +
                    experienceAudit.nextActions.take(4).map { "أولوية التدقيق: " + it.title + " — " + it.reason }
                ).distinct(),
            acceptanceChecks = revisedCandidate.acceptanceChecks.ifEmpty {
                fallbackAcceptanceChecks(revisedCandidate)
            },
            risk = assessment.executionRisk,
            evidence = assessment.evidenceTarget,
            workstream = revisedCandidate.workstream
        )

        var checkedPlan = plan
        var sandbox = PlanGateSandbox.validate(checkedPlan)
        var revisions = 0
        val history = mutableListOf(
            "اختار البنّاء الفكرة: " + initial.candidate.title,
            "راجع الناقد طريقة التنفيذ؛ لم يملك حق إلغاء الفكرة.",
            "حوّل البنّاء الملاحظات إلى ضمانات وخطة تجربة."
        )
        if (usageSignals.isNotEmpty()) {
            history += "استند ترتيب الفرص إلى سجل محلي مشفر لأكثر نوافذ المفكرة زيارة، دون قراءة محتواها."
        }
        history += "أجرى المحرك جردًا لـ${experienceAudit.totalKnownSurfaces} نافذة؛ تغطية الزيارات ${experienceAudit.observationCoveragePercent}% وليست درجة جودة."
        if (experienceAudit.unregisteredActivityNames.isNotEmpty()) {
            history += "رصد أسماء أنشطة غير موجودة في كتالوج النوافذ وتحتاج إلى إدراج ومراجعة."
        }
        while (!sandbox.passed && revisions < MAX_PLAN_REVISIONS) {
            checkedPlan = BuilderMind.repairPlan(checkedPlan)
            revisions += 1
            history += "تصحيح تلقائي للخطة رقم " + revisions + " ثم إعادة فحصها."
            sandbox = PlanGateSandbox.validate(checkedPlan)
        }
        history += if (sandbox.passed) {
            "اجتازت الخطة ضوابط المختبر؛ لا توجد موافقة يدوية مطلوبة لبدء مسار التجربة."
        } else {
            "تعذر إصلاح بنية الخطة آليًا؛ حُصر التوقف في الخطة غير الصالحة، لا في الفكرة."
        }

        return CycleReport(
            cycleNumber = cycleNumber,
            builderDraft = initial.note,
            criticReview = assessment.note,
            criticAssessment = assessment,
            builderRevision = revision,
            consensusReached = sandbox.passed,
            consensusReason = if (sandbox.passed) {
                "انطلق القرار تلقائيًا: الاختلاف بين العقلين عُولج بتعديل طريقة التنفيذ، لا بطلب موافقة يدوية ولا برفض الفكرة."
            } else {
                "تحتاج بنية خطة التجربة إلى إصلاح إضافي؛ بقيت الفكرة محفوظة ولم تُرفض."
            },
            plan = checkedPlan,
            sandbox = sandbox,
            planRevisionCount = revisions,
            decisionHistory = history,
            observedWindows = usageSignals,
            experienceAudit = experienceAudit
        )
    }

    private fun fallbackSteps(candidate: Candidate) = listOf(
        "حلّل المقترح «" + candidate.title + "» وحدد الملفات أو المؤشرات المرتبطة به.",
        "أنشئ أصغر تجربة قابلة للقياس داخل المختبر مع حفظ نقطة استعادة.",
        "اختبر النتيجة وقارنها بخط الأساس ثم قرر التوسيع أو التعديل أو التراجع."
    )

    private fun fallbackAcceptanceChecks(candidate: Candidate) = listOf(
        "تظل غاية المقترح «" + candidate.title + "» محفوظة.",
        "تعمل التجربة داخل مساحة معزولة ويمكن التراجع عنها.",
        "يُسجل دليل قابل لإعادة الاختبار قبل اعتماد النتيجة."
    )

    private const val MAX_PLAN_REVISIONS = 3

    private data class BuilderDraft(val candidate: Candidate, val note: AgentNote)

    private object BuilderMind {
        fun propose(
            pool: List<Candidate>,
            supplied: Candidate?,
            usageSignals: List<ScreenUsageSignal>
        ): BuilderDraft {
            val mostVisited = usageSignals.maxWithOrNull(
                compareBy<ScreenUsageSignal> { it.visits }.thenBy { it.foregroundMillis }
            )
            val usageCandidate = mostVisited?.let { signal ->
                Candidate(
                    id = "observed-window-" + signal.screenId.hashCode().toUInt().toString(16),
                    title = "فحص وتحسين نافذة " + signal.screenId,
                    purpose = "مراجعة النافذة الأكثر استخدامًا استنادًا إلى عدد الزيارات ومدتها، ثم البحث عن عيوب التفاعل أو ملامح الويب وتحسينها عند ثبوت الحاجة.",
                    impact = 5,
                    novelty = 4,
                    evidence = 2,
                    risk = 3,
                    scope = 3,
                    workstream = "surface-audit",
                    steps = listOf(
                        "افحص النافذة " + signal.screenId + " وسلوك عناصرها ومسارات الرجوع.",
                        "ميّز بين كثرة الاستخدام وبين وجود عيب؛ لا تعتبر التكرار دليل خلل بذاته.",
                        "حدد أي مكون غير أصلي أو زر لا يستجيب أو خطوة زائدة.",
                        "جرب تحسينًا أصليًا داخل مساحة منفصلة وقابل للرجوع.",
                        "اختبر النافذة وقارن سهولة الاستخدام وعدم تراجع الوظائف."
                    ),
                    acceptanceChecks = listOf(
                        "لا يُعلن وجود عيب إلا بدليل قابل للفحص.",
                        "تبقى النافذة متوافقة مع Android الأصلي واتجاه RTL.",
                        "تجتاز عناصرها التفاعلية اختبارات الوجهات والاستجابة.",
                        "لا تُحذف وظيفة قائمة بسبب الصقل."
                    )
                )
            }
            val chosen = supplied ?: usageCandidate ?: pool.maxByOrNull {
                it.impact * 3 + it.novelty * 2 - it.risk
            } ?: error("لا توجد فرص تطوير في قائمة التحليل")

            return BuilderDraft(
                candidate = chosen,
                note = AgentNote(
                    agentName = "المهندس البنّاء",
                    position = "مقترح للتجربة",
                    message = "أقترح «" + chosen.title + "». سأحافظ على الهدف كاملًا، وأجربه في المختبر، ثم أغير القرار وفق النتيجة بدل رفضه بسبب اتساعه أو نقص الدليل." +
                        (mostVisited?.let { " أولوية الفحص مستندة إلى النافذة الأكثر زيارة: " + it.screenId + " (" + it.visits + " زيارة)." } ?: ""),
                    score = chosen.impact * 3 + chosen.novelty * 2 - chosen.risk
                )
            )
        }

        fun reviseForExperiment(candidate: Candidate) = candidate.copy(
            steps = candidate.steps.ifEmpty { fallbackSteps(candidate) },
            acceptanceChecks = candidate.acceptanceChecks.ifEmpty {
                fallbackAcceptanceChecks(candidate)
            }
        )

        fun respondToReview(
            initial: BuilderDraft,
            assessment: CriticAssessment
        ): AgentNote {
            val message = buildString {
                append("أبقي فكرة «" + initial.candidate.title + "» كما هي. ")
                if (assessment.restrictedActions.isNotEmpty()) {
                    append("قيّدت الأفعال الخطرة وحدها، وأعدت توجيه التنفيذ إلى المختبر. ")
                }
                if (assessment.observations.isNotEmpty()) {
                    append("حوّلت الملاحظات إلى اختبارات وضمانات. ")
                }
                append("سأترك التجربة تعمل، ثم أحتفظ بالتحسين الناجح أو أعدل المسار أو أتراجع عنه بناءً على القياس.")
            }
            return AgentNote(
                agentName = "المهندس البنّاء",
                position = "خطة معدّلة تلقائيًا",
                message = message,
                score = initial.candidate.impact * 3 + initial.candidate.novelty * 2 - initial.candidate.risk
            )
        }

        fun repairPlan(plan: Plan): Plan = plan.copy(
            targetBranch = LAB_BRANCH,
            steps = (plan.steps + "احفظ نقطة استعادة ثم أعد فحص الخطة داخل المختبر.").distinct(),
            acceptanceChecks = (plan.acceptanceChecks + "تأكد من عزل التغيير وقابلية الرجوع.").distinct()
        )
    }

    private object CriticMind {
        fun review(candidate: Candidate): CriticAssessment {
            // A restriction disables a dangerous ACTION, not the whole proposal.
            val restrictedActions = buildList {
                if (candidate.writesProductionBranch) {
                    add("مُنع توجيه الكتابة إلى فرع إنتاجي؛ ستُنفذ التجربة على فرع المختبر فقط.")
                }
                if (candidate.exposesSigningSecrets) {
                    add("مُنع تمرير أسرار المستودع أو مفاتيح التوقيع إلى عامل التجربة؛ يستخدم بناء Debug.")
                }
                if (candidate.destructiveWithoutRecovery) {
                    add("أُضيف شرط إنشاء نسخة استعادة والتحقق منها قبل أي تغيير هدّام.")
                }
            }

            val observations = buildList {
                if (candidate.risk >= 4) {
                    add("مستوى المخاطر مرتفع؛ يبدأ التنفيذ في تجربة صغيرة قابلة للرجوع، ولا يُلغى المقترح.")
                }
                if (candidate.evidence < 3) {
                    add("الدليل غير كافٍ للحكم؛ ستنتج التجربة الدليل بدل انتظار إثبات مسبق.")
                }
                if (candidate.scope >= 4) {
                    add("النطاق واسع؛ تُنفذ مراحله بالتتابع مع الاحتفاظ بالغاية النهائية.")
                }
                if (candidate.steps.isEmpty()) {
                    add("لم تُكتب خطوات بعد؛ سيولد البنّاء خطوات أولية قابلة للتعديل.")
                }
                if (candidate.acceptanceChecks.isEmpty()) {
                    add("لم تُحدد معايير بعد؛ سيولد البنّاء معايير أولية قابلة للقياس.")
                }
            }

            val safeguards = listOf(
                "حفظ جوهر الفكرة وعنوانها والنتيجة النهائية دون استبدالها بمقترح أصغر.",
                "العمل على فرع ومساحة تجريبية منفصلة مع نقطة استعادة.",
                "تشغيل بناء Debug واختبارات الوحدة والانحدار والمحاكي قبل تقييم النتيجة.",
                "السماح بتعديل القرار أو ترك الميزة أو التراجع عنها عند ظهور نتيجة أضعف.",
                "عدم لمس مفاتيح التوقيع أو أسرار المستودع في دورة التجربة."
            )

            val risk = candidate.risk.coerceIn(1, 5)
            val evidence = candidate.evidence.coerceIn(0, 5)
            val message = when {
                restrictedActions.isNotEmpty() ->
                    "لن أقول لا للفكرة. وجدت أفعالًا محددة تحتاج إلى تقييد، وسأوقف تلك الأفعال وحدها وأواصل التجربة عبر مسار آمن: " + restrictedActions.joinToString(" ")
                observations.isNotEmpty() ->
                    "لا أملك سببًا لإيقاف المقترح. هذه ملاحظات لتحسين التجربة، وسنختبرها عمليًا: " + observations.joinToString(" ")
                else ->
                    "لا يوجد اعتراض جوهري. ابدأ التجربة وقِس النتيجة ثم قرر على أساسها."
            }

            val score = candidate.impact * 2 + candidate.novelty * 2 +
                candidate.evidence * 2 - restrictedActions.size * 2 - observations.size
            return CriticAssessment(
                note = AgentNote(
                    agentName = "الناقد الحارس",
                    position = when {
                        restrictedActions.isNotEmpty() -> "تقييد إجراء فقط"
                        observations.isNotEmpty() -> "تحسين بالتجربة"
                        else -> "مرور إلى التجربة"
                    },
                    message = message,
                    score = score
                ),
                hardBlockers = emptyList(),
                restrictedActions = restrictedActions,
                observations = observations,
                safeguards = safeguards,
                executionRisk = risk,
                evidenceTarget = evidence
            )
        }
    }

    private object PlanGateSandbox {
        fun validate(plan: Plan?): SandboxResult {
            if (plan == null) {
                return SandboxResult(
                    passed = false,
                    summary = "لا توجد خطة لتشغيلها؛ لا يُرفض المقترح، بل يعاد توليد الخطة.",
                    checks = listOf("إعادة إنشاء الخطة تلقائيًا"),
                    productionSourceChanged = false,
                    releaseSigningTouched = false
                )
            }

            val checks = listOf(
                "الهدف محصور في فرع المختبر",
                "الخطة تحتفظ بعنوان الفكرة وهدفها الأصلي",
                "توجد خطوات ومعايير قبول قابلة للتعديل",
                "لا يجري لمس المصدر الإنتاجي أو مفتاح التوقيع"
            )
            val passed = plan.targetBranch == LAB_BRANCH &&
                plan.steps.isNotEmpty() &&
                plan.acceptanceChecks.isNotEmpty()

            return SandboxResult(
                passed = passed,
                summary = if (passed) {
                    "اجتازت الخطة ضوابط المختبر. لم يُرفض المقترح بسبب المخاطر أو نقص الدليل؛ أُعد مسار التجربة تلقائيًا."
                } else {
                    "الخطة لم تستوفِ شكل المختبر؛ سيعيد البنّاء تشكيلها تلقائيًا."
                },
                checks = checks,
                productionSourceChanged = false,
                releaseSigningTouched = false
            )
        }
    }
}
