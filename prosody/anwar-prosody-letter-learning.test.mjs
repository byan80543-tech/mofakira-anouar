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
  assert.deepEqual(tokens.map(token => token.bits), ["0", "1", "1", "1", "10", "10"]);
  assert.deepEqual(tokens.map(token => token.state), Array(6).fill("mapped"));
});

test("letter lesson legend uses the requested symbols and phonetic labels", () => {
  assert.deepEqual(LETTER_SCANSION_EXAMPLES.map(example => [example.bits, example.glyph, example.label]), [
    ["0", "بْ", "ساكن"],
    ["1", "بَ", "متحرك"],
    ["1", "بُ", "متحرك"],
    ["1", "بِ", "متحرك"],
    ["10", "بَّ", "ساكن ومتحرك"],
    ["10", "بُّ", "ساكن ومتحرك"],
    ["10", "بِّ", "ساكن ومتحرك"],
    ["10", "بً", "متحرك وساكن"],
    ["10", "بٌ", "متحرك وساكن"],
    ["10", "بٍ", "متحرك وساكن"],
    ["", "ا (ألف تنوين الفتح)", "تكتب ولا تنطق ولا تقابلها علامة في سلسلة الوزن"],
    ["0", "ي", "ساكن"],
    ["0", "ى", "ساكن"],
    ["0", "ا", "ساكن"],
    ["1", "أ", "متحرك"],
    ["010", "بٌّ", "ساكن ومتحرك ثم ساكن"]
  ]);
});

test("combined shadda and tanween is grouped as 010 on its single written letter", () => {
  const tokens = tokensFor("بٌّ");
  assert.equal(tokens.length, 1);
  assert.equal(tokens[0].bits, "010");
  assert.equal(tokens[0].note, "ساكن ومتحرك ثم ساكن");
});

test("letter-level shadda keeps its display convention while tanween follows phonetic order", () => {
  const tokens = tokensFor("بَّ بً بٌ بٍ");
  assert.deepEqual(tokens.map(token => token.bits), ["10", "10", "10", "10"]);
  assert.deepEqual(tokens.map(token => token.note), [
    "ساكن ومتحرك",
    "متحرك وساكن",
    "متحرك وساكن",
    "متحرك وساكن"
  ]);
});

test("the chosen ishba reading maps its final 10 onto the final written letter", () => {
  const analysis = scanHemistich("أَرَاكَ عَصِيَّ الدَّمْعِ شِيمَتُكَ الصَّبْرُ");
  const ishba = analysis.readings.find(reading => reading.mode === "ishba");
  const tokens = buildLetterScansion({ ...analysis, trace: ishba.trace })
    .words.flatMap(word => word.tokens);
  const finalLetter = tokens.at(-1);

  assert.equal(finalLetter.text, "رُ");
  assert.equal(finalLetter.bits, "01");
  assert.match(finalLetter.note, /إشباع حركة الروي.*ترتيب العرض العربي/u);
});

test("silent plural alif remains visible in spelling but adds no symbol", () => {
  const tokens = tokensFor("تَذْهَبُوا");
  const waw = tokens.find(token => token.letter === "و");
  const alif = tokens.find(token => token.letter === "ا");
  assert.equal(waw.bits, "0");
  assert.equal(alif.bits, "");
  assert.equal(alif.state, "silent");
});

test("fathatan carrier alif is omitted while the final tanweened consonant displays its spoken 10", () => {
  for (const spelling of ["صَبْرًا", "صَبْراً"]) {
    const words = buildLetterScansion(scanHemistich(spelling, { pauseAtEnd: false })).words;
    const tokens = words[0].tokens;
    const tanweenedConsonant = tokens.at(-2);
    const carrierAlif = tokens.at(-1);

    assert.equal(tanweenedConsonant.bits, "10", spelling);
    assert.equal(tanweenedConsonant.state, "mapped", spelling);
    assert.equal(carrierAlif.letter, "ا", spelling);
    assert.equal(carrierAlif.bits, "", spelling);
    assert.equal(carrierAlif.state, "silent", spelling);
    assert.match(carrierAlif.note, /ألف تنوين الفتح مكتوبة ولا تنطق/u);
  }
});

test("tanween alif behaves consistently in the middle of a multiword hemistich without adding symbols", () => {
  const words = buildLetterScansion(
    scanHemistich("صَبْرًا غَدًا عَهْدًا", { pauseAtEnd: false })
  ).words;

  assert.equal(words.length, 3);
  for (const word of words) {
    assert.equal(word.tokens.at(-2).bits, "10", word.text);
    assert.equal(word.tokens.at(-1).bits, "", word.text);
    assert.equal(word.tokens.at(-1).state, "silent", word.text);
  }
});

test("prefixed solar article omits its wasl alif and solar lam cleanly", () => {
  const tokens = tokensFor("وَالشَّمْسُ");
  const alif = tokens.find(token => token.letter === "ا");
  const lam = tokens.find(token => token.letter === "ل");
  const sheen = tokens.find(token => token.letter === "ش");
  assert.equal(alif.state, "silent");
  assert.equal(alif.bits, "");
  assert.equal(lam.state, "silent");
  assert.equal(lam.bits, "");
  assert.equal(sheen.bits, "10");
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


test("the supplied Tawil verse shows the final letter's isha pair in Arabic display order on both halves", () => {
  const line = "قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ";
  for (const side of ["الصدر", "العجز"]) {
    const analysis = scanHemistich(line);
    const ishba = analysis.readings.find(reading => reading.mode === "ishba");
    assert.ok(ishba, side + ": expected an isha reading");
    const tokens = buildLetterScansion({ ...analysis, trace: ishba.trace })
      .words.flatMap(word => word.tokens);
    const finalLetter = tokens.at(-1);
    assert.equal(finalLetter.text, "لِ", side);
    assert.equal(finalLetter.bits, "01", side);
  }
});


test("the live letter stream matches the scanner's phonetic sequence for جئت رعدا", () => {
  for (const spelling of ["جِئْتُ رَعْدًا", "جِئْتُ رَعْداً"]) {
    const analysis = scanHemistich(spelling, { pauseAtEnd: false });
    assert.equal(analysis.ready, true, JSON.stringify(analysis.issues));
    assert.equal(analysis.pattern, "1011010", spelling);
    const tokens = buildLetterScansion(analysis).words.flatMap(word => word.tokens);
    const displayedBits = tokens.map(token => token.bits).filter(Boolean).join("");
    assert.equal(displayedBits, analysis.pattern, spelling);
    assert.equal(displayedBits, "1011010", spelling);
    assert.deepEqual(tokens.at(-1), {
      text: "ا",
      letter: "ا",
      bits: "",
      state: "silent",
      note: "ألف تنوين الفتح مكتوبة ولا تنطق؛ لا رمز مستقل لها في سلسلة الوزن"
    });
  }
});

test("pronounced non-tanween long vowels remain sakin in the live letter stream", () => {
  const analysis = scanHemistich("قَالَ", { pauseAtEnd: false });
  const tokens = buildLetterScansion(analysis).words.flatMap(word => word.tokens);
  const alif = tokens.find(token => token.letter === "ا");
  assert.equal(analysis.pattern, "101");
  assert.equal(alif.bits, "0");
  assert.equal(alif.state, "mapped");
  assert.match(alif.note, /حرف مد/u);
});


test("all three tanween marks keep the same moving-then-sakin phonetic order", () => {
  for (const [spelling, expected] of [["بً", "10"], ["بٌ", "10"], ["بٍ", "10"]]) {
    const analysis = scanHemistich(spelling, { pauseAtEnd: false });
    const token = buildLetterScansion(analysis).words[0].tokens[0];
    assert.equal(analysis.pattern, expected, spelling);
    assert.equal(token.bits, expected, spelling);
    assert.equal(token.state, "mapped", spelling);
    assert.match(token.note, /متحرك وساكن/u);
  }
});

test("every null-bit orthographic carrier is omitted from the symbol stream", () => {
  const plural = tokensFor("تَذْهَبُوا").find(token => token.letter === "ا");
  assert.equal(plural.bits, "");
  assert.equal(plural.state, "silent");

  const waslWords = buildLetterScansion(
    scanHemistich("وَالشَّمْسُ", { pauseAtEnd: false })
  ).words;
  const waslTokens = waslWords.flatMap(word => word.tokens);
  assert.ok(waslTokens.filter(token => token.state === "silent").every(token => token.bits === ""));

  const madd = buildLetterScansion(
    scanHemistich("فِي الدَّفْتَرِ", { pauseAtEnd: false })
  ).words[0].tokens.find(token => token.letter === "ي");
  assert.equal(madd?.state, "silent");
  assert.equal(madd?.bits, "");
});

test("the shortened connected reading of أنا omits its elided alif without a dash", () => {
  const analysis = scanHemistich("أَنَا كَذَا", { pauseAtEnd: false });
  const reading = analysis.readings.find(item =>
    item.phoneticChanges?.some(change => change.type === "shortened-ana-alif")
  );
  assert.ok(reading);
  const tokens = buildLetterScansion({ ...analysis, trace: reading.trace }).words[0].tokens;
  const alif = tokens.at(-1);
  assert.equal(alif.letter, "ا");
  assert.equal(alif.state, "silent");
  assert.equal(alif.bits, "");
});
