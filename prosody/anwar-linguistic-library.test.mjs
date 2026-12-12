import test from "node:test";
import assert from "node:assert/strict";
import {
  LINGUISTIC_SOURCE_CATALOG,
  LINGUISTIC_PILOT_WITNESSES,
  normalizeArabicBase,
  validateLinguisticPackage,
  createLinguisticLibrary
} from "./anwar-linguistic-library.js";

test("Arabic normalization compares base letters without confusing vocalization", () => {
  assert.equal(normalizeArabicBase("إِذَا غَامَرْتَ"), normalizeArabicBase("اذا غامرت"));
  assert.equal(normalizeArabicBase("مُحَمَّدٌ"), "محمد");
});

test("the initial pilot corpus is a source-located classical poetry witness", () => {
  assert.equal(LINGUISTIC_PILOT_WITNESSES.length, 2);
  assert.ok(LINGUISTIC_PILOT_WITNESSES.every(record =>
    record.reviewStatus === "reviewed"
    && record.locator.type === "printed-page"
    && record.locator.page === 119
  ));
  assert.equal(LINGUISTIC_SOURCE_CATALOG.find(source => source.id === "classical-poetry-pilot").runtimeEligible, true);
});

test("an exact attested classical reading outranks a higher model-score alternative", () => {
  const library = createLinguisticLibrary({ records: LINGUISTIC_PILOT_WITNESSES });
  const source = "إذا غامرت في شرف مروم";
  const ranked = library.rankCandidates([
    { text: "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٌ", score: -0.05 },
    { text: "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ", score: -0.18 }
  ], source);

  assert.equal(ranked[0].text, "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ");
  assert.ok(ranked[0].linguisticScore > ranked[1].linguisticScore);
  assert.ok(ranked[0].linguisticEvidence.some(item => item.word === "مَرُومٍ"));
  assert.equal(ranked[0].modelScore, -0.18);
  assert.equal(ranked[0].linguisticEvidence[0].sourceTitle,
    "شواهد شعرية تراثية — مجموعة الاختبار الأولية");
  assert.match(ranked[0].linguisticEvidence[0].sourceUrl, /uqu\.edu\.sa/u);
});

test("the library also uses neighboring words when confirming an attested form", () => {
  const library = createLinguisticLibrary({ records: LINGUISTIC_PILOT_WITNESSES });
  const result = library.scoreCandidate(
    "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ",
    "فلا تقنع بما دون النجوم"
  );
  assert.equal(result.matchedWords, 5);
  assert.ok(result.evidence.some(item => item.basis === "attested-word-and-context"));
});

test("unknown poetry does not receive invented linguistic evidence", () => {
  const library = createLinguisticLibrary({ records: LINGUISTIC_PILOT_WITNESSES });
  const result = library.scoreCandidate("كَتَبَ الطَّالِبُ", "كتب الطالب");
  assert.equal(result.score, 0);
  assert.equal(result.matchedWords, 0);
});

test("candidate order is preserved when the library has no matching evidence", () => {
  const library = createLinguisticLibrary({ records: LINGUISTIC_PILOT_WITNESSES });
  const input = [
    { text: "كَتَبَ الشَّاعِرُ", score: -0.1 },
    { text: "كُتِبَ الشَّاعِرُ", score: -0.2 }
  ];
  const ranked = library.rankCandidates(input, "كتب الشاعر");
  assert.deepEqual(ranked.map(item => item.text), input.map(item => item.text));
});

test("a licensed morphology package requires attribution, review and page provenance", () => {
  const pkg = {
    schemaVersion: 1,
    id: "camel-morph-pilot",
    source: {
      id: "camel-morph-msa-v1",
      version: "v1.0",
      license: "CC-BY-4.0",
      attribution: "CAMeL Morph MSA v1.0 © 2024 NYU Abu Dhabi, CC BY 4.0."
    },
    records: [{
      id: "kataba-verb",
      kind: "lexeme",
      sourceText: "كتب",
      vocalizedText: "كَتَبَ",
      lemma: "كَتَبَ",
      root: "ك ت ب",
      partOfSpeech: "verb",
      features: { aspect: "perfect", person: "3", gender: "masculine", number: "singular" },
      locator: { type: "dataset-record", id: "camel-morph-verb-kataba", version: "v1.0" },
      reviewStatus: "reviewed"
    }]
  };
  assert.equal(validateLinguisticPackage(pkg).valid, true);
});

test("unreviewed or rights-unverified datasets cannot enter the live linguistic library", () => {
  const pkg = {
    schemaVersion: 1,
    id: "unreviewed-dia2",
    source: {
      id: "dia2-tashkeela-gold",
      version: "2026",
      license: "Apache-2.0",
      attribution: "DIA2 Arabic diacritized corpus."
    },
    records: [{
      id: "sample",
      kind: "lexeme",
      sourceText: "كتب",
      vocalizedText: "كَتَبَ",
      locator: { type: "printed-page", page: 1 },
      reviewStatus: "reviewed"
    }]
  };
  const validation = validateLinguisticPackage(pkg);
  assert.equal(validation.valid, false);
  assert.ok(validation.errors.some(error => error.includes("غير معتمد")));
});

test("the importer rejects a vocalized record that changes the source letters", () => {
  const pkg = {
    schemaVersion: 1,
    id: "bad-letters",
    source: {
      id: "camel-morph-msa-v1",
      version: "v1.0",
      license: "CC-BY-4.0",
      attribution: "CAMeL Morph MSA v1.0 attribution."
    },
    records: [{
      id: "bad",
      kind: "lexeme",
      sourceText: "كتب",
      vocalizedText: "قَتَبَ",
      locator: { type: "printed-page", page: 1 },
      reviewStatus: "reviewed"
    }]
  };
  assert.equal(validateLinguisticPackage(pkg).valid, false);
});

test("a matching vocabulary bag in the wrong word order is not treated as context evidence", () => {
  const library = createLinguisticLibrary({ records: LINGUISTIC_PILOT_WITNESSES });
  const result = library.scoreCandidate(
    "فِي شَرَفٍ غَامَرْتَ إِذَا مَرُومٍ",
    "إذا غامرت في شرف مروم"
  );
  assert.equal(result.score, 0);
  assert.equal(result.matchedWords, 0);
});

test("morphological features remain attached to lexical evidence", () => {
  const library = createLinguisticLibrary({
    records: [{
      id: "kataba-morph",
      kind: "lexeme",
      sourceId: "camel-morph-msa-v1",
      sourceText: "كتب",
      vocalizedText: "كَتَبَ",
      lemma: "كَتَبَ",
      root: "ك ت ب",
      partOfSpeech: "verb",
      features: { aspect: "perfect" },
      locator: { type: "dataset-record", id: "kataba", version: "v1.0" },
      reviewStatus: "reviewed"
    }]
  });
  const result = library.scoreCandidate("كَتَبَ", "كتب");
  assert.equal(result.evidence[0].root, "ك ت ب");
  assert.equal(result.evidence[0].partOfSpeech, "verb");
  assert.equal(result.evidence[0].features.aspect, "perfect");
});
