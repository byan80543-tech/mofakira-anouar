import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeArabicText,
  inspectVocalization,
  splitArabicGraphemes,
  analyzeProsodyInput
} from "./anwar-prosody-engine.js";

test("normalizes common Arabic letter variants without deleting tashkeel", () => {
  assert.equal(normalizeArabicText("آمَنَ، أُولَى"), "امَنَ اولي");
});

test("does not treat unvocalized input as ready for a metre verdict", () => {
  const result = inspectVocalization("ولقد ذكرتك");
  assert.equal(result.status, "needs-vocalization");
});

test("partial tashkeel is explicitly not claimed to be complete", () => {
  const result = inspectVocalization("وَلقد ذكرتك");
  assert.equal(result.status, "partially-or-fully-vocalized");
  assert.match(result.warning, /لا يثبت اكتمال/);
});

test("keeps shadda and vowel marks attached to their base letter", () => {
  assert.deepEqual(splitArabicGraphemes("الرِّماحُ"), ["ا", "ل", "رِّ", "م", "ا", "حُ"]);
});

test("meter verdict remains disabled until phonology rules are implemented", () => {
  const result = analyzeProsodyInput("مُتَفَاعِلُنْ");
  assert.equal(result.readyForMeterScan, false);
  assert.match(result.reason, /مرحلة تأسيسية/);
});
