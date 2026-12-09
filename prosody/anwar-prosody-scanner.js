/**
 * Anwar Prosody Engine — deterministic Arabic phonetic scansion.
 *
 * This is an offline, browser-safe first implementation. It requires explicit
 * vocalization for a conclusive scan and reports ambiguity instead of guessing.
 * Meter recognition is intentionally labelled experimental until its grammar
 * and corpus have been reviewed by a specialist in Arabic prosody.
 */

import { analyzeBasitQafiya, assessBasitTasriRhyme } from "./anwar-basit-qafiya.js";
import {
  getMeterRuleLicense,
  getMeterRuleLocation,
  getMeterRuleReviewNote,
  areMeterFootSequenceCompatible,
  METER_FOOT_VARIANT_POLICIES,
  METER_REQUIRED_FOOT_RULES
} from "./anwar-meter-grammar.js";

const MARKS = new Set([
  "\u064B", "\u064C", "\u064D", "\u064E", "\u064F", "\u0650",
  "\u0651", "\u0652", "\u0670"
]);
const SHORT_VOWELS = new Set(["\u064E", "\u064F", "\u0650"]);
const TANWEEN = new Map([
  ["\u064B", "a"], ["\u064C", "u"], ["\u064D", "i"]
]);
const ARABIC_LETTER = /^\p{Script=Arabic}$/u;
const SUN_LETTERS = new Set([... "تثدذرزسشصضطظلن"]);
const PUNCTUATION = /[،؛:,.!?؟()[\]{}«»“”"']/gu;
const LONG_VOWELS = new Set(["ا", "ى", "و", "ي"]);
const DAGGER_ALIF = "\u0670";
// The conventional spelling إلهي omits the dagger alif that represents its long ā.
const IMPLICIT_DAGGER_ALIF_WORDS = new Set(["إلهي"]);
// Connected forms of the pronoun retain both the full and shortened readings.
const ANA_CONNECTED_FORMS = new Set(["أنا", "وأنا", "فأنا"]);

export function normalizeProsodyInput(input) {
  if (typeof input !== "string") throw new TypeError("يجب إدخال نص عربي.");
  return input.normalize("NFC")
    .replace(/[ـ\u200B-\u200F\uFEFF]/gu, "")
    .replace(PUNCTUATION, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

function splitClusters(word) {
  const result = [];
  for (const char of word) {
    if (ARABIC_LETTER.test(char) && !MARKS.has(char)) {
      result.push({ letter: char, marks: [] });
    } else if (MARKS.has(char) && result.length) {
      result[result.length - 1].marks.push(char);
    }
  }

  // Some Arabic keyboards place fathatan after the final tanween alif
  // (e.g. «صَبْراً») instead of attaching it to the preceding consonant
  // («صَبْرًا»). Treat both spellings identically for sound, while leaving
  // the poet's original text untouched.
  const carrier = result.at(-1);
  const previous = result.at(-2);
  if (carrier?.letter === "ا"
      && carrier.marks.length === 1
      && carrier.marks[0] === "\u064B"
      && previous) {
    const previousTanween = previous.marks.some(mark => TANWEEN.has(mark));
    const previousSukun = previous.marks.includes("\u0652");
    if (!previousTanween && !previousSukun) {
      const fathaIndex = previous.marks.indexOf("\u064E");
      if (fathaIndex >= 0) previous.marks.splice(fathaIndex, 1);
      previous.marks.push("\u064B");
      carrier.marks = [];
    }
  }
  return result;
}

function isLongCarrier(clusters, index) {
  const current = clusters[index];
  const previous = clusters[index - 1];
  if (!current || !previous || current.marks.length) return false;
  const vowel = previous.marks.find(mark => SHORT_VOWELS.has(mark));
  return (current.letter === "ا" || current.letter === "ى") && vowel === "\u064E"
    || current.letter === "و" && vowel === "\u064F"
    || current.letter === "ي" && vowel === "\u0650";
}

function startsWithWaslArticle(word) {
  const clusters = splitClusters(word);
  return clusters[0]?.letter === "ا"
    && clusters[0].marks.length === 0
    && clusters[1]?.letter === "ل";
}

function finalMaddIndexBeforeWaslArticle(word) {
  const clusters = splitClusters(word);
  if (!clusters.length) return -1;
  const compactWord = clusters.map(cluster => cluster.letter).join("");
  // «أنا» has its own documented connected-reading alternatives.
  if (ANA_CONNECTED_FORMS.has(compactWord)) return -1;

  let index = clusters.length - 1;
  const last = clusters[index];
  const previous = clusters[index - 1];
  const silentPluralAlif = last?.letter === "ا"
    && previous?.letter === "و"
    && !previous.marks.some(mark => TANWEEN.has(mark));
  if (silentPluralAlif) index -= 1;

  const current = clusters[index];
  const before = clusters[index - 1];
  // Fatḥatan's written alif is an orthographic carrier, not a separate madd.
  if (current?.letter === "ا" && before?.marks.includes("\u064B")) return -1;
  return isLongCarrier(clusters, index) ? index : -1;
}

function scanWord(word, wordIndex, isFirstWord, options, issues) {
  const clusters = splitClusters(word);
  const bits = [];
  const trace = [];
  const events = [];
  if (!clusters.length) return { bits, trace, events };
  const compactWord = clusters.map(cluster => cluster.letter).join("");
  const inferDaggerAlif = IMPLICIT_DAGGER_ALIF_WORDS.has(compactWord);
  const shortenAna = options.shortenAna === true && ANA_CONNECTED_FORMS.has(compactWord);

  // Handle the definite article and hamzat al-wasl at a word boundary.
  let start = 0;
  const hasInitialAl = clusters[0]?.letter === "ا" && clusters[1]?.letter === "ل";
  const hasPrefixedWasl = ["و", "ف", "ب", "ك"].includes(clusters[0]?.letter)
    && clusters[1]?.letter === "ا"
    && clusters[1]?.marks.length === 0;

  // A prefixed conjunction/preposition is pronounced, while the following
  // hamzat al-wasl is dropped in connected speech (e.g. وَالشَّمْس، بِالْقَمَر،
  // وَاسْتَغْفَرَ). The article's lām is also dropped before a solar letter.
  if (hasPrefixedWasl) {
    const prefix = clusters[0];
    const prefixShadda = prefix.marks.includes("\u0651");
    const prefixVowel = prefix.marks.find(mark => SHORT_VOWELS.has(mark));
    const prefixTanween = prefix.marks.find(mark => TANWEEN.has(mark));
    if (prefixShadda) {
      bits.push("0");
      trace.push({ bit: "0", letter: prefix.letter, reason: "shadda-first", wordIndex });
    }
    if (prefixTanween) {
      bits.push("1", "0");
      trace.push({ bit: "1", letter: prefix.letter, reason: "tanween-vowel", wordIndex });
      trace.push({ bit: "0", letter: "ن", reason: "tanween-nun", wordIndex });
    } else if (prefixVowel) {
      bits.push("1");
      trace.push({ bit: "1", letter: prefix.letter, reason: "short-vowel", wordIndex });
    } else if (prefix.marks.includes("\u0652")) {
      bits.push("0");
      trace.push({ bit: "0", letter: prefix.letter, reason: "sukun", wordIndex });
    } else {
      issues.push({ code: "MISSING_VOWEL", wordIndex, letter: prefix.letter, message: "حركة حرف الوصل الملحق غير مضبوطة؛ يلزم تشكيل الواو أو الفاء أو الباء أو الكاف." });
    }

    start = 2;
    if (clusters[2]?.letter === "ل" && clusters[3] && SUN_LETTERS.has(clusters[3].letter)) {
      if (!clusters[3].marks.includes("\u0651")) {
        issues.push({ code: "SOLAR_SHADDA_MISSING", wordIndex, message: "لام التعريف الشمسية تحتاج إلى ضبط الشدة للتحليل الدقيق." });
      }
      start = 3;
    }
  } else if (hasInitialAl) {
    const next = clusters[2];
    if (next && SUN_LETTERS.has(next.letter)) {
      if (!next.marks.includes("\u0651")) {
        issues.push({ code: "SOLAR_SHADDA_MISSING", wordIndex, message: "لام التعريف الشمسية تحتاج إلى ضبط الشدة للتحليل الدقيق." });
      }
      // Keep the initial hamza only at the beginning of the hemistich.
      start = 2;
      if (isFirstWord) {
        bits.push("1");
        trace.push({ bit: "1", letter: "ا", reason: "hamzat-wasl-at-start", wordIndex });
      }
    } else {
      // Moon-letter article: keep alif at the beginning; drop it in wasl.
      start = 1;
      if (isFirstWord) {
        bits.push("1");
        trace.push({ bit: "1", letter: "ا", reason: "hamzat-wasl-at-start", wordIndex });
      }
    }
  } else if (clusters[0]?.letter === "ا" && !clusters[0].marks.length) {
    if (isFirstWord) {
      bits.push("1");
      trace.push({ bit: "1", letter: "ا", reason: "hamzat-wasl-at-start", wordIndex });
      start = 1;
    } else {
      start = 1;
    }
  }

  for (let i = start; i < clusters.length; i += 1) {
    const unit = clusters[i];
    const next = clusters[i + 1];
    const previous = clusters[i - 1];
    const { letter, marks } = unit;

    // Alif al-fariqa after waw al-jama'a is silent (e.g. تَذْهَبُوا).
    // It must not be mistaken for an unresolved long alif during scansion.
    const isSilentPluralAlif = letter === "ا"
      && i === clusters.length - 1
      && previous?.letter === "و"
      && !previous.marks.some(mark => TANWEEN.has(mark));
    if (isSilentPluralAlif) {
      trace.push({ bit: null, letter, reason: "silent-alif-al-fariqa", wordIndex });
      continue;
    }

    // The written alif after final fatḥatan is an orthographic carrier:
    // the tanween mark on the preceding consonant already supplied its
    // pronounced timing unit. Counting this alif again invents an unresolved
    // long vowel and incorrectly blocks otherwise fully vocalized poetry.
    const isTanweenAlif = letter === "ا"
      && i === clusters.length - 1
      && previous?.marks.includes("\u064B");
    if (isTanweenAlif) {
      trace.push({ bit: null, letter, reason: "silent-tanween-alif", wordIndex });
      continue;
    }

    if (isLongCarrier(clusters, i)) {
      if (i === options.dropFinalMaddAtIndex) {
        trace.push({
          bit: null,
          letter,
          reason: "madd-dropped-before-wasl-article",
          wordIndex
        });
        events.push({
          type: "madd-elision-before-wasl-article",
          wordIndex,
          written: compactWord,
          letter,
          label: "حذف حرف المد عند الوصل قبل لام التعريف للتخلص من التقاء الساكنين"
        });
        continue;
      }
      if (shortenAna && i === clusters.length - 1 && letter === "ا") {
        events.push({
          type: "shortened-ana-alif",
          wordIndex,
          written: compactWord,
          pronounced: compactWord.slice(0, -1) + "َ",
          label: "قصر ألف أنا في الوصل"
        });
        trace.push({
          bit: null,
          letter,
          reason: "ana-alif-dropped-in-wasl",
          wordIndex
        });
        continue;
      }
      bits.push("0");
      trace.push({ bit: "0", letter, reason: "long-vowel", wordIndex });
      continue;
    }

    const hasShadda = marks.includes("\u0651");
    const vowel = marks.find(mark => SHORT_VOWELS.has(mark));
    const tanweenMark = marks.find(mark => TANWEEN.has(mark));
    const hasSukun = marks.includes("\u0652");
    const explicitDaggerAlif = marks.includes(DAGGER_ALIF);
    const implicitDaggerAlif = inferDaggerAlif && letter === "ل";
    const hasDaggerAlif = explicitDaggerAlif || implicitDaggerAlif;
    if (hasDaggerAlif && vowel !== "\u064E") {
      issues.push({ code: "INVALID_DAGGER_ALIF", wordIndex, letter, message: "الألف الخنجرية تحتاج إلى فتحة على الحرف الذي تحمل صوته." });
    }

    if (hasShadda) {
      bits.push("0");
      trace.push({ bit: "0", letter, reason: "shadda-first", wordIndex });
    }

    if (tanweenMark) {
      bits.push("1", "0");
      trace.push({ bit: "1", letter, reason: "tanween-vowel", wordIndex });
      trace.push({ bit: "0", letter: "ن", reason: "tanween-nun", wordIndex });
      continue;
    }

    if (vowel) {
      bits.push("1");
      trace.push({ bit: "1", letter, reason: "short-vowel", wordIndex });
      if (hasDaggerAlif && vowel === "\u064E") {
        bits.push("0");
        trace.push({ bit: "0", letter: "ا", reason: explicitDaggerAlif ? "dagger-alif" : "inferred-dagger-alif", wordIndex });
      }
      if (options.extendHaaKinaaya === true && i === clusters.length - 1
          && letter === "ه" && (vowel === "\u064F" || vowel === "\u0650")) {
        const connectionLetter = vowel === "\u064F" ? "و" : "ي";
        bits.push("0");
        trace.push({ bit: "0", letter: connectionLetter, reason: "haa-sila-extension", wordIndex });
        events.push({
          type: "haa-pronoun-sila",
          wordIndex,
          written: compactWord,
          pronounced: compactWord + connectionLetter,
          label: vowel === "\u064F" ? "صلة هاء الضمير بالواو" : "صلة هاء الضمير بالياء"
        });
      }
      continue;
    }

    if (hasSukun) {
      bits.push("0");
      trace.push({ bit: "0", letter, reason: "sukun", wordIndex });
      continue;
    }

    // Bare alif at the beginning of connected speech is a wasl carrier and
    // has already been removed above. Other bare consonants are ambiguous.
    if (LONG_VOWELS.has(letter) && !marks.length) {
      if (letter === "ا" || letter === "ى") {
        issues.push({ code: "UNRESOLVED_ALIF", wordIndex, message: "ألف غير محسومة: قد تكون همزة وصل أو حرف مد." });
      } else {
        issues.push({ code: "UNRESOLVED_MADD", wordIndex, message: "واو أو ياء بلا حركة سابقة واضحة؛ يلزم ضبط النطق." });
      }
    } else {
      issues.push({ code: "MISSING_VOWEL", wordIndex, letter, message: "حرف غير مشكول؛ لا يمكن الجزم بحركته أو سكونه." });
    }
  }

  // Optional pause reading: the last short-vowelled consonant is made still.
  if (options.pauseAtEnd && trace.length) {
    const last = trace[trace.length - 1];
    if (last.bit === "1" && last.reason === "short-vowel") {
      bits[bits.length - 1] = "0";
      last.bit = "0";
      last.reason = "pause-sukun";
    }
  }

  return { bits, trace, events };
}

function traceForEnding(baseTrace, ending) {
  const trace = baseTrace.map(unit => ({ ...unit }));
  const finalUnit = trace.at(-1);
  if (!finalUnit) return trace;

  if (finalUnit.reason === "pause-sukun") {
    if (ending.mode === "connected" || ending.mode === "ishba") {
      finalUnit.bit = "1";
      finalUnit.reason = "short-vowel";
    }
    if (ending.mode === "ishba") {
      trace.push({
        bit: "0",
        letter: finalUnit.letter,
        reason: "ishba-extension",
        wordIndex: finalUnit.wordIndex
      });
    }
  } else if (finalUnit.reason === "short-vowel") {
    if (ending.mode === "pause") {
      finalUnit.bit = "0";
      finalUnit.reason = "pause-sukun";
    } else if (ending.mode === "ishba") {
      trace.push({
        bit: "0",
        letter: finalUnit.letter,
        reason: "ishba-extension",
        wordIndex: finalUnit.wordIndex
      });
    }
  }
  return trace;
}

export function scanHemistich(input, options = {}) {
  const normalized = normalizeProsodyInput(input);
  if (!normalized) {
    return { normalized, pattern: "", readings: [], trace: [], issues: [{ code: "EMPTY", message: "أدخل شطرًا شعريًا." }], ready: false };
  }
  const words = normalized.split(" ");
  // In connected speech, a final madd carrier is elided before the article's
  // hamzat al-wasl when the two sukun would otherwise meet across words.
  const maddElisionByWord = new Map();
  for (let index = 0; index < words.length - 1; index += 1) {
    if (!startsWithWaslArticle(words[index + 1])) continue;
    const maddIndex = finalMaddIndexBeforeWaslArticle(words[index]);
    if (maddIndex >= 0) maddElisionByWord.set(index, maddIndex);
  }

  const anaWordIndices = words
    .map((word, index) => ({ word, index }))
    .filter(({ word, index }) => index < words.length - 1
      && ANA_CONNECTED_FORMS.has(splitClusters(word).map(cluster => cluster.letter).join("")))
    .map(item => item.index);
  // Hāʾ al-kināya is connected when its short-vowelled form is between two
  // short-vowelled letters. Damma yields wāw; kasra yields yāʾ.
  const haaSilaWordIndices = words
    .map((word, index) => ({ word, index, clusters: splitClusters(word) }))
    .filter(({ index, clusters }) => {
      if (index >= words.length - 1 || clusters.length < 2) return false;
      const haa = clusters.at(-1);
      const before = clusters.at(-2);
      const after = splitClusters(words[index + 1])[0];
      const haaVowel = haa?.marks.find(mark => SHORT_VOWELS.has(mark));
      const beforeMoving = before?.marks.some(mark => SHORT_VOWELS.has(mark) || TANWEEN.has(mark));
      const afterMoving = after?.marks.some(mark => SHORT_VOWELS.has(mark) || TANWEEN.has(mark));
      return haa?.letter === "ه"
        && (haaVowel === "\u064F" || haaVowel === "\u0650")
        && beforeMoving && afterMoving;
    })
    .map(item => item.index);

  // Each connected "أنا" may retain its long alif (110) or use the
  // attested shortened connected reading (11). Never shorten it at pause.
  // Enumerate combinations so repeated occurrences can be read independently.
  const maxVariants = 128;
  if (2 ** anaWordIndices.length > maxVariants) {
    return {
      normalized,
      words,
      pattern: "",
      readings: [],
      trace: [],
      issues: [{
        code: "TOO_MANY_ANA_READINGS",
        message: "تكرر ضمير «أنا» في مواضع كثيرة؛ قُيّد التحليل لتجنب توليد قراءات صوتية كثيرة."
      }],
      ready: false
    };
  }

  const issues = [];
  const variants = [];
  const variantCount = 2 ** anaWordIndices.length;

  for (let mask = 0; mask < variantCount; mask += 1) {
    const shortenedIndices = new Set(
      anaWordIndices.filter((_, bitIndex) => (mask & (1 << bitIndex)) !== 0)
    );
    const variantIssues = [];
    const trace = [];
    const bits = [];
    const events = [];

    words.forEach((word, index) => {
      const result = scanWord(word, index, index === 0, {
        pauseAtEnd: options.pauseAtEnd !== false && index === words.length - 1,
        shortenAna: shortenedIndices.has(index),
        dropFinalMaddAtIndex: maddElisionByWord.get(index) ?? -1,
        extendHaaKinaaya: haaSilaWordIndices.includes(index)
      }, variantIssues);
      bits.push(...result.bits);
      trace.push(...result.trace);
      events.push(...(result.events ?? []));
    });

    if (mask === 0) issues.push(...variantIssues);
    const pattern = bits.join("");
    const finalUnit = trace.at(-1);
    const endings = [{ mode: finalUnit?.reason === "pause-sukun" ? "pause" : "connected", pattern }];
    if (finalUnit?.reason === "pause-sukun") {
      const connected = pattern.slice(0, -1) + "1";
      endings.push({ mode: "connected", pattern: connected });
      endings.push({ mode: "ishba", pattern: connected + "0" });
    } else if (finalUnit?.reason === "short-vowel") {
      endings.push({ mode: "pause", pattern: pattern.slice(0, -1) + "0" });
      endings.push({ mode: "ishba", pattern: pattern + "0" });
    }

    for (const ending of endings) {
      const readingTrace = traceForEnding(trace, ending);
      variants.push({
        ...ending,
        trace: readingTrace,
        ...(events.length ? {
          phoneticChanges: events,
          readingLabel: events.map(event => event.label).join("، ")
        } : {})
      });
    }

    if (mask === 0) {
      variants.basePattern = pattern;
      variants.baseTrace = trace;
    }
  }

  const uniqueReadings = variants.filter((reading, index, all) =>
    all.findIndex(item =>
      item.pattern === reading.pattern
      && item.mode === reading.mode
      && JSON.stringify(item.phoneticChanges ?? []) === JSON.stringify(reading.phoneticChanges ?? [])
    ) === index
  );

  return {
    normalized,
    words,
    pattern: variants.basePattern ?? "",
    readings: uniqueReadings,
    trace: variants.baseTrace ?? [],
    issues,
    ready: issues.length === 0 && Boolean(variants.basePattern),
    notation: "1 = متحرك، 0 = ساكن"
  };
}
// The ten classical feet and their canonical binary patterns.
export const FOOT_CATALOG = Object.freeze({
  faulun: { name: "فعولن", pattern: "11010", endingUnit: "sabab_khafif" },
  failun: { name: "فاعلن", pattern: "10110", endingUnit: "watad_majmu" },
  mafailun: { name: "مفاعيلن", pattern: "1101010", endingUnit: "sabab_khafif" },
  mustafilun: { name: "مستفعلن", pattern: "1010110", endingUnit: "watad_majmu" },
  mutafailun: { name: "متفاعلن", pattern: "1110110", endingUnit: "watad_majmu" },
  mafaalatun: { name: "مفاعلتن", pattern: "1101110", endingUnit: "sabab_khafif" },
  mafoolatu: { name: "مفعولاتُ", pattern: "1010101", endingUnit: "watad_mafruq" },
  failatun: { name: "فاعلاتن", pattern: "1011010", endingUnit: "sabab_khafif" },
  mustafeilun: { name: "مستفعِ لن", pattern: "1010110", endingUnit: "sabab_khafif" },
  failatun_mafruq: { name: "فاعِ لاتن", pattern: "1011010", endingUnit: "sabab_khafif" }
});

// Canonical half-line forms. These are starting grammars, not an exhaustive
// encoding of every licensed cadence, rare form, or school-specific variation.
export const METER_CATALOG = Object.freeze([
  { key: "tawil", name: "الطويل", feet: ["faulun", "mafailun", "faulun", "mafailun"] },
  { key: "madid", name: "المديد", feet: ["failatun", "failun", "failatun"] },
  { key: "basit", name: "البسيط", form: "تام", feet: ["mustafilun", "failun", "mustafilun", "failun"] },
  { key: "basit-majzu", name: "مجزوء البسيط", form: "مجزوء", feet: ["mustafilun", "failun", "mustafilun"] },
  { key: "basit-mukhalla", name: "مخلع البسيط", form: "مخلع", feet: ["mustafilun", "failun", "faulun"] },
  { key: "wafir", name: "الوافر", form: "تام", feet: ["mafaalatun", "mafaalatun", "faulun"] },
  { key: "wafir-majzu", name: "مجزوء الوافر", form: "مجزوء", feet: ["mafaalatun", "mafaalatun"] },
  { key: "kamil", name: "الكامل", form: "تام", feet: ["mutafailun", "mutafailun", "mutafailun"] },
  { key: "kamil-majzu", name: "مجزوء الكامل", form: "مجزوء", feet: ["mutafailun", "mutafailun"] },
  { key: "hazaj", name: "الهزج", feet: ["mafailun", "mafailun"] },
  { key: "rajaz", name: "الرجز", form: "تام", feet: ["mustafilun", "mustafilun", "mustafilun"] },
  { key: "rajaz-majzu", name: "مجزوء الرجز", form: "مجزوء", feet: ["mustafilun", "mustafilun"] },
  { key: "rajaz-manhuk", name: "منهوك الرجز", form: "منهوك", feet: ["mustafilun"] },
  { key: "ramal", name: "الرمل", form: "تام", feet: ["failatun", "failatun", "failatun"] },
  { key: "ramal-majzu", name: "مجزوء الرمل", form: "مجزوء", feet: ["failatun", "failatun"] },

  { key: "saree", name: "السريع", feet: ["mustafilun", "mustafilun", "mafoolatu"] },
  { key: "munsarih", name: "المنسرح", feet: ["mustafilun", "mafoolatu", "mustafilun"] },
  { key: "khafif", name: "الخفيف", feet: ["failatun", "mustafeilun", "failatun"] },
  { key: "mudari", name: "المضارع", feet: ["mafailun", "failatun_mafruq"] },
  { key: "muqtadib", name: "المقتضب", feet: ["mafoolatu", "mustafilun"] },
  { key: "mujtath", name: "المجتث", feet: ["mustafeilun", "failatun"] },
  { key: "mutaqarib", name: "المتقارب", form: "تام", feet: ["faulun", "faulun", "faulun", "faulun"] },
  { key: "mutaqarib-majzu", name: "مجزوء المتقارب", form: "مجزوء", feet: ["faulun", "faulun", "faulun"] },
  { key: "mutadarik", name: "المتدارك", form: "تام", feet: ["failun", "failun", "failun", "failun"] },
  { key: "mutadarik-majzu", name: "مجزوء المتدارك", form: "مجزوء", feet: ["failun", "failun", "failun"] }
]);

function removePatternBit(pattern, index) {
  return pattern.slice(0, index) + pattern.slice(index + 1);
}

function setPatternBit(pattern, index, value) {
  return pattern.slice(0, index) + value + pattern.slice(index + 1);
}

function footVariants(footKey, position, count, meterKey, role = "unknown", learnedRules = [], options = {}) {
  const foot = FOOT_CATALOG[footKey];
  if (!foot) return [];
  const base = foot.pattern;
  const location = getMeterRuleLocation(position, count, role);
  const isWafirEnding = meterKey === "wafir"
    && footKey === "faulun" && position === count - 1;
  const wafirEndingLicense = isWafirEnding
    ? getMeterRuleLicense("wafir", location, "faulun", "القطف")
    : null;
  const variants = [{
    pattern: base,
    rule: wafirEndingLicense ? "القطف" : "سالمة",
    location,
    license: wafirEndingLicense
      || { status: "original-form", location, note: "الصورة الأصلية للتفعيلة." }
  }];
  const seen = new Set([base + "|" + variants[0].rule]);

  const add = (pattern, rule, actualName = null) => {
    // The default hazaj grammar is intentionally immutable: Lamp learning
    // cannot introduce movement changes into this meter's fixed pattern.
    if (meterKey === "hazaj") return;
    // Basit's internal foot positions are not interchangeable: in the full
    // and mukhalla forms only the first مستفعلن is a ḥashw change-position.
    if (footKey === "mustafilun") {
      if (meterKey === "basit" && position !== 0) return;
      if (meterKey === "basit-majzu" && position !== 0 && position !== count - 1) return;
      if (meterKey === "basit-mukhalla" && position !== 0) return;
      if (meterKey === "basit-majzu" && position === count - 1
          && !["القطع", "التذييل"].includes(rule)) return;
    }
    // Mukhalla always ends in فعولن on both sides; no learned rule may alter it.
    if (meterKey === "basit-mukhalla" && footKey === "faulun" && position === count - 1) return;
    if ((meterKey === "basit" || meterKey === "basit-majzu" || meterKey === "basit-mukhalla")
        && footKey === "mustafilun" && rule === "الطي" && role !== "arud") return;
    const review = getMeterRuleReviewNote(meterKey, location, footKey, rule);
    if ([
      "explicitly-prohibited-by-source",
      "source-attested-contextual-not-enabled",
      "source-disputed-alias-not-enabled"
    ].includes(review?.status)) return;
    if (review?.status === "source-attested-needs-half-line-context" && role !== "arud") return;
    const permission = getMeterRuleLicense(meterKey, location, footKey, rule);
    // Learned permissions are form-specific: a rule verified for the full
    // meter must not silently authorize its majzu form, or the reverse.
    const learned = learnedRules.some(item =>
      item.meterKey === meterKey
      && (item.footKey === footKey || item.footKey === foot.name)
      && item.location === location
      && item.change === rule
    );
    if (!permission && !learned) return;
    actualName ??= meterKey === "ramal" && footKey === "failatun" && rule === "الخبن"
      ? "فَعِلاتُنْ"
      : footKey === "mafailun" && rule === "القبض"
        ? "مفاعلن"
        : (meterKey === "mutaqarib" || meterKey === "mutaqarib-majzu") && footKey === "faulun" && rule === "القبض"
        ? "فَعُول"
        : (meterKey === "basit" || meterKey === "basit-majzu" || meterKey === "basit-mukhalla")
        ? (footKey === "failun" && rule === "الخبن" ? "فَعِلُنْ"
          : footKey === "failun" && rule === "القطع" ? "فَعْلُنْ"
            : footKey === "mustafilun" && rule === "الخبن" ? "مُتَفْعِلُنْ"
              : footKey === "mustafilun" && rule === "الطي" ? "مُفْتَعِلُنْ"
                : footKey === "mustafilun" && rule === "الخبل" ? "مُتَعِلُنْ"
                  : footKey === "mustafilun" && rule === "القطع" ? "مَفْعُولُنْ"
                    : footKey === "mustafilun" && rule === "التذييل" ? "مُسْتَفْعِلَانْ" : null)
        : null;
    const identity = pattern + "|" + rule;
    if (seen.has(identity)) return;
    seen.add(identity);
    variants.push({
      pattern, rule, location, actualName,
      license: permission || {
        status: "verified-learned-source",
        location,
        note: "أُجيز هذا التغيير بقاعدة موثقة اعتمدها المصباح من الكتب المحددة."
      }
    });
  };

  // Single zihaf: each candidate is checked against the meter + position table.
  if (base[1] === "0") add(removePatternBit(base, 1), "الخبن");
  if (base[3] === "0") add(removePatternBit(base, 3), "الطي");
  if (base[4] === "0") add(removePatternBit(base, 4), "القبض");
  if (base[6] === "0") add(removePatternBit(base, 6), "الكف");
  if (base[1] === "1") add(setPatternBit(base, 1, "0"), "الإضمار");
  if (base[1] === "1") add(removePatternBit(base, 1), "الوقص");
  if (base[4] === "1") add(setPatternBit(base, 4, "0"), "العصب");
  if (base[4] === "1") add(removePatternBit(base, 4), "العقل");

  // Mutadarik distinguishes khabn (فَعِلُن) from tash'ith (فَعْلُن).
  if ((meterKey === "mutadarik" || meterKey === "mutadarik-majzu") && footKey === "failun") {
    add(removePatternBit(base, 2), "التشعيث");
  }

  // Wafir's kharm family is restricted to the opening foot only.
  if ((meterKey === "wafir" || meterKey === "wafir-majzu")
      && footKey === "mafaalatun" && position === 0) {
    add(removePatternBit(base, 0), "العضب");
    add(removePatternBit(setPatternBit(base, 4, "0"), 0), "الأقصم");
    add(removePatternBit(removePatternBit(base, 4), 0), "الأجم");
    add(removePatternBit(removePatternBit(setPatternBit(base, 4, "0"), 6), 0), "الأعقص");
  }

  // Mutaqarib kharm is confined to the first foot of a hemistich.
  // Sadr is the primary position; Qistas also records a minority allowance
  // in the ibtida (the opening foot of ajuz). Later feet remain excluded.
  if ((meterKey === "mutaqarib" || meterKey === "mutaqarib-majzu")
      && footKey === "faulun" && position === 0 && (role === "arud" || role === "darb")) {
    add(removePatternBit(base, 0), "الثلم", "عَوْلُنْ");
    if (base[4] === "0") {
      const qabdPattern = removePatternBit(base, 4);
      add(removePatternBit(qabdPattern, 0), "الثرم", "عَوْلُ");
    }
  }

  // In the square (majzu) wafir, qatif is a darb form, not a general ending.
  if (meterKey === "wafir-majzu" && footKey === "mafaalatun"
      && position === count - 1 && role === "darb") {
    const asab = setPatternBit(base, 4, "0");
    add(asab.slice(0, -2), "القطف");
  }

  // Full Ramal (المسدس): its usual arud is mahzuf. The source examples
  // also attest deletion + khabn in the arud (فَعِلُنْ), and khabn in the
  // darb (فَعِلاتُنْ). A sound arud is confined to verified opening tasri.
  // Kaf is deliberately not generated for the darb.
  if (meterKey === "ramal" && footKey === "failatun" && position === count - 1) {
    const deleted = base.slice(0, -2);
    if (role === "arud") {
      add(deleted, "الحذف", "فَاعِلُنْ");
      add(removePatternBit(deleted, 1), "الحذف والخبن", "فَعِلُنْ");
      if (options.allowRamalTasri === true) add(base, "سالمة", "فَاعِلَاتُنْ");
    } else if (role === "darb") {
      add(deleted, "الحذف", "فَاعِلُنْ");
      add(removePatternBit(deleted, 1), "الحذف والخبن", "فَعِلُنْ");
      add(removePatternBit(base, 1), "الخبن", "فَعِلاتُنْ");
      const maqsur = base.slice(0, -2) + "0";
      add(maqsur, "القصر", "فَاعِلَانْ");
      add(removePatternBit(maqsur, 1), "القصر والخبن", "فَعِلَانْ");
    }
  }
  // Ramal majzu: the arud is sound or makhbun; darb may be sound,
  // makhbun, musabbagh (extra final silent unit), or deleted.
  if (meterKey === "ramal-majzu" && footKey === "failatun" && position === count - 1 && role === "darb") {
    add(base + "0", "التسبيغ", "فَاعِلَاتَانْ");
    add(base.slice(0, -2), "الحذف", "فَاعِلُنْ");
  }

  // Full Basit: the darb's qat' is فَعْلُنْ and remains distinct from khabn.
  if (meterKey === "basit" && footKey === "failun"
      && position === count - 1 && role === "darb") {
    add(base.slice(0, -2) + "0", "القطع", "فَعْلُنْ");
  }
  if (meterKey === "basit" && footKey === "failun"
      && position === count - 1 && role === "arud"
      && options.allowBasitTasri === true) {
    add(base.slice(0, -2) + "0", "القطع", "فَعْلُنْ");
  }

  // Majzu Basit: simple qat' is مستفعلْ. A separate compound ending
  // (khabn + qat') is متفعلْ, transferred to فعولن in the mukhallaʿ.
  if (meterKey === "basit-majzu" && footKey === "mustafilun"
      && position === count - 1) {
    add(base.slice(0, -2) + "0", "القطع", "مَفْعُولُنْ");
    if (role === "darb") add(base + "0", "التذييل", "مُسْتَفْعِلَانْ");
  }

  // Full Rajaz has a separate maqtu darb: مستفعلن → مستفعلْ.
  // It is a cadence, not a generic zihaf, and is not enabled for arud,
  // majzu Rajaz, or the one-foot-per-half manhuk structure.
  if (meterKey === "rajaz" && footKey === "mustafilun"
      && position === count - 1 && role === "darb") {
    add(base.slice(0, -2) + "0", "القطع");
  }

  // Majzu Kamil: its four darb families are sound, maqtu, mudhayyal
  // and murafal. Arud and sound darb admit idmar; maqtu admits idmar
  // with qat', while extended endings keep only separately attested forms.
  if (meterKey === "kamil-majzu" && footKey === "mutafailun"
      && position === count - 1 && role === "darb") {
    const idmar = setPatternBit(base, 1, "0");
    const waqs = removePatternBit(base, 1);
    const khazl = removePatternBit(idmar, 3);
    add(base.slice(0, -2) + "0", "القطع");
    add(idmar.slice(0, -2) + "0", "الإضمار والقطع");
    add(base + "0", "التذييل");
    add(idmar + "0", "الإضمار والتذييل");
    add(base + "10", "الترفيل");
    add(idmar + "10", "الإضمار والترفيل");
    // Explicit Qistas witnesses: موقوص/مخزول with the two extended
    // darb endings. They are deliberately generated only in square Kamil darb.
    add(waqs + "0", "الوقص والتذييل");
    add(khazl + "0", "الخزل والتذييل");
    add(waqs + "10", "الوقص والترفيل");
    add(khazl + "10", "الخزل والترفيل");
  }

  // Compound zihaf is built from its exact component positions, then licensed.
  if (base[1] === "0" && base[3] === "0") {
    const khabal = removePatternBit(removePatternBit(base, 3), 1);
    add(khabal, "الخبل");
  }
  if (base[1] === "1" && base[3] === "0") {
    const khazl = removePatternBit(setPatternBit(base, 1, "0"), 3);
    add(khazl, "الخزل");
  }
  if (base[1] === "0" && base[6] === "0") {
    const shakl = removePatternBit(removePatternBit(base, 6), 1);
    add(shakl, "الشكل");
  }
  if (base[4] === "1" && base[6] === "0") {
    const naqs = removePatternBit(setPatternBit(base, 4, "0"), 6);
    add(naqs, "النقص");
  }

  // Mutaqarib: distinguish the shortened foot names explicitly. This is
  // important in the written scansion: the scanner pattern alone is not a
  // usable explanation for a poet checking فعول / فعلْ / فعولْ / فعْ.
  if ((meterKey === "mutaqarib" || meterKey === "mutaqarib-majzu") && footKey === "faulun") {
    if (location === "arud" || location === "darb") {
      add(base.slice(0, -2), "الحذف", "فَعَلْ");
    }
    if (meterKey === "mutaqarib" && location === "darb") {
      add(setPatternBit(base.slice(0, -1), base.length - 2, "0"), "القصر", "فَعُولْ");
      add("10", "البتر", "فَعْ");
    }
    if (meterKey === "mutaqarib-majzu" && (location === "arud" || location === "darb")) {
      add("10", "البتر", "فَعْ");
    }
  }

  // The long meter permits deletion in its darb: مفاعيلن → مفاعي.
  if (location === "darb" && base.endsWith("10") && footKey !== "faulun") {
    add(base.slice(0, -2), "الحذف");
  }

  // The majzu mutadarik has three source-described darb forms:
  // sound, mudhayyal, and makhbun-murafal (فعلاتن).
  if (meterKey === "mutadarik-majzu" && footKey === "failun" && location === "darb") {
    add(base + "0", "التذييل");
    add(removePatternBit(base, 1) + "10", "الخبن والترفيل");
  }

  const requiredRule = METER_REQUIRED_FOOT_RULES[meterKey]?.[location]?.[footKey];
  if (requiredRule) {
    let requiredRules = Array.isArray(requiredRule) ? requiredRule : [requiredRule];
    if (meterKey === "basit" && location === "arud" && options.allowBasitTasri === true) {
      requiredRules = ["الخبن", "القطع"];
    }
    if (meterKey === "ramal" && location === "arud" && options.allowRamalTasri === true) {
      requiredRules = ["الحذف", "الحذف والخبن", "سالمة"];
    }
    return variants.filter(variant => requiredRules.includes(variant.rule));
  }
  if (meterKey === "mutaqarib-majzu" && location === "darb") {
    return variants.filter(variant => ["الحذف", "البتر"].includes(variant.rule));
  }

  const interaction = METER_FOOT_VARIANT_POLICIES[meterKey]?.[location]?.[footKey];
  if (interaction?.mode === "exactly-one-of") {
    return variants.filter(variant => interaction.rules.includes(variant.rule));
  }

  return variants;
}

function matchMeterPattern(pattern, meter, role = "unknown", learnedRules = [], options = {}) {
  const paths = [];
  function visit(footIndex, cursor, feet) {
    if (paths.length >= 8) return;
    if (footIndex === meter.feet.length) {
      if (cursor === pattern.length && areMeterFootSequenceCompatible(meter.key, feet)) paths.push(feet);
      return;
    }
    const key = meter.feet[footIndex];
    for (const variant of footVariants(key, footIndex, meter.feet.length, meter.key, role, learnedRules, options)) {
      if (pattern.startsWith(variant.pattern, cursor)) {
        visit(footIndex + 1, cursor + variant.pattern.length, [
          ...feet,
          {
            footKey: key,
            base: FOOT_CATALOG[key].name,
            actual: variant.pattern,
            actualName: variant.actualName ?? null,
            rule: variant.rule,
            location: variant.location,
            meterKey: meter.key,
            role,
            footPosition: footIndex + 1,
            license: variant.license,
            start: cursor,
            end: cursor + variant.pattern.length
          }
        ]);
      }
    }
  }
  visit(0, 0, []);
  return paths;
}


function generateMeterPaths(meter, role = "unknown", learnedRules = [], options = {}) {
  let paths = [{ pattern: "", feet: [] }];
  for (let index = 0; index < meter.feet.length; index += 1) {
    const key = meter.feet[index];
    const variants = footVariants(key, index, meter.feet.length, meter.key, role, learnedRules, options);
    const next = [];
    for (const path of paths) {
      for (const variant of variants) {
        next.push({
          pattern: path.pattern + variant.pattern,
          feet: [...path.feet, {
            footKey: key,
            base: FOOT_CATALOG[key].name,
            actual: variant.pattern,
            actualName: variant.actualName ?? null,
            rule: variant.rule,
            location: variant.location,
            meterKey: meter.key,
            role,
            footPosition: index + 1,
            license: variant.license
          }]
        });
        if (next.length >= 512) break;
      }
      if (next.length >= 512) break;
    }
    paths = next;
  }
  return paths.filter(path => areMeterFootSequenceCompatible(meter.key, path.feet));
}

function alignPatterns(actual, expected) {
  const rows = actual.length + 1;
  const cols = expected.length + 1;
  const dp = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) dp[i][0] = i;
  for (let j = 0; j < cols; j += 1) dp[0][j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = actual[i - 1] === expected[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  const differences = [];
  let i = actual.length;
  let j = expected.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && actual[i - 1] === expected[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      i -= 1; j -= 1;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      differences.push({ type: "state-mismatch", actualIndex: i - 1, expectedIndex: j - 1, actual: actual[i - 1], expected: expected[j - 1] });
      i -= 1; j -= 1;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      differences.push({ type: "extra-bit", actualIndex: i - 1, expectedIndex: j, actual: actual[i - 1], expected: null });
      i -= 1;
    } else {
      differences.push({ type: "missing-bit", actualIndex: i, expectedIndex: j - 1, actual: null, expected: expected[j - 1] });
      j -= 1;
    }
  }

  return { distance: dp[actual.length][expected.length], differences: differences.reverse() };
}

export function identifyMeters(scan, options = {}) {
  if (!scan?.ready) {
    return {
      status: "needs-vocalization",
      message: "لا يمكن تحديد البحر قبل ضبط الحركات والسكنات.",
      candidates: []
    };
  }

  const meters = options.meter
    ? METER_CATALOG.filter(item => item.key === options.meter || item.name === options.meter)
    : METER_CATALOG;

  const readings = scan.readings?.length ? scan.readings : [{ mode: "given", pattern: scan.pattern }];
  const candidates = [];
  for (const meter of meters) {
    const parses = readings.flatMap(reading =>
      matchMeterPattern(reading.pattern, meter, options.role, options.learnedRules, options).map(feet => ({
        feet,
        endingMode: reading.mode,
        phoneticChanges: reading.phoneticChanges ?? [],
        readingLabel: reading.readingLabel ?? null
      }))
    );
    if (parses.length) {
      candidates.push({
        key: meter.key,
        name: meter.name,
        ...(meter.form ? { form: meter.form } : {}),
        parses: parses.map(parse => ({
          feet: parse.feet,
          endingMode: parse.endingMode,
          ...(parse.phoneticChanges.length ? {
            phoneticChanges: parse.phoneticChanges,
            readingLabel: parse.readingLabel
          } : {}),
          variations: parse.feet.filter(foot => foot.rule !== "سالمة").map(foot => foot.rule)
        }))
      });
    }
  }

  let nearMatches = [];
  if (!candidates.length) {
    nearMatches = meters.map(meter => {
      let best = null;
      for (const reading of readings) {
        for (const path of generateMeterPaths(meter, options.role, options.learnedRules, options)) {
          const aligned = alignPatterns(reading.pattern, path.pattern);
          if (!best || aligned.distance < best.distance) {
            best = {
              key: meter.key,
              name: meter.name,
              ...(meter.form ? { form: meter.form } : {}),
              distance: aligned.distance,
              score: Math.max(0, 1 - aligned.distance / Math.max(reading.pattern.length, path.pattern.length, 1)),
              expectedPattern: path.pattern,
              endingMode: reading.mode,
              feet: path.feet,
              differences: aligned.differences
            };
          }
        }
      }
      return best;
    }).filter(Boolean).sort((a, b) => a.distance - b.distance || b.score - a.score).slice(0, 3);
  }

  return {
    status: candidates.length === 1 ? "single-candidate" : candidates.length > 1 ? "ambiguous" : "no-exact-match",
    message: candidates.length === 1
      ? "انطبق الوزن على قالب مسجل؛ يلزم التحقق من مواضع الزحافات والعلل."
      : candidates.length > 1
        ? "انطبق النمط على أكثر من قالب؛ يؤجل تعيين البحر إلى مقارنة الصدر والعجز وسائر أبيات القصيدة."
        : "لا يوجد تطابق حرفي مع القوالب الحالية. أقرب الأوزان مجرد مؤشرات للمراجعة، ولا تثبت وجود كسر.",
    candidates,
    nearMatches,
    coverage: "قوالب أساسية وبعض التغييرات الشائعة؛ ليست قاعدة عروضية نهائية."
  };
}

export function analyzeHemistich(input, options = {}) {
  const scan = scanHemistich(input, options);
  const identification = identifyMeters(scan, options);
  return { ...scan, identification };
}


function finalFootRule(parse) {
  return parse?.feet?.at(-1)?.rule ?? "سالمة";
}

export function areBasitFullCadenceParsesCompatible(arudParse, darbParse, options = {}) {
  const arudRule = finalFootRule(arudParse);
  const darbRule = finalFootRule(darbParse);
  if (arudRule === "الخبن") return ["الخبن", "القطع"].includes(darbRule);
  return options.allowTasri === true
    && ["الخبن", "القطع"].includes(arudRule)
    && arudRule === darbRule
    && arudParse?.feet?.at(-1)?.actual === darbParse?.feet?.at(-1)?.actual;
}

export function areBasitMukhallaCadenceParsesCompatible(arudParse, darbParse) {
  const arudEnding = arudParse?.feet?.at(-1);
  const darbEnding = darbParse?.feet?.at(-1);
  const base = FOOT_CATALOG.faulun.pattern;
  return arudParse?.feet?.length === 3
    && darbParse?.feet?.length === 3
    && arudEnding?.footKey === "faulun" && arudEnding.rule === "سالمة" && arudEnding.actual === base
    && darbEnding?.footKey === "faulun" && darbEnding.rule === "سالمة" && darbEnding.actual === base;
}
export function areBasitMajzuCadenceParsesCompatible(arudParse, darbParse) {
  const arudRule = finalFootRule(arudParse);
  const darbRule = finalFootRule(darbParse);
  if (arudRule === "الخبن والقطع") return darbRule === "الخبن والقطع";
  if (arudRule === "القطع") {
    // The supplied lesson and Mizan al-Dhahab require matching مفعولن endings.
    return darbRule === "القطع";
  }
  if (["سالمة", "الخبن", "الطي", "الخبل"].includes(arudRule)) {
    return ["سالمة", "القطع", "التذييل"].includes(darbRule);
  }
  return false;
}

export function areMutaqaribMajzuCadenceParsesCompatible(arudParse, darbParse) {
  const arudRule = finalFootRule(arudParse);
  const darbRule = finalFootRule(darbParse);
  // The two usual pairs are deleted/deleted and deleted/abtar.
  if (arudRule === "الحذف") return ["الحذف", "البتر"].includes(darbRule);
  // Qistas preserves one additional six-foot form: abtar arud with deleted darb.
  return arudRule === "البتر" && darbRule === "الحذف";
}

export function areRamalFullCadenceParsesCompatible(arudParse, darbParse, options = {}) {
  const arudRule = finalFootRule(arudParse);
  const darbRule = finalFootRule(darbParse);
  if (arudRule === "سالمة") {
    // Tasri restores the first arud to its original form; the darb remains
    // free to take any independently licensed full-Ramal ending.
    return options.allowTasri === true
      && ["سالمة", "الخبن", "القصر", "القصر والخبن", "الحذف", "الحذف والخبن"].includes(darbRule);
  }
  if (arudRule === "الحذف") {
    return ["سالمة", "الخبن", "القصر", "القصر والخبن", "الحذف", "الحذف والخبن"].includes(darbRule);
  }
  if (arudRule === "الحذف والخبن") return darbRule === "الحذف والخبن";
  return false;
}

export function analyzeVerse(sadrText, ajuzText, options = {}) {
  // The same rhyme assessor is meter-neutral: use it for the two opening
  // tasri cases, but never enable a sound arud on a nonmatching rhyme.
  const requestsTasriCheck = options.allowBasitTasri === true || options.allowRamalTasri === true;
  const tasriAssessment = requestsTasriCheck
    ? assessBasitTasriRhyme(sadrText, ajuzText)
    : null;
  const allowBasitTasri = options.allowBasitTasri === true && tasriAssessment?.compatible === true;
  const allowRamalTasri = options.allowRamalTasri === true && tasriAssessment?.compatible === true;
  const sadr = analyzeHemistich(sadrText, { ...options, role: "arud", allowBasitTasri, allowRamalTasri });
  const ajuz = analyzeHemistich(ajuzText, { ...options, role: "darb" });
  if (!sadr.ready || !ajuz.ready) {
    return { status: "needs-vocalization", sadr, ajuz, candidates: [],
      ...(tasriAssessment ? { tasriAssessment } : {}),
      message: "يلزم ضبط الصدر والعجز قبل إصدار حكم على توافق البيت." };
  }

  const ajuzByKey = new Map(ajuz.identification.candidates.map(candidate => [candidate.key, candidate]));
  const candidates = [];
  for (const arudCandidate of sadr.identification.candidates) {
    const darbCandidate = ajuzByKey.get(arudCandidate.key);
    if (!darbCandidate) continue;
    const cadencePairs = [];
    for (const arudParse of arudCandidate.parses) {
      for (const darbParse of darbCandidate.parses) {
        let compatible = true;
        if (arudCandidate.key === "basit") {
          compatible = areBasitFullCadenceParsesCompatible(arudParse, darbParse, {
            allowTasri: allowBasitTasri
          });
        } else if (arudCandidate.key === "basit-majzu") {
          compatible = areBasitMajzuCadenceParsesCompatible(arudParse, darbParse);
        } else if (arudCandidate.key === "basit-mukhalla") {
          compatible = areBasitMukhallaCadenceParsesCompatible(arudParse, darbParse);
        } else if (arudCandidate.key === "mutaqarib-majzu") {
          compatible = areMutaqaribMajzuCadenceParsesCompatible(arudParse, darbParse);
        } else if (arudCandidate.key === "ramal") {
          compatible = areRamalFullCadenceParsesCompatible(arudParse, darbParse, { allowTasri: allowRamalTasri });
        }
        if (compatible) cadencePairs.push({ arudParse, darbParse });
      }
    }
    if (!cadencePairs.length) continue;
    const arudParses = [...new Set(cadencePairs.map(pair => pair.arudParse))];
    const darbParses = [...new Set(cadencePairs.map(pair => pair.darbParse))];
    candidates.push({ ...arudCandidate, parses: arudParses, arudParses, darbParses, cadencePairs });
  }

  return {
    status: candidates.length === 1 ? "single-candidate" : candidates.length > 1 ? "ambiguous" : "no-shared-meter",
    sadr, ajuz, candidates,
    ...(tasriAssessment ? { tasriAssessment } : {}),
    message: candidates.length
      ? "اتسق الصدر والعجز بعد فحص علاقة العروض بالضرب؛ يُحسم اسم البحر بالنظر إلى بقية أبيات القصيدة."
      : tasriAssessment && !tasriAssessment.compatible
        ? options.allowRamalTasri === true
          ? "لم يثبت تصريع مطلع الرمل من توافق قافية الصدر والعجز؛ لا تُقبل العروض الصحيحة في هذا الموضع."
          : "لم يثبت تصريع المطلع من توافق قافية الصدر والعجز؛ لا تقبل العروض المقطوعة فَعْلُنْ في هذا الموضع."
        : "لم يظهر بحر مشترك بعد فحص العروض والضرب؛ لا يُعد ذلك حكمًا قطعيًا بالكسر."
  };
}

export function assessBasitPoemDarbConsistency(verseAnalyses, sourceVerses = []) {
  const basitVerses = verseAnalyses.map((item, index) => {
    const candidate = (item.analysis?.candidates ?? []).find(entry => entry.key === "basit");
    if (!candidate) return null;
    const parses = candidate.darbParses ?? candidate.parses ?? [];
    const variants = [...new Set(parses.map(finalFootRule).filter(rule => ["الخبن", "القطع"].includes(rule)))];
    return { verse: index + 1, variants };
  }).filter(Boolean);

  if (basitVerses.length < 2 || basitVerses.length !== verseAnalyses.length) {
    return { status: "insufficient-verses", consistent: null, required: null, verses: basitVerses,
      message: "لا يكفي عدد الأبيات المتطابقة لإثبات التزام ضرب البسيط؛ يلزم فحص جميع الأبيات." };
  }
  const available = basitVerses.map(item => new Set(item.variants));
  const common = [...available[0]].filter(rule => available.every(set => set.has(rule)));
  const allObserved = [...new Set(basitVerses.flatMap(item => item.variants))];
  if (!common.length) {
    return { status: "inconsistent", consistent: false, required: [], observed: allObserved, verses: basitVerses,
      message: "تغيّرت عائلة ضرب البسيط بين الأبيات؛ راجع التقطيع ولا تخلط فَعِلُنْ المخبونة وفَعْلُنْ المقطوعة." };
  }
  if (common.length !== 1) {
    return { status: "ambiguous", consistent: null, required: common, verses: basitVerses,
      message: "ما زالت قراءة الضرب تحتمل أكثر من عائلة؛ يلزم حسم التقطيع قبل تقرير التزام القافية." };
  }

  const required = common[0];
  const qafiya = sourceVerses.length
    ? analyzeBasitQafiya(sourceVerses, required)
    : { status: "insufficient-data", consistent: null, message: "لم تُمرر أواخر الأبيات إلى فاحص القافية." };
  if (qafiya.status === "inconsistent") {
    return { status: "inconsistent-qafiya", consistent: false, required, verses: basitVerses, qafiya,
      message: qafiya.message };
  }
  const qafiyaNeedsReview = qafiya.status === "uncertain" || qafiya.status === "insufficient-data";
  return {
    status: qafiyaNeedsReview ? "cadence-consistent-qafiya-review" : "consistent",
    consistent: qafiyaNeedsReview ? null : true, required, verses: basitVerses, qafiya,
    message: qafiyaNeedsReview
      ? (required === "القطع"
        ? "استقر الضرب على فَعْلُنْ المقطوعة، لكن تعيين الردف والروي يحتاج إلى ضبط أواخر الأبيات؛ لا يصدر حكم قاطع على القافية."
        : "استقر الضرب على فَعِلُنْ المخبونة، لكن تعيين الروي يحتاج إلى مراجعة أواخر الأبيات؛ لا يصدر حكم قاطع على القافية.")
      : (required === "الخبن"
        ? "استقر الضرب على فَعِلُنْ المخبونة. " + qafiya.message
        : "استقر الضرب على فَعْلُنْ المقطوعة. " + qafiya.message)
  };
}
export function analyzePoem(verses, options = {}) {
  if (!Array.isArray(verses) || verses.length === 0) {
    return { status: "empty", verses: [], meter: null, message: "أدخل أبيات القصيدة." };
  }
  const analyses = verses.map((verse, index) => {
    const sadr = Array.isArray(verse) ? verse[0] : verse?.sadr;
    const ajuz = Array.isArray(verse) ? verse[1] : verse?.ajuz;
    const allowBasitTasri = index === 0 && options.allowBasitTasri !== false;
    const allowRamalTasri = index === 0 && options.allowRamalTasri !== false;
    return {
      index,
      analysis: analyzeVerse(sadr ?? "", ajuz ?? "", { ...options, allowBasitTasri, allowRamalTasri })
    };
  });
  const counts = new Map();
  for (const item of analyses) {
    for (const candidate of item.analysis.candidates ?? []) {
      counts.set(candidate.key, (counts.get(candidate.key) ?? 0) + 1);
    }
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const dominant = ranked[0] ?? null;
  const basitDarbConsistency = dominant?.[0] === "basit"
    ? assessBasitPoemDarbConsistency(analyses, options.sourceVerses ?? verses)
    : null;
  return {
    status: dominant ? "analyzed" : "insufficient-evidence",
    meter: dominant ? METER_CATALOG.find(item => item.key === dominant[0])?.name ?? dominant[0] : null,
    meterKey: dominant?.[0] ?? null,
    supportingVerses: dominant?.[1] ?? 0,
    totalVerses: verses.length,
    ...(basitDarbConsistency ? { basitDarbConsistency } : {}),
    verses: analyses,
    message: dominant
      ? (basitDarbConsistency?.consistent === false
        ? basitDarbConsistency.message
        : "البحر الأكثر توافقًا مع القوالب الحالية؛ يحتاج إلى مراجعة عروضية قبل اعتماد القصيدة.")
      : "لم تتوفر مطابقة كافية؛ راجع التشكيل أو الأوزان غير المغطاة."
  };
}
