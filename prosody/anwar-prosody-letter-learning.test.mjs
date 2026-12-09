import test from "node:test";
import assert from "node:assert/strict";
import { scanHemistich } from "./anwar-prosody-scanner.js";
import {
  buildLetterScansion,
  LETTER_SCANSION_EXAMPLES
} from "./anwar-prosody-letter-learning.js";

function tokensFor(text) {
  const analysis = scanHemistich(text, { pauseAtEnd: false });
  return buildLetterScansion(analysis).words.flatMap(word => word.tokens);
}

test("letter scansion maps sukun, all short vowels, shadda and tanween from scanner trace", () => {
  const tokens = tokensFor("بْ بَ بُ بِ بَّ بٌ");
  assert.deepEqual(tokens.map(token => token.bits), ["0", "1", "1", "1", "01", "10"]);
  assert.deepEqual(tokens.map(token => token.state), Array(6).fill("mapped"));
});

test("letter lesson legend contains all short-vowel, shadda and tanween forms", () => {
  assert.deepEqual(LETTER_SCANSION_EXAMPLES.map(example => [example.bits, example.glyph]), [
    ["0", "بْ"],
    ["1", "بَ"],
    ["1", "بُ"],
    ["1", "بِ"],
    ["01", "بَّ"],
    ["01", "بُّ"],
    ["01", "بِّ"],
    ["10", "بً"],
    ["10", "بٌ"],
    ["10", "بٍ"]
  ]);
});

test("the chosen ishba reading maps its final 10 onto the final written letter", () => {
  const analysis = scanHemistich("أَرَاكَ عَصِيَّ الدَّمْعِ شِيمَتُكَ الصَّبْرُ");
  const ishba = analysis.readings.find(reading => reading.mode === "ishba");
  const tokens = buildLetterScansion({ ...analysis, trace: ishba.trace })
    .words.flatMap(word => word.tokens);
  const finalLetter = tokens.at(-1);

  assert.equal(finalLetter.text, "رُ");
  assert.equal(finalLetter.bits, "10");
  assert.match(finalLetter.note, /إشباع حركة الروي/u);
});

test("silent plural alif is shown as written but not pronounced", () => {
  const tokens = tokensFor("تَذْهَبُوا");
  const waw = tokens.find(token => token.letter === "و");
  const alif = tokens.find(token => token.letter === "ا");
  assert.equal(waw.bits, "0");
  assert.equal(alif.bits, "—");
  assert.equal(alif.state, "silent");
});

test("prefixed solar article omits its wasl alif and solar lam cleanly", () => {
  const tokens = tokensFor("وَالشَّمْسُ");
  const alif = tokens.find(token => token.letter === "ا");
  const lam = tokens.find(token => token.letter === "ل");
  const sheen = tokens.find(token => token.letter === "ش");
  assert.equal(alif.state, "silent");
  assert.equal(lam.state, "silent");
  assert.equal(sheen.bits, "01");
});

test("the long alif-maqsura carrier receives a sakin symbol", () => {
  const tokens = tokensFor("فَتَى");
  const maqsurah = tokens.find(token => token.letter === "ى");
  assert.equal(maqsurah.bits, "0");
  assert.equal(maqsurah.state, "mapped");
  assert.match(maqsurah.note, /مد/u);
});

test("a written final short vowel is identified as pausal sukun", () => {
  const analysis = scanHemistich("قَدْ بَ", { pauseAtEnd: true });
  const finalLetter = buildLetterScansion(analysis).words.at(-1).tokens.at(-1);
  assert.equal(finalLetter.bits, "0");
  assert.match(finalLetter.note, /الوقف/u);
});

test("unvocalized consonants are not assigned guessed binary values", () => {
  const tokens = tokensFor("ب");
  assert.equal(tokens[0].bits, "؟");
  assert.equal(tokens[0].state, "unresolved");
});
