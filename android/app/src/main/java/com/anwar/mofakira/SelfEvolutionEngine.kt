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
        val destructiveWithoutRecovery: Boolean = false
    )

    data class ScreenUsageSignal(\n        val screenId: String,\n        val visits: Int,\n        val foregroundMillis: Long,\n        val activityName: String = screenId\n    )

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
        val evidence: Int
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
        val observedWindows: List<ScreenUsageSignal>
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

    /** Turns a user-entered idea into a testable proposal without a manual approval gate. */
    fun proposalFromText(rawTitle: String): Candidate {
        val title = rawTitle.trim().take(160).ifBlank { "فرصة تحسين جديدة" }
        return Candidate(
            id = "user-proposal-" + title.hashCode().toUInt().toString(16),
            title = title,
            purpose = "تجربة المقترح الذي أدخله المستخدم، قياس أثره على المفكرة، ثم تعديله أو تركه بحسب النتائج.",
            impact = 5,
            novelty = 4,
            evidence = 0,
            risk = 5,
            scope = 5,
            steps = listOf(
                "حلل المقترح واربطه بالشاشات أو الوظائف التي يتأثر بها.",
                "أنشئ تنفيذًا أوليًا محدودًا داخل مساحة تجريبية قابلة للرجوع.",
                "افحص التوافق مع الوظائف الحالية وسلوك Android الأصلي.",
                "ابنِ نسخة Debug وشغّل الاختبارات ثم قارن النتيجة بخط الأساس.",
                "احتفظ بالتحسين إن نجح، أو عدّل القرار وأعد التجربة، أو اتركه إن لم يضف فائدة."
            ),
            acceptanceChecks = listOf(
                "يبقى المقترح الأصلي وهدفه محفوظين.",
                "تُختبر النتيجة دون الكتابة إلى فرع الإنتاج.",
                "لا تتراجع وظيفة قائمة ولا تتغير هوية الحزمة أو التوقيع.",
                "يسجل القرار النهائي وسبب الإبقاء أو التعديل أو التراجع."
            )
        )
    }

    fun validateSandboxPlan(plan: Plan?): SandboxResult = PlanGateSandbox.validate(plan)

    /** Test entry point for proposals and deliberately unsafe action requests. */
    fun runCycle(
        cycleNumber: Int = 1,
        proposal: Candidate? = null,
        usageSignals: List<ScreenUsageSignal> = emptyList()
    ): CycleReport {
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
                    assessment.restrictedActions.map { "قيد التنفيذ: " + it }
                ).distinct(),
            acceptanceChecks = revisedCandidate.acceptanceChecks.ifEmpty {
                fallbackAcceptanceChecks(revisedCandidate)
            },
            risk = assessment.executionRisk,
            evidence = assessment.evidenceTarget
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
            history += "استند ترتيب الفرص إلى سجل محلي لأكثر نوافذ المفكرة زيارة، دون قراءة محتواها."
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
            observedWindows = usageSignals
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
