import test from "node:test";
import assert from "node:assert/strict";
import {
  TASHKEEL_CONFIG,
  prepareTashkeelInput,
  encodeTashkeelInput,
  decodeTashkeelLabels,
  buildTashkeelCandidates,
  verifyTashkeelAssetIntegrity
} from "./anwar-tashkeel.js";
import { scanHemistich } from "./anwar-prosody-scanner.js";
import { webcrypto } from "node:crypto";

globalThis.crypto ??= webcrypto;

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

test("the model, runtime JavaScript, WASM and config are pinned by SHA-256", () => {
  assert.equal(TASHKEEL_CONFIG.modelRevision, "v0.3.0");
  assert.equal(TASHKEEL_CONFIG.runtimeVersion, "1.31.1");
  assert.equal(TASHKEEL_CONFIG.runtimeScriptSha256, "b8a78c408c40da65fdc8ba0846f7b2948e92a4c6d6b23cc8e4165e428ad95443");
  assert.equal(TASHKEEL_CONFIG.runtimeWasmSha256, "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d");
  assert.equal(TASHKEEL_CONFIG.configSha256, "3d2621240e612d86cc483edeb84340f681b626b52eb992435e61b43e2b26731d");
  for (const key of [
    "modelSha256",
    "runtimeScriptSha256",
    "runtimeWasmSha256",
    "configSha256"
  ]) {
    assert.match(TASHKEEL_CONFIG[key], /^[a-f0-9]{64}$/u, key + " must be a reviewed SHA-256 digest");
  }
  assert.equal(TASHKEEL_CONFIG.maxCharacters, 1024);
});

test("the integrity verifier hashes exact UTF-8 and typed-array byte ranges", async () => {
  const expected = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  assert.equal(await verifyTashkeelAssetIntegrity("abc", expected), true);
  const padded = new Uint8Array([0, 97, 98, 99, 0]);
  assert.equal(await verifyTashkeelAssetIntegrity(padded.subarray(1, 4), expected), true);
  assert.equal(await verifyTashkeelAssetIntegrity("abd", expected), false);
  assert.equal(await verifyTashkeelAssetIntegrity("abc", "not-a-sha256"), false);
});

test("runtime assets are checked before IndexedDB commit and cached bytes are revalidated", async () => {
  const source = await import("node:fs/promises").then(fs =>
    fs.readFile(new URL("./anwar-tashkeel.js", import.meta.url), "utf8")
  );
  const start = source.indexOf("async function fetchVerifiedAndCache(");
  const end = source.indexOf("async function getVerifiedModel(", start);
  assert.ok(start >= 0 && end > start, "the verified asset loader is present");
  const loader = source.slice(start, end);
  assert.ok(
    loader.indexOf("verifyTashkeelAssetIntegrity(cached") <
      loader.indexOf("return cached"),
    "cached runtime assets must pass their pinned digest before reuse"
  );
  assert.ok(
    loader.indexOf("verifyTashkeelAssetIntegrity(content") <
      loader.indexOf("await putAsset(key, content)"),
    "downloaded runtime assets must pass their pinned digest before storage"
  );
  assert.match(source, /runtimeScriptSha256/u);
  assert.match(source, /runtimeWasmSha256/u);
  assert.match(source, /configSha256/u);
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

test("ordinary consonants cannot keep blank tags when the model proposes them", () => {
  const prepared = prepareTashkeelInput("ب");
  const logits = new Float32Array(16).fill(-8);
  logits[0] = 12;
  logits[1] = 11;
  logits[6] = 10;
  logits[2] = 9;
  logits[3] = 8;
  logits[4] = 7;
  const candidates = buildTashkeelCandidates(prepared, logits, { limit: 3, beamWidth: 8 });
  assert.deepEqual(candidates.map(item => item.text), ["بَ", "بُ", "بِ"]);
});

test("the decoder leaves yā' unmarked only when a preceding kasra licenses it as madd", () => {
  const prepared = prepareTashkeelInput("فيعني");
  const expectedLabels = [2, 2, 5, 4, 0];
  const logits = new Float32Array(prepared.characters.length * 16).fill(-12);
  expectedLabels.forEach((label, index) => {
    logits[index * 16 + label] = 12;
  });

  const candidate = buildTashkeelCandidates(prepared, logits, { limit: 1, beamWidth: 24 })[0];
  assert.equal(candidate.text, "فَيَعْنِي");
  const scan = scanHemistich(candidate.text, { pauseAtEnd: false });
  assert.equal(scan.ready, true, JSON.stringify(scan.issues));
  assert.equal(scan.pattern, "11010");
});

test("explicit poet-supplied fatha also licenses an unmarked long alif", () => {
  const prepared = prepareTashkeelInput("بَا ت");
  const logits = new Float32Array(prepared.characters.length * 16).fill(-12);
  logits[16] = 12;
  logits[3 * 16 + 2] = 12;
  const candidate = buildTashkeelCandidates(prepared, logits, { limit: 1 })[0];
  assert.equal(candidate.text, "بَا تَ");
});

test("the decoder preserves an unmarked long alif after a fatha", () => {
  const prepared = prepareTashkeelInput("با");
  const logits = new Float32Array(prepared.characters.length * 16).fill(-12);
  logits[2] = 12;
  logits[16] = 12;
  const candidate = buildTashkeelCandidates(prepared, logits, { limit: 1 })[0];
  assert.equal(candidate.text, "بَا");
  const scan = scanHemistich(candidate.text, { pauseAtEnd: false });
  assert.equal(scan.ready, true, JSON.stringify(scan.issues));
  assert.equal(scan.pattern, "10");
});

test("n-best diacritization rejects malformed logits and caps the candidate count", () => {
  const prepared = prepareTashkeelInput("كتب");
  assert.throws(() => buildTashkeelCandidates(prepared, new Float32Array(15)), /لا تطابق/u);
  const logits = new Float32Array(prepared.characters.length * 16);
  const candidates = buildTashkeelCandidates(prepared, logits, { limit: 100, beamWidth: 1000 });
  assert.ok(candidates.length <= 8);
});
