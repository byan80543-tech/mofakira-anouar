/**
 * Hidden bridge from the local Arabic diacritizer to the prosody scanner.
 * The poet's source text is never overwritten. Model output is a proposal,
 * and the existing prosody grammar remains the sole authority for meter rules.
 */
import { analyzeVerse, inspectVocalization } from "./anwar-prosody-engine.js";
import { createLocalTashkeelEngine } from "./anwar-tashkeel.js";
import { rankTashkeelCandidates } from "./anwar-linguistic-library.js";

function needsDiacritization(text) {
  return Boolean(String(text ?? "").trim()) && !inspectVocalization(String(text)).ready;
}

function splitVerse(verse) {
  if (Array.isArray(verse)) return { sadr: verse[0] ?? "", ajuz: verse[1] ?? "" };
  if (verse && typeof verse === "object") return { sadr: verse.sadr ?? "", ajuz: verse.ajuz ?? "" };
  return { sadr: "", ajuz: "" };
}

function isCompleteProposal(original, proposed) {
  return !needsDiacritization(original) || inspectVocalization(proposed).ready;
}

const SIMPLE_SHORT_VOWELS = new Set(["\u064E", "\u064F", "\u0650"]);
const LONG_VOWEL_CARRIERS = new Set(["ا", "ى", "و", "ي"]);

/**
 * The last ajuz consonant is the rawi candidate. When the poet left it
 * unmarked, use only a moving ending already proposed by the local model.
 * Explicit poet marks (including sukun/tanween) always take precedence.
 */
function hasUnmarkedWrittenRawi(original) {
  const finalCluster = getArabicClusters(original).at(-1);
  if (!finalCluster || LONG_VOWEL_CARRIERS.has(finalCluster.letter)) return false;
  if (finalCluster.marks.includes("\u0670")) return false;
  return !finalCluster.marks.some(mark => ARABIC_VOWEL_OR_SUKUN.has(mark));
}

function hasMovingRawi(text) {
  const finalCluster = getArabicClusters(text).at(-1);
  return Boolean(finalCluster && [...SIMPLE_SHORT_VOWELS].some(mark => finalCluster.marks.includes(mark)));
}

const GENITIVE_PREPOSITIONS = new Set(["من", "إلى", "الى", "في", "على", "عن", "لدى", "حتى"]);
const TANWEEN_MARKS = new Set(["\u064B", "\u064C", "\u064D"]);

function hasPrepositionalIdafaTail(original) {
  const words = String(original ?? "").normalize("NFC").trim().split(/\s+/u).filter(Boolean);
  if (words.length < 3) return false;
  const preposition = getArabicClusters(words.at(-3)).map(cluster => cluster.letter).join("");
  const mudaf = getArabicClusters(words.at(-2));
  const mudafLetters = mudaf.map(cluster => cluster.letter).join("");
  if (!GENITIVE_PREPOSITIONS.has(preposition)
      || mudafLetters.length < 2
      || mudafLetters.startsWith("ال")
      || mudaf.some(cluster => cluster.marks.some(mark => TANWEEN_MARKS.has(mark)))) {
    return false;
  }
  return true;
}

function applyFinalCaseVowel(text, vowel) {
  const characters = [...String(text ?? "")];
  let finalLetterIndex = -1;
  for (let index = 0; index < characters.length; index += 1) {
    if (isArabicBaseLetter(characters[index])) finalLetterIndex = index;
  }
  if (finalLetterIndex < 0) return String(text ?? "");
  let cursor = finalLetterIndex + 1;
  const retainedMarks = [];
  while (cursor < characters.length && ARABIC_MARK.test(characters[cursor])) {
    if (!ARABIC_VOWEL_OR_SUKUN.has(characters[cursor])) retainedMarks.push(characters[cursor]);
    cursor += 1;
  }
  return characters.slice(0, finalLetterIndex + 1).join("")
    + retainedMarks.join("")
    + vowel
    + characters.slice(cursor).join("");
}

function selectMovingQafiyaCandidate(original, candidates) {
  if (!hasUnmarkedWrittenRawi(original)) return null;
  const expectedVowel = hasPrepositionalIdafaTail(original) ? "\u0650" : null;
  return candidates.find(candidate => {
    if (typeof candidate?.text !== "string" || !isCompleteProposal(original, candidate.text)) return false;
    const finalCluster = getArabicClusters(candidate.text).at(-1);
    if (expectedVowel) return Boolean(finalCluster?.marks.includes(expectedVowel));
    return hasMovingRawi(candidate.text);
  }) ?? null;
}

const ARABIC_MARK = /^[\u064B-\u065F\u0670\u06D6-\u06ED]$/u;
const ARABIC_BASE_LETTER = /^\p{L}$/u;
const ARABIC_SCRIPT = /^\p{Script=Arabic}$/u;
const ARABIC_VOWEL_OR_SUKUN = new Set([
  "\u064B", "\u064C", "\u064D", "\u064E",
  "\u064F", "\u0650", "\u0652"
]);
const ARABIC_SHADDA = "\u0651";

function isArabicBaseLetter(char) {
  return ARABIC_BASE_LETTER.test(char) && ARABIC_SCRIPT.test(char);
}

function getArabicClusters(value) {
  const clusters = [];
  for (const char of String(value ?? "")) {
    if (ARABIC_MARK.test(char)) {
      if (clusters.length) clusters[clusters.length - 1].marks.push(char);
    } else if (isArabicBaseLetter(char)) {
      clusters.push({ letter: char, marks: [] });
    }
  }
  return clusters;
}

/**
 * Keep every explicit mark supplied by the poet while accepting only missing
 * marks from the local model. Vowel/sukun and shadda are merged independently:
 * an explicit sukun can never be replaced by a model-suggested short vowel.
 * A candidate that changes the Arabic letter sequence is rejected.
 */
function mergeExplicitMarks(original, proposed) {
  const sourceClusters = getArabicClusters(original);
  const proposedClusters = getArabicClusters(proposed);
  if (sourceClusters.length !== proposedClusters.length
      || sourceClusters.some((cluster, index) => cluster.letter !== proposedClusters[index]?.letter)) {
    return null;
  }

  const marksFor = (sourceMarks, proposedMarks) => {
    // Preserve the model's original combining-mark order on untouched letters.
    if (!sourceMarks.length) return proposedMarks;
    const sourceHasVowel = sourceMarks.some(mark => ARABIC_VOWEL_OR_SUKUN.has(mark));
    const sourceHasShadda = sourceMarks.includes(ARABIC_SHADDA);
    const merged = [...sourceMarks];
    for (const mark of proposedMarks) {
      if (ARABIC_VOWEL_OR_SUKUN.has(mark) && sourceHasVowel) continue;
      if (mark === ARABIC_SHADDA && sourceHasShadda) continue;
      if (!merged.includes(mark)) merged.push(mark);
    }
    return merged;
  };

  let clusterIndex = 0;
  let previousWasArabicLetter = false;
  let merged = "";
  for (const char of String(proposed ?? "")) {
    if (ARABIC_MARK.test(char)) {
      // The selected cluster's complete mark set was emitted after its letter.
      if (!previousWasArabicLetter) merged += char;
      continue;
    }
    if (isArabicBaseLetter(char)) {
      const source = sourceClusters[clusterIndex];
      const candidate = proposedClusters[clusterIndex];
      merged += char + marksFor(source.marks, candidate.marks).join("");
      clusterIndex += 1;
      previousWasArabicLetter = true;
      continue;
    }
    merged += char;
    previousWasArabicLetter = false;
  }
  return merged;
}

export async function prepareVersesWithTashkeel(verses, engineFactory = createLocalTashkeelEngine, options = {}) {
  const originals = verses.map(splitVerse);
  const required = originals.some(item => needsDiacritization(item.sadr) || needsDiacritization(item.ajuz));
  if (!required) {
    return {
      verses: originals.map(item => [item.sadr, item.ajuz]),
      suggestions: originals.map(item => ({
        status: "already-vocalized",
        originalSadr: item.sadr,
        originalAjuz: item.ajuz,
        suggestedSadr: item.sadr,
        suggestedAjuz: item.ajuz,
        changed: false,
        usedForAnalysis: true
      }))
    };
  }

  let engine;
  try {
    engine = await engineFactory();
  } catch (error) {
    return {
      verses: originals.map(item => [item.sadr, item.ajuz]),
      suggestions: originals.map(item => ({
        status: "unavailable",
        originalSadr: item.sadr,
        originalAjuz: item.ajuz,
        suggestedSadr: item.sadr,
        suggestedAjuz: item.ajuz,
        changed: false,
        usedForAnalysis: false,
        message: error?.message || "تعذر تشغيل محرك التشكيل المحلي."
      }))
    };
  }

  // Keep inference sequential on mobile devices; do not fan out ONNX sessions.
  const suggestions = [];
  for (const item of originals) {
    const result = {
      status: "suggested",
      originalSadr: item.sadr,
      originalAjuz: item.ajuz,
      suggestedSadr: item.sadr,
      suggestedAjuz: item.ajuz,
      changed: false,
      usedForAnalysis: false,
      model: engine.revision || "local-tashkeel"
    };

    const candidateSets = { sadr: [], ajuz: [] };
    for (const side of ["sadr", "ajuz"]) {
      const original = item[side];
      if (!needsDiacritization(original)) {
        candidateSets[side] = [{ text: original, score: 0 }];
        continue;
      }
      try {
        const candidates = typeof engine.diacritizeCandidates === "function"
          ? await engine.diacritizeCandidates(original, { limit: side === "ajuz" ? 8 : 6 })
          : [{ text: await engine.diacritize(original), score: 0 }];
        const validatedCandidates = (Array.isArray(candidates) ? candidates : [])
          .filter(candidate => typeof candidate?.text === "string" && candidate.text.trim())
          .slice(0, 6)
          .map(candidate => {
            const text = mergeExplicitMarks(original, candidate.text);
            return text === null ? null : { ...candidate, text };
          })
          .filter(Boolean);
        // Linguistic evidence may reorder model alternatives, but it never
        // creates a reading and never consults the meter to decide grammar.
        const inferGenitiveIdafa = side === "ajuz"
          && hasUnmarkedWrittenRawi(original)
          && hasPrepositionalIdafaTail(original);
        const modelRankedCandidates = validatedCandidates.map((candidate, candidateIndex) => ({
          ...candidate,
          modelOriginalText: candidate.text,
          modelOriginalRank: candidateIndex + 1,
          ...(inferGenitiveIdafa ? {
            text: applyFinalCaseVowel(candidate.text, "\u0650"),
            qafiyaCaseAdjustment: "prepositional-idafa-genitive"
          } : {})
        }));
        const rankCandidates = typeof options.rankCandidates === "function"
          ? options.rankCandidates
          : rankTashkeelCandidates;
        const linguisticallyRanked = await rankCandidates(modelRankedCandidates, original);
        candidateSets[side] = linguisticallyRanked.map((candidate, candidateIndex) => ({
          ...candidate,
          rank: candidateIndex + 1
        }));

        // Do not let one incomplete top-ranked path veto every complete path
        // in the bounded n-best list. Select the highest-ranked candidate that
        // actually satisfies the scanner's completeness contract.
        const highestComplete = candidateSets[side].find(candidate =>
          isCompleteProposal(original, candidate.text)
        );
        const qafiyaCandidate = side === "ajuz"
          ? selectMovingQafiyaCandidate(original, candidateSets[side])
          : null;
        const selected = qafiyaCandidate ?? highestComplete ?? candidateSets[side][0];
        const proposed = selected?.text;
        if (proposed) {
          result[side === "sadr" ? "suggestedSadr" : "suggestedAjuz"] = proposed;
          result[side === "sadr" ? "selectedSadrRank" : "selectedAjuzRank"] = selected.rank ?? 1;
          result[side === "sadr" ? "modelTopSadr" : "modelTopAjuz"] = candidateSets[side].find(candidate => candidate.modelOriginalRank === 1)?.modelOriginalText ?? proposed;
          result.linguisticEvidence = [...(result.linguisticEvidence ?? []), ...(selected.linguisticEvidence ?? [])];
          result.linguisticEvidenceScore = (result.linguisticEvidenceScore ?? 0) + (selected.linguisticScore ?? 0);
          result.selectionBasis = qafiyaCandidate
            ? selected.qafiyaCaseAdjustment ?? "qafiya-moving-ending-candidate"
            : selected.linguisticEvidence?.length
              ? "attested-linguistic-evidence"
              : "model-rank";
          if (qafiyaCandidate) {
            result.qafiyaEndingSelection = {
              kind: selected.qafiyaCaseAdjustment ?? "model-ranked-moving-rawi",
              candidateRank: selected.rank ?? null
            };
          }
          result.changed ||= proposed !== original;
        } else {
          result.status = "partial";
          result.message = "لم يُنتج النموذج تشكيلًا صالحًا لهذا الشطر.";
        }
      } catch (error) {
        result.status = "partial";
        result.message = error?.message || "تعذر تشكيل أحد الشطرين.";
      }
    }

    const sadrComplete = isCompleteProposal(item.sadr, result.suggestedSadr);
    const ajuzComplete = isCompleteProposal(item.ajuz, result.suggestedAjuz);
    result.usedForAnalysis = sadrComplete && ajuzComplete;

    // Keep the model's highest-probability reading as the primary proposal.
    // Meter-compatible alternatives are surfaced separately, never silently
    // substituted for the model's first reading.
    if (candidateSets.sadr.length && candidateSets.ajuz.length) {
      const alternatives = [];
      for (const sadrCandidate of candidateSets.sadr) {
        for (const ajuzCandidate of candidateSets.ajuz) {
          if (sadrCandidate.text === result.suggestedSadr
            && ajuzCandidate.text === result.suggestedAjuz) continue;
          if (!isCompleteProposal(item.sadr, sadrCandidate.text)
            || !isCompleteProposal(item.ajuz, ajuzCandidate.text)) continue;
          const analysis = analyzeVerse(sadrCandidate.text, ajuzCandidate.text, { learnedRules: options.learnedRules ?? [] });
          const common = analysis.candidates ?? analysis.reasoning?.commonCandidates ?? [];
          if (!common.length) continue;
          alternatives.push({
            suggestedSadr: sadrCandidate.text,
            suggestedAjuz: ajuzCandidate.text,
            meterNames: [...new Set(common.map(candidate => candidate.name))],
            score: (Number(sadrCandidate.score) + Number(ajuzCandidate.score)) / 2,
            usedForAnalysis: true,
            selectionBasis: "meter-guided-alternative"
          });
        }
      }
      const uniqueAlternatives = new Map();
      for (const alternative of alternatives.sort((a, b) => b.score - a.score)) {
        const key = alternative.suggestedSadr + "\u0000" + alternative.suggestedAjuz;
        if (!uniqueAlternatives.has(key)) uniqueAlternatives.set(key, alternative);
      }
      result.meterGuidedAlternatives = [...uniqueAlternatives.values()].slice(0, 3);
    }

    if (!result.usedForAnalysis) {
      // Never mix a complete proposal with an incomplete one in the same verse.
      // Keep the entire original verse for scansion and show proposals separately.
      result.status = "partial";
      result.message ||= "التشكيل المقترح غير مكتمل؛ لم يُستخدم في فحص الوزن.";
    } else if (!result.changed) {
      result.status = "unchanged";
    }

    suggestions.push(result);
  }

  return {
    verses: suggestions.map((item, index) => item.usedForAnalysis
      ? [item.suggestedSadr, item.suggestedAjuz]
      : [originals[index].sadr, originals[index].ajuz]),
    suggestions
  };
}
