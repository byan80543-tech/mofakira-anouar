/**
 * Runtime bridge between the local Lamp learner and the prosody analyzer.
 * Only explicitly verified knowledge from the seven approved books is passed
 * to the meter matcher. Every learned license retains its source provenance.
 */
import { analyzeHemistich, analyzeVerse, analyzePoem } from "./anwar-prosody-engine.js";
import { initializeProsodyLearningEngine, PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";
import { prepareVersesWithTashkeel } from "./anwar-prosody-tashkeel-bridge.js";

let learningInitialization;
function getLearningInitialization() {
  learningInitialization ??= initializeProsodyLearningEngine();
  return learningInitialization;
}

const BOOKS_BY_ID = new Map(PROSODY_LEARNING_BOOKS.map(book => [book.id, book]));

function getRuntimeRules(snapshot) {
  const approved = new Set(snapshot?.approvedSourceIds ?? []);
  return (snapshot?.verifiedKnowledge ?? [])
    .filter(record => approved.has(record.source) && record.knowledge?.kind === "meter-rule")
    .map(record => ({
      meterKey: record.knowledge.meterKey,
      footKey: record.knowledge.footKey,
      location: record.knowledge.location,
      change: record.knowledge.change,
      statement: record.knowledge.statement,
      sourceId: record.source,
      sourceTitle: BOOKS_BY_ID.get(record.source)?.title ?? record.source,
      pageNumber: record.pageNumber,
      section: record.section,
      reviewer: record.reviewer,
      rationale: record.rationale
    }));
}

function matchesVerifiedRule(knowledge, candidateKey, foot) {
  // Learning is scoped to the exact poetic form. A full-meter rule must not
  // be presented as evidence for its majzu counterpart.
  return knowledge.meterKey === candidateKey
    && (knowledge.footKey === foot.base || knowledge.footKey === foot.actual)
    && knowledge.location === foot.positionKind
    && knowledge.change === foot.rule;
}

function attachKnowledgeToCandidate(candidate, verifiedKnowledge) {
  const evidence = [];
  const sides = candidate.sadr || candidate.ajuz ? ["sadr", "ajuz"] : ["hemistich"];
  for (const side of sides) {
    const parses = side === "hemistich" ? candidate.parses ?? [] : candidate[side]?.parses ?? [];
    for (const parse of parses) {
      for (const foot of parse.feet ?? []) {
        for (const record of verifiedKnowledge) {
          if (!matchesVerifiedRule(record, candidate.key, foot)) continue;
          evidence.push({
            side,
            position: foot.position,
            foot: foot.actual,
            change: foot.rule,
            sourceId: record.sourceId,
            sourceTitle: record.sourceTitle,
            pageNumber: record.pageNumber,
            section: record.section,
            reviewer: record.reviewer,
            rationale: record.rationale,
            statement: record.statement
          });
        }
      }
    }
  }
  return { ...candidate, learningEvidence: evidence };
}

export function applyVerifiedProsodyKnowledge(result, snapshot, availability = "ready", progress = null) {
  const verifiedKnowledge = getRuntimeRules(snapshot);
  const candidates = result.reasoning?.commonCandidates ?? result.reasoning?.candidates ?? [];
  const enriched = candidates.map(candidate => attachKnowledgeToCandidate(candidate, verifiedKnowledge));
  const evidenceCount = enriched.reduce((sum, candidate) => sum + candidate.learningEvidence.length, 0);
  const byKey = new Map(enriched.map(candidate => [candidate.key, candidate]));
  const commonCandidates = result.reasoning?.commonCandidates
    ? result.reasoning.commonCandidates.map(candidate => byKey.get(candidate.key))
    : result.reasoning?.commonCandidates;
  const reasoningCandidates = result.reasoning?.candidates
    ? result.reasoning.candidates.map(candidate => byKey.get(candidate.key))
    : result.reasoning?.candidates;

  return {
    ...result,
    reasoning: {
      ...result.reasoning,
      ...(commonCandidates ? { commonCandidates } : {}),
      ...(reasoningCandidates ? { candidates: reasoningCandidates } : {})
    },
    learning: {
      status: availability,
      approvedSourceCount: snapshot?.approvedSourceIds?.length ?? PROSODY_LEARNING_BOOKS.length,
      verifiedKnowledgeCount: snapshot?.verifiedKnowledge?.length ?? 0,
      booksRead: progress?.ingestedBookCount ?? 0,
      pagesRead: progress?.totalPagesRead ?? 0,
      pendingCandidates: progress?.pendingCandidates ?? 0,
      applicableRuleCount: evidenceCount,
      applicableEvidence: enriched.flatMap(candidate => candidate.learningEvidence.map(item => ({
        meter: candidate.name,
        ...item
      }))),
      mode: "verified-rules-in-meter-matcher",
      explanation: evidenceCount
        ? "طبّق الميزان قاعدة اعتمدها المصباح من الكتب المحددة، فدخلت في مطابقة الوزن وظهرت إحالتها هنا."
        : verifiedKnowledge.length
          ? "توجد معرفة معتمدة، لكن لا تنطبق قاعدة منها على هذا البيت؛ لذلك لم تُضف تغييرًا إلى الوزن."
          : "لم تُعتمد بعد قاعدة تشغيلية من الكتب المدخلة؛ النتيجة الحالية صادرة عن قواعد الميزان الأساسية."
    }
  };
}

async function loadLearningContext() {
  const initialized = await getLearningInitialization();
  if (!initialized.available || !initialized.engine) {
    return { availability: "unavailable", snapshot: null, progress: null, learnedRules: [] };
  }
  const [snapshot, progress] = await Promise.all([
    initialized.engine.getVerifiedKnowledgeSnapshot(),
    initialized.engine.getProgress()
  ]);
  return { availability: "ready", snapshot, progress, learnedRules: getRuntimeRules(snapshot) };
}

async function runWithLearning(analyze) {
  try {
    const context = await loadLearningContext();
    const result = analyze(context.learnedRules);
    return applyVerifiedProsodyKnowledge(result, context.snapshot, context.availability, context.progress);
  } catch (error) {
    const result = analyze([]);
    const enriched = applyVerifiedProsodyKnowledge(result, null, "error");
    enriched.learning.error = error?.message || "تعذر قراءة معرفة المصباح المحلية.";
    return enriched;
  }
}

export function analyzeHemistichWithLearning(input, options = {}) {
  return runWithLearning(learnedRules => analyzeHemistich(input, { ...options, learnedRules }));
}

export function analyzeVerseWithLearning(sadr, ajuz, options = {}) {
  return runWithLearning(learnedRules => analyzeVerse(sadr, ajuz, { ...options, learnedRules }));
}

export async function analyzePoemWithLearning(verses, options = {}) {
  try {
    const context = await loadLearningContext();
    // Run local diacritization before scansion. The original text remains untouched.
    const prepared = await prepareVersesWithTashkeel(verses, undefined, { learnedRules: context.learnedRules });
    const report = analyzePoem(prepared.verses, { ...options, learnedRules: context.learnedRules });
    if (report.status === "empty") return { ...report, learning: { status: "not-needed", applicableRuleCount: 0 } };
    const analyses = report.verses.map(item => ({
      ...item,
      analysis: applyVerifiedProsodyKnowledge(item.analysis, context.snapshot, context.availability, context.progress),
      vocalization: prepared.suggestions[item.index] ?? null
    }));
    const applicableRuleCount = analyses.reduce((sum, item) => sum + (item.analysis.learning?.applicableRuleCount ?? 0), 0);
    const verifiedKnowledgeCount = context.snapshot?.verifiedKnowledge?.length ?? 0;
    return {
      ...report,
      verses: analyses,
      tashkeel: {
        model: "Ichkil v0.3.0",
        status: prepared.suggestions.some(item => item.usedForAnalysis && item.changed)
          ? "proposal-used"
          : prepared.suggestions.some(item => item.status === "partial") ? "proposal-incomplete"
            : prepared.suggestions.some(item => item.status === "unavailable") ? "unavailable" : "not-needed",
        explanation: "التشكيل الآلي اقتراح محلي مساعد؛ لا يغيّر النص الأصلي ولا يضيف قاعدة عروضية، وتظل سلامة الوزن خاضعة لقواعد الميزان ومراجعة الشاعر."
      },
      learning: {
        status: context.availability,
        verifiedKnowledgeCount,
        booksRead: context.progress?.ingestedBookCount ?? 0,
        pagesRead: context.progress?.totalPagesRead ?? 0,
        pendingCandidates: context.progress?.pendingCandidates ?? 0,
        applicableRuleCount,
        mode: "verified-rules-in-meter-matcher",
        explanation: applicableRuleCount
          ? "طبّق الميزان قواعد المصباح الموثقة داخل مطابقة الأوزان، وأظهر مواضع انطباقها في الأبيات."
          : "لم تنطبق قاعدة موثقة على أبيات القصيدة؛ لم تُضف تغييرات جديدة إلى أوزانها."
      }
    };
  } catch (error) {
    const report = analyzePoem(verses, options);
    return {
      ...report,
      learning: {
        status: "error",
        verifiedKnowledgeCount: 0,
        applicableRuleCount: 0,
        explanation: error?.message || "تعذر قراءة معرفة المصباح؛ عُرض التحليل الأساسي دون معرفة متعلمة."
      }
    };
  }
}

export async function getProsodyLearningRuntimeStatus() {
  try {
    const initialized = await getLearningInitialization();
    if (!initialized.available || !initialized.engine) {
      return { status: "unavailable", approvedSourceCount: PROSODY_LEARNING_BOOKS.length };
    }
    const [progress, snapshot] = await Promise.all([
      initialized.engine.getProgress(),
      initialized.engine.getVerifiedKnowledgeSnapshot()
    ]);
    return {
      status: "ready",
      ...progress,
      verifiedKnowledgeCount: snapshot.verifiedKnowledge.length,
      runtimeRuleCount: getRuntimeRules(snapshot).length,
      runtimeActivation: "verified-rules-in-meter-matcher"
    };
  } catch (error) {
    return { status: "error", message: error?.message || "تعذر قراءة تقدم المصباح." };
  }
}
