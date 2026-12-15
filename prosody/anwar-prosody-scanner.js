/**
 * Anwar Prosody Engine — deterministic Arabic phonetic scansion.
 *
 * This is an offline, browser-safe first implementation. It requires explicit
 * vocalization for a conclusive scan and reports ambiguity instead of guessing.
 * Meter recognition is intentionally labelled experimental until its grammar
 * and corpus have been reviewed by a specialist in Arabic prosody.
 */

import { analyzeBasitQafiya, assessBasitTasriRhyme } from "./anwar-basit-qafiya.js";
import { preprocessProsodyExceptions } from "./anwar-prosody-normalization.js?v=20261213-general-shadda";
import { PROSODY_FOOT_VOCALIZATIONS } from "./anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1";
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

function hasExplicitSplitGemination(clusters, index) {
  const first = clusters[index];
  const second = clusters[index + 1];
  return Boolean(
    first
    && second
    && first.letter === second.letter
    && first.marks.includes("\u0652")
    && second.marks.some(mark => SHORT_VOWELS.has(mark) || TANWEEN.has(mark))
  );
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
  return ["ا", "ٱ"].includes(clusters[0]?.letter)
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


function scanAllahLexeme(clusters, wordIndex, isFirstWord, previousWord, options, issues) {
  const letters = clusters.map(cluster => cluster.letter);
  const previous = splitClusters(previousWord || "").map(cluster => cluster.letter).join("");
  const afterVocative = previous === "يا";
  let prefixIndex = -1;
  let secondaryPrefixIndex = -1;
  let haaIndex = -1;
  let initialMode = "none";
  let prefixIsLām = false;
  let exactArudiForm = false;

  // The exact teacher-supplied form: اللْاَاهُ
  // The first written lām is assimilated and silent; the next lām is sakin,
  // followed by a fatha-bearing alif, a long alif, and the moving hā'.
  if (letters.length === 6
      && letters[0] === "ا"
      && letters[1] === "ل"
      && letters[2] === "ل"
      && clusters[2].marks.includes("ْ")
      && letters[3] === "ا"
      && clusters[3].marks.includes("َ")
      && letters[4] === "ا"
      && clusters[4].marks.length === 0
      && letters[5] === "ه") {
    initialMode = "wasl";
    haaIndex = 5;
    exactArudiForm = true;
  }

  // Canonical Allah: ا + ل + ل + ه. The long ā is written with dagger alif
  // and may be absent from plain text; the word itself licenses that madd.
  if (exactArudiForm) {
    // The exact user-supplied form above already defines all lexical positions.
  } else if ((letters[0] === "ا" || letters[0] === "ٱ")
      && letters[1] === "ل" && letters[2] === "ل" && letters[3] === "ه") {
    initialMode = "wasl";
    haaIndex = 3;
  } else if (letters[0] === "أ"
      && letters[1] === "ل" && letters[2] === "ل" && letters[3] === "ه") {
    initialMode = "qat";
    haaIndex = 3;
  } else if (letters[0] === "ل" && letters[1] === "ل" && letters[2] === "ه") {
    // لِلَّهِ: the prefixed lām is pronounced; the remaining geminated lām
    // is two timing units even when its shadda is not typed.
    prefixIndex = 0;
    prefixIsLām = true;
    haaIndex = 2;
  } else if (["و", "ف"].includes(letters[0])
      && letters[1] === "ل" && letters[2] === "ل" && letters[3] === "ه") {
    // Conjunction + preposition: وَلِلَّهِ / فَلِلَّهِ.
    prefixIndex = 0;
    secondaryPrefixIndex = 1;
    prefixIsLām = true;
    haaIndex = 3;
  } else if (["ب", "و", "ف", "ك", "ت"].includes(letters[0])
      && (letters[1] === "ا" || letters[1] === "ٱ")
      && letters[2] === "ل" && letters[3] === "ل" && letters[4] === "ه") {
    // The tāʾ of oath is included with the attached particles.
    prefixIndex = 0;
    initialMode = "prefixed-wasl";
    haaIndex = 4;
  } else {
    return null;
  }

  const tail = clusters.slice(haaIndex + 1);
  if (tail.length > 1 || (tail.length === 1 && tail[0].letter !== "و")) return null;
  const hasFinalWaw = tail.length === 1;
  const bits = [];
  const trace = [];
  const events = [];
  const emit = (bit, letter, reason, extra = {}) => {
    bits.push(bit);
    trace.push({ bit, letter, reason, wordIndex, ...extra });
  };

  if (prefixIndex >= 0) {
    const prefixIndexes = [prefixIndex, secondaryPrefixIndex].filter(index => index >= 0);
    for (const index of prefixIndexes) {
      const prefix = clusters[index];
      const vowel = prefix.marks.find(mark => SHORT_VOWELS.has(mark));
      const tanween = prefix.marks.find(mark => TANWEEN.has(mark));
      if (prefix.marks.includes("\u0651")) emit("0", prefix.letter, "shadda-first");
      if (tanween) {
        emit("1", prefix.letter, "tanween-vowel");
        emit("0", "ن", "tanween-nun");
      } else if (vowel) {
        emit("1", prefix.letter, "short-vowel");
      } else if (prefix.marks.includes("\u0652")) {
        emit("0", prefix.letter, "sukun");
      } else {
        issues.push({
          code: "MISSING_VOWEL",
          wordIndex,
          letter: prefix.letter,
          message: "حركة الحرف السابق للفظ الجلالة غير مضبوطة؛ لا يمكن الجزم ببنيته الصوتية."
        });
      }
    }
  } else if (initialMode === "qat" || (initialMode === "wasl" && (isFirstWord || afterVocative))) {
    emit("1", clusters[0].letter, initialMode === "qat" || afterVocative
      ? "allah-hamza-qat" : "hamzat-wasl-at-start");
  } else if (initialMode === "wasl") {
    trace.push({ bit: null, letter: clusters[0].letter, reason: "allah-hamzat-wasl-dropped", wordIndex });
  }

  if (exactArudiForm) {
    emit("0", "ل", "allah-exact-form-lam-sukun");
    emit("1", "ا", "allah-exact-form-fatha-alif");
    emit("0", "ا", "allah-exact-form-long-alif");
  } else {
    // Legacy lexical forms remain supported for attached and explicitly
    // different spellings; the standalone spelling above is handled exactly.
    emit("0", "ل", "allah-lam-shadda-first");
    emit("1", "ل", "allah-lam-shadda-second");
    emit("0", "ا", "allah-dagger-alif");
  }
  events.push({
    type: "allah-lexical-assimilation",
    wordIndex,
    written: clusters.map(cluster => cluster.letter).join(""),
    pronounced: "اللّاه",
    label: "لفظ الجلالة: إدغام اللامين وإثبات مد الألف الخنجرية في التقطيع"
  });

  const haa = clusters[haaIndex];
  const haaVowel = haa.marks.find(mark => SHORT_VOWELS.has(mark));
  const haaSukun = haa.marks.includes("\u0652");
  const inferredGenitive = prefixIsLām
    || ["من", "إلى", "الى", "في", "على", "عن", "لدى", "حتى"].includes(previous);
  if (haaVowel) {
    emit("1", "ه", "allah-haa-vowel", { vowel: haaVowel });
  } else if (haaSukun) {
    emit("0", "ه", "sukun");
  } else if (hasFinalWaw) {
    // At a rhyme ending the final moving hāʾ may be prolonged by wāw.
    // The binary rhythm is /0 whether the written waw is the rhyme extension
    // or a pronounced consonantal closure after the moving hāʾ.
    emit("1", "ه", "allah-haa-before-waw");
  } else if (inferredGenitive || afterVocative) {
    emit("1", "ه", "allah-haa-contextual-vowel", { vowel: inferredGenitive ? "\u0650" : "\u064F" });
    events.push({
      type: "allah-case-vowel-context",
      wordIndex,
      label: inferredGenitive ? "كسر هاء لفظ الجلالة لوقوعه في سياق الجر" : "ضم هاء لفظ الجلالة في النداء"
    });
  } else {
    issues.push({
      code: "MISSING_VOWEL",
      wordIndex,
      letter: "ه",
      message: "حركة هاء لفظ الجلالة غير محددة؛ أضف حركتها أو اكتب واو الإشباع في القافية."
    });
  }

  if (hasFinalWaw) {
    emit("0", "و", "allah-qafiya-waw-extension");
    events.push({
      type: "allah-qafiya-extension",
      wordIndex,
      written: "اللهو",
      pronounced: "اللّاهُو",
      label: "إشباع حركة الهاء في القافية بواو الإطلاق"
    });
  }

  if (options.pauseAtEnd && !hasFinalWaw) {
    const last = trace.at(-1);
    if (last?.bit === "1" && (last.reason === "allah-haa-vowel" || last.reason === "allah-haa-contextual-vowel")) {
      bits[bits.length - 1] = "0";
      last.bit = "0";
      last.reason = "pause-sukun";
    }
  }
  return { bits, trace, events };
}

function scanWord(word, wordIndex, isFirstWord, previousWord, options, issues) {
  const clusters = splitClusters(word);
  const bits = [];
  const trace = [];
  const events = [];
  if (!clusters.length) return { bits, trace, events };
  const allah = scanAllahLexeme(clusters, wordIndex, isFirstWord, previousWord, options, issues);
  if (allah) return allah;
  const compactWord = clusters.map(cluster => cluster.letter).join("");
  const inferDaggerAlif = IMPLICIT_DAGGER_ALIF_WORDS.has(compactWord);
  const shortenAna = options.shortenAna === true && ANA_CONNECTED_FORMS.has(compactWord);

  // Handle the definite article and hamzat al-wasl at a word boundary.
  let start = 0;
  const hasInitialAl = clusters[0]?.letter === "ا" && clusters[1]?.letter === "ل";
  const hasPrefixedWasl = ["و", "ف", "ب", "ك"].includes(clusters[0]?.letter)
    && clusters[1]?.letter === "ا"
    && clusters[1]?.marks.length === 0
    // Do not mistake ordinary «فَا...» words (e.g. فَاعِلُنْ) for a
    // conjunction/preposition followed by hamzat al-wasl. The next consonant
    // must show a recognizable wasl onset: article lām, sukun, or shadda.
    && (
      clusters[2]?.letter === "ل"
      || clusters[2]?.marks.includes("\u0652")
      || clusters[2]?.marks.includes("\u0651")
    );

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
      trace.push({ bit: "1", letter: prefix.letter, reason: "short-vowel", wordIndex, vowel: prefixVowel });
    } else if (prefix.marks.includes("\u0652")) {
      bits.push("0");
      trace.push({ bit: "0", letter: prefix.letter, reason: "sukun", wordIndex });
    } else {
      issues.push({ code: "MISSING_VOWEL", wordIndex, letter: prefix.letter, message: "حركة حرف الوصل الملحق غير مضبوطة؛ يلزم تشكيل الواو أو الفاء أو الباء أو الكاف." });
    }

    start = 2;
    if (clusters[2]?.letter === "ل" && clusters[3] && SUN_LETTERS.has(clusters[3].letter)) {
      if (!clusters[3].marks.includes("\u0651") && !hasExplicitSplitGemination(clusters, 3)) {
        issues.push({ code: "SOLAR_SHADDA_MISSING", wordIndex, message: "لام التعريف الشمسية تحتاج إلى ضبط الشدة للتحليل الدقيق." });
      }
      start = 3;
    }
  } else if (hasInitialAl) {
    const next = clusters[2];
    if (next && SUN_LETTERS.has(next.letter)) {
      if (!next.marks.includes("\u0651") && !hasExplicitSplitGemination(clusters, 2)) {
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
      trace.push({ bit: "1", letter, reason: "short-vowel", wordIndex, vowel });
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

function qafiyaIthlaqLetter(vowel) {
  if (vowel === "\u064E") return "ا";
  if (vowel === "\u064F") return "و";
  if (vowel === "\u0650") return "ي";
  return null;
}

function appendIshbaExtension(trace, rawiUnit) {
  const letter = qafiyaIthlaqLetter(rawiUnit.vowel);
  if (!letter) return;
  trace.push({
    bit: "0",
    letter,
    reason: "ishba-extension",
    baseLetter: rawiUnit.letter,
    vowel: rawiUnit.vowel,
    wordIndex: rawiUnit.wordIndex
  });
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
    if (ending.mode === "ishba") appendIshbaExtension(trace, finalUnit);
  } else if (finalUnit.reason === "short-vowel") {
    if (ending.mode === "pause") {
      finalUnit.bit = "0";
      finalUnit.reason = "pause-sukun";
    } else if (ending.mode === "ishba") {
      appendIshbaExtension(trace, finalUnit);
    }
  }
  return trace;
}

export function scanHemistich(input, options = {}) {
  const sourceNormalized = normalizeProsodyInput(input);
  const preprocessing = preprocessProsodyExceptions(sourceNormalized);
  const normalized = preprocessing.text;
  if (!normalized) {
    return {
      normalized,
      sourceNormalized,
      normalizationChanges: preprocessing.changes,
      pattern: "",
      readings: [],
      trace: [],
      issues: [{ code: "EMPTY", message: "أدخل شطرًا شعريًا." }],
      ready: false
    };
  }
  const sourceWords = sourceNormalized.split(" ");
  const words = preprocessing.words;
  // In connected speech, a final madd carrier is elided before the article's
  // hamzat al-wasl when the two sukun would otherwise meet across words.
  const maddElisionByWord = new Map();
  for (let index = 0; index < words.length - 1; index += 1) {
    if (!startsWithWaslArticle(sourceWords[index + 1])) continue;
    // The normalization stage may already shorten «يا» before Allah. In that
    // case the working word has no final madd carrier to elide.
    const previousLetters = splitClusters(words[index]).map(cluster => cluster.letter).join("");
    const nextLetters = splitClusters(sourceWords[index + 1]).map(cluster => cluster.letter).join("");
    if (previousLetters === "يا" && ["الله", "ٱلله"].includes(nextLetters)) continue;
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
      sourceNormalized,
      normalizationChanges: preprocessing.changes,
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
      const result = scanWord(word, index, index === 0, words[index - 1] ?? null, {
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
    sourceNormalized,
    normalizationChanges: preprocessing.changes,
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
  faulun: { name: "فعولن", vocalized: PROSODY_FOOT_VOCALIZATIONS.faulun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.faulun.segmentation, pattern: "11010", endingUnit: "sabab_khafif" },
  failun: { name: "فاعلن", vocalized: PROSODY_FOOT_VOCALIZATIONS.failun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.failun.segmentation, pattern: "10110", endingUnit: "watad_majmu" },
  mafailun: { name: "مفاعيلن", vocalized: PROSODY_FOOT_VOCALIZATIONS.mafailun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.mafailun.segmentation, pattern: "1101010", endingUnit: "sabab_khafif" },
  mustafilun: { name: "مستفعلن", vocalized: PROSODY_FOOT_VOCALIZATIONS.mustafilun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.mustafilun.segmentation, pattern: "1010110", endingUnit: "watad_majmu" },
  mutafailun: { name: "متفاعلن", vocalized: PROSODY_FOOT_VOCALIZATIONS.mutafailun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.mutafailun.segmentation, pattern: "1110110", endingUnit: "watad_majmu" },
  mafaalatun: { name: "مفاعلتن", vocalized: PROSODY_FOOT_VOCALIZATIONS.mafaalatun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.mafaalatun.segmentation, pattern: "1101110", endingUnit: "sabab_khafif" },
  mafoolatu: { name: "مفعولاتُ", vocalized: PROSODY_FOOT_VOCALIZATIONS.mafoolatu.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.mafoolatu.segmentation, pattern: "1010101", endingUnit: "watad_mafruq" },
  failatun: { name: "فاعلاتن", vocalized: PROSODY_FOOT_VOCALIZATIONS.failatun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.failatun.segmentation, pattern: "1011010", endingUnit: "sabab_khafif" },
  mustafeilun: { name: "مستفعِ لن", vocalized: PROSODY_FOOT_VOCALIZATIONS.mustafeilun.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.mustafeilun.segmentation, pattern: "1010110", endingUnit: "sabab_khafif" },
  failatun_mafruq: { name: "فاعِ لاتن", vocalized: PROSODY_FOOT_VOCALIZATIONS.failatun_mafruq.vocalized, segmentation: PROSODY_FOOT_VOCALIZATIONS.failatun_mafruq.segmentation, pattern: "1011010", endingUnit: "sabab_khafif" }
});

// Canonical half-line forms are owned by isolated meter modules.
import { METER_CATALOG, METER_RUNTIME_BY_KEY } from "./meters/index.js";
export { METER_CATALOG };

function removePatternBit(pattern, index) {
  return pattern.slice(0, index) + pattern.slice(index + 1);
}

function setPatternBit(pattern, index, value) {
  return pattern.slice(0, index) + value + pattern.slice(index + 1);
}


function footVariants(footKey, position, count, meterKey, role = "unknown", learnedRules = [], options = {}) {
  const foot = FOOT_CATALOG[footKey];
  const runtime = METER_RUNTIME_BY_KEY[meterKey];
  if (!foot || !runtime) return [];

  const base = foot.pattern;
  const location = getMeterRuleLocation(position, count, role);
  const context = { footKey, position, count, meterKey, role, learnedRules, options, foot, base, location };
  const initial = runtime.baseVariant?.({ ...context, getMeterRuleLicense }) ?? null;
  const variants = [{
    pattern: base,
    rule: initial?.rule ?? "سالمة",
    location,
    license: initial?.license ?? { status: "original-form", location, note: "الصورة الأصلية للتفعيلة." }
  }];
  const seen = new Set([base + "|" + variants[0].rule]);

  const add = (pattern, rule, actualName = null, editOperations = null) => {
    if (runtime.allowVariant({ ...context, pattern, rule, actualName }) === false) return;
    const review = getMeterRuleReviewNote(meterKey, location, footKey, rule);
    if ([
      "explicitly-prohibited-by-source",
      "source-attested-contextual-not-enabled",
      "source-disputed-alias-not-enabled"
    ].includes(review?.status)) return;
    if (review?.status === "source-attested-needs-half-line-context" && role !== "arud") return;
    const permission = getMeterRuleLicense(meterKey, location, footKey, rule);
    const learned = learnedRules.some(item =>
      item.meterKey === meterKey
      && (item.footKey === footKey || item.footKey === foot.name)
      && item.location === location
      && item.change === rule
    );
    if (!permission && !learned) return;
    actualName ??= runtime.actualName?.({ ...context, pattern, rule }) ?? null;
    const identity = pattern + "|" + rule;
    if (seen.has(identity)) {
      const existingIndex = variants.findIndex(item => item.pattern === pattern && item.rule === rule);
      if (existingIndex >= 0 && Array.isArray(editOperations) && !variants[existingIndex].editOperations) {
        variants[existingIndex] = {
          ...variants[existingIndex],
          editOperations: Object.freeze(editOperations.map(item => Object.freeze({ ...item })))
        };
      }
      return;
    }
    seen.add(identity);
    variants.push({
      pattern, rule, location, actualName,
      editOperations: Array.isArray(editOperations) ? Object.freeze(editOperations.map(item => Object.freeze({ ...item }))) : null,
      license: permission || {
        status: "verified-learned-source",
        location,
        note: "أُجيز هذا التغيير بقاعدة موثقة اعتمدها المصباح من الكتب المحددة."
      }
    });
  };

  // Shared transformations are generated identically for every meter; each
  // candidate still passes through the selected meter's explicit license.
  if (base[1] === "0") add(removePatternBit(base, 1), "الخبن", null, [{ type: "delete", index: 1 }]);
  if (base[3] === "0") add(removePatternBit(base, 3), "الطي", null, [{ type: "delete", index: 3 }]);
  if (base[4] === "0") add(removePatternBit(base, 4), "القبض", null, [{ type: "delete", index: 4 }]);
  if (base[6] === "0") add(removePatternBit(base, 6), "الكف", null, [{ type: "delete", index: 6 }]);
  if (base[1] === "1") add(setPatternBit(base, 1, "0"), "الإضمار", null, [{ type: "replace", index: 1, value: "0" }]);
  if (base[1] === "1") add(removePatternBit(base, 1), "الوقص", null, [{ type: "delete", index: 1 }]);
  if (base[4] === "1") add(setPatternBit(base, 4, "0"), "العصب", null, [{ type: "replace", index: 4, value: "0" }]);
  if (base[4] === "1") add(removePatternBit(base, 4), "العقل", null, [{ type: "delete", index: 4 }]);

  const helpers = { removePatternBit, setPatternBit };
  runtime.addPreCompoundVariants(context, add, helpers);

  if (base[1] === "0" && base[3] === "0") {
    add(removePatternBit(removePatternBit(base, 3), 1), "الخبل", null, [{ type: "delete", index: 1 }, { type: "delete", index: 3 }]);
  }
  if (base[1] === "1" && base[3] === "0") {
    add(removePatternBit(setPatternBit(base, 1, "0"), 3), "الخزل", null, [{ type: "replace", index: 1, value: "0" }, { type: "delete", index: 3 }]);
  }
  if (base[1] === "0" && base[6] === "0") {
    add(removePatternBit(removePatternBit(base, 6), 1), "الشكل", null, [{ type: "delete", index: 1 }, { type: "delete", index: 6 }]);
  }
  if (base[4] === "1" && base[6] === "0") {
    add(removePatternBit(setPatternBit(base, 4, "0"), 6), "النقص", null, [{ type: "replace", index: 4, value: "0" }, { type: "delete", index: 6 }]);
  }

  runtime.addPostCompoundVariants(context, add, helpers);

  const requiredRule = METER_REQUIRED_FOOT_RULES[meterKey]?.[location]?.[footKey];
  const interaction = METER_FOOT_VARIANT_POLICIES[meterKey]?.[location]?.[footKey];
  const meterFiltered = runtime.filterVariants?.({ ...context, variants, requiredRule, interaction });
  if (Array.isArray(meterFiltered)) return meterFiltered;
  if (requiredRule) {
    const requiredRules = Array.isArray(requiredRule) ? requiredRule : [requiredRule];
    return variants.filter(variant => requiredRules.includes(variant.rule));
  }
  if (meterKey === "mutaqarib-majzu" && location === "darb") {
    return variants.filter(variant => ["الحذف", "البتر"].includes(variant.rule));
  }
  if (interaction?.mode === "exactly-one-of") {
    return variants.filter(variant => interaction.rules.includes(variant.rule));
  }
  return variants;
}


/**
 * Return only variants licensed by the exact meter form, foot and position.
 * This read-only helper lets the teaching game reuse the scanner's own rule
 * generator instead of duplicating or broadening prosodic permissions.
 */
export function getMeterFootTrainingVariants({ meterKey, footKey, position, count, role }) {
  const meter = METER_CATALOG.find(item => item.key === meterKey);
  if (!meter || !Array.isArray(meter.feet) || meter.feet.length !== count
      || meter.feet[position] !== footKey || !["arud", "darb"].includes(role)) {
    return [];
  }

  const variants = footVariants(footKey, position, count, meterKey, role, [], {});
  return variants.filter(variant => {
    if (variant.rule === "سالمة") return false;
    const candidateFeet = meter.feet.map((key, index) => ({
      footKey: key,
      rule: index === position ? variant.rule : "سالمة"
    }));
    return areMeterFootSequenceCompatible(meterKey, candidateFeet);
  }).map(variant => Object.freeze({
    pattern: variant.pattern,
    rule: variant.rule,
    location: variant.location,
    actualName: variant.actualName ?? null,
    editOperations: variant.editOperations,
    license: variant.license
  }));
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


function runMeterCadenceProcessor(meterKey, arudParse, darbParse, options = {}) {
  const processor = METER_RUNTIME_BY_KEY[meterKey];
  return processor?.areCadenceParsesCompatible?.({
    meterKey, arudParse, darbParse, options
  }) ?? true;
}

export function areBasitFullCadenceParsesCompatible(arudParse, darbParse, options = {}) {
  return runMeterCadenceProcessor("basit", arudParse, darbParse, options);
}
export function areBasitMajzuCadenceParsesCompatible(arudParse, darbParse) {
  return runMeterCadenceProcessor("basit-majzu", arudParse, darbParse);
}
export function areBasitMukhallaCadenceParsesCompatible(arudParse, darbParse) {
  return runMeterCadenceProcessor("basit-mukhalla", arudParse, darbParse);
}
export function areMutaqaribMajzuCadenceParsesCompatible(arudParse, darbParse) {
  return runMeterCadenceProcessor("mutaqarib-majzu", arudParse, darbParse);
}
export function areRamalFullCadenceParsesCompatible(arudParse, darbParse, options = {}) {
  return runMeterCadenceProcessor("ramal", arudParse, darbParse, options);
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
        const compatible = runMeterCadenceProcessor(arudCandidate.key, arudParse, darbParse, {
          allowTasri: arudCandidate.key === "basit" ? allowBasitTasri : allowRamalTasri,
          allowBasitTasri,
          allowRamalTasri
        });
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
