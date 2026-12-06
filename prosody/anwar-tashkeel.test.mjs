import test from "node:test";
import assert from "node:assert/strict";
import {
  TASHKEEL_CONFIG,
  prepareTashkeelInput,
  encodeTashkeelInput,
  decodeTashkeelLabels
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
  assert.equal(decodeTashkeelLabels(result.text, labels, result.existingMarks), "كَتَبَ، ثَمَّ قَرَأَ");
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
