/**
 * Prosody normalization dictionary.
 *
 * This stage runs after Unicode/whitespace cleanup and before the general
 * shadda, solar-letter, and vowel scanner. It converts a reviewed set of Arabic
 * spellings into explicit phonetic spellings while preserving supplied marks.
 */
const MARKS = new Set([
  "\u064B", "\u064C", "\u064D", "\u064E", "\u064F", "\u0650",
  "\u0651", "\u0652", "\u0670"
]);
const CASE_MARKS = new Set([
  "\u064B", "\u064C", "\u064D", "\u064E", "\u064F", "\u0650", "\u0652"
]);
const SHADDA = "\u0651";
const SUKUN = "\u0652";
const FATHA = "\u064E";
const DAMMA = "\u064F";
const KASRA = "\u0650";
const DAGGER_ALIF = "\u0670";
const ARABIC_LETTER = /^\p{Script=Arabic}$/u;
const GENITIVE_PREPOSITIONS = new Set(["من", "إلى", "الى", "في", "على", "عن", "لدى", "حتى"]);

export const PROSODY_NORMALIZATION_DICTIONARY = Object.freeze([
  { id: "allah", forms: ["الله", "ٱلله", "أَلله", "اللهم", "أَللهم", "واللهم", "باللهم", "فللهم", "اللهو", "لله", "ولله", "فلله", "بالله", "والله", "فالله", "كالله", "تالله"], mode: "contextual-phonetic" },
  { id: "hadha", forms: ["هذا"], normalized: "هَاذَا" },
  { id: "hadhihi", forms: ["هذه"], normalized: "هَاذِهِ" },
  { id: "haulaa", forms: ["هؤلاء"], normalized: "هَاؤُلَاءِ" },
  { id: "dhalika", forms: ["ذلك"], normalized: "ذَالِكَ" },
  { id: "kadhalika", forms: ["كذلك"] },
  { id: "dhayyaka", forms: ["ذياك"] },
  { id: "ilahi", forms: ["إلهي"] },
  { id: "lakin", forms: ["لكن"] },
  { id: "ar-rahman", forms: ["الرحمن", "ٱلرحمن"], mode: "solar-assimilation-and-madd" },
  { id: "taha", forms: ["طه"], normalized: "طَاهَا" }
]);

function stripArabicMarks(value) {
  return [...String(value ?? "")].filter(character => !MARKS.has(character)).join("");
}

const DICTIONARY_ENTRY_BY_FORM = new Map(
  PROSODY_NORMALIZATION_DICTIONARY.flatMap(entry =>
    entry.forms.map(form => [stripArabicMarks(form), entry])
  )
);

function splitClusters(word) {
  const clusters = [];
  for (const character of String(word ?? "")) {
    if (MARKS.has(character)) {
      if (clusters.length) clusters[clusters.length - 1].marks.push(character);
    } else if (ARABIC_LETTER.test(character)) {
      clusters.push({ letter: character, marks: [] });
    }
  }
  return clusters;
}

function renderClusters(clusters) {
  return clusters.map(cluster => cluster.letter + cluster.marks.join("")).join("");
}

function lettersOf(clusters) {
  return clusters.map(cluster => cluster.letter).join("");
}

function cloneCluster(cluster) {
  return { letter: cluster.letter, marks: [...cluster.marks] };
}

function hasCaseMark(cluster) {
  return cluster.marks.some(mark => CASE_MARKS.has(mark));
}

function withDefaultVowel(cluster, vowel) {
  const result = cloneCluster(cluster);
  if (!hasCaseMark(result)) {
    const hasDaggerAlif = result.marks.includes(DAGGER_ALIF);
    result.marks = result.marks.filter(mark => mark !== DAGGER_ALIF);
    result.marks.push(vowel);
    if (hasDaggerAlif) result.marks.push(DAGGER_ALIF);
  }
  return result;
}

function fixedVowel(cluster, vowel) {
  const result = cloneCluster(cluster);
  result.marks = result.marks.filter(mark => !CASE_MARKS.has(mark) && mark !== DAGGER_ALIF);
  result.marks.push(vowel);
  return result;
}

function geminatedLam(cluster) {
  const result = fixedVowel({ ...cluster, letter: "ل" }, FATHA);
  result.marks = result.marks.filter(mark => mark !== SHADDA);
  result.marks.unshift(SHADDA);
  return result;
}

function longCarrierAfter(cluster) {
  // If the poet already used a dagger alif on the preceding consonant,
  // it already represents this long vowel; do not insert a second alif.
  return cluster.marks.includes(DAGGER_ALIF)
    ? [cloneCluster(cluster)]
    : [cloneCluster(cluster), longAlif()];
}

function longAlif() {
  return { letter: "ا", marks: [] };
}

const ALLAH_EXACT_ARUDI_FORM = "اللْاَاهُ";

function normalizeAllahWord(word, wordIndex, previousWord) {
  const clusters = splitClusters(word);
  const letters = lettersOf(clusters);
  if (letters === "الله") {
    return {
      text: ALLAH_EXACT_ARUDI_FORM,
      id: "allah",
      source: word
    };
  }
  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id !== "allah") return null;
  let prefix = [];
  let geminatedIndex = -1;
  let haaIndex = -1;
  let prefixIsGenitive = false;
  let hamzaKind = "wasl";

  // Standalone Allah and Allahumma, with hamzat al-wasl or explicit hamzat al-qat'.
  if (["ا", "ٱ", "أ"].includes(clusters[0]?.letter)
      && clusters[1]?.letter === "ل"
      && clusters[2]?.letter === "ل"
      && clusters[3]?.letter === "ه") {
    geminatedIndex = 2;
    haaIndex = 3;
    hamzaKind = clusters[0].letter === "أ" ? "qat" : "wasl";
  }

  // Attached particles: bi-Allah, wa-Allah, fa-Allah, ka-Allah, ta-Allah.
  if (geminatedIndex < 0
      && ["ب", "و", "ف", "ك", "ت"].includes(clusters[0]?.letter)
      && ["ا", "ٱ"].includes(clusters[1]?.letter)
      && clusters[2]?.letter === "ل"
      && clusters[3]?.letter === "ل"
      && clusters[4]?.letter === "ه") {
    const particle = cloneCluster(clusters[0]);
    prefix = [withDefaultVowel(particle, particle.letter === "ب" ? KASRA : FATHA)];
    geminatedIndex = 3;
    haaIndex = 4;
  }

  // Prepositional lām: lillah. The first written lām is the preposition.
  if (geminatedIndex < 0
      && clusters[0]?.letter === "ل"
      && clusters[1]?.letter === "ل"
      && clusters[2]?.letter === "ه") {
    prefix = [withDefaultVowel(clusters[0], KASRA)];
    geminatedIndex = 1;
    haaIndex = 2;
    prefixIsGenitive = true;
  }

  // Conjunction + prepositional lām: wa-lillah / fa-lillah.
  if (geminatedIndex < 0
      && ["و", "ف"].includes(clusters[0]?.letter)
      && clusters[1]?.letter === "ل"
      && clusters[2]?.letter === "ل"
      && clusters[3]?.letter === "ه") {
    prefix = [
      withDefaultVowel(clusters[0], FATHA),
      withDefaultVowel(clusters[1], KASRA)
    ];
    geminatedIndex = 2;
    haaIndex = 3;
    prefixIsGenitive = true;
  }

  if (geminatedIndex < 0) return null;

  const tail = clusters.slice(haaIndex + 1);
  if (tail.length > 1 || (tail.length === 1 && !["و", "م"].includes(tail[0].letter))) {
    return null;
  }

  const hasAllahumma = tail[0]?.letter === "م";
  const hasFinalWaw = tail[0]?.letter === "و";
  const previousLetters = lettersOf(splitClusters(previousWord || ""));
  const afterVocative = previousLetters === "يا";
  const inferredGenitive = prefixIsGenitive || GENITIVE_PREPOSITIONS.has(previousLetters);

  const geminated = geminatedLam(clusters[geminatedIndex]);
  const haa = cloneCluster(clusters[haaIndex]);
  if (!hasCaseMark(haa)) {
    if (hasAllahumma || hasFinalWaw || afterVocative) haa.marks.push(DAMMA);
    else if (inferredGenitive) haa.marks.push(KASRA);
  }

  const normalized = [];
  if (prefix.length) normalized.push(...prefix);
  else if (hamzaKind === "qat") {
    normalized.push(withDefaultVowel(clusters[0], FATHA));
  } else if (wordIndex === 0) {
    normalized.push({ letter: "ا", marks: [FATHA] });
  }

  normalized.push(geminated, longAlif(), haa);
  if (hasAllahumma) {
    const meem = cloneCluster(tail[0]);
    meem.marks = meem.marks.filter(mark => !CASE_MARKS.has(mark) && mark !== DAGGER_ALIF);
    if (!meem.marks.includes(SHADDA)) meem.marks.unshift(SHADDA);
    meem.marks.push(FATHA);
    normalized.push(meem);
  } else if (hasFinalWaw) {
    normalized.push(cloneCluster(tail[0]));
  }

  return { text: renderClusters(normalized), id: "allah", source: word };
}

function normalizeFixedOmittedAlif(word, wordIndex) {
  const clusters = splitClusters(word);
  const letters = lettersOf(clusters);

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "hadha") {
    const haa = withDefaultVowel(clusters[0], FATHA);
    const dhal = withDefaultVowel(clusters[1], FATHA);
    const finalAlif = cloneCluster(clusters[2]);
    return { id: "hadha", source: word, text: renderClusters([...longCarrierAfter(haa), dhal, finalAlif]) };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "hadhihi") {
    const haa = withDefaultVowel(clusters[0], FATHA);
    const dhal = withDefaultVowel(clusters[1], KASRA);
    const finalHaa = withDefaultVowel(clusters[2], KASRA);
    return { id: "hadhihi", source: word, text: renderClusters([...longCarrierAfter(haa), dhal, finalHaa]) };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "haulaa") {
    const haa = withDefaultVowel(clusters[0], FATHA);
    const hamzaWaw = withDefaultVowel(clusters[1], DAMMA);
    const lam = withDefaultVowel(clusters[2], FATHA);
    const finalAlif = cloneCluster(clusters[3]);
    const hamza = withDefaultVowel(clusters[4], KASRA);
    return {
      id: "haulaa",
      source: word,
      text: renderClusters([...longCarrierAfter(haa), hamzaWaw, lam, finalAlif, hamza])
    };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "kadhalika") {
    const kafPrefix = withDefaultVowel(clusters[0], FATHA);
    const dhal = withDefaultVowel(clusters[1], FATHA);
    const lam = withDefaultVowel(clusters[2], KASRA);
    const kaf = withDefaultVowel(clusters[3], FATHA);
    return {
      id: "kadhalika",
      source: word,
      text: renderClusters([kafPrefix, dhal, longAlif(), lam, kaf])
    };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "dhayyaka") {
    const dhal = withDefaultVowel(clusters[0], FATHA);
    const firstYa = cloneCluster(clusters[1]);
    firstYa.marks = firstYa.marks.filter(mark =>
      !CASE_MARKS.has(mark) && mark !== SHADDA && mark !== DAGGER_ALIF
    );
    firstYa.marks.push(SUKUN);
    const secondYa = { letter: "ي", marks: [FATHA] };
    const alif = cloneCluster(clusters[2]);
    const kaf = withDefaultVowel(clusters[3], FATHA);
    return {
      id: "dhayyaka",
      source: word,
      text: renderClusters([dhal, firstYa, secondYa, alif, kaf])
    };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "ilahi") {
    const hamza = withDefaultVowel(clusters[0], KASRA);
    const lam = fixedVowel(clusters[1], FATHA);
    const haa = withDefaultVowel(clusters[2], KASRA);
    const ya = cloneCluster(clusters[3]);
    return {
      id: "ilahi",
      source: word,
      text: renderClusters([hamza, lam, longAlif(), haa, ya])
    };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "dhalika") {
    const dhal = withDefaultVowel(clusters[0], FATHA);
    const lam = withDefaultVowel(clusters[1], KASRA);
    const kaf = withDefaultVowel(clusters[2], FATHA);
    return { id: "dhalika", source: word, text: renderClusters([...longCarrierAfter(dhal), lam, kaf]) };
  }

  // In connected «وَلَكِنْ», the conventional spelling omits the
  // pronounced long alif: scan it as «وَلَاكِنْ». This is needed by the
  // classical Wafir witness «ولكن تؤخذ الدنيا غلابا».
  if (letters === "ولكن" && clusters.length === 4) {
    const waw = withDefaultVowel(clusters[0], FATHA);
    const lam = withDefaultVowel(clusters[1], FATHA);
    const kaf = withDefaultVowel(clusters[2], KASRA);
    const noon = cloneCluster(clusters[3]);
    if (!noon.marks.some(mark => CASE_MARKS.has(mark))) noon.marks.push(SUKUN);
    return {
      id: "walakin",
      source: word,
      text: renderClusters([waw, lam, longAlif(), kaf, noon])
    };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "lakin") {
    const lam = withDefaultVowel(clusters[0], FATHA);
    const kaf = withDefaultVowel(clusters[1], KASRA);
    const noon = cloneCluster(clusters[2]);
    if (noon.marks.includes(SHADDA)) {
      const firstNoon = cloneCluster(noon);
      firstNoon.marks = firstNoon.marks.filter(mark =>
        !CASE_MARKS.has(mark) && mark !== SHADDA && mark !== DAGGER_ALIF
      );
      firstNoon.marks.push(SUKUN);
      const secondNoon = { letter: "ن", marks: [FATHA] };
      return {
        id: "lakin",
        source: word,
        text: renderClusters([lam, longAlif(), kaf, firstNoon, secondNoon])
      };
    }
    if (!hasCaseMark(noon)) noon.marks.push(SUKUN);
    return { id: "lakin", source: word, text: renderClusters([lam, longAlif(), kaf, noon]) };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "taha") {
    const taa = withDefaultVowel(clusters[0], FATHA);
    const haa = withDefaultVowel(clusters[1], FATHA);
    return { id: "taha", source: word, text: renderClusters([...longCarrierAfter(taa), ...longCarrierAfter(haa)]) };
  }

  if (DICTIONARY_ENTRY_BY_FORM.get(letters)?.id === "ar-rahman") {
    // Keep the article and express solar-letter gemination as two explicit rāʾs:
    // the first is sākin and the second carries the vowel (الرْرَحْمَانُ).
    const alif = { letter: "ا", marks: [] };
    const lam = { letter: "ل", marks: [] };
    const firstRaa = cloneCluster(clusters[2]);
    firstRaa.marks = firstRaa.marks.filter(mark =>
      !CASE_MARKS.has(mark) && mark !== SHADDA && mark !== DAGGER_ALIF
    );
    firstRaa.marks.push(SUKUN);
    const secondRaa = { letter: "ر", marks: [FATHA] };
    const haa = fixedVowel(clusters[3], SUKUN);
    const meem = withDefaultVowel(clusters[4], FATHA);
    const noon = withDefaultVowel(clusters[5], DAMMA);
    return {
      id: "ar-rahman",
      source: word,
      text: renderClusters([alif, lam, firstRaa, secondRaa, haa, meem, longAlif(), noon])
    };
  }

  return null;
}


/**
 * Expand ordinary shadda into two explicit phonetic consonants. The first
 * duplicate is sakin; the second retains the vowel or other pronunciation
 * marks. Special lexical forms are normalized before this general pass.
 */
function normalizeShaddaWord(word) {
  const clusters = splitClusters(word);
  if (!clusters.some(cluster => cluster.marks.includes(SHADDA))) return null;

  const phoneticClusters = [];
  for (const cluster of clusters) {
    if (!cluster.marks.includes(SHADDA)) {
      phoneticClusters.push(cloneCluster(cluster));
      continue;
    }
    phoneticClusters.push({ letter: cluster.letter, marks: [SUKUN] });
    phoneticClusters.push({
      letter: cluster.letter,
      marks: cluster.marks.filter(mark => mark !== SHADDA)
    });
  }
  return { text: renderClusters(phoneticClusters) };
}


const TANWEEN_VOWELS = new Map([
  ["\u064B", FATHA],
  ["\u064C", DAMMA],
  ["\u064D", KASRA]
]);

/**
 * Turn a final tanween into its explicit spoken form: short vowel + nūn sākinah.
 * Fathatan carrier alif/alif maqṣūra is spelling-only and is removed. Shadda
 * inside a tanween-ending word is expanded into a sākin consonant + its moved
 * duplicate, so the normalized text is usable as an actual prosodic spelling.
 */
function normalizeTanweenWord(word) {
  const clusters = splitClusters(word);
  if (!clusters.length) return null;

  let last = clusters.at(-1);
  const beforeLast = clusters.at(-2);
  if (beforeLast && ["ا", "ى"].includes(last.letter)) {
    if (beforeLast.marks.includes("\u064B")) {
      // The final alif/maqṣūra is the orthographic carrier of fathatan.
      clusters.pop();
    } else if (last.marks.includes("\u064B")) {
      // Some keyboards attach fathatan to the carrier instead of the consonant.
      clusters.pop();
      beforeLast.marks = beforeLast.marks.filter(mark =>
        ![FATHA, DAMMA, KASRA, SUKUN, "\u064B", "\u064C", "\u064D"].includes(mark)
      );
      beforeLast.marks.push("\u064B");
    }
  }

  const finalCluster = clusters.at(-1);
  const tanween = finalCluster?.marks.find(mark => TANWEEN_VOWELS.has(mark));
  if (!tanween) return null;

  const vowel = TANWEEN_VOWELS.get(tanween);
  // A tanween mark replaces the final case/sukun mark; retain shadda and
  // orthographic signs, but do not preserve contradictory vowel marks.
  const retained = finalCluster.marks.filter(mark =>
    ![FATHA, DAMMA, KASRA, SUKUN, "\u064B", "\u064C", "\u064D"].includes(mark)
  );
  finalCluster.marks = [
    ...retained.filter(mark => mark === SHADDA),
    ...retained.filter(mark => mark !== SHADDA),
    vowel
  ];
  if (finalCluster.letter === "ة") finalCluster.letter = "ت";

  const phoneticClusters = [];
  for (const cluster of clusters) {
    if (!cluster.marks.includes(SHADDA)) {
      phoneticClusters.push(cloneCluster(cluster));
      continue;
    }
    const secondMarks = cluster.marks.filter(mark => mark !== SHADDA);
    phoneticClusters.push(
      { letter: cluster.letter, marks: [SUKUN] },
      { letter: cluster.letter, marks: secondMarks }
    );
  }
  phoneticClusters.push({ letter: "ن", marks: [SUKUN] });
  return { text: renderClusters(phoneticClusters) };
}

/**
 * Convert approved exceptional spellings into phonetic Arabic spellings.
 * The input spelling is retained separately by the caller.
 */
export function preprocessProsodyExceptions(sourceText) {
  const sourceWords = String(sourceText ?? "").split(/\s+/u).filter(Boolean);
  const words = [...sourceWords];
  const changes = [];

  for (let index = 0; index < sourceWords.length; index += 1) {
    const sourceWord = sourceWords[index];
    const previousWord = index > 0 ? sourceWords[index - 1] : "";

    // Madda (آ) is a hamza followed by a long ā: أَ + ا.
    // Expand it before exception handling and the general phonetic scanner so
    // it is counted as one long syllable (/0), not dropped as an unknown glyph.
    if (sourceWord.includes("آ")) {
      words[index] = sourceWord.replaceAll("آ", "أَا");
      changes.push({
        id: "madda-alif-phonetic-spelling",
        wordIndex: index,
        source: sourceWord,
        normalized: words[index],
        reason: "تحويل آ إلى همزة مفتوحة يتبعها ألف مد في الرسم العروضي (/0)"
      });
    }
    const allah = normalizeAllahWord(sourceWord, index, previousWord);

    if (allah) {
      const previousLetters = lettersOf(splitClusters(previousWord));
      if (previousLetters === "يا" && index > 0
          && lettersOf(splitClusters(sourceWord)).startsWith("ا")) {
        const ya = splitClusters(previousWord);
        if (ya.length === 2 && ya[0].letter === "ي" && ya[1].letter === "ا") {
          words[index - 1] = renderClusters([withDefaultVowel(ya[0], FATHA)]);
          changes.push({
            id: "vocative-ya-shortening",
            wordIndex: index - 1,
            source: previousWord,
            normalized: words[index - 1],
            reason: "قصر ألف يا قبل لام الجلالة في الوصل"
          });
        }
      }

      words[index] = allah.text;
      changes.push({
        id: allah.id,
        wordIndex: index,
        source: allah.source,
        normalized: allah.text,
        reason: "توحيد لفظ الجلالة في رسم صوتي صريح قبل قواعد التقطيع العامة"
      });
      continue;
    }

    const fixed = normalizeFixedOmittedAlif(words[index], index);
    if (fixed) {
      words[index] = fixed.text;
      changes.push({
        id: fixed.id,
        wordIndex: index,
        source: fixed.source,
        normalized: fixed.text,
        reason: "إثبات حرف المد المحذوف رسماً قبل التقطيع العروضي"
      });
    }

    const shadda = normalizeShaddaWord(words[index]);
    if (shadda) {
      words[index] = shadda.text;
      changes.push({
        id: "shadda-phonetic-spelling",
        wordIndex: index,
        source: sourceWord,
        normalized: shadda.text,
        reason: "فك الشدة إلى حرف ساكن ثم الحرف نفسه متحركًا في رسم صوتي صريح قبل التقطيع"
      });
    }

    const tanween = normalizeTanweenWord(words[index]);
    if (tanween) {
      words[index] = tanween.text;
      changes.push({
        id: "tanween-phonetic-spelling",
        wordIndex: index,
        source: sourceWord,
        normalized: tanween.text,
        reason: "تحويل التنوين إلى حركة قصيرة ونون ساكنة صريحة، مع حذف ألف التنوين الإملائية وفك الشدة إلى حرفين عند وجودها"
      });
    }
  }

  return {
    sourceText: String(sourceText ?? ""),
    text: words.join(" "),
    words,
    changes
  };
}
