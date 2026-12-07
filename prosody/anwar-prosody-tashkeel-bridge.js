/**
 * Hidden bridge from the local Arabic diacritizer to the prosody scanner.
 * The poet's source text is never overwritten. Model output is a proposal,
 * and the existing prosody grammar remains the sole authority for meter rules.
 */
import { inspectVocalization } from "./anwar-prosody-engine.js";
import { createLocalTashkeelEngine } from "./anwar-tashkeel.js";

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

export async function prepareVersesWithTashkeel(verses, engineFactory = createLocalTashkeelEngine) {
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

    for (const side of ["sadr", "ajuz"]) {
      const original = item[side];
      if (!needsDiacritization(original)) continue;
      try {
        const proposed = await engine.diacritize(original);
        if (typeof proposed === "string" && proposed.trim()) {
          result[side === "sadr" ? "suggestedSadr" : "suggestedAjuz"] = proposed;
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
