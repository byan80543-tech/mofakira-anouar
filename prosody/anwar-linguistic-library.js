/**
 * Independent local linguistic evidence library for Anwar Tashkeel.
 *
 * This library ranks (but never invents) diacritization candidates using
 * reviewed lexical attestations and context witnesses. Meter rules remain
 * exclusively owned by the prosody engine. Imported data keeps source,
 * license, attribution, version and page-level provenance.
 */

export const LINGUISTIC_LIBRARY_VERSION = "1.0.0";
export const LINGUISTIC_LIBRARY_DB_NAME = "anwar-linguistic-library-v1";
export const LINGUISTIC_PACKAGE_SCHEMA = 1;

export const LINGUISTIC_SOURCE_CATALOG = Object.freeze([
  {
    id: "classical-poetry-pilot",
    title: "شواهد شعرية تراثية — مجموعة الاختبار الأولية",
    kind: "public-domain-poetry",
    license: "public-domain-underlying-work",
    sourceUrl: "https://uqu.edu.sa/en/App/Poetry/Poems/116516",
    sourceVersion: "ديوان المتنبي بشرح أبي البقاء العكبري (التبيان)، الجزء الرابع",
    runtimeEligible: true,
    attribution: "أبو الطيب المتنبي؛ ديوانه بشرح أبي البقاء العكبري، التبيان، ج 4، ص 119. استُخدم متن البيت التراثي فقط.",
    status: "pilot"
  },
  {
    id: "camel-morph-msa-v1",
    title: "CAMeL Morph MSA v1.0",
    kind: "morphological-database",
    license: "CC-BY-4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    sourceUrl: "https://github.com/CAMeL-Lab/camel_morph",
    attribution: "CAMeL Morph MSA v1.0 © 2024 New York University Abu Dhabi, CC BY 4.0.",
    runtimeEligible: true,
    status: "approved-source-awaiting-local-package"
  },
  {
    id: "dia2-tashkeela-gold",
    title: "DIA2-Tashkeela-Gold",
    kind: "diacritized-corpus",
    license: "Apache-2.0",
    licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
    sourceUrl: "https://huggingface.co/datasets/DIA2-Arabic/DIA2-Tashkeela-Gold",
    attribution: "DIA2: A Comprehensive and Diverse Diacritized Modern Standard Arabic Corpus (2026).",
    runtimeEligible: false,
    status: "candidate-source-under-provenance-review"
  },
  {
    id: "nahw-alfiyya-ibn-malik",
    title: "ألفية ابن مالك",
    author: "ابن مالك",
    kind: "classical-grammar",
    license: "public-domain-text-edition-review-required",
    runtimeEligible: false,
    status: "awaiting-scan-and-edition-review"
  },
  {
    id: "nahw-sharh-ibn-aqil",
    title: "شرح ابن عقيل على ألفية ابن مالك",
    author: "ابن عقيل",
    kind: "classical-grammar",
    license: "public-domain-text-edition-review-required",
    runtimeEligible: false,
    status: "awaiting-scan-and-edition-review"
  },
  {
    id: "nahw-mughni-al-labib",
    title: "مغني اللبيب عن كتب الأعاريب",
    author: "ابن هشام الأنصاري",
    kind: "classical-grammar",
    license: "public-domain-text-edition-review-required",
    runtimeEligible: false,
    status: "awaiting-scan-and-edition-review"
  },
  {
    id: "sarf-shadha-al-arf",
    title: "شذا العرف في فن الصرف",
    author: "أحمد الحملاوي",
    kind: "classical-morphology",
    license: "public-domain-text-edition-review-required",
    runtimeEligible: false,
    status: "awaiting-scan-and-edition-review"
  },
  {
    id: "lexicon-lisan-al-arab",
    title: "لسان العرب",
    author: "ابن منظور",
    kind: "classical-lexicon",
    license: "public-domain-text-edition-review-required",
    runtimeEligible: false,
    status: "awaiting-scan-and-edition-review"
  },
  {
    id: "classical-orthography-books",
    title: "مصادر الإملاء والرسم العربي",
    kind: "orthography",
    license: "per-title-review-required",
    runtimeEligible: false,
    status: "awaiting-title-and-edition-review"
  }
]);

const SOURCE_BY_ID = new Map(LINGUISTIC_SOURCE_CATALOG.map(source => [source.id, source]));
const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
const ARABIC_WORDS = /(?:[\u0621-\u063A\u0641-\u064A\u0671-\u06D3][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)+/gu;
const TATWEEL = /\u0640/gu;

export function normalizeArabicBase(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(TATWEEL, "")
    .replace(ARABIC_MARKS, "")
    .replace(/[\u200B-\u200F\uFEFF]/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/ـ/gu, "");
}

function normalizeVocalizedWord(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(TATWEEL, "")
    .replace(/[\u200B-\u200F\uFEFF]/gu, "");
}

export function tokenizeArabicWords(value) {
  return String(value ?? "").normalize("NFC").match(ARABIC_WORDS) ?? [];
}

function validateLocator(locator) {
  if (!locator || typeof locator !== "object") return false;
  if (locator.type === "printed-page") return Number.isInteger(locator.page) && locator.page > 0;
  if (locator.type === "printed-pages") {
    return Number.isInteger(locator.from) && Number.isInteger(locator.to)
      && locator.from > 0 && locator.to >= locator.from;
  }
  if (locator.type === "poem-id") return typeof locator.id === "string" && locator.id.trim().length > 0;
  if (locator.type === "dataset-record") {
    return typeof locator.id === "string" && locator.id.trim().length > 0
      && typeof locator.version === "string" && locator.version.trim().length > 0;
  }
  return false;
}

export function validateLinguisticPackage(pkg) {
  const errors = [];
  if (!pkg || pkg.schemaVersion !== LINGUISTIC_PACKAGE_SCHEMA) {
    errors.push("إصدار حزمة المكتبة غير مدعوم.");
  }
  const source = SOURCE_BY_ID.get(pkg?.source?.id);
  if (!source || !source.runtimeEligible) errors.push("مصدر الحزمة غير معتمد للتشغيل.");
  if (source && pkg?.source?.license !== source.license) errors.push("ترخيص الحزمة لا يطابق سجل المصدر.");
  if (!pkg?.id || typeof pkg.id !== "string") errors.push("معرّف حزمة المكتبة مفقود.");
  if (!pkg?.source?.version || typeof pkg.source.version !== "string") errors.push("إصدار المصدر غير موثق.");
  if (source && (!pkg?.source?.attribution || pkg.source.attribution.trim().length < 8)) {
    errors.push("بيان الإسناد إلى المصدر ناقص.");
  }
  if (!Array.isArray(pkg?.records) || pkg.records.length === 0) {
    errors.push("حزمة المكتبة لا تحتوي سجلات.");
  } else {
    const ids = new Set();
    for (const [index, record] of pkg.records.entries()) {
      if (!record?.id || ids.has(record.id)) errors.push(`معرّف سجل مفقود أو مكرر عند الموضع ${index}.`);
      ids.add(record?.id);
      if (!["lexeme", "witness"].includes(record?.kind)) {
        errors.push(`نوع سجل غير مدعوم عند الموضع ${index}.`);
        continue;
      }
      if (!record.sourceText || !record.vocalizedText) {
        errors.push(`النص أو النص المشكول مفقود عند الموضع ${index}.`);
        continue;
      }
      if (normalizeArabicBase(record.sourceText) !== normalizeArabicBase(record.vocalizedText)) {
        errors.push(`تسلسل الحروف يختلف بين الأصل والتشكيل عند الموضع ${index}.`);
      }
      if (!validateLocator(record.locator)) {
        errors.push(`موضع الشاهد أو الصفحة غير موثق عند الموضع ${index}.`);
      }
      if (record.kind === "lexeme"
          && (!record.lemma || !record.root || !record.partOfSpeech)) {
        errors.push(`السجل الصرفي يفتقد اللِّمّة أو الجذر أو نوع الكلمة عند الموضع ${index}.`);
      }
      if (record.kind === "lexeme" && record.features !== undefined
          && (!record.features || typeof record.features !== "object" || Array.isArray(record.features))) {
        errors.push(`خصائص التحليل الصرفي غير صالحة عند الموضع ${index}.`);
      }
      if (record.reviewStatus !== "reviewed") {
        errors.push(`السجل غير مراجع ولا يمكن تشغيله عند الموضع ${index}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

function buildWordEvidence(records) {
  const index = new Map();
  for (const record of records) {
    const sourceWords = tokenizeArabicWords(record.sourceText);
    const vocalizedWords = tokenizeArabicWords(record.vocalizedText);
    if (sourceWords.length !== vocalizedWords.length) continue;
    for (let i = 0; i < sourceWords.length; i += 1) {
      const base = normalizeArabicBase(sourceWords[i]);
      if (!base) continue;
      const item = {
        vocalized: normalizeVocalizedWord(vocalizedWords[i]),
        previous: normalizeArabicBase(sourceWords[i - 1] ?? ""),
        next: normalizeArabicBase(sourceWords[i + 1] ?? ""),
        recordId: record.id,
        sourceId: record.sourceId,
        sourceTitle: SOURCE_BY_ID.get(record.sourceId)?.title ?? record.sourceId,
        sourceUrl: SOURCE_BY_ID.get(record.sourceId)?.sourceUrl ?? "",
        attribution: SOURCE_BY_ID.get(record.sourceId)?.attribution ?? "",
        locator: record.locator,
        lemma: record.lemma ?? "",
        root: record.root ?? "",
        partOfSpeech: record.partOfSpeech ?? "",
        features: record.features ?? null
      };
      if (!index.has(base)) index.set(base, []);
      index.get(base).push(item);
    }
  }
  return index;
}

export function createLinguisticLibrary({ records = [] } = {}) {
  const safeRecords = records.map(record => ({ ...record }));
  const index = buildWordEvidence(safeRecords);

  function scoreCandidate(candidateText, sourceText) {
    const candidateWords = tokenizeArabicWords(candidateText);
    const sourceWords = tokenizeArabicWords(sourceText);
    const evidence = [];
    let rawScore = 0;
    if (candidateWords.length !== sourceWords.length) {
      return { score: 0, evidence: [], matchedWords: 0, candidateWords: candidateWords.length };
    }
    for (let i = 0; i < candidateWords.length; i += 1) {
      const base = normalizeArabicBase(candidateWords[i]);
      if (base !== normalizeArabicBase(sourceWords[i])) continue;
      const attestations = index.get(base) ?? [];
      if (!attestations.length) continue;
      const vocalized = normalizeVocalizedWord(candidateWords[i]);
      const previous = normalizeArabicBase(candidateWords[i - 1] ?? "");
      const next = normalizeArabicBase(candidateWords[i + 1] ?? "");
      const match = attestations.find(item => item.vocalized === vocalized
        && (!item.previous || item.previous === previous)
        && (!item.next || item.next === next));
      if (!match) continue;
      const contextMatch = Boolean(match.previous || match.next);
      rawScore += contextMatch ? 1.25 : 1;
      evidence.push({
        word: candidateWords[i],
        recordId: match.recordId,
        sourceId: match.sourceId,
        sourceTitle: match.sourceTitle,
        sourceUrl: match.sourceUrl,
        attribution: match.attribution,
        locator: match.locator,
        lemma: match.lemma,
        root: match.root,
        partOfSpeech: match.partOfSpeech,
        features: match.features,
        basis: contextMatch ? "attested-word-and-context" : "attested-word-form"
      });
    }
    // Evidence is intentionally capped: a small seed corpus must not overpower
    // a modern model's full-sentence prediction or force a reading by meter.
    const score = Math.min(0.9, rawScore * 0.12);
    return { score, evidence, matchedWords: evidence.length, candidateWords: candidateWords.length };
  }

  function rankCandidates(candidates, sourceText) {
    return (Array.isArray(candidates) ? candidates : [])
      .map((candidate, originalIndex) => {
        const modelScore = Number.isFinite(Number(candidate?.score)) ? Number(candidate.score) : 0;
        const linguistic = scoreCandidate(candidate?.text ?? "", sourceText);
        return {
          ...candidate,
          modelScore,
          linguisticScore: linguistic.score,
          linguisticEvidence: linguistic.evidence,
          matchedWords: linguistic.matchedWords,
          score: modelScore + linguistic.score,
          originalRank: originalIndex + 1
        };
      })
      .sort((a, b) => b.score - a.score || a.originalRank - b.originalRank);
  }

  return Object.freeze({
    version: LINGUISTIC_LIBRARY_VERSION,
    recordCount: safeRecords.length,
    scoreCandidate,
    rankCandidates,
    records: () => safeRecords.map(record => ({ ...record }))
  });
}

const PILOT_SOURCE = {
  id: "classical-poetry-pilot",
  license: "public-domain-underlying-work",
  attribution: "أبو الطيب المتنبي، ديوانه، شرح أبي البقاء العكبري (التبيان)، ج 4، ص 119؛ الشاهد الشعري من التراث العام."
};

export const LINGUISTIC_PILOT_WITNESSES = Object.freeze([
  {
    id: "mutanabbi-ifaghamarta-sadr",
    kind: "witness",
    sourceId: PILOT_SOURCE.id,
    sourceVersion: "ديوان المتنبي بشرح التبيان، ج 4",
    sourceText: "إذا غامرت في شرف مروم",
    vocalizedText: "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    locator: { type: "printed-page", page: 119 },
    reviewStatus: "reviewed"
  },
  {
    id: "mutanabbi-ifaghamarta-ajuz",
    kind: "witness",
    sourceId: PILOT_SOURCE.id,
    sourceText: "فلا تقنع بما دون النجوم",
    vocalizedText: "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ",
    locator: { type: "printed-page", page: 119 },
    reviewStatus: "reviewed"
  }
]);

let defaultLibraryPromise;

async function readStoredPackages() {
  if (!globalThis.indexedDB) return [];
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(LINGUISTIC_LIBRARY_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("packages")) {
        request.result.createObjectStore("packages", { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("تعذر فتح المكتبة اللغوية المحلية."));
  });
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("packages", "readonly").objectStore("packages").getAll();
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error ?? new Error("تعذر قراءة حزم المكتبة."));
    });
  } finally {
    db.close();
  }
}

export async function getDefaultLinguisticLibrary() {
  if (!defaultLibraryPromise) {
    defaultLibraryPromise = (async () => {
      const records = [...LINGUISTIC_PILOT_WITNESSES];
      const packages = await readStoredPackages();
      for (const pkg of packages) {
        const validation = validateLinguisticPackage(pkg);
        if (!validation.valid) continue;
        records.push(...pkg.records.map(record => ({ ...record, sourceId: pkg.source.id })));
      }
      return createLinguisticLibrary({ records });
    })().catch(error => {
      defaultLibraryPromise = null;
      throw error;
    });
  }
  return defaultLibraryPromise;
}

export async function importLinguisticPackage(pkg) {
  const validation = validateLinguisticPackage(pkg);
  if (!validation.valid) {
    throw new TypeError(validation.errors.join(" "));
  }
  if (!globalThis.indexedDB) {
    throw new Error("التخزين المحلي غير متاح في هذا المتصفح؛ لم تُستورد الحزمة.");
  }
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(LINGUISTIC_LIBRARY_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("packages")) {
        request.result.createObjectStore("packages", { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("تعذر فتح المكتبة اللغوية المحلية."));
  });
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction("packages", "readwrite");
      transaction.objectStore("packages").put({ ...pkg, id: pkg.id });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error ?? new Error("تعذر حفظ حزمة المكتبة."));
      transaction.onabort = () => reject(transaction.error ?? new Error("أُلغي استيراد حزمة المكتبة."));
    });
  } finally {
    db.close();
  }
  defaultLibraryPromise = null;
  return { importedRecords: pkg.records.length, sourceId: pkg.source.id };
}

export async function rankTashkeelCandidates(candidates, sourceText) {
  try {
    const library = await getDefaultLinguisticLibrary();
    return library.rankCandidates(candidates, sourceText);
  } catch {
    // A damaged/unavailable local evidence store must never disable the
    // existing private diacritizer or block a poet from seeing its candidates.
    return (Array.isArray(candidates) ? candidates : []).map((candidate, index) => ({
      ...candidate,
      modelScore: Number.isFinite(Number(candidate?.score)) ? Number(candidate.score) : 0,
      linguisticScore: 0,
      linguisticEvidence: [],
      matchedWords: 0,
      originalRank: index + 1
    }));
  }
}

export function resetLinguisticLibraryForTests() {
  defaultLibraryPromise = null;
}
