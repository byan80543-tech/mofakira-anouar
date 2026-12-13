import test from "node:test";
import assert from "node:assert/strict";
import { preprocessProsodyExceptions } from "./anwar-prosody-normalization.js";

test("expands madda alif into hamza with fatha followed by long alif", () => {
  const result = preprocessProsodyExceptions("آ");
  assert.equal(result.text, "أَا");
  assert.equal(result.words[0], "أَا");
  assert.deepEqual(result.changes.map(change => change.id), ["madda-alif-phonetic-spelling"]);
});

test("expands madda alif inside a word without changing surrounding letters", () => {
  const result = preprocessProsodyExceptions("آثار");
  assert.equal(result.text, "أَاثار");
  assert.equal(result.changes[0].source, "آثار");
  assert.equal(result.changes[0].normalized, "أَاثار");
});

test("does not rewrite ordinary hamza or ordinary alif", () => {
  const result = preprocessProsodyExceptions("أمل أمل");
  assert.equal(result.text, "أمل أمل");
  assert.equal(result.changes.length, 0);
});
