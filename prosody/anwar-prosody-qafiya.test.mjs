import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeQafiyaEnding,
  analyzePoemQafiya,
  PROSODY_QAFIYA_SOURCES
} from "./anwar-prosody-qafiya.js";

test("clear final consonants are identified as rawi while their motion remains separate", () => {
  const result = analyzeQafiyaEnding("فَارِسْ");
  assert.equal(result.rawi.status, "identified");
  assert.equal(result.rawi.letter, "س");
  assert.equal(result.rawiMovement.value, "sukun");
  assert.equal(result.rhymeType, "مقيدة");
});

test("taasis and dakhil are found only when one moving letter separates them from the rawi", () => {
  const result = analyzeQafiyaEnding("صَادِقْ");
  assert.equal(result.rawi.letter, "ق");
  assert.equal(result.taasis.status, "present");
  assert.equal(result.dakhil.status, "present");
  assert.equal(result.dakhil.letter, "د");
  assert.equal(result.dakhil.movement, "kasra");
  assert.equal(result.radif.status, "absent");
});

test("a yā' preceded by fatḥa is identified as a soft-letter radif", () => {
  const result = analyzeQafiyaEnding("عَيْنْ");
  assert.equal(result.rawi.letter, "ن");
  assert.equal(result.radif.status, "present");
  assert.equal(result.radif.letter, "ي");
  assert.equal(result.radif.subtype, "لين");
});

test("a final hā', tā' marbūṭa, or long letter is not guessed as rawi", () => {
  for (const word of ["عليه", "حياة", "عصا", "يدعو", "يمضي"]) {
    const result = analyzeQafiyaEnding(word);
    assert.equal(result.rawi.status, "ambiguous", word);
    assert.equal(result.confidence, "low", word);
  }
});

test("unvocalized rawi is identified as a letter but its movement stays unknown", () => {
  const result = analyzeQafiyaEnding("فارس");
  assert.equal(result.rawi.status, "identified");
  assert.equal(result.rawi.letter, "س");
  assert.equal(result.rawiMovement.status, "unknown");
  assert.equal(result.rhymeType, "غير محسومة");
});

test("one ending gives an individual reading but never claims poem-level rhyme consistency", () => {
  const report = analyzePoemQafiya([{ ajuz: "فَارِسْ" }]);
  assert.equal(report.status, "insufficient-evidence");
  assert.equal(report.rawi.letter, "س");
  assert.ok(report.sanad.every(item => item.status === "insufficient-evidence"));
  assert.match(report.message, /إدخال بقية الأبيات/u);
});

test("sanad al-ridf is observed only when radif presence changes under a stable rawi", () => {
  const report = analyzePoemQafiya([
    { ajuz: "عَيْنْ" },
    { ajuz: "زَبَنْ" }
  ]);
  assert.equal(report.rawiStable, true);
  assert.equal(report.rawi.letter, "ن");
  assert.equal(report.sanad.find(item => item.key === "radif").status, "observed");
});

test("sanad al-taasis is observed when taasis appears in some endings but not others", () => {
  const report = analyzePoemQafiya([
    { ajuz: "صَادِقْ" },
    { ajuz: "فَرَقْ" }
  ]);
  assert.equal(report.rawiStable, true);
  assert.equal(report.rawi.letter, "ق");
  assert.equal(report.sanad.find(item => item.key === "taasis").status, "observed");
});

test("sanad al-ishba requires proven taasis and a readable dakhil movement", () => {
  const report = analyzePoemQafiya([
    { ajuz: "صَادَقْ" },
    { ajuz: "صَادِقْ" }
  ]);
  const finding = report.sanad.find(item => item.key === "ishba");
  assert.equal(finding.status, "observed");
  assert.deepEqual(finding.values, ["fatha", "kasra"]);
});

test("sanad al-hadhw uses the Ahda Sabil movement-before-radif scope when radif is present", () => {
  const report = analyzePoemQafiya([
    { ajuz: "عَيْنْ" },
    { ajuz: "غِينْ" }
  ]);
  const finding = report.sanad.find(item => item.key === "hadhw");
  assert.equal(finding.status, "observed");
  assert.equal(finding.sourceVariant, "ahda-sabil-before-radif");
});

test("sanad al-hadhw preserves the Mizan al-Dhahab source scope when endings have no radif", () => {
  const report = analyzePoemQafiya([
    { ajuz: "سَنَدُ" },
    { ajuz: "كِدُ" }
  ]);
  const finding = report.sanad.find(item => item.key === "hadhw");
  assert.equal(finding.status, "observed");
  assert.equal(finding.sourceVariant, "mizan-al-dhahab-before-mutlaq-rawi");
});

test("sanad al-tawjih is compared only when every rawi is explicitly restricted", () => {
  const report = analyzePoemQafiya([
    { ajuz: "حَلَمْ" },
    { ajuz: "حُلُمْ" }
  ]);
  const finding = report.sanad.find(item => item.key === "tawjih");
  assert.equal(finding.status, "observed");
});

test("rawi movement differences are kept separate from sanad", () => {
  const report = analyzePoemQafiya([
    { ajuz: "صَادِقُ" },
    { ajuz: "صَادِقِ" }
  ]);
  assert.equal(report.rawiStable, true);
  assert.equal(report.rawiMovementFinding.status, "observed");
  assert.match(report.rawiMovementFinding.reason, /إقواء محتمل/u);
});

test("different rawi letters stop sanad diagnosis rather than inventing a rhyme rule", () => {
  const report = analyzePoemQafiya([
    { ajuz: "فَارِسْ" },
    { ajuz: "صَادِقْ" }
  ]);
  assert.equal(report.rawiStable, false);
  assert.ok(report.sanad.every(item => item.status === "not-assessed"));
  assert.match(report.message, /لم يثبت الروي نفسه/u);
});

test("the qafiya module cites only the approved reviewed source set", () => {
  const ids = PROSODY_QAFIYA_SOURCES.map(source => source.id);
  assert.deepEqual(ids, [
    "mizan-al-dhahab",
    "ahda-sabil",
    "ilm-al-arud-wa-alqafiya"
  ]);
});


test("rawi-letter confidence is not reduced merely because its movement is unvocalized", () => {
  const report = analyzePoemQafiya([
    { ajuz: "فارس" },
    { ajuz: "غارس" }
  ]);
  assert.equal(report.rawiStable, true);
  assert.equal(report.rawi.letter, "س");
  assert.equal(report.rawi.confidence, "high");
  assert.equal(report.rawi.movementConfidence, "needs-explicit-vocalization");
});

test("a final waw or ya is not treated as khuruj without a preceding possible wasl-hā", () => {
  const result = analyzeQafiyaEnding("يمضي");
  assert.equal(result.rawi.status, "ambiguous");
  assert.equal(result.khurooj.status, "unknown");
});


test("qafiya type follows the explicitly marked rawi movement and does not infer sukun from verse-end pause", () => {
  const restricted = analyzeQafiyaEnding("فَارِسْ");
  const mutlaq = analyzeQafiyaEnding("صَادِقُ");
  const unmarked = analyzeQafiyaEnding("فارس");
  assert.equal(restricted.rhymeType, "مقيدة");
  assert.equal(mutlaq.rhymeType, "مطلقة");
  assert.match(restricted.pauseAndConnection.pauseNote, /لا يُحوّل الوقف العارض/u);
  assert.equal(unmarked.rhymeType, "غير محسومة");
  assert.equal(unmarked.pauseAndConnection.status, "needs-review");
});


test("final alif after a possible wasl-haa is shown as possible khurooj, not as the wasl itself", () => {
  const result = analyzeQafiyaEnding("مَنَارُهَا");
  assert.equal(result.rawi.status, "ambiguous");
  assert.equal(result.wasl.status, "possible");
  assert.equal(result.wasl.letter, "ه");
  assert.equal(result.khurooj.status, "possible");
  assert.equal(result.khurooj.letter, "ا");
  assert.equal(result.waslMovement.status, "known");
  assert.equal(result.waslMovement.value, "fatha");
  assert.ok(result.rawi.candidates.some(item => item.letter === "ر"));
  assert.ok(!result.rawi.candidates.some(item => item.letter === "ه"));
});

test("unvocalized hāʾ before final alif remains a candidate and its movement is not guessed", () => {
  const result = analyzeQafiyaEnding("منارها");
  assert.equal(result.wasl.letter, "ه");
  assert.equal(result.khurooj.letter, "ا");
  assert.equal(result.waslMovement.status, "unknown");
  assert.equal(result.waslMovement.value, null);
  assert.ok(result.rawi.candidates.some(item => item.letter === "ر"));
});

test("a final hāʾ can be a possible written wasl whose explicit movement is reported separately", () => {
  const result = analyzeQafiyaEnding("مَنَارُهُ");
  assert.equal(result.rawi.status, "ambiguous");
  assert.equal(result.wasl.letter, "ه");
  assert.equal(result.waslMovement.status, "known");
  assert.equal(result.waslMovement.value, "damma");
  assert.equal(result.khurooj.status, "unknown");
});


test("a fully vocalized matla ending in ya-nun-alif identifies nun as rawi, ya as radif and alif as wasl", () => {
  const report = analyzePoemQafiya([{
    sadr: "أَضْحَتْ تَنَائِبَ دِيلَنْ مِنْ تَدَانِينَا",
    ajuz: "وَنَا بَعَنْطِيبِ لُقْيَانَا تَجَافِينَا"
  }]);

  assert.equal(report.openingTasri.status, "matching");
  assert.equal(report.openingTasri.rawi.letter, "ن");
  assert.equal(report.openingTasri.radif.letter, "ي");
  assert.equal(report.openingTasri.radif.subtype, "مد");
  assert.equal(report.openingTasri.wasl.letter, "ا");
  assert.equal(report.endings[0].rawi.letter, "ن");
  assert.equal(report.endings[0].radif.letter, "ي");
  assert.equal(report.endings[0].wasl.letter, "ا");
  assert.equal(report.rawi.scope, "matla-only");
  assert.match(report.message, /تصريع المطلع صحيح/u);
  assert.match(report.message, /الردف/u);
});

test("paired alif endings are not declared concordant when the explicit rawi movement differs", () => {
  const report = analyzePoemQafiya([{
    sadr: "تَدَانِينَا",
    ajuz: "تَجَافِينْا"
  }]);
  assert.notEqual(report.openingTasri?.status, "matching");
  assert.notEqual(report.rawi?.scope, "matla-only");
});

