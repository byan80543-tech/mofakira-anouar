import test from "node:test";
import assert from "node:assert/strict";
import {
  TASHKEEL_CONFIG,
  prepareTashkeelInput,
  encodeTashkeelInput,
  decodeTashkeelLabels,
  buildTashkeelCandidates
} from "./anwar-tashkeel.js";

test("normalizes variants and removes invisible characters and tatweel", () => {
  const result = prepareTashkeelInput("ٱلْكِتَابُـ ﻻ\u200B");
  assert.equal(result.text, "الكتاب ﻻ");
});

test("keeps existing vowel marks attached to the same letters", () => {
  const result = prepareTashkeelInput("مُحَمَّدٌ");
  const labels = Array(result.characters.length).fill(2);
  const decoded = decodeTashkeelLabels(result.text, labels, result.existingMarks);
  assert.equal(decoded, "مُحَمَّدٌ");
});

test("fills unmarked letters while passing punctuation and spaces through", () => {
  const result = prepareTashkeelInput("كتب، ثم قرأ");
  const labels = result.characters.map(char => char === " " || char === "،" ? 0 : 2);
  assert.equal(decodeTashkeelLabels(result.text, labels, result.existingMarks), "كَتَبَ، ثَمَ قَرَأَ");
});

test("input identifiers remain aligned to Unicode code points", () => {
  const ids = encodeTashkeelInput("م ح", { "م": 3, " ": 0, "ح": 4 });
  assert.deepEqual(ids, [3, 0, 4]);
});

test("the model and browser runtime are pinned and integrity-checked", () => {
  assert.equal(TASHKEEL_CONFIG.modelRevision, "v0.3.0");
  assert.equal(TASHKEEL_CONFIG.runtimeVersion, "1.31.1");
  assert.equal(TASHKEEL_CONFIG.modelSha256.length, 64);
  assert.equal(TASHKEEL_CONFIG.maxCharacters, 1024);
});


test("n-best diacritization returns ranked alternatives instead of discarding model uncertainty", () => {
  const prepared = prepareTashkeelInput("ب");
  const logits = new Float32Array(16).fill(-8);
  logits[2] = 5;
  logits[3] = 4;
  logits[4] = 1;
  const candidates = buildTashkeelCandidates(prepared, logits, { limit: 3, beamWidth: 8 });
  assert.deepEqual(candidates.map(item => item.text), ["بَ", "بُ", "بِ"]);
  assert.ok(candidates[0].score > candidates[1].score);
  assert.ok(candidates[1].score > candidates[2].score);
});

test("n-best diacritization never changes a poet-entered mark", () => {
  const prepared = prepareTashkeelInput("بَت");
  const logits = new Float32Array(prepared.characters.length * 16).fill(-5);
  for (let i = 0; i < prepared.characters.length; i += 1) {
    logits[i * 16 + 3] = 5;
    logits[i * 16 + 2] = 4;
  }
  const candidates = buildTashkeelCandidates(prepared, logits, { limit: 4 });
  assert.ok(candidates.length > 0);
  assert.ok(candidates.every(item => item.text.startsWith("بَ")));
});

test("n-best diacritization rejects malformed logits and caps the candidate count", () => {
  const prepared = prepareTashkeelInput("كتب");
  assert.throws(() => buildTashkeelCandidates(prepared, new Float32Array(15)), /لا تطابق/u);
  const logits = new Float32Array(prepared.characters.length * 16);
  const candidates = buildTashkeelCandidates(prepared, logits, { limit: 100, beamWidth: 1000 });
  assert.ok(candidates.length <= 8);
});
