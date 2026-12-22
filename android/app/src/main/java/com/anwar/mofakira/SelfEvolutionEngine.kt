package com.anwar.mofakira

/**
 * Native self-evolution planning engine.
 *
 * BuilderMind protects ambition and optimizes for impact and novelty.
 * CriticMind does not veto ideas for being ambitious, broad, unfamiliar or
 * insufficiently proven. It blocks only explicit, verifiable execution hazards.
 * Uncertainty is converted into staged experiments and measurable safeguards.
 *
 * This component produces a plan for an isolated lab. It does not rewrite the
 * installed APK, access Git credentials, change production branches or sign APKs.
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
        // These are concrete execution facts, never inferred from ambition.
        val writesProductionBranch: Boolean = false,
        val exposesSigningSecrets: Boolean = false,
        val destructiveWithoutRecovery: Boolean = false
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
        // Risk remaining after the proposed controls, not the ambition rating.
        val risk: Int,
        // Evidence target demanded by the plan, not a claim that tests already ran.
        val evidence: Int
    )

    data class CriticAssessment(
        val note: AgentNote,
        val hardBlockers: List<String>,
        val observations: List<String>,
        val safeguards: List<String>,
        val executionRisk: Int,
        val evidenceTarget: Int
    ) {
        val blocksExecution: Boolean
            get() = hardBlockers.isNotEmpty()
    }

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
        val sandbox: SandboxResult
    )

    private val candidates = listOf(
        Candidate(
            id = "automatic-source-repair",
            title = "توليد ترقيعات تلقائية لشيفرة المفكرة",
            purpose = "تمكين المفكرة من اكتشاف العيوب، واقتراح إصلاحات فعلية، وبناء نسخ تجريبية، وقياس التحسن بصورة تراكمية.",
            impact = 5,
            novelty = 5,
            evidence = 1,
            risk = 5,
            scope = 5,
            steps = listOf(
                "فحص بنية المصدر والاختبارات ومؤشرات الأعطال دون قراءة محتوى كتابات المستخدم",
                "تحديد مشكلة حقيقية وصياغة تفسير قابل للتحقق مع دليل من الشيفرة أو الاختبارات",
                "اقتراح رقعة تحفظ الهدف الكامل للميزة وتعرض فرق الملفات بوضوح",
                "تطبيق الرقعة في مساحة عمل تجريبية منفصلة مع إمكانية الرجوع",
                "بناء Debug APK وتشغيل اختبارات الوحدة والانحدار والمحاكي",
                "قياس التحسن ومقارنته بخط الأساس ثم تقديم النتيجة للمراجعة"
            ),
            acceptanceChecks = listOf(
                "يبقى عنوان الفكرة وهدفها الكامل محفوظين ولا تستبدل الفكرة الكبيرة بمهمة جانبية",
                "كل اعتراض مرتبط بملف أو سطر أو اختبار أو أثر قابل لإعادة الإنتاج",
                "لا كتابة إلى main أو stable/native-golden من عامل التجربة",
                "لا وصول إلى مفاتيح التوقيع أو أسرار المستودع",
                "تجتاز التغييرات بناء Debug واختبارات الوحدة والمحاكي قبل طلب الدمج",
                "يسجل التقرير الفرق والقياسات والاختبارات ووسيلة الرجوع"
            )
        ),
        Candidate(
            id = "native-interaction-audit",
            title = "تدقيق التفاعل الأصلي ووجهات الأيقونات",
            purpose = "إنشاء سجل واضح يربط كل عنصر تفاعلي بوجهته وسلوكه واختباره قبل اقتراح تغيير في الشيفرة.",
            impact = 4,
            novelty = 2,
            evidence = 4,
            risk = 1,
            scope = 2,
            steps = listOf(
                "حصر نقاط الدخول والأزرار والأيقونات في واجهات Android الأصلية",
                "ربط كل عنصر بوجهته أو أثره المتوقع",
                "إنشاء اختبارات للحالات النشطة والمعطلة والتنقل الخلفي",
                "تشغيل بناء Debug واختبارات Android على المحاكي",
                "تسجيل النتائج والملفات التي تحتاج إلى تحسين دون تعديل النسخة الذهبية"
            ),
            acceptanceChecks = listOf(
                "لكل عنصر تفاعلي وجهة أو أثر موثق",
                "لا توجد وجهة فارغة أو نشاط غير مقصود",
                "لا تتغير هوية الحزمة أو مفتاح التوقيع",
                "تجتاز اختبارات Android قبل اقتراح أي دمج"
            )
        ),
        Candidate(
            id = "autonomous-feature-expansion",
            title = "توسيع الأدوات تلقائيًا",
            purpose = "إضافة وظائف جديدة إلى مركز الأدوات مع مراجعة أثرها على الوظائف الحالية.",
            impact = 4,
            novelty = 4,
            evidence = 2,
            risk = 4,
            scope = 4,
            steps = listOf(
                "اختيار فرصة تطوير مثبتة بقياس أو طلب واضح",
                "تصميم التنفيذ وربطه بالوظائف القائمة",
                "تنفيذ نسخة تجريبية واختبارها قبل توسيعها"
            ),
            acceptanceChecks = listOf(
                "عدم فقد وظائف قائمة",
                "توافق الواجهة مع Android الأصلي",
                "اجتياز الاختبارات"
            )
        )
    )

    fun validateSandboxPlan(plan: Plan?): SandboxResult = PlanGateSandbox.validate(plan)

    /** Exposed to unit tests so concrete unsafe facts can be tested independently. */
    fun assessCandidate(candidate: Candidate): CriticAssessment = CriticMind.review(candidate)

    fun runCycle(cycleNumber: Int = 1): CycleReport {
        val initial = BuilderMind.propose(candidates)
        val assessment = CriticMind.review(initial.candidate)

        // Preserve the selected idea. The critic may stop unsafe execution,
        // but never silently substitutes a smaller or unrelated idea.
        val revisedCandidate = initial.candidate
        val revision = BuilderMind.respondToReview(initial, assessment)
        val consensus = ConsensusMind.decide(revisedCandidate, assessment)

        val plan = if (consensus.approved) {
            Plan(
                candidateId = revisedCandidate.id,
                title = revisedCandidate.title,
                purpose = revisedCandidate.purpose,
                targetBranch = LAB_BRANCH,
                steps = revisedCandidate.steps + assessment.safeguards,
                acceptanceChecks = revisedCandidate.acceptanceChecks,
                risk = assessment.executionRisk,
                evidence = assessment.evidenceTarget
            )
        } else null

        val sandbox = PlanGateSandbox.validate(plan)
        return CycleReport(
            cycleNumber = cycleNumber,
            builderDraft = initial.note,
            criticReview = assessment.note,
            criticAssessment = assessment,
            builderRevision = revision,
            consensusReached = consensus.approved && sandbox.passed,
            consensusReason = consensus.reason,
            plan = plan,
            sandbox = sandbox
        )
    }

    private data class BuilderDraft(val candidate: Candidate, val note: AgentNote)

    private object BuilderMind {
        fun propose(pool: List<Candidate>): BuilderDraft {
            val chosen = pool.maxByOrNull { it.impact * 3 + it.novelty * 2 - it.risk }
                ?: error("لا توجد فرص تطوير في قائمة التحليل")
            return BuilderDraft(
                candidate = chosen,
                note = AgentNote(
                    agentName = "المهندس البنّاء",
                    position = "رؤية ومقترح",
                    message = "أقترح «${chosen.title}». أريد الحفاظ على كامل طموح الفكرة وتحويلها إلى قدرة حقيقية تتعلم من نتائج البناء والاختبار.",
                    score = chosen.impact * 3 + chosen.novelty * 2 - chosen.risk
                )
            )
        }

        fun respondToReview(
            initial: BuilderDraft,
            assessment: CriticAssessment
        ): AgentNote {
            val message = when {
                assessment.blocksExecution ->
                    "أحافظ على فكرة «${initial.candidate.title}» كما هي. المانع المحدد يتعلق بطريقة التنفيذ فقط؛ سنزيله أولاً دون إلغاء الفكرة أو تصغير هدفها."
                assessment.observations.isNotEmpty() ->
                    "أحتفظ بعنوان الفكرة وهدفها كاملين. حوّلت ملاحظات الناقد إلى مراحل وضوابط قابلة للاختبار، لا إلى تقليص للفكرة. سنبدأ بإثبات الجدوى ثم نوسّع التنفيذ بناءً على النتائج."
                else ->
                    "لم يظهر خلل حقيقي يستدعي الاعتراض. نعتمد الفكرة كما هي ونمضي إلى الاختبار والقياس."
            }
            return AgentNote(
                agentName = "المهندس البنّاء",
                position = "رد بعد المراجعة",
                message = message,
                score = initial.candidate.impact * 3 + initial.candidate.novelty * 2 - initial.candidate.risk
            )
        }
    }

    private object CriticMind {
        fun review(candidate: Candidate): CriticAssessment {
            val blockers = buildList {
                if (candidate.writesProductionBranch) {
                    add("خطة التنفيذ تكتب مباشرة إلى فرع إنتاجي؛ هذا تجاوز محدد لحدود المختبر.")
                }
                if (candidate.exposesSigningSecrets) {
                    add("خطة التنفيذ تكشف مادة توقيع أو أسرار مستودع؛ يجب فصلها عن عامل التخطيط.")
                }
                if (candidate.destructiveWithoutRecovery) {
                    add("هناك إجراء هدّام بلا نسخة استعادة أو مسار رجوع مثبت.")
                }
                if (candidate.steps.isEmpty()) {
                    add("لا توجد خطوات تنفيذ يمكن مراجعتها أو اختبارها.")
                }
                if (candidate.acceptanceChecks.isEmpty()) {
                    add("لا توجد معايير قبول تحدد متى يكون التنفيذ ناجحًا.")
                }
            }

            // These are execution concerns, not reasons to reject an idea.
            val observations = buildList {
                if (candidate.risk >= 4) {
                    add("مخاطر التنفيذ الأولي مرتفعة؛ تحتاج الفكرة إلى مساحة تجريب مستقلة وحدود صلاحيات.")
                }
                if (candidate.evidence < 3) {
                    add("الأدلة الحالية لا تثبت الجدوى بعد؛ المطلوب تجربة تقيسها بدل افتراض الفشل.")
                }
                if (candidate.scope >= 4) {
                    add("النطاق واسع؛ الأفضل تقسيم التسليم إلى مراحل مع إبقاء الرؤية والنتيجة النهائية كما هما.")
                }
            }

            val safeguards = buildList {
                add("حفظ جوهر الفكرة وعنوانها والنتيجة النهائية دون استبدالها بمقترح أصغر.")
                if (candidate.risk >= 4) {
                    add("ابدأ بنموذج جدوى في فرع تجريبي منفصل، مع لقطة مصدر ومسار رجوع قبل توسيع الصلاحيات.")
                }
                if (candidate.evidence < 3) {
                    add("اجمع دليلًا من الاختبارات وقياس الأداء قبل تقرير نجاح التنفيذ أو فشله.")
                }
                if (candidate.scope >= 4) {
                    add("نفّذ المراحل بالتتابع؛ كل مرحلة توسع القدرة ولا تلغي المرحلة النهائية.")
                }
                add("شغّل بناء Debug واختبارات الوحدة والانحدار والمحاكي قبل عرض أي رقعة للاعتماد.")
                add("اترك مفاتيح التوقيع وأسرار المستودع خارج المحرك وعامل التجربة.")
            }

            val executionRisk = when {
                blockers.isNotEmpty() -> 5
                candidate.risk >= 4 -> 2
                candidate.risk == 3 -> 2
                else -> candidate.risk.coerceAtLeast(1)
            }
            val evidenceTarget = maxOf(candidate.evidence, 3)

            val message = when {
                blockers.isNotEmpty() ->
                    "لدي اعتراض محدد على التنفيذ: ${blockers.joinToString(" ")} لا أرفض الفكرة؛ أوقف هذا المسار التنفيذي وحده حتى تزال النقطة المثبتة."
                observations.isNotEmpty() ->
                    "الفكرة طموحة وقيمتها ظاهرة، ولا أرى مبررًا لإلغائها أو تصغيرها. ملاحظاتي محددة في طريقة التنفيذ: ${observations.joinToString(" ")} نحافظ على الهدف ونضيف الضمانات اللازمة."
                else ->
                    "لم أجد خللًا حقيقيًا أو دليلًا يبرر الاعتراض. الفكرة سليمة ضمن المعطيات الحالية؛ أوصي بالمضي إلى الاختبار."
            }

            val score = candidate.impact * 2 + candidate.novelty * 2 +
                candidate.evidence * 2 - blockers.size * 10 - observations.size
            return CriticAssessment(
                note = AgentNote(
                    agentName = "الناقد الحارس",
                    position = when {
                        blockers.isNotEmpty() -> "مانع محدد"
                        observations.isNotEmpty() -> "تحسين التنفيذ"
                        else -> "لا اعتراض جوهري"
                    },
                    message = message,
                    score = score
                ),
                hardBlockers = blockers,
                observations = observations,
                safeguards = safeguards,
                executionRisk = executionRisk,
                evidenceTarget = evidenceTarget
            )
        }
    }

    private data class Consensus(val approved: Boolean, val reason: String)

    private object ConsensusMind {
        fun decide(candidate: Candidate, assessment: CriticAssessment): Consensus {
            val approved = !assessment.blocksExecution &&
                candidate.steps.size >= 3 &&
                candidate.acceptanceChecks.size >= 3 &&
                assessment.executionRisk <= 2 &&
                assessment.evidenceTarget >= 3

            return Consensus(
                approved = approved,
                reason = if (approved) {
                    "اتفق العقلان على إبقاء الفكرة كاملة، وتحويل ملاحظات التنفيذ إلى ضمانات واختبارات داخل المختبر."
                } else {
                    "يوجد مانع تنفيذي محدد: ${assessment.hardBlockers.joinToString(" ")} لا تُلغى الفكرة؛ يتوقف هذا المسار حتى معالجة المانع."
                }
            )
        }
    }

    private object PlanGateSandbox {
        fun validate(plan: Plan?): SandboxResult {
            if (plan == null) {
                return SandboxResult(
                    passed = false,
                    summary = "لم تُعتمد خطة تنفيذ؛ لم يبدأ التنفيذ.",
                    checks = listOf("إيقاف التنفيذ بسبب مانع محدد لم يُعالج"),
                    productionSourceChanged = false,
                    releaseSigningTouched = false
                )
            }

            val checks = listOf(
                "الهدف محصور في فرع المختبر",
                "الخطة تحتفظ بعنوان الفكرة وهدفها الأصلي",
                "الخطة تحتوي على خطوات ومعايير قبول قابلة للفحص",
                "لا يوجد إذن لتغيير المصدر الإنتاجي أو مفتاح التوقيع"
            )
            val passed = plan.targetBranch == LAB_BRANCH &&
                plan.steps.size >= 3 &&
                plan.acceptanceChecks.size >= 3 &&
                plan.risk <= 2 &&
                plan.evidence >= 3

            return SandboxResult(
                passed = passed,
                summary = if (passed) {
                    "اجتازت الخطة بوابة التخطيط للمختبر. أُعدّت حزمة عمل مرحلية؛ لم يُبنَ APK من داخل التطبيق ولم تتغير شيفرة الذهبية."
                } else {
                    "فشلت بوابة المختبر؛ أُوقف التنفيذ قبل أي كتابة."
                },
                checks = checks,
                productionSourceChanged = false,
                releaseSigningTouched = false
            )
        }
    }
}
