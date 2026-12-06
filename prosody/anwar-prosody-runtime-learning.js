/**
 * Runtime bridge between the local Lamp learner and the prosody analyzer.
 *
 * Only explicitly verified knowledge from the seven approved books is read.
 * A rule is attached to an analysis only when meter, foot, position and change
 * all match exactly. This layer never promotes unreviewed OCR into grammar.
 */
import { analyzeHemistich, analyzeVerse, analyzePoem } from "./anwar-prosody-engine.js";
import { initializeProsodyLearningEngine, PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";

let learningInitialization;

function getLearningInitialization() {
  learningInitialization ??= initializeProsodyLearningEngine();
  return learningInitialization;
}

const BOOKS_BY_ID = new Map(PROSODY_LEARNING_BOOKS.map(book => [book.id, book]));
function matchesVerifiedRule(knowledge, candidateKey, foot) {
  if (knowledge.kind !== "meter-rule" || knowledge.meterKey !== candidateKey) return false;
  if (knowledge.footKey !== foot.base && knowledge.footKey !== foot.actual) return false;
  if (knowledge.location !== foot.positionKind) return false;
  return knowledge.change === foot.rule;
}

function attachKnowledgeToCandidate(candidate, verifiedKnowledge) {
  const evidence = [];
  const sides = candidate.sadr || candidate.ajuz ? ["sadr", "ajuz"] : ["hemistich"];
  for (const side of sides) {
    const parses = side === "hemistich" ? candidate.parses ?? [] : candidate[side]?.parses ?? [];
    for (const parse of parses) {
      for (const foot of parse.feet ?? []) {
        for (const record of verifiedKnowledge) {
          if (!matchesVerifiedRule(record.knowledge, candidate.key, foot)) continue;
          const book = BOOKS_BY_ID.get(record.source);
          evidence.push({
            side,
            position: foot.position,
            foot: foot.actual,
            change: foot.rule,
            sourceId: record.source,
            sourceTitle: book?.title ?? record.source,
            pageNumber: record.pageNumber,
            section: record.section,
            reviewer: record.reviewer,
            rationale: record.rationale,
            statement: record.knowledge.statement
          });
        }
      }
    }
  }
  return { ...candidate, learningEvidence: evidence };
}

export function applyVerifiedProsodyKnowledge(result, snapshot, availability = "ready") {
  const verifiedKnowledge = snapshot?.verifiedKnowledge ?? [];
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
      verifiedKnowledgeCount: verifiedKnowledge.length,
      applicableRuleCount: evidenceCount,
      applicableEvidence: enriched.flatMap(candidate => candidate.learningEvidence.map(item => ({
        meter: candidate.name,
        ...item
      }))),
      mode: "verified-source-evidence",
      explanation: evidenceCount
        ? "استُخدمت قواعد معتمدة من المصباح لأنها تطابق البحر والتفعيلة والموضع والتغيير في هذا التحليل."
        : verifiedKnowledge.length
          ? "المصباح لديه معرفة معتمدة، لكن لا توجد قاعدة تنطبق بدقة على مواضع هذا البيت؛ لذلك لم تُغيّر نتيجة الوزن."
          : "لم تُعتمد بعد قواعد قابلة للتطبيق من الكتب المدخلة؛ النتيجة الحالية صادرة عن قواعد الميزان الأساسية."
    }
  };
}

async function withLearning(result) {
  try {
    const initialized = await getLearningInitialization();
    if (!initialized.available || !initialized.engine) {
      return applyVerifiedProsodyKnowledge(result, null, "unavailable");
    }
    const snapshot = await initialized.engine.getVerifiedKnowledgeSnapshot();
    return applyVerifiedProsodyKnowledge(result, snapshot, "ready");
  } catch (error) {
    const enriched = applyVerifiedProsodyKnowledge(result, null, "error");
    enriched.learning.error = error?.message || "تعذر قراءة معرفة المصباح المحلية.";
    return enriched;
  }
}

export async function analyzeHemistichWithLearning(input, options = {}) {
  return withLearning(analyzeHemistich(input, options));
}

export async function analyzeVerseWithLearning(sadr, ajuz, options = {}) {
  return withLearning(analyzeVerse(sadr, ajuz, options));
}

export async function analyzePoemWithLearning(verses, options = {}) {
  const report = analyzePoem(verses, options);
  if (report.status === "empty") return { ...report, learning: { status: "not-needed", applicableRuleCount: 0 } };
  const analyses = await Promise.all(report.verses.map(async item => ({
    ...item,
    analysis: await withLearning(item.analysis)
  })));
  const applicableRuleCount = analyses.reduce((sum, item) => sum + (item.analysis.learning?.applicableRuleCount ?? 0), 0);
  const verifiedKnowledgeCount = Math.max(0, ...analyses.map(item => item.analysis.learning?.verifiedKnowledgeCount ?? 0));
  return {
    ...report,
    verses: analyses,
    learning: {
      status: analyses.every(item => item.analysis.learning?.status === "ready") ? "ready" : "partial",
      verifiedKnowledgeCount,
      applicableRuleCount,
      mode: "verified-source-evidence",
      explanation: applicableRuleCount
        ? "أثرت قواعد المصباح الموثقة في توثيق مواضع التفعيلات المطابقة داخل أبيات القصيدة."
        : "لم تنطبق بعد قاعدة موثقة على أبيات القصيدة؛ لم تُغيّر توقعات الوزن."
    }
  };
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
      runtimeActivation: "verified-rules-match-analysis-evidence"
    };
  } catch (error) {
    return { status: "error", message: error?.message || "تعذر قراءة تقدم المصباح." };
  }
}
