import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const corpus = JSON.parse(await readFile(new URL("./fixtures/mizan-al-dhahab-reference-corpus.json", import.meta.url), "utf8"));
import { FOOT_CATALOG, identifyMeters } from "./anwar-prosody-scanner.js";

function expectedFootPattern(name) {
  const entries = Object.entries(FOOT_CATALOG);
  const exact = entries.find(([, foot]) => foot.name === name);
  if (exact) return exact[1].pattern;

  // The book writes مفاعلن for the قبض form of مفاعيلن.
  if (name === "مفاعلن") {
    const base = FOOT_CATALOG.mafailun.pattern;
    return base.slice(0, 4) + base.slice(5);
  }
  throw new Error("Unmapped source foot: " + name);
}

function sourcePattern(feet) {
  return feet.map(expectedFootPattern).join("");
}

function parseAsMeter(pattern, meter, role) {
  return identifyMeters({
    ready: true,
    pattern,
    readings: [{ mode: "book-transcription", pattern }]
  }, { meter, role });
}

test("the reference corpus identifies its source, scope and textbook examples", () => {
  assert.equal(corpus.author, "أحمد الهاشمي");
  assert.ok(corpus.sourceSections.some(section => section.id === "introductions"));
  assert.ok(corpus.sourceSections.some(section => section.id === "meters"));
  assert.ok(corpus.witnesses.length >= 3);
  for (const witness of corpus.witnesses) {
    assert.ok(witness.sourceLocation, witness.id);
    assert.ok(witness.sourceUrl, witness.id);
    assert.ok(witness.sadr && witness.ajuz, witness.id);
  }
});

test("the matcher accepts the textbook's long-meter arud and darb transcriptions", () => {
  for (const witness of corpus.witnesses.filter(item => item.meter === "tawil")) {
    const sadr = parseAsMeter(sourcePattern(witness.expectedSadrFeet), "tawil", "arud");
    const ajuz = parseAsMeter(sourcePattern(witness.expectedAjuzFeet), "tawil", "darb");
    assert.ok(sadr.candidates.some(candidate => candidate.key === "tawil"), witness.id + " sadr");
    assert.ok(ajuz.candidates.some(candidate => candidate.key === "tawil"), witness.id + " ajuz");
  }
});

test("the matcher accepts the textbook's sound madid arud and darb transcription", () => {
  const witness = corpus.witnesses.find(item => item.id === "mizan-madid-example-01");
  assert.ok(witness, "madid reference witness exists");
  const sadr = parseAsMeter(sourcePattern(witness.expectedSadrFeet), "madid", "arud");
  const ajuz = parseAsMeter(sourcePattern(witness.expectedAjuzFeet), "madid", "darb");
  assert.ok(sadr.candidates.some(candidate => candidate.key === "madid"));
  assert.ok(ajuz.candidates.some(candidate => candidate.key === "madid"));
});
