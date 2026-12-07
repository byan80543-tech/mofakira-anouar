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
        changed: false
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
      model: engine.revision || "local-tashkeel"
    };
    for (const side of ["sadr", "ajuz"]) {
      const original = item[side];
      if (!needsDiacritization(original)) continue;
      try {
        const suggested = await engine.diacritize(original);
        if (typeof suggested === "string" && suggested.trim()) {
          result[side === "sadr" ? "suggestedSadr" : "suggestedAjuz"] = suggested;
          result.changed ||= suggested !== original;
        } else {
          result.status = "partial";
        }
      } catch (error) {
        result.status = "partial";
        result.message = error?.message || "تعذر تشكيل أحد الشطرين.";
      }
    }
    if (!result.changed && result.status === "suggested") result.status = "unchanged";
    suggestions.push(result);
  }

  return {
    verses: suggestions.map(item => [item.suggestedSadr, item.suggestedAjuz]),
    suggestions
  };
}
