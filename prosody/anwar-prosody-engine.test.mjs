import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeArabicText,
  inspectVocalization,
  splitArabicGraphemes,
  analyzeProsodyInput,
  analyzeHemistich,
  analyzeVerse,
  analyzePoem,
  PROSODY_RULE_GUIDE
} from "./anwar-prosody-engine.js";

test("normalizes common Arabic letter variants without deleting tashkeel", () => {
  assert.equal(normalizeArabicText("آمَنَ، أُولَى"), "آمَنَ أُولَى");
});

test("does not treat unvocalized input as ready for a metre verdict", () => {
  const result = inspectVocalization("ولقد ذكرتك");
  assert.equal(result.status, "needs-review");
});

test("partial tashkeel is explicitly not claimed to be complete", () => {
  const result = inspectVocalization("وَلقد ذكرتك");
  assert.equal(result.status, "needs-review");
  assert.ok(result.issueCount > 0);
  assert.match(result.warning, /ضبط/);
});

test("keeps shadda and vowel marks attached to their base letter", () => {
  assert.deepEqual(splitArabicGraphemes("الرِّماحُ"), ["ا", "ل", "رِّ", "م", "ا", "حُ"]);
});

test("fully vocalized input is passed to the experimental meter matcher", () => {
  const result = analyzeProsodyInput("مُتَفَاعِلُنْ");
  assert.equal(result.readyForMeterScan, true);
  assert.match(result.reason, /بحاجة إلى تحقق/);
});


test("rule guide explains meter changes and preserves a position-licensing warning", () => {
  assert.match(PROSODY_RULE_GUIDE["الخبن"].explanation, /الساكن الثاني/);
  assert.match(PROSODY_RULE_GUIDE["الإضمار"].explanation, /تسكين المتحرك الثاني/);
  assert.match(PROSODY_RULE_GUIDE["الحذف (احتمال)"].note, /العروض أو الضرب/);
});

test("hemistich analysis explains a single template candidate without claiming certainty", () => {
  const result = analyzeHemistich(
    "مُتَفَاعِلُنْ مُتَفَاعِلُنْ مُتَفَاعِلُنْ",
    { pauseAtEnd: false }
  );
  assert.equal(result.reasoning.status, "single-template-candidate");
  const kamil = result.reasoning.candidates.find(candidate => candidate.key === "kamil");
  assert.ok(kamil);
  assert.equal(kamil.parses[0].feet.length, 3);
  assert.ok(kamil.parses[0].feet.every(foot => typeof foot.explanation === "string"));
});

test("verse reasoning reports separate evidence for both hemistichs", () => {
  const result = analyzeVerse(
    "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ"
  );
  const wafir = result.reasoning.commonCandidates.find(candidate => candidate.key === "wafir");
  assert.ok(wafir);
  assert.ok(wafir.sadr.parseCount > 0);
  assert.ok(wafir.ajuz.parseCount > 0);
  assert.match(result.reasoning.caution, /لا يثبت وحده/);
});

test("poem report separates unique support from possible support", () => {
  const report = analyzePoem([[
    "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ"
  ]]);
  assert.equal(report.totalVerses, 1);
  assert.equal(report.analyzedVerses, 1);
  assert.ok(report.possibleMeters.some(meter => meter.key === "wafir"));
  assert.equal(report.needsReviewVerses, 0);
  assert.match(report.caution, /لا يثبت الكسر/);
});

test("unvocalized poem verses are reported for review, not classified as broken", () => {
  const report = analyzePoem([["ولقد ذكرتك", "وعدت إلى ذكراك"]]);
  assert.equal(report.meter, null);
  assert.equal(report.needsReviewVerses, 1);
  assert.equal(report.unmatchedVerses, 0);
  assert.match(report.message, /لم تتوفر مطابقة كافية/);
});

test("meter explanations distinguish source-attested variants from unresolved evidence", () => {
  const result = analyzeHemistich(
    "مُتْفَاعِلُنْ مُتْفَاعِلُنْ مُتْفَاعِلُنْ",
    { pauseAtEnd: false }
  );
  const kamil = result.reasoning.candidates.find(candidate => candidate.key === "kamil");
  assert.ok(kamil);
  const changed = kamil.parses.flatMap(parse => parse.feet).find(foot => foot.rule === "الإضمار");
  assert.ok(changed);
  assert.equal(changed.licenseEvidence, "source-attested-pending-specialist-review");
  assert.ok(changed.sourceIds.includes("al-qistas-fi-ilm-al-arud"));
  assert.ok(changed.evidenceIds.includes("qistas-kamil-structures"));
});
