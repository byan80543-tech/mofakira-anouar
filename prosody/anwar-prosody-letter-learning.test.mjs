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
  assert.deepEqual(tokens.map(token => token.bits), ["0", "1", "1", "1", "0", "1", "1", "0"]);
  assert.deepEqual(tokens.map(token => token.text), ["بْ", "بَ", "بُ", "بِ", "بْ", "بَ", "بُ", "نْ"]);
  assert.deepEqual(tokens.map(token => token.state), Array(8).fill("mapped"));
});

test("letter lesson legend uses the requested symbols and phonetic labels", () => {
  assert.deepEqual(LETTER_SCANSION_EXAMPLES.map(example => [example.bits, example.glyph, example.label]), [
    ["0", "بْ", "ساكن"],
    ["1", "بَ", "متحرك"],
    ["1", "بُ", "متحرك"],
    ["1", "بِ", "متحرك"],
    ["0", "بْ", "أول الشدة: ساكن"],
    ["1", "بَ", "ثاني الشدة: متحرك"],
    ["1", "بَ (تنوين فتح)", "حركة التنوين"],
    ["1", "بُ (تنوين ضم)", "حركة التنوين"],
    ["1", "بِ (تنوين كسر)", "حركة التنوين"],
    ["0", "نْ", "نون التنوين ساكنة"],
    ["0", "ي", "ساكن"],
    ["0", "ى", "ساكن"],
    ["0", "ا", "ساكن"],
    ["1", "أ", "متحرك"],
    ["010", "بْ بُ نْ", "ساكن ثم متحرك ثم نون ساكنة"]
  ]);
});

test("ordinary non-tanween shadda is displayed as two separate letter cells", () => {
  const tokens = tokensFor("مُعَلِّمُ").filter(token => token.letter === "ل");
  assert.deepEqual(tokens.map(token => [token.text, token.bits]), [
    ["لْ", "0"],
    ["لِ", "1"]
  ]);
});

test("combined shadda and tanween gives the letter its first two units and a separate sakin nun", () => {
  const tokens = tokensFor("بٌّ");
  assert.deepEqual(tokens.map(token => token.text), ["بْ", "بُ", "نْ"]);
  assert.deepEqual(tokens.map(token => token.bits), ["0", "1", "0"]);
  assert.deepEqual(tokens.map(token => token.state), ["mapped", "mapped", "mapped"]);
});

test("all three tanween marks render a moving vowel then a separate sakin nun", () => {
  const tokens = tokensFor("بً بٌ بٍ");
  assert.deepEqual(tokens.map(token => token.text), ["بَ", "نْ", "بُ", "نْ", "بِ", "نْ"]);
  assert.deepEqual(tokens.map(token => token.bits), ["1", "0", "1", "0", "1", "0"]);
  assert.deepEqual(tokens.map(token => token.state), Array(6).fill("mapped"));
});

test("the chosen ishba reading keeps the written rawi moving and shows its release letter separately", () => {
  const analysis = scanHemistich("أَرَاكَ عَصِيَّ الدَّمْعِ شِيمَتُكَ الصَّبْرُ");
  const ishba = analysis.readings.find(reading => reading.mode === "ishba");
  const tokens = buildLetterScansion({ ...analysis, trace: ishba.trace })
    .words.flatMap(word => word.tokens);
  const rawi = tokens.at(-2);
  const release = tokens.at(-1);

  assert.equal(rawi.text, "رُ");
  assert.equal(rawi.bits, "1");
  assert.equal(release.text, "و");
  assert.equal(release.bits, "0");
  assert.match(release.note, /حرف الإطلاق المسموع المقدّر بعد الروي/u);
});

test("qafiya letter cells show the matching inferred release letter for fatha, damma, and kasra", () => {
  const cases = [
    ["دِهْقَانِ", "نِ", "ي"],
    ["قَلَمُ", "مُ", "و"],
    ["قَلَمَ", "مَ", "ا"]
  ];

  for (const [source, rawiText, releaseLetter] of cases) {
    const analysis = scanHemistich(source);
    const ishba = analysis.readings.find(reading => reading.mode === "ishba");
    const tokens = buildLetterScansion({ ...analysis, trace: ishba.trace })
      .words.flatMap(word => word.tokens);
    const rawi = tokens.at(-2);
    const release = tokens.at(-1);

    assert.equal(rawi.text, rawiText, source);
    assert.equal(rawi.bits, "1", source);
    assert.equal(rawi.state, "mapped", source);
    assert.equal(release.text, releaseLetter, source);
    assert.equal(release.bits, "0", source);
    assert.equal(release.state, "mapped", source);
    assert.match(release.note, /غير مكتوب في الرسم/u, source);
  }
});

test("silent plural alif remains visible in spelling but adds no symbol", () => {
  const tokens = tokensFor("تَذْهَبُوا");
  const waw = tokens.find(token => token.letter === "و");
  const alif = tokens.find(token => token.letter === "ا");
  assert.equal(waw.bits, "0");
  assert.equal(alif.bits, "");
  assert.equal(alif.state, "silent");
});

test("fathatan carrier alif is replaced by an explicit prosodic nūn", () => {
  for (const spelling of ["صَبْرًا", "صَبْراً"]) {
    const word = buildLetterScansion(scanHemistich(spelling, { pauseAtEnd: false })).words[0];
    const tokens = word.tokens;

    assert.equal(word.text, "صَبْرَنْ", spelling);
    assert.deepEqual(tokens.slice(-2).map(token => token.text), ["رَ", "نْ"], spelling);
    assert.deepEqual(tokens.slice(-2).map(token => token.bits), ["1", "0"], spelling);
    assert.deepEqual(tokens.slice(-2).map(token => token.state), ["mapped", "mapped"], spelling);
    assert.equal(tokens.some(token => token.letter === "ا"), false,
      "the spelling-only alif must not survive in the phonetic letter stream");
  }
});

test("tanween words in the middle of a hemistich are fully written with explicit nūn", () => {
  const words = buildLetterScansion(
    scanHemistich("صَبْرًا غَدًا عَهْدًا", { pauseAtEnd: false })
  ).words;

  assert.equal(words.length, 3);
  for (const word of words) {
    const visible = word.tokens.filter(token => token.state !== "silent");
    assert.equal(visible.at(-1).text, "نْ", word.text);
    assert.equal(visible.at(-1).letter, "ن", word.text);
    assert.equal(visible.at(-1).bits, "0", word.text);
    assert.equal(visible.at(-1).state, "mapped", word.text);
    assert.equal(word.text.endsWith("نْ"), true, word.text);
    assert.equal(word.tokens.some(token => token.letter === "ا"), false, word.text);
  }
});

test("prefixed solar article omits its wasl alif and solar lam cleanly", () => {
  const tokens = tokensFor("وَالشَّمْسُ");
  const alif = tokens.find(token => token.letter === "ا");
  const lam = tokens.find(token => token.letter === "ل");
  const sheens = tokens.filter(token => token.letter === "ش");
  assert.equal(alif.state, "silent");
  assert.equal(alif.bits, "");
  assert.equal(lam.state, "silent");
  assert.equal(lam.bits, "");
  assert.deepEqual(sheens.map(token => [token.text, token.bits]), [
    ["شْ", "0"],
    ["شَ", "1"]
  ]);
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
    const rawi = tokens.at(-2);
    const release = tokens.at(-1);
    assert.equal(rawi.text, "لِ", side);
    assert.equal(rawi.bits, "1", side);
    assert.equal(release.text, "ي", side);
    assert.equal(release.bits, "0", side);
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
    assert.deepEqual(tokens.filter(token => token.state !== "silent").map(token => token.text),
      ["جِ", "ئْ", "تُ", "رَ", "عْ", "دَ", "نْ"], spelling);
    assert.deepEqual(tokens.at(-1), {
      text: "نْ",
      letter: "ن",
      bits: "0",
      state: "mapped",
      note: "حرف ساكن"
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


test("all three tanween marks put the vowel and the spoken nūn in separate aligned tokens", () => {
  for (const [spelling, vowelGlyph] of [["بً", "بَ"], ["بٌ", "بُ"], ["بٍ", "بِ"]]) {
    const analysis = scanHemistich(spelling, { pauseAtEnd: false });
    const tokens = buildLetterScansion(analysis).words[0].tokens.filter(token => token.state !== "silent");
    assert.equal(analysis.pattern, "10", spelling);
    assert.deepEqual(tokens.map(token => token.text), [vowelGlyph, "نْ"], spelling);
    assert.deepEqual(tokens.map(token => token.bits), ["1", "0"], spelling);
    assert.deepEqual(tokens.map(token => token.state), ["mapped", "mapped"], spelling);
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


test("symbol letters follow the exact sequence for جئت رعدا جئت عصفا", () => {
  const analysis = scanHemistich("جِئْتُ رَعْدًا جِئْتُ عَصْفَا", { pauseAtEnd: false });
  assert.equal(analysis.ready, true, JSON.stringify(analysis.issues));
  assert.equal(analysis.pattern, "10110101011010");
  const tokens = buildLetterScansion(analysis).words.flatMap(word => word.tokens);
  const visible = tokens.filter(token => token.state !== "silent");
  assert.deepEqual(visible.map(token => token.text), [
    "جِ", "ئْ", "تُ", "رَ", "عْ", "دَ", "نْ",
    "جِ", "ئْ", "تُ", "عَ", "صْ", "فَ", "ا"
  ]);
  assert.deepEqual(visible.map(token => token.bits), [
    "1", "0", "1", "1", "0", "1", "0",
    "1", "0", "1", "1", "0", "1", "0"
  ]);
  assert.equal(visible.map(token => token.bits).join(""), analysis.pattern);
});


test("the displayed phonetic glyph count equals its symbol count with no silent carrier spacing", () => {
  const analysis = scanHemistich("جِئْتُ رَعْدًا جِئْتُ عَصْفَا", { pauseAtEnd: false });
  const tokens = buildLetterScansion(analysis).words.flatMap(word => word.tokens);
  const visible = tokens.filter(token => token.state !== "silent");
  assert.equal(visible.length, analysis.pattern.length);
  assert.deepEqual(visible.map(token => token.bits).join(""), analysis.pattern);
  assert.ok(visible.every(token => token.text !== "ا" || token.bits === "0"));
});


test("لفظ الجلالة يعرض بالرسم المحدد اللْاَاهُ دون زيادة أو نقصان", () => {
  const cases = [
    { source: "اللهُ", normalized: "اللْاَاهُ" },
    { source: "اللّٰهُ", normalized: "اللْاَاهُ" },
    { source: "مِنَ اللهِ", normalized: "مِنَ اللْاَاهُ" }
  ];

  for (const item of cases) {
    const analysis = scanHemistich(item.source, { pauseAtEnd: false });
    assert.equal(analysis.ready, true, item.source + ": " + JSON.stringify(analysis.issues));
    assert.equal(analysis.normalized, item.normalized, item.source);

    const tokens = buildLetterScansion(analysis).words.flatMap(word => word.tokens);
    const visibleLams = tokens.filter(token => token.letter === "ل" && token.state !== "silent");
    assert.equal(visibleLams.length, 1, item.source);
    assert.equal(visibleLams[0].text, "لْ", item.source);
    assert.equal(visibleLams[0].bits, "0", item.source);

    const fathaAlif = tokens.find(token => token.letter === "ا" && token.bits === "1" && token.text.includes("َ"));
    assert.ok(fathaAlif, item.source + ": the alif carrying fatha must be one moving unit");
    assert.equal(fathaAlif.text, "اَ", item.source);

    const maddAlif = tokens.find(token => token.letter === "ا" && token.bits === "0");
    assert.ok(maddAlif, item.source + ": the following long alif must be one sakin unit");

    const visibleBits = tokens
      .filter(token => token.state !== "silent")
      .map(token => token.bits)
      .join("");
    assert.equal(visibleBits, analysis.pattern, item.source);
  }
});

test("the live Arabic letter stream hides only the assimilated first lam in the exact form", () => {
  for (const source of ["اللهُ", "مِنَ اللهِ"]) {
    const analysis = scanHemistich(source, { pauseAtEnd: false });
    const tokens = buildLetterScansion(analysis).words.flatMap(word => word.tokens);
    const allLams = tokens.filter(token => token.letter === "ل");
    const visibleLams = allLams.filter(token => token.state !== "silent");
    assert.equal(allLams.length, 2, source);
    assert.equal(visibleLams.length, 1, source);
    assert.equal(visibleLams[0].text, "لْ", source);
    assert.equal(visibleLams[0].bits, "0", source);
  }
});

test("attached Allah forms retain their separate prefix and their established lexical mapping", () => {
  for (const source of ["بِاللَّهِ", "وَاللَّهُ", "تَاللَّهِ"]) {
    const analysis = scanHemistich(source, { pauseAtEnd: false });
    assert.equal(analysis.ready, true, source + ": " + JSON.stringify(analysis.issues));
    const tokens = buildLetterScansion(analysis).words.flatMap(word => word.tokens);
    const lexicalLam = tokens.find(token => token.note.includes("لام لفظ الجلالة:"));
    assert.ok(lexicalLam, source);
    assert.equal(lexicalLam.text, "لّ", source);
    assert.equal(lexicalLam.bits, "10", source);
  }
});

test("an attached prepositional lam remains distinct from Allah's one geminated lam", () => {
  const analysis = scanHemistich("لِلهِ", { pauseAtEnd: false });
  assert.equal(analysis.ready, true, JSON.stringify(analysis.issues));
  assert.equal(analysis.normalized, "لِلَّاهِ");
  const lams = buildLetterScansion(analysis).words[0].tokens
    .filter(token => token.letter === "ل");
  assert.equal(lams.length, 2);
  assert.equal(lams[0].bits, "1");
  assert.equal(lams[1].bits, "10");
});
