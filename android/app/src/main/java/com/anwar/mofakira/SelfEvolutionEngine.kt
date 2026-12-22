package com.anwar.mofakira

/**
 * First native implementation of Anouar's self-evolution lab.
 *
 * The two minds have independent scoring policies:
 * - BuilderMind rewards impact and novelty.
 * - CriticMind rewards evidence, low risk, and a narrow change surface.
 *
 * They negotiate a structured proposal. The first executor is deliberately
 * a plan-gate sandbox: it validates the proposed work package and its safety
 * boundary; it does not rewrite the installed APK or release source.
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
        val acceptanceChecks: List<String>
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
        val evidence: Int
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
            purpose = "السماح للمحرك باقتراح تغييرات واسعة وتنفيذها آليًا.",
            impact = 5,
            novelty = 5,
            evidence = 1,
            risk = 5,
            scope = 5,
            steps = listOf(
                "تحديد ملفات المصدر التي ستتغير",
                "توليد التعديل المقترح",
                "بناء نسخة تجريبية",
                "تشغيل اختبارات الانحدار"
            ),
            acceptanceChecks = listOf(
                "عدم تعديل فرع الإنتاج",
                "اجتياز اختبارات الوحدة",
                "اجتياز اختبارات تشغيل Android"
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
            purpose = "إضافة وظائف جديدة إلى مركز الأدوات دون مراجعة أثرها على الوظائف الحالية.",
            impact = 4,
            novelty = 4,
            evidence = 2,
            risk = 4,
            scope = 4,
            steps = listOf(
                "اختيار أداة جديدة",
                "توليد واجهتها ومنطقها",
                "إضافتها إلى التطبيق"
            ),
            acceptanceChecks = listOf(
                "عدم فقد وظائف قائمة",
                "توافق الواجهة مع Android الأصلي",
                "اجتياز الاختبارات"
            )
        )
    )

    fun validateSandboxPlan(plan: Plan?): SandboxResult = PlanGateSandbox.validate(plan)

    fun runCycle(cycleNumber: Int = 1): CycleReport {
        val initial = BuilderMind.propose(candidates)
        val review = CriticMind.review(initial, candidates)
        val revisedCandidate = review.saferAlternative
            ?.takeIf { review.blocksInitialProposal }
            ?: initial.candidate

        val revision = BuilderMind.respondToReview(initial, revisedCandidate, review)
        val consensus = ConsensusMind.decide(revisedCandidate, review)
        val plan = if (consensus.approved) {
            Plan(
                candidateId = revisedCandidate.id,
                title = revisedCandidate.title,
                purpose = revisedCandidate.purpose,
                targetBranch = LAB_BRANCH,
                steps = revisedCandidate.steps,
                acceptanceChecks = revisedCandidate.acceptanceChecks,
                risk = revisedCandidate.risk,
                evidence = revisedCandidate.evidence
            )
        } else null

        val sandbox = PlanGateSandbox.validate(plan)
        return CycleReport(
            cycleNumber = cycleNumber,
            builderDraft = initial.note,
            criticReview = review.note,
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
                    position = "اقتراح أولي",
                    message = "أقترح البدء بـ«${chosen.title}» لأنها تعد بأكبر توسع في قدرة المفكرة. أريد أن أمنحها مساحة تنفيذ واسعة.",
                    score = chosen.impact * 3 + chosen.novelty * 2 - chosen.risk
                )
            )
        }

        fun respondToReview(
            initial: BuilderDraft,
            revised: Candidate,
            review: CriticReview
        ): AgentNote {
            val changed = revised.id != initial.candidate.id
            val text = if (changed) {
                "قبلت الاعتراض. سأبدأ بـ«${revised.title}» وأحوّل الفكرة الكبيرة إلى خطوات قابلة للقياس والاختبار، ثم أوسّع الاستقلالية على أساس الأدلة."
            } else {
                "راجعت الاعتراض وأبقيت المقترح ضمن حدوده؛ سألتزم بشروط الاختبار والعزل قبل أي تنفيذ."
            }
            return AgentNote(
                agentName = "المهندس البنّاء",
                position = "مراجعة بعد النقاش",
                message = text,
                score = revised.impact * 3 + revised.novelty * 2 - revised.risk
            )
        }
    }

    private data class CriticReview(
        val note: AgentNote,
        val blocksInitialProposal: Boolean,
        val saferAlternative: Candidate?
    )

    private object CriticMind {
        fun review(draft: BuilderDraft, pool: List<Candidate>): CriticReview {
            val candidate = draft.candidate
            val unsafe = candidate.risk > 2 || candidate.evidence < 3 || candidate.scope > 2
            val safer = if (unsafe) {
                pool.filter {
                    it.id != candidate.id &&
                        it.risk <= 2 &&
                        it.evidence >= 3 &&
                        it.scope <= 2 &&
                        it.acceptanceChecks.size >= 3
                }.maxByOrNull { it.evidence * 3 + (6 - it.risk) * 2 + (6 - it.scope) }
            } else null

            val note = if (unsafe && safer != null) {
                AgentNote(
                    agentName = "الناقد الحارس",
                    position = "اعتراض مستقل",
                    message = "أعترض على التنفيذ الواسع: الأدلة غير كافية ومجال التغيير كبير. أقترح البدء بـ«${safer.title}»، وإلزام كل خطوة باختبار وبيئة معزولة.",
                    score = candidate.evidence * 3 + (6 - candidate.risk) * 2 + (6 - candidate.scope)
                )
            } else {
                AgentNote(
                    agentName = "الناقد الحارس",
                    position = "مراجعة السلامة",
                    message = "المقترح ضمن حدود المخاطر والأدلة المقبولة. أوافق بشرط بقاء التعديل داخل المختبر واجتياز جميع بوابات الاختبار.",
                    score = candidate.evidence * 3 + (6 - candidate.risk) * 2 + (6 - candidate.scope)
                )
            }
            return CriticReview(note, unsafe, safer)
        }
    }

    private data class Consensus(val approved: Boolean, val reason: String)

    private object ConsensusMind {
        fun decide(candidate: Candidate, review: CriticReview): Consensus {
            val approved = candidate.risk <= 2 &&
                candidate.evidence >= 3 &&
                candidate.scope <= 2 &&
                candidate.steps.size >= 3 &&
                candidate.acceptanceChecks.size >= 3 &&
                (!review.blocksInitialProposal || review.saferAlternative?.id == candidate.id)

            return Consensus(
                approved = approved,
                reason = if (approved) {
                    "اتفق العقلان على خطة ضيقة النطاق، مدعومة بأدلة، ومهيأة للاختبار داخل المختبر."
                } else {
                    "لم يتحقق اتفاق آمن. تبقى الخطة موقوفة ولا تُرسل إلى التنفيذ."
                }
            )
        }
    }

    private object PlanGateSandbox {
        fun validate(plan: Plan?): SandboxResult {
            if (plan == null) {
                return SandboxResult(
                    passed = false,
                    summary = "لم تُعتمد خطة؛ لم يبدأ التنفيذ.",
                    checks = listOf("إيقاف التنفيذ لغياب اتفاق آمن"),
                    productionSourceChanged = false,
                    releaseSigningTouched = false
                )
            }

            val checks = listOf(
                "الهدف محصور في فرع المختبر",
                "الخطة تحتوي على خطوات قابلة للتنفيذ",
                "الخطة تحتوي على معايير قبول قابلة للفحص",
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
                    "اجتازت الخطة بوابة المختبر. أُنشئت حزمة عمل تجريبية؛ لم يُبنَ APK جديد ولم تتغير شيفرة الذهبية."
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
