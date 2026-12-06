/**
 * Anwar Prosody Engine — Phase 1 foundation.
 *
 * This module deliberately does NOT guess missing Arabic vowel marks and does
 * NOT claim to scan a complete metre yet. It normalizes fully/partially
 * vocalized input and exposes grapheme-level diagnostics for the next stages.
 */

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/u;
const TATWEEL = /\u0640/gu;
const WHITESPACE = /\s+/gu;
const PUNCTUATION = /[،؛:,.!?؟()[\]{}«»“”"']/gu;

export function normalizeArabicText(input) {
  if (typeof input !== "string") {
    throw new TypeError("يجب أن يكون النص سلسلة عربية.");
  }

  return input
    .normalize("NFC")
    .replace(TATWEEL, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/ؤ/gu, "ء")
    .replace(/ئ/gu, "ء")
    .replace(PUNCTUATION, " ")
    .replace(WHITESPACE, " ")
    .trim();
}

export function inspectVocalization(input) {
  const normalized = normalizeArabicText(input);
  const letters = [...normalized].filter((char) => /\p{Script=Arabic}/u.test(char));
  const markedLetters = letters.filter((char) => ARABIC_DIACRITICS.test(char));

  // A practical warning only: Arabic letters without attached short-vowel
  // marks are ambiguous. This is not a full morphological diacritizer.
  const hasAnyShortVowel = /[\u064B-\u0652]/u.test(normalized);
  const hasShadda = /\u0651/u.test(normalized);
  const hasSukun = /\u0652/u.test(normalized);

  return {
    normalized,
    arabicLetterCount: letters.length,
    hasAnyShortVowel,
    hasShadda,
    hasSukun,
    status: hasAnyShortVowel ? "partially-or-fully-vocalized" : "needs-vocalization",
    warning: hasAnyShortVowel
      ? "وجود بعض علامات التشكيل لا يثبت اكتمال تشكيل النص."
      : "النص غير مشكول؛ لا يصح إصدار حكم قطعي على وزنه قبل ضبط النطق."
  };
}

export function splitArabicGraphemes(input) {
  const normalized = normalizeArabicText(input);
  const graphemes = [];
  let current = "";

  for (const char of normalized) {
    if (/\p{Script=Arabic}/u.test(char) && !ARABIC_DIACRITICS.test(char)) {
      if (current) graphemes.push(current);
      current = char;
    } else if (current && ARABIC_DIACRITICS.test(char)) {
      current += char;
    } else if (current) {
      graphemes.push(current);
      current = "";
    }
  }

  if (current) graphemes.push(current);
  return graphemes;
}

export function analyzeProsodyInput(input) {
  const vocalization = inspectVocalization(input);
  const graphemes = splitArabicGraphemes(input);

  return {
    ...vocalization,
    graphemes,
    readyForMeterScan: false,
    reason: "مرحلة تأسيسية: يلزم استكمال قواعد النطق والكتابة العروضية قبل مطابقة البحور."
  };
}
