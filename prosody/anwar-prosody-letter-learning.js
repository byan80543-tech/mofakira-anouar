const ARABIC_MARK = /[\u064B-\u0652\u0670]/u;
const SHORT_VOWELS = new Set(["\u064E", "\u064F", "\u0650"]);
const TANWEEN_MARKS = new Set(["\u064B", "\u064C", "\u064D"]);
const TANWEEN_VOWELS = new Map([
  ["\u064B", "\u064E"],
  ["\u064C", "\u064F"],
  ["\u064D", "\u0650"]
]);
const SUN_LETTERS = new Set([..."تثدذرزسشصضطظلن"]);
const ARABIC_LETTER = /\p{Script=Arabic}/u;

function splitGraphemes(word) {
  const clusters = [];
  for (const character of String(word || "")) {
    if (ARABIC_MARK.test(character)) {
      const previous = clusters[clusters.length - 1];
      if (previous) {
        previous.text += character;
        previous.marks.push(character);
      }
    } else if (ARABIC_LETTER.test(character)) {
      clusters.push({ letter: character, text: character, marks: [] });
    }
  }

  // Some keyboards attach fatḥatan to the written carrier alif (صَبْراً)
  // instead of the preceding consonant (صَبْرًا). The scanner normalizes both
  // spellings to the same spoken tanween; the letter view must do likewise.
  const carrier = clusters.at(-1);
  const previous = clusters.at(-2);
  if (carrier?.letter === "ا"
      && carrier.marks.length === 1
      && carrier.marks[0] === "\u064B"
      && previous) {
    const previousTanween = previous.marks.some(mark => TANWEEN_MARKS.has(mark));
    const previousSukun = previous.marks.includes("\u0652");
    if (!previousTanween && !previousSukun) {
      const fathaIndex = previous.marks.indexOf("\u064E");
      if (fathaIndex >= 0) previous.marks.splice(fathaIndex, 1);
      previous.marks.push("\u064B");
      previous.text = previous.letter + previous.marks.join("");
      carrier.marks = [];
      carrier.text = carrier.letter;
    }
  }
  return clusters;
}

function isLongCarrier(clusters, index) {
  const current = clusters[index];
  const previous = clusters[index - 1];
  if (!current || !previous || current.marks.length) return false;
  const previousVowel = previous.marks.find(mark => SHORT_VOWELS.has(mark));
  return ((current.letter === "ا" || current.letter === "ى") && previousVowel === "\u064E")
    || (current.letter === "و" && previousVowel === "\u064F")
    || (current.letter === "ي" && previousVowel === "\u0650");
}

function isSilentPluralAlif(clusters, index) {
  const current = clusters[index];
  const previous = clusters[index - 1];
  return current?.letter === "ا"
    && index === clusters.length - 1
    && previous?.letter === "و"
    && !previous.marks.some(mark => TANWEEN_MARKS.has(mark));
}

function isSilentTanweenAlif(clusters, index) {
  const current = clusters[index];
  const previous = clusters[index - 1];
  return current?.letter === "ا"
    && index === clusters.length - 1
    && previous?.marks.includes("\u064B");
}

function isUnpronouncedWasl(clusters, index, wordIndex) {
  const current = clusters[index];
  if (!current || current.marks.length) return false;
  if (current.letter === "ا" && index === 0 && wordIndex > 0) return true;
  if (current.letter === "ا" && index === 1
      && ["و", "ف", "ب", "ك"].includes(clusters[0]?.letter)) return true;
  if (current.letter === "ل" && index === 2
      && ["و", "ف", "ب", "ك"].includes(clusters[0]?.letter)
      && clusters[1]?.letter === "ا"
      && SUN_LETTERS.has(clusters[3]?.letter)) return true;
  if (current.letter === "ل" && index === 1
      && clusters[0]?.letter === "ا"
      && SUN_LETTERS.has(clusters[2]?.letter)) return true;
  return false;
}

function describeBits(bits, units) {
  if (!bits) return "";
  if (bits === "1" && units.some(unit => unit.reason === "tanween-vowel")) {
    return "حركة التنوين";
  }
  if (bits === "0" && units.some(unit => unit.reason === "long-vowel")) {
    return "حرف مد: امتداد صوتي طويل (0)";
  }
  if (bits === "0" && units.some(unit => unit.reason === "pause-sukun")) {
    return "سكون عند الوقف؛ تُسكن الحركة الأخيرة في القراءة الوقفية";
  }
  if (bits === "0" && units.some(unit => unit.reason === "shadda-first")) {
    return "مكوّن التشديد الساكن؛ لم تُحسم الحركة الثانية";
  }
  if (bits === "0") return "حرف ساكن";
  if (bits === "1") return "متحرك";
  if (bits === "010"
      && units.some(unit => unit.reason === "shadda-first")
      && units.some(unit => unit.reason === "tanween-nun")) {
    return "ساكن ومتحرك ثم ساكن";
  }
  if (bits === "10" && units.some(unit => unit.reason === "shadda-first")) {
    return "ساكن ومتحرك";
  }
  if (bits === "01" && units.some(unit => unit.reason === "shadda-first")) {
    return "ساكن ومتحرك";
  }
  if (bits === "01" && units.some(unit => unit.reason === "ishba-extension")) {
    return "إشباع حركة الروي بامتداد صوتي بترتيب العرض العربي (01)";
  }
  if (bits === "10" && units.some(unit => unit.reason === "tanween-nun")) {
    return "متحرك وساكن";
  }
  if (bits === "10" && units.some(unit => unit.reason === "dagger-alif" || unit.reason === "inferred-dagger-alif")) {
    return "حركة يتبعها مد بالألف الخنجرية";
  }
  return "تتابع صوتي: " + bits;
}

function describeSilentUnits(units) {
  const reasons = new Set(units.map(unit => unit.reason));
  if (reasons.has("silent-tanween-alif")) {
    return "ألف تنوين الفتح مكتوبة ولا تنطق؛ لا رمز مستقل لها في سلسلة الوزن";
  }
  if (reasons.has("silent-alif-al-fariqa")) {
    return "ألف الجماعة الفارقة مكتوبة ولا تنطق؛ لا رمز مستقل لها في الوزن";
  }
  if (reasons.has("madd-dropped-before-wasl-article")) {
    return "حرف المد محذوف في الوصل قبل همزة الوصل؛ لا رمز له في هذه القراءة";
  }
  if (reasons.has("ana-alif-dropped-in-wasl")) {
    return "ألف «أنا» مقصورة في قراءة الوصل؛ لا رمز مستقل لها";
  }
  return "حرف مكتوب لا ينطق في هذا الموضع؛ لا يقابله رمز في سلسلة الوزن";
}

function takeClusterUnits(cluster, units, cursor) {
  const first = units[cursor];
  if (!first || first.letter !== cluster.letter) return { units: [], cursor };

  const taken = [first];
  let nextCursor = cursor + 1;
  const hasShadda = cluster.marks.includes("\u0651");
  const hasDaggerAlif = cluster.marks.includes("\u0670");

  if (hasShadda) {
    const second = units[nextCursor];
    if (second?.letter === cluster.letter
        && ["short-vowel", "tanween-vowel", "pause-sukun"].includes(second.reason)) {
      taken.push(second);
      nextCursor += 1;
    }
  }
  const ishbaExtension = units[nextCursor];
  if (ishbaExtension?.letter === cluster.letter
      && ishbaExtension.reason === "ishba-extension") {
    taken.push(ishbaExtension);
    nextCursor += 1;
  }
  if (hasDaggerAlif && ["dagger-alif", "inferred-dagger-alif"].includes(units[nextCursor]?.reason)) {
    taken.push(units[nextCursor]);
    nextCursor += 1;
  }
  return { units: taken, cursor: nextCursor };
}

/**
 * Convert the scanner's own trace into visible grapheme groups.
 * The trace remains authoritative: this module does not infer missing vowels
 * or alter the meter result. A written silent/omitted letter is labelled rather
 * than assigned a fabricated binary value.
 */
export function buildLetterScansion(hemistichAnalysis) {
  const words = Array.isArray(hemistichAnalysis?.words)
    ? hemistichAnalysis.words
    : String(hemistichAnalysis?.normalized || "").split(/\s+/u).filter(Boolean);
  const trace = Array.isArray(hemistichAnalysis?.trace) ? hemistichAnalysis.trace : [];

  return {
    words: words.map((word, wordIndex) => {
      const clusters = splitGraphemes(word);
      const units = trace.filter(unit => unit.wordIndex === wordIndex);
      let cursor = 0;

      const tokens = clusters.flatMap((cluster, clusterIndex) => {
        const allowedWithoutMarks = isLongCarrier(clusters, clusterIndex)
          || isSilentPluralAlif(clusters, clusterIndex)
          || isSilentTanweenAlif(clusters, clusterIndex)
          || (cluster.letter === "ا" && clusterIndex === 0 && wordIndex === 0);
        const isOmitted = isUnpronouncedWasl(clusters, clusterIndex, wordIndex);

        if (!cluster.marks.length && !allowedWithoutMarks) {
          return [{
            text: cluster.text,
            letter: cluster.letter,
            bits: isOmitted ? "" : "؟",
            state: isOmitted ? "silent" : "unresolved",
            note: isOmitted ? "حرف مكتوب لا ينطق في الوصل؛ لا يقابله رمز في سلسلة الوزن" : "تحتاج حركة الحرف إلى ضبط"
          }];
        }

        const match = takeClusterUnits(cluster, units, cursor);
        if (!match.units.length) {
          return [{
            text: cluster.text,
            letter: cluster.letter,
            bits: isOmitted ? "" : "؟",
            state: isOmitted ? "silent" : "unresolved",
            note: isOmitted ? "حرف مكتوب لا ينطق في الوصل؛ لا يقابله رمز في سلسلة الوزن" : "لم يربط المحرك هذا الحرف بوحدة صوتية"
          }];
        }

        cursor = match.cursor;
        const silent = match.units.every(unit => unit.bit === null);
        if (silent) {
          return [{
            text: cluster.text,
            letter: cluster.letter,
            bits: "",
            state: "silent",
            note: describeSilentUnits(match.units)
          }];
        }

        const phoneticBits = match.units.map(unit => unit.bit).filter(bit => bit === "0" || bit === "1").join("");
        const shadda = cluster.marks.includes("\u0651");
        const tanweenMark = cluster.marks.find(mark => TANWEEN_MARKS.has(mark));
        // The tanween vowel belongs to the written consonant. Its nūn is a
        // separate spoken unit and therefore receives its own glyph and cell.
        const tanweenNunUnit = tanweenMark && units[cursor]?.reason === "tanween-nun"
          ? units[cursor++]
          : null;
        const hasIshbaExtension = match.units.some(unit => unit.reason === "ishba-extension");
        const bits = shadda && !tanweenMark && phoneticBits === "01"
          ? "10"
          : hasIshbaExtension && phoneticBits === "10"
            ? "01"
            : phoneticBits;
        const displayText = tanweenMark
          ? (() => {
            const displayMarks = cluster.marks.map(mark => mark === tanweenMark ? TANWEEN_VOWELS.get(mark) : mark);
            const shaddaIndex = displayMarks.indexOf("\u0651");
            const vowelIndex = displayMarks.findIndex(mark => SHORT_VOWELS.has(mark));
            if (shaddaIndex >= 0 && vowelIndex >= 0 && shaddaIndex > vowelIndex) {
              [displayMarks[shaddaIndex], displayMarks[vowelIndex]] = [displayMarks[vowelIndex], displayMarks[shaddaIndex]];
            }
            return cluster.letter + displayMarks.join("");
          })()
          : cluster.text;
        const letterToken = {
          text: displayText,
          letter: cluster.letter,
          bits: bits || "؟",
          state: bits ? "mapped" : "unresolved",
          note: describeBits(bits, match.units)
        };
        if (!tanweenNunUnit) return [letterToken];
        return [
          letterToken,
          {
            text: "نْ",
            letter: "ن",
            bits: tanweenNunUnit.bit === "0" ? "0" : "؟",
            state: tanweenNunUnit.bit === "0" ? "mapped" : "unresolved",
            note: "نون التنوين ساكنة"
          }
        ];
      });

      return { text: word, tokens };
    })
  };
}

export const LETTER_SCANSION_EXAMPLES = Object.freeze([
  { bits: "0", glyph: "بْ", label: "ساكن" },
  { bits: "1", glyph: "بَ", label: "متحرك" },
  { bits: "1", glyph: "بُ", label: "متحرك" },
  { bits: "1", glyph: "بِ", label: "متحرك" },
  { bits: "10", glyph: "بَّ", label: "ساكن ومتحرك" },
  { bits: "10", glyph: "بُّ", label: "ساكن ومتحرك" },
  { bits: "10", glyph: "بِّ", label: "ساكن ومتحرك" },
  { bits: "1", glyph: "بَ (تنوين فتح)", label: "حركة التنوين" },
  { bits: "1", glyph: "بُ (تنوين ضم)", label: "حركة التنوين" },
  { bits: "1", glyph: "بِ (تنوين كسر)", label: "حركة التنوين" },
  { bits: "0", glyph: "نْ", label: "نون التنوين ساكنة" },
  { bits: "0", glyph: "ي", label: "ساكن" },
  { bits: "0", glyph: "ى", label: "ساكن" },
  { bits: "0", glyph: "ا", label: "ساكن" },
  { bits: "1", glyph: "أ", label: "متحرك" },
  { bits: "01", glyph: "بُّ (مع التنوين)", label: "ساكن ومتحرك" }
]);
