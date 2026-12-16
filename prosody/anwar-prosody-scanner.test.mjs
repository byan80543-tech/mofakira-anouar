import test from "node:test";
import assert from "node:assert/strict";
import {
  scanHemistich,
  analyzeHemistich,
  analyzeVerse,
  analyzePoem,
  identifyMeters,
  areBasitFullCadenceParsesCompatible,
  areBasitMajzuCadenceParsesCompatible,
  areBasitMukhallaCadenceParsesCompatible,
  areMutaqaribMajzuCadenceParsesCompatible,
  areRamalFullCadenceParsesCompatible,
  assessBasitPoemDarbConsistency,
  METER_CATALOG,
  FOOT_CATALOG
} from "./anwar-prosody-scanner.js";
import { analyzeBasitQafiya, assessBasitTasriRhyme } from "./anwar-basit-qafiya.js";
import { getMeterRuleLicense } from "./anwar-meter-grammar.js";

test("catalog covers sixteen classical meters and exposes distinct majzu forms including Basit", () => {
  const meterFamilies = new Set(METER_CATALOG.map(item =>
    item.key.endsWith("-majzu") ? item.key.replace("-majzu", "")
      : item.key.endsWith("-manhuk") ? item.key.replace("-manhuk", "")
        : item.key.endsWith("-mukhalla") ? item.key.replace("-mukhalla", "")
          : item.key
  ));
  assert.equal(meterFamilies.size, 16);
  assert.equal(METER_CATALOG.length, 26);
  assert.equal(METER_CATALOG.find(item => item.key === "wafir-majzu")?.form, "مجزوء");
  assert.equal(METER_CATALOG.find(item => item.key === "kamil-majzu")?.form, "مجزوء");
  assert.equal(METER_CATALOG.find(item => item.key === "rajaz-majzu")?.form, "مجزوء");
  assert.deepEqual(METER_CATALOG.find(item => item.key === "rajaz-majzu")?.feet, ["mustafilun", "mustafilun"]);
  assert.equal(METER_CATALOG.find(item => item.key === "basit-majzu")?.form, "مجزوء");
  assert.equal(METER_CATALOG.find(item => item.key === "khafif")?.form, "تام");
  assert.equal(METER_CATALOG.find(item => item.key === "khafif-majzu")?.form, "مجزوء");
  assert.deepEqual(METER_CATALOG.find(item => item.key === "khafif-majzu")?.feet, ["failatun", "mustafeilun"]);
  assert.deepEqual(METER_CATALOG.find(item => item.key === "basit-majzu")?.feet, ["mustafilun", "failun", "mustafilun"]);
  assert.equal(METER_CATALOG.find(item => item.key === "ramal-majzu")?.form, "مجزوء");
  assert.deepEqual(METER_CATALOG.find(item => item.key === "ramal-majzu")?.feet, ["failatun", "failatun"]);
  assert.equal(METER_CATALOG.find(item => item.key === "rajaz-manhuk")?.form, "منهوك");
  assert.deepEqual(METER_CATALOG.find(item => item.key === "rajaz-manhuk")?.feet, ["mustafilun"]);
});

test("Rajaz full form accepts its three zihafs in the ending positions and reserves qat' for the darb", () => {
  const base = FOOT_CATALOG.mustafilun.pattern;
  const khabn = base.slice(0, 1) + base.slice(2);
  const tayy = base.slice(0, 3) + base.slice(4);
  const khabl = base.slice(0, 1) + base.slice(2, 3) + base.slice(4);
  const cut = base.slice(0, -2) + "0";
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  for (const [name, variant] of [["الخبن", khabn], ["الطي", tayy], ["الخبل", khabl]]) {
    for (const role of ["arud", "darb"]) {
      const result = identifyMeters(scan(base + base + variant), { meter: "rajaz", role });
      assert.ok(result.candidates.some(candidate =>
        candidate.parses.some(parse => parse.feet.at(-1).rule === name)
      ), `${role}: ${name}`);
    }
  }
  const cutResult = identifyMeters(scan(base + base + cut), { meter: "rajaz", role: "darb" });
  assert.ok(cutResult.candidates.some(candidate =>
    candidate.parses.some(parse => parse.feet.at(-1).rule === "القطع")
  ));
  const wrongArud = identifyMeters(scan(base + base + cut), { meter: "rajaz", role: "arud" });
  assert.equal(wrongArud.candidates.length, 0, "qat' remains darb-only");
  const majzuCut = identifyMeters(scan(base + cut), { meter: "rajaz-majzu", role: "darb" });
  assert.equal(majzuCut.candidates.length, 0, "the full-form maqtu darb does not leak into majzu Rajaz");
});

test("Rajaz manhuk is a distinct one-foot-per-half-line template", () => {
  const pattern = FOOT_CATALOG.mustafilun.pattern;
  const scan = { ready: true, pattern, readings: [{ mode: "given", pattern }] };
  const verse = analyzeVerse("مُسْتَفْعِلُنْ", "مُسْتَفْعِلُنْ");
  assert.ok(verse.candidates.some(candidate => candidate.key === "rajaz-manhuk"));
  assert.ok(identifyMeters(scan, { meter: "rajaz-manhuk", role: "arud" }).candidates
    .some(candidate => candidate.key === "rajaz-manhuk"));
});

test("catalog exposes the canonical binary pattern for mutafa'ilun", () => {
  assert.equal(FOOT_CATALOG.mutafailun.pattern, "1110110");
});

test("fully vocalized foot is scanned to its expected binary pattern", () => {
  const result = scanHemistich("مُتَفَاعِلُنْ", { pauseAtEnd: false });
  assert.equal(result.ready, true);
  assert.equal(result.pattern, "1110110");
});

test("every final tanween is rendered as explicit prosodic nūn, including alif maqṣūra and shadda", () => {
  const cases = [
    ["نَدًى", "نَدَنْ"],
    ["قَلْبٌ", "قَلْبُنْ"],
    ["يَدًا", "يَدَنْ"],
    ["كُلًّا", "كُلْلَنْ"],
    ["صَبْرًا", "صَبْرَنْ"],
    ["قَلْبًا", "قَلْبَنْ"]
  ];

  for (const [source, expected] of cases) {
    const result = scanHemistich(source, { pauseAtEnd: false });
    assert.equal(result.ready, true, source + ": " + JSON.stringify(result.issues));
    assert.equal(result.normalized, expected, source);
    assert.ok(result.trace.some(unit =>
      unit.reason === "sukun" && unit.letter === "ن"
    ), source + ": explicit nūn sākinah must be included in the scan");
  }
});


test("Basit accepts fathatan written after its final alif and pauses on the moving rhyme rawi", () => {
  const line = "يَا أَيُّهَا الْقَلْبُ صَبْراً أَنْتَ إِنْسَانُ";
  const result = scanHemistich(line, { pauseAtEnd: true });
  const expected = "10101101011010101101010";
  assert.equal(result.ready, true, JSON.stringify(result.issues));
  assert.equal(result.pattern, expected.slice(0, -2) + "0",
    "the base pattern records the stop on the final moving rawi");
  assert.ok(result.readings.some(reading => reading.mode === "ishba" && reading.pattern === expected),
    "the rhyme's damma is extended in its matching prosodic reading to the requested final 10");
  assert.deepEqual(result.trace.slice(-1).map(unit => [unit.bit, unit.reason, unit.letter]), [
    ["0", "pause-sukun", "ن"]
  ]);
  const connected = scanHemistich(line, { pauseAtEnd: false });
  assert.equal(connected.pattern, expected.slice(0, -1),
    "without the rhyme pause, the final damma remains a moving unit");
  assert.ok(result.trace.some(unit =>
    unit.reason === "madd-dropped-before-wasl-article"
      && unit.bit === null
      && unit.letter === "ا"
      && unit.wordIndex === 1
  ));
  assert.ok(result.normalized.includes("صَبْرَنْ"),
    "fathatan and its spelling-only alif are rendered as an explicit phonetic nūn");
  assert.ok(result.trace.some(unit =>
    unit.reason === "sukun" && unit.letter === "ن" && unit.wordIndex === 3
  ), "the written prosodic nūn must be scanned as a sākin consonant");

  const darb = identifyMeters(result, { meter: "basit", role: "darb" });
  assert.ok(darb.candidates.some(candidate =>
    candidate.key === "basit"
      && candidate.parses.some(parse =>
        parse.feet.map(foot => foot.actual).join("|") === "1010110|10110|1010110|1010"
          && parse.feet.at(-1).rule === "القطع"
      )
  ), "the supplied binary pattern must retain the full Basit cut-darb parse");
});


test("the supplied Antarah verse with tanween on alif maqṣūra remains a valid Kamil verse", () => {
  const result = analyzeVerse(
    "وَإِذَا صَحَوْتُ فَمَا أُقَصِّرُ عَنْ نَدًى",
    "وَكَمَا عَلِمْتِ شَمَائِلِي وَتَكَرُّمِي"
  );
  assert.equal(result.sadr.ready, true, JSON.stringify(result.sadr.issues));
  assert.equal(result.ajuz.ready, true, JSON.stringify(result.ajuz.issues));
  assert.ok(result.candidates.some(candidate => candidate.key === "kamil"),
    "the shared hemistichs must retain the full Kamil candidate");
});

test("shadda is represented as a still consonant followed by the moved consonant", () => {
  const result = scanHemistich("مُدَرِّسٌ", { pauseAtEnd: false });
  assert.equal(result.ready, true);
  assert.ok(result.normalized.includes("رْرِ"),
    "shadda in a tanween-ending word is written as two explicit consonants");
  assert.ok(result.normalized.endsWith("سُنْ"),
    "dammatan is written as damma followed by an explicit sākin nūn");
  assert.ok(result.trace.some(unit => unit.reason === "sukun" && unit.letter === "ن"));
});

test("ordinary shadda is scanned as two explicit letters: sakin then moving", () => {
  const result = scanHemistich("مُعَلِّمُ", { pauseAtEnd: false });
  assert.equal(result.ready, true, JSON.stringify(result.issues));
  assert.equal(result.normalized, "مُعَلْلِمُ");
  assert.equal(result.pattern, "11011");
  const lamUnits = result.trace.filter(unit => unit.letter === "ل" && unit.wordIndex === 0);
  assert.deepEqual(lamUnits.map(unit => [unit.bit, unit.reason]), [
    ["0", "sukun"],
    ["1", "short-vowel"]
  ]);
});

test("splitting a solar-letter shadda preserves definite-article assimilation", () => {
  const result = scanHemistich("الشَّمْسُ", { pauseAtEnd: false });
  assert.equal(result.ready, true, JSON.stringify(result.issues));
  assert.equal(result.normalized, "الشْشَمْسُ");
  assert.equal(result.pattern, "10101");
  assert.equal(result.issues.some(issue => issue.code === "SOLAR_SHADDA_MISSING"), false);
});

test("restores explicit and implicit dagger alif in the fully vocalized word إلهي", () => {
  const implicit = scanHemistich("إِلَهِي", { pauseAtEnd: false });
  const explicit = scanHemistich("إِلَٰهِي", { pauseAtEnd: false });
  assert.equal(implicit.ready, true);
  assert.equal(implicit.pattern, "11010");
  assert.equal(implicit.pattern, explicit.pattern);
  assert.equal(implicit.normalized, "إِلَاهِي");
  assert.equal(explicit.normalized, "إِلَاهِي");
  assert.ok(implicit.trace.some(unit => unit.reason === "long-vowel" && unit.letter === "ا" && unit.bit === "0"));
  assert.ok(explicit.trace.some(unit => unit.reason === "long-vowel" && unit.letter === "ا" && unit.bit === "0"));
});

test("recognizes the supplied إلهي verse as majzu wafir after internal phonetic restoration", () => {
  const sadr = "إِلَهِي أَنْتَ لِي سَنَدِي";
  const ajuz = "وَأَنْتَ الْوَاحِدُ الصَّمَدُ";
  const result = analyzeVerse(sadr, ajuz);
  const expected = "11010101101110";
  assert.equal(result.sadr.pattern, expected);
  assert.ok(result.ajuz.readings.some(reading => reading.mode === "ishba" && reading.pattern === expected));
  assert.ok(result.candidates.some(candidate => candidate.key === "wafir-majzu"));
});

test("the supplied Kamil example keeps both valid readings of أنا in the sadr", () => {
  const scan = scanHemistich("أَنَا أَفْضَلُ الشُّعَرَاءِ أَعْتَرِفُ");
  assert.equal(scan.pattern, "110101101110110110");
  const shortened = scan.readings.find(reading =>
    reading.phoneticChanges?.some(change => change.type === "shortened-ana-alif")
  );
  assert.ok(shortened);
  assert.equal(shortened.pattern, "11101101110110110");
});

test("the complete ajuz is scanned after joining its visual continuation line", () => {
  const scan = scanHemistich("وَأُحِبُّ أَهْلَ الشِّعْرِ وَالْأَدَبِ");
  assert.equal(scan.pattern, "11101101010110110");
});

test("qafiya ishba appends the matching unwritten alif, waw, or ya after a moving rawi", () => {
  const cases = [
    ["دِهْقَانِ", "ن", "ي"],
    ["قَلَمُ", "م", "و"],
    ["قَلَمَ", "م", "ا"]
  ];

  for (const [source, rawi, releaseLetter] of cases) {
    const analysis = scanHemistich(source);
    assert.equal(analysis.ready, true, source + ": " + JSON.stringify(analysis.issues));
    const pause = analysis.readings.find(reading => reading.mode === "pause");
    const connected = analysis.readings.find(reading => reading.mode === "connected");
    const ishba = analysis.readings.find(reading => reading.mode === "ishba");

    assert.equal(pause.trace.at(-1).reason, "pause-sukun", source);
    assert.equal(pause.trace.at(-1).letter, rawi, source);
    assert.equal(connected.trace.at(-1).reason, "short-vowel", source);
    assert.equal(connected.trace.at(-1).bit, "1", source);
    assert.deepEqual(
      ishba.trace.slice(-2).map(unit => [unit.bit, unit.letter, unit.reason]),
      [["1", rawi, "short-vowel"], ["0", releaseLetter, "ishba-extension"]],
      source
    );
    assert.equal(ishba.trace.at(-1).baseLetter, rawi, source);
    assert.equal(ishba.pattern.endsWith("10"), true, source);
  }
});

test("qafiya never invents a vowel or release letter from a written final sukūn", () => {
  const analysis = scanHemistich("دِهْقَانْ");
  assert.equal(analysis.ready, true, JSON.stringify(analysis.issues));
  const ordinary = analysis.readings.find(reading => reading.mode === "connected");
  assert.ok(ordinary, "the written sukūn pronunciation remains available");
  assert.equal(ordinary.trace.at(-1).reason, "sukun");
  assert.equal(analysis.readings.some(reading => reading.mode === "ishba"), false,
    "a written sukūn does not authorize the engine to invent kasra plus yā'");
  assert.equal(analysis.readings.some(reading =>
    reading.trace.some(unit => unit.reason === "ishba-extension")
  ), false, "no unwritten release letter is added without a vowel");

  const fullPhrase = scanHemistich("أَخْرَجَتْ مِنْ كِيسِ دِهْقَانْ");
  assert.equal(fullPhrase.ready, true, JSON.stringify(fullPhrase.issues));
  assert.equal(fullPhrase.readings.some(reading => reading.mode === "ishba"), false,
    "the same restriction applies when the final sukūn occurs in a complete hemistich");
});

test("the supplied Tawil verse exposes its matched ishba ending as the final 10", () => {
  const sadr = scanHemistich("أَرَاكَ عَصِيَّ الدَّمْعِ شِيمَتُكَ الصَّبْرُ");
  const ajuz = scanHemistich("أَمَا لِلْهَوَى نَهْيٌ عَلَيْكَ وَلَا أَمْرُ");
  const sadrIshba = sadr.readings.find(reading => reading.mode === "ishba");
  const ajuzIshba = ajuz.readings.find(reading => reading.mode === "ishba");

  assert.equal(sadrIshba?.pattern, "1101110101011011101010");
  assert.equal(ajuzIshba?.pattern, "11010110101011011101010");
  assert.deepEqual(sadrIshba.trace.slice(-2).map(unit => [unit.bit, unit.letter, unit.reason]), [
    ["1", "ر", "short-vowel"], ["0", "و", "ishba-extension"]
  ]);
  assert.deepEqual(ajuzIshba.trace.slice(-2).map(unit => [unit.bit, unit.letter, unit.reason]), [
    ["1", "ر", "short-vowel"], ["0", "و", "ishba-extension"]
  ]);

  const verse = analyzeVerse(
    "أَرَاكَ عَصِيَّ الدَّمْعِ شِيمَتُكَ الصَّبْرُ",
    "أَمَا لِلْهَوَى نَهْيٌ عَلَيْكَ وَلَا أَمْرُ"
  );
  const tawil = verse.candidates.find(candidate => candidate.key === "tawil");
  assert.ok(tawil, "the supplied verse should retain its Tawil match");
  assert.ok(tawil.arudParses.some(parse => parse.endingMode === "ishba"));
  assert.ok(tawil.darbParses.some(parse => parse.endingMode === "ishba"));
});

test("the pronoun أنا keeps both long and shortened connected readings", () => {
  const scan = scanHemistich("أَنَا أَفْضَلُ", { pauseAtEnd: false });
  assert.equal(scan.ready, true);
  assert.equal(scan.pattern, "1101011");
  const full = scan.readings.find(reading => reading.pattern === "1101011");
  const shortened = scan.readings.find(reading => reading.pattern === "111011");
  assert.ok(full);
  assert.ok(shortened);
  assert.equal(shortened.phoneticChanges[0].written, "أنا");
  assert.equal(shortened.phoneticChanges[0].pronounced, "أنَ");
  assert.equal(shortened.phoneticChanges[0].label, "قصر ألف أنا في الوصل");
});

test("the alif of أنا is not shortened automatically at the end of a hemistich", () => {
  const scan = scanHemistich("أَنَا", { pauseAtEnd: false });
  assert.equal(scan.pattern, "110");
  assert.equal(scan.readings.some(reading => reading.pattern === "11"), false);
});

test("meter matching preserves the contextual phonetic change that enabled a parse", () => {
  const pattern = FOOT_CATALOG.mutafailun.pattern.repeat(2);
  const phoneticChanges = [{
    type: "shortened-ana-alif",
    wordIndex: 0,
    written: "أنا",
    pronounced: "أنَ",
    label: "قصر ألف أنا في الوصل"
  }];
  const result = identifyMeters({
    ready: true,
    pattern: "110",
    readings: [{ mode: "connected", pattern, phoneticChanges, readingLabel: "قصر ألف أنا في الوصل" }]
  }, { meter: "kamil-majzu", role: "arud" });
  const candidate = result.candidates.find(item => item.key === "kamil-majzu");
  assert.ok(candidate);
  assert.deepEqual(candidate.parses[0].phoneticChanges, phoneticChanges);
  assert.equal(candidate.parses[0].readingLabel, "قصر ألف أنا في الوصل");
});

test("the connected reading of أنا records the pause-alif omission in its trace", () => {
  const scan = scanHemistich("أَنَا أَفْضَلُ", { pauseAtEnd: false });
  const shortened = scan.readings.find(reading => reading.pattern === "111011");
  assert.ok(shortened);
  assert.ok(shortened.trace.some(unit => unit.reason === "ana-alif-dropped-in-wasl" && unit.bit === null));
});

test("attached وأنا and فأنا also retain a shortened connected alternative", () => {
  for (const input of ["وَأَنَا أَفْضَلُ", "فَأَنَا أَفْضَلُ"]) {
    const scan = scanHemistich(input, { pauseAtEnd: false });
    const shortened = scan.readings.find(reading =>
      reading.phoneticChanges?.some(change => change.type === "shortened-ana-alif")
    );
    assert.ok(shortened, input + " should expose the shortened connected reading");
    assert.ok(["وأنا", "فأنا"].includes(shortened.phoneticChanges[0].written));
  }
});

test("unvocalized consonants prevent a conclusive scan", () => {
  const result = scanHemistich("ولقد ذكرتك");
  assert.equal(result.ready, false);
  assert.ok(result.issues.some(issue => issue.code === "MISSING_VOWEL"));
});

test("pause is applied only to the final word, not every word", () => {
  const connected = scanHemistich("كَتَبَ كِتَابٌ");
  const noPause = scanHemistich("كَتَبَ كِتَابٌ", { pauseAtEnd: false });
  assert.equal(connected.pattern.slice(0, 3), "111");
  assert.equal(noPause.pattern.slice(0, 3), "111");
});

test("the scanner can identify a canonical full Kamil hemistich as a candidate", () => {
  const result = analyzeHemistich("مُتَفَاعِلُنْ مُتَفَاعِلُنْ مُتَفَاعِلُنْ", { pauseAtEnd: false });
  assert.ok(result.identification.candidates.some(candidate => candidate.key === "kamil"));
});

test("the scanner identifies the distinct two-foot majzu Kamil form", () => {
  const pattern = FOOT_CATALOG.mutafailun.pattern.repeat(2);
  const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "arud" });
  assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu"));
  assert.equal(result.candidates.find(candidate => candidate.key === "kamil-majzu").parses[0].feet.length, 2);
});

test("majzu Kamil permits the three zihafs in hashw, and idmar alone in arud and sound darb", () => {
  const base = FOOT_CATALOG.mutafailun.pattern;
  const idmar = base[0] + "0" + base.slice(2);
  const waqs = base.slice(0, 1) + base.slice(2);
  const khazl = idmar.slice(0, 3) + idmar.slice(4);
  for (const [name, variant] of [["الإضمار", idmar], ["الوقص", waqs], ["الخزل", khazl]]) {
    const pattern = variant + base;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "arud" });
    assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu"), `hashw: ${name}`);
  }
  for (const role of ["arud", "darb"]) {
    const pattern = base + idmar;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role });
    assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu"), `${role}: الإضمار`);
  }
  for (const variant of [waqs, khazl]) {
    const pattern = base + variant;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "darb" });
    assert.equal(result.candidates.length, 0, "waqs/khazl are not enabled on sound darb");
  }
});

test("majzu Kamil permits idmar with extended darb endings, while waqs and khazl remain unlicensed there", () => {
  const base = FOOT_CATALOG.mutafailun.pattern;
  const idmar = base[0] + "0" + base.slice(2);
  const waqs = base.slice(0, 1) + base.slice(2);
  const khazl = idmar.slice(0, 3) + idmar.slice(4);
  for (const [name, ending] of [["المذيل", "0"], ["المرفل", "10"]]) {
    const pattern = base + idmar + ending;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "darb" });
    assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu"), name);
  }
  const maqtu = base.slice(0, -2) + "0";
  const maqtuIdmar = idmar.slice(0, -2) + "0";
  for (const [name, ending] of [["المقطوع", maqtu], ["المقطوع المضمر", maqtuIdmar]]) {
    const pattern = base + ending;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "darb" });
    assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu"), name);
  }
  for (const [name, variant, extension, rule] of [
    ["موقوص مذيل", waqs, "0", "الوقص والتذييل"],
    ["مخزول مذيل", khazl, "0", "الخزل والتذييل"],
    ["موقوص مرفل", waqs, "10", "الوقص والترفيل"],
    ["مخزول مرفل", khazl, "10", "الخزل والترفيل"]
  ]) {
    const pattern = base + variant + extension;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "darb" });
    assert.ok(result.candidates.some(candidate =>
      candidate.key === "kamil-majzu" && candidate.parses.some(parse => parse.feet.at(-1).rule === rule)
    ), name);
    const wrongRole = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "arud" });
    assert.equal(wrongRole.candidates.length, 0, name + " must not be licensed as arud");
    const fullPattern = base + base + variant + extension;
    const fullKamil = identifyMeters({ ready: true, pattern: fullPattern, readings: [{ mode: "given", pattern: fullPattern }] }, { meter: "kamil", role: "darb" });
    assert.equal(fullKamil.candidates.length, 0, name + " must not leak into full Kamil");
  }
  for (const forbidden of [waqs, khazl]) {
    const pattern = base + forbidden;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "darb" });
    assert.equal(result.candidates.length, 0, "unextended waqs/khazl remain unlicensed as sound darb");
  }
});

test("majzu Kamil licenses idmar in its arud and sound darb", () => {
  const base = FOOT_CATALOG.mutafailun.pattern;
  const idmar = base[0] + "0" + base.slice(2);
  for (const role of ["arud", "darb"]) {
    const pattern = base + idmar;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role });
    assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu"));
  }
});

test("majzu Kamil supports its four source-listed darb forms in the final foot only", () => {
  const base = FOOT_CATALOG.mutafailun.pattern;
  const forms = [
    ["الصحيح", base, "سالمة"],
    ["المضمر الصحيح", base[0] + "0" + base.slice(2), "الإضمار"],
    ["المقطوع", base.slice(0, -2) + "0", "القطع"],
    ["المذيل", base + "0", "التذييل"],
    ["المرفل", base + "10", "الترفيل"]
  ];
  for (const [name, ending, rule] of forms) {
    const pattern = base + ending;
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "kamil-majzu", role: "darb" });
    assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu" && candidate.parses.some(parse => parse.feet.at(-1).rule === rule)), name);
  }
});

test("majzu Kamil darb-only cadences are rejected in arud and in full Kamil", () => {
  const base = FOOT_CATALOG.mutafailun.pattern;
  for (const ending of [base.slice(0, -2) + "0", base + "0", base + "10"]) {
    const majzuPattern = base + ending;
    const wrongMajzuRole = identifyMeters({ ready: true, pattern: majzuPattern, readings: [{ mode: "given", pattern: majzuPattern }] }, { meter: "kamil-majzu", role: "arud" });
    assert.equal(wrongMajzuRole.candidates.length, 0);
    const fullPattern = base + base + ending;
    const fullKamil = identifyMeters({ ready: true, pattern: fullPattern, readings: [{ mode: "given", pattern: fullPattern }] }, { meter: "kamil", role: "darb" });
    assert.equal(fullKamil.candidates.length, 0);
  }
});


test("khafif rejects simultaneous mu'aqaba deletions across adjacent feet", () => {
  const baseA = FOOT_CATALOG.failatun.pattern;
  const baseB = FOOT_CATALOG.mustafeilun.pattern;
  const kaffA = baseA.slice(0, -1);
  const khabnB = baseB.slice(0, 1) + baseB.slice(2);
  const illegal = kaffA + khabnB + baseA;
  const result = identifyMeters(
    { ready: true, pattern: illegal, readings: [{ mode: "given", pattern: illegal }] },
    { meter: "khafif", role: "arud" }
  );
  assert.equal(result.candidates.length, 0);
});


test("khafif rejects mu'aqaba violations at both adjacent boundaries and ignores learned override of explicit bans", () => {
  const a = FOOT_CATALOG.failatun.pattern;
  const b = FOOT_CATALOG.mustafeilun.pattern;
  const khabnA = a.slice(0, 1) + a.slice(2);
  const kaffA = a.slice(0, -1);
  const khabnB = b.slice(0, 1) + b.slice(2);
  const kaffB = b.slice(0, -1);
  const firstBoundaryViolation = kaffA + khabnB + a;
  const secondBoundaryViolation = a + kaffB + khabnA;
  for (const pattern of [firstBoundaryViolation, secondBoundaryViolation]) {
    const result = identifyMeters(
      { ready: true, pattern, readings: [{ mode: "given", pattern }] },
      { meter: "khafif", role: "arud" }
    );
    assert.equal(result.candidates.length, 0);
  }

  const tayyMiddle = b.slice(0, 3) + b.slice(4);
  const invalidTayy = a + tayyMiddle + a;
  const learned = identifyMeters(
    { ready: true, pattern: invalidTayy, readings: [{ mode: "given", pattern: invalidTayy }] },
    {
      meter: "khafif",
      role: "arud",
      learnedRules: [{ meterKey: "khafif", footKey: "mustafeilun", location: "hashw", change: "الطي" }]
    }
  );
  assert.equal(learned.candidates.length, 0);
});



test("Khafif recognizes full and majzu templates with their sourced final forms", () => {
  const a = FOOT_CATALOG.failatun.pattern;
  const b = FOOT_CATALOG.mustafeilun.pattern;
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const khabnB = b.slice(0, 1) + b.slice(2);
  const khabnMaqsurB = khabnB.slice(0, -2) + "0";
  const kaffA = a.slice(0, -1);

  const full = identifyMeters(scan(a + b + a), { meter: "khafif", role: "arud" });
  assert.ok(full.candidates.some(candidate => candidate.key === "khafif"));

  for (const role of ["arud", "darb"]) {
    const sound = identifyMeters(scan(a + b), { meter: "khafif-majzu", role });
    assert.ok(sound.candidates.some(candidate => candidate.key === "khafif-majzu"), role + " sound majzu");

    const makhbun = identifyMeters(scan(a + khabnB), { meter: "khafif-majzu", role });
    assert.ok(makhbun.candidates.some(candidate =>
      candidate.key === "khafif-majzu"
      && candidate.parses.some(parse => parse.feet.at(-1).rule === "الخبن")
    ), role + " makhbun majzu");
  }

  const makhbunMaqsur = identifyMeters(scan(a + khabnMaqsurB), {
    meter: "khafif-majzu", role: "darb"
  });
  assert.ok(makhbunMaqsur.candidates.some(candidate =>
    candidate.key === "khafif-majzu"
    && candidate.parses.some(parse => parse.feet.at(-1).rule === "الخبن والقصر")
  ));

  const maqsurInArud = identifyMeters(scan(a + khabnMaqsurB), {
    meter: "khafif-majzu", role: "arud"
  });
  assert.equal(maqsurInArud.candidates.length, 0, "khabn-plus-qasr is a darb form, not an arud form");

  const forbiddenMuAqaba = identifyMeters(scan(kaffA + khabnB), {
    meter: "khafif-majzu", role: "arud"
  });
  assert.equal(forbiddenMuAqaba.candidates.length, 0);

  const kaffB = b.slice(0, -1);
  const permittedMiddleKaf = identifyMeters(scan(a + kaffB + a), {
    meter: "khafif", role: "arud"
  });
  assert.ok(permittedMiddleKaf.candidates.some(candidate =>
    candidate.key === "khafif"
    && candidate.parses.some(parse => parse.feet[1].rule === "الكف")
  ), "middle Mustafeilun kaf is permitted when adjacent Fāʿilātun is not makhbūn");

  const forbiddenKafBeforeFaulun = identifyMeters(scan(kaffA + khabnMaqsurB), {
    meter: "khafif-majzu", role: "darb"
  });
  assert.equal(forbiddenKafBeforeFaulun.candidates.length, 0);

  const tashithHashw = a.slice(0, 2) + a.slice(3);
  const rareHashwTashith = identifyMeters(scan(tashithHashw + b + a), {
    meter: "khafif", role: "arud"
  });
  assert.ok(rareHashwTashith.candidates.some(candidate =>
    candidate.key === "khafif"
    && candidate.parses.some(parse => parse.feet[0].rule === "التشعيث")
  ), "Ateeq's rare hashw tashith remains discoverable");

  const rareKafArud = identifyMeters(scan(a + b + kaffA), {
    meter: "khafif", role: "arud"
  });
  assert.ok(rareKafArud.candidates.some(candidate =>
    candidate.key === "khafif"
    && candidate.parses.some(parse => parse.feet.at(-1).rule === "الكف")
  ), "the rare but source-recorded kaf is not erased from arud");

  const rareKafDarb = identifyMeters(scan(a + b + kaffA), {
    meter: "khafif", role: "darb"
  });
  assert.ok(rareKafDarb.candidates.some(candidate =>
    candidate.key === "khafif"
    && candidate.parses.some(parse => parse.feet.at(-1).rule === "الكف")
  ), "the rare but source-recorded kaf is not erased from darb");
});

test("full Basit changes only its first Mustafilun; the third foot stays salim in both halves", () => {
  const base = FOOT_CATALOG.mustafilun.pattern;
  const tayy = base.slice(0, 3) + base.slice(4);
  const failun = FOOT_CATALOG.failun.pattern;
  const khabn = failun.slice(0, 1) + failun.slice(2);
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const sadrPattern = tayy + failun + base + khabn;
  const sadr = identifyMeters(scan(sadrPattern), { meter: "basit", role: "arud" });
  const ajuzSameTayy = identifyMeters(scan(sadrPattern), { meter: "basit", role: "darb" });
  const parse = sadr.candidates[0]?.parses[0];
  assert.equal(parse?.feet[0]?.rule, "الطي");
  assert.equal(parse?.feet[0]?.footPosition, 1);
  assert.equal(parse?.feet[2]?.rule, "سالمة", "the second Mustafilun is never changed in the full form");
  assert.equal(ajuzSameTayy.candidates.length, 0, "Tayy remains restricted to the sadr by the cited source");

  const normalPattern = base + failun + base + khabn;
  const normalSadr = identifyMeters(scan(normalPattern), { meter: "basit", role: "arud" });
  const normalAjuz = identifyMeters(scan(normalPattern), { meter: "basit", role: "darb" });
  assert.equal(normalSadr.candidates[0]?.parses[0]?.feet[2]?.rule, "سالمة");
  assert.equal(normalAjuz.candidates[0]?.parses[0]?.feet[2]?.rule, "سالمة");
});

test("majzu Basit has separate sound-arud and cut-arud cadence families", () => {
  const base = FOOT_CATALOG.mustafilun.pattern;
  const middle = FOOT_CATALOG.failun.pattern;
  const simpleCut = base.slice(0, -2) + "0";
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const cutArud = identifyMeters(scan(base + middle + simpleCut), { meter: "basit-majzu", role: "arud" });
  const cutDarb = identifyMeters(scan(base + middle + simpleCut), { meter: "basit-majzu", role: "darb" });
  const soundDarb = identifyMeters(scan(base + middle + base), { meter: "basit-majzu", role: "darb" });
  const mudhayyalDarb = identifyMeters(scan(base + middle + base + "0"), { meter: "basit-majzu", role: "darb" });
  const cutArudParse = cutArud.candidates[0]?.parses[0];
  const cutDarbParse = cutDarb.candidates[0]?.parses[0];
  const soundDarbParse = soundDarb.candidates[0]?.parses[0];
  const mudhayyalDarbParse = mudhayyalDarb.candidates[0]?.parses[0];
  assert.equal(cutArudParse?.feet.at(-1)?.actualName, "مَفْعُولُنْ");
  assert.equal(cutDarbParse?.feet.at(-1)?.rule, "القطع");
  assert.equal(soundDarbParse?.feet.at(-1)?.rule, "سالمة");
  assert.equal(mudhayyalDarbParse?.feet.at(-1)?.rule, "التذييل");
  assert.equal(areBasitMajzuCadenceParsesCompatible(cutArudParse, cutDarbParse), true);
  assert.equal(areBasitMajzuCadenceParsesCompatible(cutArudParse, soundDarbParse), false);
  assert.equal(areBasitMajzuCadenceParsesCompatible(cutArudParse, mudhayyalDarbParse), false);
  const soundArud = identifyMeters(scan(base + middle + base), { meter: "basit-majzu", role: "arud" });
  assert.equal(areBasitMajzuCadenceParsesCompatible(soundArud.candidates[0]?.parses[0], soundDarbParse), true);
  assert.equal(areBasitMajzuCadenceParsesCompatible(soundArud.candidates[0]?.parses[0], mudhayyalDarbParse), true);
});

test("Mukhalla Basit is a separate three-foot form with Faulun fixed in both endings", () => {
  const base = FOOT_CATALOG.mustafilun.pattern;
  const failun = FOOT_CATALOG.failun.pattern;
  const faulun = FOOT_CATALOG.faulun.pattern;
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const line = base + failun + faulun;
  const sadr = identifyMeters(scan(line), { meter: "basit-mukhalla", role: "arud" });
  const ajuz = identifyMeters(scan(line), { meter: "basit-mukhalla", role: "darb" });
  const sadrParse = sadr.candidates[0]?.parses[0];
  const ajuzParse = ajuz.candidates[0]?.parses[0];
  assert.ok(sadrParse && ajuzParse);
  assert.equal(sadrParse.feet.at(-1)?.actual, faulun);
  assert.equal(ajuzParse.feet.at(-1)?.actual, faulun);
  assert.equal(areBasitMukhallaCadenceParsesCompatible(sadrParse, ajuzParse), true);
  const brokenEnding = { feet: [...ajuzParse.feet.slice(0, -1), { footKey: "faulun", rule: "القطع", actual: faulun }] };
  assert.equal(areBasitMukhallaCadenceParsesCompatible(sadrParse, brokenEnding), false);
});
test("learned rules cannot bypass contextual-only restrictions in the hazaj", () => {
  const base = FOOT_CATALOG.mafailun.pattern;
  const qabd = base.slice(0, -1);
  const pattern = qabd + base;
  const result = identifyMeters(
    { ready: true, pattern, readings: [{ mode: "given", pattern }] },
    {
      meter: "hazaj",
      role: "arud",
      learnedRules: [{ meterKey: "hazaj", footKey: "mafailun", location: "hashw", change: "القبض" }]
    }
  );
  assert.equal(result.candidates.length, 0);
});

test("mutadarik distinguishes khabn and tashith in its hashw", () => {
  const base = FOOT_CATALOG.failun.pattern;
  const khabn = base.slice(0, 1) + base.slice(2);
  const tashith = base.slice(0, 2) + base.slice(3);
  for (const [changed, rule] of [[khabn, "الخبن"], [tashith, "التشعيث"]]) {
    const pattern = changed + base + base + base;
    const result = identifyMeters(
      { ready: true, pattern, readings: [{ mode: "given", pattern }] },
      { meter: "mutadarik", role: "arud" }
    );
    assert.ok(result.candidates.some(candidate => candidate.parses.some(parse => parse.feet[0].rule === rule)), rule);
  }
});

test("majzu mutadarik supports its three source-listed darb forms only", () => {
  const base = FOOT_CATALOG.failun.pattern;
  const khabn = base.slice(0, 1) + base.slice(2);
  const endings = [
    [base, "سالمة"],
    [base + "0", "التذييل"],
    [khabn + "10", "الخبن والترفيل"]
  ];
  for (const [ending, rule] of endings) {
    const pattern = base + base + ending;
    const result = identifyMeters(
      { ready: true, pattern, readings: [{ mode: "given", pattern }] },
      { meter: "mutadarik-majzu", role: "darb" }
    );
    assert.ok(result.candidates.some(candidate => candidate.parses.some(parse => parse.feet.at(-1).rule === rule)), rule);
  }
});

test("mutaqarib darb rejects qabd and supports its four cadence families", () => {
  const base = FOOT_CATALOG.faulun.pattern;
  const qabd = base.slice(0, -1);
  const endings = [
    [base, "سالمة"],
    [base.slice(0, -2), "الحذف"],
    ["1100", "القصر"],
    ["10", "البتر"]
  ];
  for (const [ending, rule] of endings) {
    const pattern = base + base + base + ending;
    const result = identifyMeters(
      { ready: true, pattern, readings: [{ mode: "given", pattern }] },
      { meter: "mutaqarib", role: "darb" }
    );
    if (rule === "سالمة") assert.ok(result.candidates.some(candidate => candidate.key === "mutaqarib"));
    else assert.ok(result.candidates.some(candidate => candidate.parses.some(parse => parse.feet.at(-1).rule === rule)), rule);
  }
  const invalid = base + base + base + qabd;
  const rejected = identifyMeters(
    { ready: true, pattern: invalid, readings: [{ mode: "given", pattern: invalid }] },
    { meter: "mutaqarib", role: "darb" }
  );
  assert.equal(rejected.candidates.length, 0);
});

test("mutaqarib keeps the foot before deleted or abtar darb salim by default", () => {
  const base = FOOT_CATALOG.faulun.pattern;
  const qabd = base.slice(0, -1);
  for (const ending of [base.slice(0, -2), "10"]) {
    const pattern = base + base + qabd + ending;
    const result = identifyMeters(
      { ready: true, pattern, readings: [{ mode: "given", pattern }] },
      { meter: "mutaqarib", role: "darb" }
    );
    assert.equal(result.candidates.length, 0);
  }
});

test("majzu mutaqarib accepts both canonical cadence pairs and the Qistas abtar-arud pairing", () => {
  const base = FOOT_CATALOG.faulun.pattern;
  const mahzuf = base.slice(0, -2);
  const abtar = "10";
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const parse = (pattern, role) => identifyMeters(scan(pattern), {
    meter: "mutaqarib-majzu", role
  }).candidates.find(candidate => candidate.key === "mutaqarib-majzu")?.parses[0];

  const deletedArud = parse(base + base + mahzuf, "arud");
  const abtarArud = parse(base + base + abtar, "arud");
  const deletedDarb = parse(base + base + mahzuf, "darb");
  const abtarDarb = parse(base + base + abtar, "darb");

  assert.ok(deletedArud, "deleted arud is the canonical majzu cadence");
  assert.ok(abtarArud, "Qistas records abtar arud in the majzu musaddas");
  assert.ok(deletedDarb);
  assert.ok(abtarDarb);

  assert.equal(areMutaqaribMajzuCadenceParsesCompatible(deletedArud, deletedDarb), true);
  assert.equal(areMutaqaribMajzuCadenceParsesCompatible(deletedArud, abtarDarb), true);
  assert.equal(areMutaqaribMajzuCadenceParsesCompatible(abtarArud, deletedDarb), true);
  assert.equal(areMutaqaribMajzuCadenceParsesCompatible(abtarArud, abtarDarb), false);

  const qistasVerse = analyzeVerse(
    "فَعُولُنْ فَعُولُنْ فَعْ",
    "فَعُولُنْ فَعُولُنْ فَعَلْ"
  );
  assert.ok(qistasVerse.candidates.some(candidate => candidate.key === "mutaqarib-majzu"),
    "analyzeVerse must retain the source-attested exceptional cadence pair");
});

test("ambiguous or unsupported cases are not reported as confirmed broken poetry", () => {
  const result = analyzeHemistich("مُتَفَاعِلُنْ");
  assert.notEqual(result.identification.status, "confirmed-broken");
});


test("verse analysis requires both hemistichs to be analyzable", () => {
  const result = analyzeVerse("ولقد ذكرتك", "مُتَفَاعِلُنْ");
  assert.equal(result.status, "needs-vocalization");
});

test("full Basit requires makhbun arud and one of the two darb cadences", () => {
  const base = FOOT_CATALOG.mustafilun.pattern;
  const failun = FOOT_CATALOG.failun.pattern;
  const khabn = failun.slice(0, 1) + failun.slice(2);
  const cut = failun.slice(0, -2) + "0";
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const basePrefix = base + failun + base;

  const arudSound = identifyMeters(scan(basePrefix + failun), { meter: "basit", role: "arud" });
  assert.equal(arudSound.candidates.length, 0, "the full Basit arud must not remain salima");
  const arudMakhbun = identifyMeters(scan(basePrefix + khabn), { meter: "basit", role: "arud" });
  assert.ok(arudMakhbun.candidates.some(item => item.key === "basit"));

  const darbSound = identifyMeters(scan(basePrefix + failun), { meter: "basit", role: "darb" });
  assert.equal(darbSound.candidates.length, 0, "the full Basit darb must be makhbun or cut");
  const darbMakhbun = identifyMeters(scan(basePrefix + khabn), { meter: "basit", role: "darb" });
  const arudCut = identifyMeters(scan(basePrefix + cut), { meter: "basit", role: "arud" });
  assert.equal(arudCut.candidates.length, 0);
  const tasriArudCut = identifyMeters(scan(basePrefix + cut), { meter: "basit", role: "arud", allowBasitTasri: true });
  assert.ok(tasriArudCut.candidates.some(item => item.key === "basit"));
  const darbCut = identifyMeters(scan(basePrefix + cut), { meter: "basit", role: "darb" });
  assert.ok(darbMakhbun.candidates.some(item => item.key === "basit"));
  assert.ok(darbCut.candidates.some(item => item.key === "basit"));

  const parse = (rule, actual = "same") => ({ feet: [{ rule, actual }] });
  assert.equal(areBasitFullCadenceParsesCompatible(parse("الخبن"), parse("القطع")), true);
  assert.equal(areBasitFullCadenceParsesCompatible(parse("سالمة"), parse("القطع")), false);
  assert.equal(areBasitFullCadenceParsesCompatible(parse("القطع"), parse("القطع"), { allowTasri: true }), true);
  assert.equal(areBasitFullCadenceParsesCompatible(parse("القطع", "x"), parse("القطع", "y"), { allowTasri: true }), false);
});

test("the supplied Basit line keeps cut arud when both dammated endings share the same written rhyme", () => {
  const line = "يَا أَيُّهَا الْقَلْبُ صَبْراً أَنْتَ إِنْسَانُ";
  const tasri = assessBasitTasriRhyme("إِنْسَانُ", "إِنْسَانُ");
  assert.equal(tasri.status, "matching");
  assert.equal(tasri.compatible, true);

  const report = analyzePoem([[line, line]]);
  assert.equal(report.meterKey, "basit");
  const candidate = report.verses[0].analysis.candidates.find(item => item.key === "basit");
  assert.ok(candidate, "the exact repeated example should retain the full Basit candidate");
  assert.ok(candidate.arudParses.some(parse => parse.feet.at(-1).rule === "القطع"
    && parse.feet.at(-1).actual === "1010"));
  assert.ok(candidate.darbParses.some(parse => parse.feet.at(-1).rule === "القطع"
    && parse.feet.at(-1).actual === "1010"));
});

test("Basit tasri in the opening requires a matching rhyme at both hemistich ends", () => {
  const suppliedExample = assessBasitTasriRhyme(
    "ماتت بمحْراب عينيك ابتهالاتي",
    "واستسلمت لرياح اليأس راياتي"
  );
  assert.equal(suppliedExample.compatible, true);
  assert.equal(suppliedExample.status, "matching-written-tail");

  const nonMatching = assessBasitTasriRhyme("شآم أهلوك أحبابي وموعدنا", "أواخر الصيف آن الكرم يعتصر");
  assert.equal(nonMatching.compatible, false);
});

test("Basit opening tasri recognizes ya al-mutakallim as wasl after the dal rawi", () => {
  const result = assessBasitTasriRhyme(
    "أُمِّي أَجَلُّ وَأَعْلَى شَأْنُهَا عِنْدِي",
    "مِنْ شَأْنِ رِيمٍ وَمِنْ لَيْلَى وَمِنْ هِنْدِ"
  );
  assert.equal(result.compatible, true);
  assert.equal(result.sadr.rawi, "د");
  assert.equal(result.sadr.wasl?.family, "ya");
  assert.equal(result.ajuz.rawi, "د");
  assert.equal(result.ajuz.wasl?.family, "ya");

  const unvoweledEnding = assessBasitTasriRhyme("عندي", "هند");
  assert.equal(unvoweledEnding.compatible, false, "the kasra-based ya wasl must not be assumed without vocalic evidence");
  assert.equal(unvoweledEnding.status, "uncertain-wasl");
});

test("the supplied Basit opening tasri verse is recognized without treating fa'lun as a broken foot", () => {
  const sadr = "أُمِّي أَجَلُّ وَأَعْلَى شَأْنُهَا عِنْدِي";
  const ajuz = "مِنْ شَأْنِ رِيمٍ وَمِنْ لَيْلَى وَمِنْ هِنْدِ";
  const report = analyzePoem([[sadr, ajuz]]);
  assert.equal(report.meterKey, "basit");
  const candidate = report.verses[0].analysis.candidates.find(item => item.key === "basit");
  assert.ok(candidate, "the natural sukūn in عِنْدِي must remain a valid opening tasriʿ");

  // عِنْدِي contributes the long-long sequence 10 10 at the close.
  // In this opening, it realizes the cut arud فَعْلُنْ (1010), not
  // the ordinary makhbun arud فَعِلُنْ (1110). The matching dāl-rāwī
  // and yāʾ-wasl in هِنْدِ permit the tasriʿ reading.
  assert.ok(candidate.arudParses.some(parse => {
    const ending = parse.feet.at(-1);
    return ending.rule === "القطع" && ending.actual === "1010";
  }), "natural عِنْدِي must be parsed as فَعْلُنْ at the tasriʿ arud");
  assert.ok(candidate.cadencePairs.some(pair =>
    pair.arudParse.feet.at(-1).rule === "القطع"
      && pair.darbParse.feet.at(-1).rule === "القطع"
      && pair.arudParse.feet.at(-1).actual === pair.darbParse.feet.at(-1).actual
  ), "the cut arud must agree with the tasriʿ darb");
});

test("Basit qafiya checker distinguishes non-radif, radif and a dropped radif", () => {
  const nonRadif = analyzeBasitQafiya([{ ajuz: "الكتبِ" }, { ajuz: "اللعبِ" }], "الخبن");
  assert.equal(nonRadif.status, "consistent");
  assert.equal(nonRadif.radif, "absent");

  const radif = analyzeBasitQafiya([{ ajuz: "الكتابِ" }, { ajuz: "الشبابِ" }], "القطع");
  assert.equal(radif.status, "consistent");
  assert.equal(radif.radif, "alif");

  const radifWithMakhbun = analyzeBasitQafiya(
    [{ ajuz: "الكتابِ" }, { ajuz: "الشبابِ" }], "الخبن"
  );
  assert.equal(radifWithMakhbun.status, "consistent", "radif remains optional with the makhbun darb");
  assert.equal(radifWithMakhbun.expectedRadif, "unconstrained");

  const alternatingGlides = analyzeBasitQafiya(
    [{ ajuz: "النُّور" }, { ajuz: "البَشِير" }], "القطع"
  );
  assert.equal(alternatingGlides.status, "consistent", "waw and ya may alternate as radif when vocalized");
  assert.equal(alternatingGlides.radif, "waw-ya");

  const alifCannotAlternate = analyzeBasitQafiya(
    [{ ajuz: "الكتابِ" }, { ajuz: "النُّور" }], "القطع"
  );
  assert.equal(alifCannotAlternate.status, "inconsistent");

  const dropped = analyzeBasitQafiya([{ ajuz: "الكتابِ" }, { ajuz: "الكتبِ" }], "القطع");
  assert.equal(dropped.status, "inconsistent");
  assert.match(dropped.message, /الردف/);
  const ambiguousWasl = analyzeBasitQafiya([{ ajuz: "كتابه" }, { ajuz: "كتابه" }], "القطع");
  assert.equal(ambiguousWasl.status, "uncertain");

  const partlyVocalizedWasl = analyzeBasitQafiya(
    [{ ajuz: "الكتابِ" }, { ajuz: "الشباب" }],
    "الخبن"
  );
  assert.equal(partlyVocalizedWasl.status, "uncertain",
    "an unmarked ending must not contradict a wasl proven by another ending");
  assert.equal(partlyVocalizedWasl.consistent, null);
  assert.equal(partlyVocalizedWasl.waslStatus, "partial");

  const explicitlyDifferentWasl = analyzeBasitQafiya(
    [{ ajuz: "الكتابِ" }, { ajuz: "الشبابُ" }],
    "الخبن"
  );
  assert.equal(explicitlyDifferentWasl.status, "inconsistent",
    "explicitly different wasl evidence remains a real qafiya disagreement");
  assert.equal(explicitlyDifferentWasl.waslStatus, "confirmed");
  assert.match(explicitlyDifferentWasl.message, /وصل الروي/u);
});

test("poem-level Basit cadence reads the darb parses, not the arud parses", () => {
  const verse = rule => ({ analysis: { candidates: [{ key: "basit", darbParses: [{ feet: [{ rule }] }] }] } });
  const makhbun = assessBasitPoemDarbConsistency(
    [verse("الخبن"), verse("الخبن"), verse("الخبن")],
    [{ ajuz: "الكتب" }, { ajuz: "اللعب" }, { ajuz: "الكسب" }]
  );
  assert.equal(makhbun.status, "consistent");
  assert.equal(makhbun.required, "الخبن");
  assert.match(makhbun.message, /فَعِلُنْ/);

  const maqtu = assessBasitPoemDarbConsistency(
    [verse("القطع"), verse("القطع")],
    [{ ajuz: "الكتاب" }, { ajuz: "الشباب" }]
  );
  assert.equal(maqtu.status, "consistent");
  assert.equal(maqtu.required, "القطع");
  assert.match(maqtu.message, /فَعْلُنْ/);

  const wrongRadif = assessBasitPoemDarbConsistency(
    [verse("القطع"), verse("القطع")],
    [{ ajuz: "الكتاب" }, { ajuz: "الكتب" }]
  );
  assert.equal(wrongRadif.status, "inconsistent-qafiya");
  assert.equal(wrongRadif.consistent, false);

  const mixed = assessBasitPoemDarbConsistency([verse("الخبن"), verse("القطع")]);
  assert.equal(mixed.status, "inconsistent");
  assert.equal(mixed.consistent, false);
});

test("one Basit verse alone does not trigger a false qafiya-consistency verdict", () => {
  const result = assessBasitPoemDarbConsistency([{
    analysis: { candidates: [{ key: "basit", darbParses: [{ feet: [{ rule: "الخبن" }] }] }] }
  }]);
  assert.equal(result.status, "insufficient-verses");
  assert.equal(result.consistent, null);
});
test("poem analysis handles an empty poem without inventing a meter", () => {
  const result = analyzePoem([]);
  assert.equal(result.status, "empty");
  assert.equal(result.meter, null);
});


test("scans a vocalized classical Tawil hemistich without missing-mark warnings", () => {
  const result = scanHemistich("قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ");
  assert.equal(result.ready, true, JSON.stringify(result.issues));
});

test("scans a vocalized classical Mutaqarib hemistich without missing-mark warnings", () => {
  const result = scanHemistich("أَخِي جَاوَزَ الظَّالِمُونَ الْمَدَى");
  assert.equal(result.ready, true, JSON.stringify(result.issues));
});


test("each meter template recognizes a valid base or required-variant pattern", () => {
  const remove = (pattern, index) => pattern.slice(0, index) + pattern.slice(index + 1);
  for (const meter of METER_CATALOG) {
    let pattern = meter.feet.map(key => FOOT_CATALOG[key].pattern).join("");
    if (meter.key === "mudari") {
      pattern = remove(FOOT_CATALOG.mafailun.pattern, 4) + FOOT_CATALOG.failatun_mafruq.pattern;
    } else if (meter.key === "muqtadib") {
      pattern = remove(FOOT_CATALOG.mafoolatu.pattern, 1) + FOOT_CATALOG.mustafilun.pattern;
    }
    const result = identifyMeters({ ready: true, pattern });
    assert.ok(
      result.candidates.some(candidate => candidate.key === meter.key),
      "لم يتعرف المحرك على الصورة الصحيحة لبحر " + meter.name
    );
  }
});


test("the exact supplied Tawil line selects مفاعلن after qabd on both verse ends", () => {
  const line = "قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ";
  const result = analyzeVerse(line, line);
  const tawil = result.candidates.find(candidate => candidate.key === "tawil");
  assert.ok(tawil, "the supplied verse should retain its Tawil match");

  for (const [side, parses] of [
    ["الصدر", tawil.arudParses],
    ["العجز", tawil.darbParses]
  ]) {
    const selected = parses.find(parse => parse.endingMode === "ishba");
    assert.ok(selected, side + ": expected the same isha reading shown in the scansion");
    const finalFoot = selected.feet.at(-1);
    assert.equal(finalFoot.rule, "القبض", side);
    assert.equal(finalFoot.actualName, "مفاعلن", side);
  }
});


test("Wafir cadence licensing separates full, regular majzu, and the pending Qistas square exception", () => {
  const base = FOOT_CATALOG.mafaalatun.pattern;
  const asab = base.slice(0, 4) + "0" + base.slice(5);
  const qataf = asab.slice(0, -2);
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });

  assert.ok(getMeterRuleLicense("wafir", "arud", "faulun", "القطف"));
  assert.ok(getMeterRuleLicense("wafir", "darb", "faulun", "القطف"));
  assert.ok(getMeterRuleLicense("wafir-majzu", "arud", "mafaalatun", "العصب"));
  assert.ok(getMeterRuleLicense("wafir-majzu", "darb", "mafaalatun", "العصب"));

  assert.equal(getMeterRuleLicense("wafir", "darb", "mafaalatun", "القطف"), null);
  assert.ok(getMeterRuleLicense("wafir-majzu", "darb", "mafaalatun", "القطف"));
  assert.equal(getMeterRuleLicense("wafir-majzu", "arud", "mafaalatun", "القطف"), null);
  assert.equal(getMeterRuleLicense("wafir-majzu", "hashw", "mafaalatun", "القطف"), null);

  const regularMajzu = identifyMeters(scan(base + asab), { meter: "wafir-majzu", role: "darb" });
  assert.ok(regularMajzu.candidates.some(candidate =>
    candidate.key === "wafir-majzu" && candidate.parses.some(parse => parse.feet.at(-1).rule === "العصب")
  ));

  const squareQataf = identifyMeters(scan(base + qataf), { meter: "wafir-majzu", role: "darb" });
  assert.ok(squareQataf.candidates.some(candidate =>
    candidate.key === "wafir-majzu" && candidate.parses.some(parse =>
      parse.feet.at(-1).rule === "القطف" && parse.feet.at(-1).location === "darb"
    )
  ), "Qistas's rare qataf witness is licensed only in the square Wafir darb");

  const full = identifyMeters(scan(base + base + FOOT_CATALOG.faulun.pattern), { meter: "wafir", role: "darb" });
  assert.ok(full.candidates.some(candidate =>
    candidate.key === "wafir" && candidate.parses.some(parse => parse.feet.at(-1).rule === "القطف")
  ));
});

test("recognizes Ahmed Shawqi's well-known verse as Wafir", () => {
  const result = analyzeVerse(
    "وَمَا نَيْلُ الْمَطَالِبِ بِالتَّمَنِّي",
    "وَلَكِنْ تُؤْخَذُ الدُّنْيَا غِلَابًا"
  );
  assert.ok(result.candidates.some(candidate => candidate.key === "wafir"), JSON.stringify({
    sadrPattern: result.sadr?.pattern,
    ajuzPattern: result.ajuz?.pattern,
    ajuzReadings: result.ajuz?.readings?.map(reading => ({mode:reading.mode,pattern:reading.pattern})),
    ajuzTrace: result.ajuz?.trace?.map(unit => ({bit:unit.bit,letter:unit.letter,reason:unit.reason,wordIndex:unit.wordIndex,vowel:unit.vowel})),
    ajuzWords: result.ajuz?.words,
    candidates: result.candidates.map(candidate => candidate.key),
    sadrIssues: result.sadr?.issues,
    ajuzIssues: result.ajuz?.issues
  }));
});

test("a classical Wafir example is found as a possible shared meter", () => {
  const result = analyzeVerse(
    "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ"
  );
  assert.ok(result.candidates.some(candidate => candidate.key === "wafir"));
});


test("offers pause, connected, and isba readings when a final short vowel allows them", () => {
  const result = scanHemistich("مَرُومِ");
  assert.deepEqual(result.readings.map(reading => reading.mode), ["pause", "connected", "ishba"]);
});


test("near-match diagnostics show differences without declaring a broken meter", () => {
  const result = identifyMeters(
    { ready: true, pattern: "11101101110110111011101" },
    { meter: "kamil" }
  );
  assert.equal(result.status, "no-exact-match");
  assert.equal(result.nearMatches[0].key, "kamil");
  assert.ok(result.nearMatches[0].differences.length > 0);
});


test("poem-level analysis identifies the dominant meter from a verified sample verse", () => {
  const report = analyzePoem([[
    "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ"
  ]]);
  assert.equal(report.meterKey, "wafir");
  assert.equal(report.supportingVerses, 1);
});


test("drops prefixed hamzat al-wasl and handles solar assimilation in attached articles", () => {
  const result = scanHemistich("وَالشَّمْسُ", { pauseAtEnd: false });
  assert.equal(result.ready, true, JSON.stringify(result.issues));
  assert.equal(result.pattern, "10101");
});

test("keeps the pronounced lam in an attached moon-letter article", () => {
  const result = scanHemistich("وَالْقَمَرُ", { pauseAtEnd: false });
  assert.equal(result.ready, true, JSON.stringify(result.issues));
  assert.equal(result.pattern, "10111");
});

test("drops prefixed hamzat al-wasl in a verb without confusing it with hamza qat", () => {
  const result = scanHemistich("وَاسْتَخْرَجَ", { pauseAtEnd: false });
  assert.equal(result.ready, true, JSON.stringify(result.issues));
  assert.equal(result.pattern, "101011");
});

test("does not silently accept an unvocalized attached prefix", () => {
  const result = scanHemistich("والشَّمْسُ", { pauseAtEnd: false });
  assert.equal(result.ready, false);
  assert.ok(result.issues.some(issue => issue.code === "MISSING_VOWEL"));
});

test("Tawil allows qabd in arud and deletion only in darb", () => {
  const tawil = METER_CATALOG.find(item => item.key === "tawil");
  const base = tawil.feet.map(key => FOOT_CATALOG[key].pattern);
  const arudPattern = base.slice(0, -1).join("") + base.at(-1).slice(0, 4) + base.at(-1).slice(5);
  const darbPattern = base.slice(0, -1).join("") + base.at(-1).slice(0, -2);
  const arud = identifyMeters(
    { ready: true, pattern: arudPattern, readings: [{ mode: "given", pattern: arudPattern }] },
    { meter: "tawil", role: "arud" }
  );
  const darb = identifyMeters(
    { ready: true, pattern: darbPattern, readings: [{ mode: "given", pattern: darbPattern }] },
    { meter: "tawil", role: "darb" }
  );
  assert.ok(arud.candidates.some(candidate => candidate.key === "tawil"));
  assert.ok(darb.candidates.some(candidate => candidate.key === "tawil"));
  assert.ok(darb.candidates.some(candidate => candidate.parses.some(parse => parse.feet.at(-1).rule === "الحذف")));
  const wrongRole = identifyMeters(
    { ready: true, pattern: darbPattern, readings: [{ mode: "given", pattern: darbPattern }] },
    { meter: "tawil", role: "arud" }
  );
  assert.equal(wrongRole.candidates.length, 0, "a darb-only cadence is not licensed as arud");
});


test("Tawil hashw accepts its attested optional changes but never combines qabd and kaff", () => {
  const meter = METER_CATALOG.find(item => item.key === "tawil");
  const base = meter.feet.map(key => FOOT_CATALOG[key].pattern);
  const remove = (pattern, index) => pattern.slice(0, index) + pattern.slice(index + 1);
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const qabdFaulun = remove(base[0], 4) + base.slice(1).join("");
  const qabdMafailun = base[0] + remove(base[1], 4) + base.slice(2).join("");
  const kaffMafailun = base[0] + remove(base[1], 6) + base.slice(2).join("");
  for (const pattern of [qabdFaulun, qabdMafailun, kaffMafailun]) {
    const result = identifyMeters(scan(pattern), { meter: "tawil", role: "arud" });
    assert.ok(result.candidates.some(candidate => candidate.key === "tawil"));
  }
  const combined = base[0] + remove(remove(base[1], 4), 5) + base.slice(2).join("");
  const invalid = identifyMeters(scan(combined), { meter: "tawil", role: "arud" });
  assert.equal(invalid.candidates.length, 0, "qabd and kaff cannot co-occur in one mafailun");
});

test("mudari monitoring requires exactly one of qabd or kaff in the opening mafailun", () => {
  const remove = (pattern, index) => pattern.slice(0, index) + pattern.slice(index + 1);
  const first = FOOT_CATALOG.mafailun.pattern;
  const final = FOOT_CATALOG.failatun_mafruq.pattern;
  const qabdPattern = remove(first, 4) + final;
  const kaffPattern = remove(first, 6) + final;
  const unchangedPattern = first + final;
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const qabd = identifyMeters(scan(qabdPattern), { meter: "mudari", role: "arud" });
  const kaff = identifyMeters(scan(kaffPattern), { meter: "mudari", role: "arud" });
  const unchanged = identifyMeters(scan(unchangedPattern), { meter: "mudari", role: "arud" });
  assert.ok(qabd.candidates.some(candidate => candidate.key === "mudari"));
  assert.ok(kaff.candidates.some(candidate => candidate.key === "mudari"));
  assert.equal(unchanged.candidates.length, 0);
});

test("mudari allows kaff in fail-latun-mafruq at arud but not at darb", () => {
  const remove = (pattern, index) => pattern.slice(0, index) + pattern.slice(index + 1);
  const first = remove(FOOT_CATALOG.mafailun.pattern, 4);
  const finalKaff = remove(FOOT_CATALOG.failatun_mafruq.pattern, 6);
  const pattern = first + finalKaff;
  const scan = { ready: true, pattern, readings: [{ mode: "given", pattern }] };
  assert.ok(identifyMeters(scan, { meter: "mudari", role: "arud" }).candidates.some(c => c.key === "mudari"));
  assert.equal(identifyMeters(scan, { meter: "mudari", role: "darb" }).candidates.length, 0);
});

test("muqtadib monitoring requires khabn or tayy, and its ending must be tayy", () => {
  const remove = (pattern, index) => pattern.slice(0, index) + pattern.slice(index + 1);
  const first = FOOT_CATALOG.mafoolatu.pattern;
  const final = FOOT_CATALOG.mustafilun.pattern;
  const khabnAndTayy = remove(first, 1) + remove(final, 3);
  const unchangedFirst = first + remove(final, 3);
  const unchangedEnding = remove(first, 1) + final;
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  assert.ok(identifyMeters(scan(khabnAndTayy), { meter: "muqtadib", role: "arud" }).candidates.some(c => c.key === "muqtadib"));
  assert.equal(identifyMeters(scan(unchangedFirst), { meter: "muqtadib", role: "arud" }).candidates.length, 0);
  assert.equal(identifyMeters(scan(unchangedEnding), { meter: "muqtadib", role: "arud" }).candidates.length, 0);
});

test("mutaqarib thalm and tharm are recognized only at the opening foot of sadr", () => {
  const base = FOOT_CATALOG.faulun.pattern;
  const thalm = base.slice(1);
  const qabd = base.slice(0, -1);
  const tharm = qabd.slice(1);
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });

  const fullThalmPattern = thalm + base + base + base;
  const fullThalm = identifyMeters(scan(fullThalmPattern), { meter: "mutaqarib", role: "arud" });
  const fullThalmParse = fullThalm.candidates.find(candidate => candidate.key === "mutaqarib")
    ?.parses.find(parse => parse.feet[0]?.rule === "الثلم");
  assert.ok(fullThalmParse, "full mutaqarib opening thalm");
  assert.equal(fullThalmParse.feet[0].actualName, "عَوْلُنْ");

  const fullTharmPattern = tharm + base + base + base;
  const fullTharm = identifyMeters(scan(fullTharmPattern), { meter: "mutaqarib", role: "arud" });
  const fullTharmParse = fullTharm.candidates.find(candidate => candidate.key === "mutaqarib")
    ?.parses.find(parse => parse.feet[0]?.rule === "الثرم");
  assert.ok(fullTharmParse, "full mutaqarib opening tharm");
  assert.equal(fullTharmParse.feet[0].actualName, "عَوْلُ");

  const ibtida = identifyMeters(scan(fullThalmPattern), { meter: "mutaqarib", role: "darb" });
  assert.ok(ibtida.candidates.some(candidate => candidate.parses.some(parse => parse.feet[0]?.rule === "الثلم")),
    "Qistas records a minority allowance for kharm in the opening of ajuz");

  const laterFootPattern = base + thalm + base + base;
  const laterFoot = identifyMeters(scan(laterFootPattern), { meter: "mutaqarib", role: "arud" });
  assert.equal(laterFoot.candidates.some(candidate =>
    candidate.parses.some(parse => parse.feet.some(foot => foot.rule === "الثلم" || foot.rule === "الثرم"))
  ), false, "kharm is not licensed in later feet");

  const majzuPattern = thalm + base + base.slice(0, -2);
  const majzu = identifyMeters(scan(majzuPattern), { meter: "mutaqarib-majzu", role: "arud" });
  assert.ok(majzu.candidates.some(candidate =>
    candidate.parses.some(parse => parse.feet[0]?.rule === "الثلم")
  ), "the same opening restriction is supported in the majzu template");

  const majzuIbtidaPattern = thalm + base + base.slice(0, -2);
  const majzuIbtida = identifyMeters(scan(majzuIbtidaPattern), { meter: "mutaqarib-majzu", role: "darb" });
  assert.ok(majzuIbtida.candidates.some(candidate =>
    candidate.parses.some(parse => parse.feet[0]?.rule === "الثلم")
  ), "Qistas preserves the minority kharm allowance in the majzu ibtida");
});

test("mutaqarib majzu applies the Khalil preceding-foot restriction before deleted or abtar darb", () => {
  const base = FOOT_CATALOG.faulun.pattern;
  const qabd = base.slice(0, -1);
  const endings = [base.slice(0, -2), "10"];
  for (const ending of endings) {
    const invalid = base + qabd + ending;
    const result = identifyMeters(
      { ready: true, pattern: invalid, readings: [{ mode: "given", pattern: invalid }] },
      { meter: "mutaqarib-majzu", role: "darb" }
    );
    assert.equal(result.candidates.length, 0, "the foot before this darb must remain salim");
  }
});


test("recognizes the fully vocalized real-word majzu Mutaqarib witness through the complete scanner", () => {
  // The feet transcribed for this teaching witness are:
  // sadr: فعولن فعولن فعلْ; ajuz: فعول فعولن فعلْ.
  const sadr = "بَلَى إِنَّ لِي سَيِّدًا";
  const ajuz = "مَوَاهِبُهُ أَكْثَرُ";
  const result = analyzeVerse(sadr, ajuz);

  assert.equal(result.sadr.ready, true, JSON.stringify(result.sadr.issues));
  assert.equal(result.ajuz.ready, true, JSON.stringify(result.ajuz.issues));
  assert.equal(result.sadr.pattern, "1101011010110");
  assert.ok(result.ajuz.readings.some(reading => reading.pattern === "110111010110"),
    JSON.stringify(result.ajuz.readings.map(reading => ({ mode: reading.mode, pattern: reading.pattern }))));
  const candidate = result.candidates.find(item => item.key === "mutaqarib-majzu");
  assert.ok(candidate, JSON.stringify({
    sadr: result.sadr.pattern,
    ajuz: result.ajuz.pattern,
    sadrCandidates: result.sadr.identification.candidates.map(item => item.key),
    ajuzCandidates: result.ajuz.identification.candidates.map(item => item.key)
  }));
  assert.ok(candidate.arudParses.some(parse => parse.feet.at(-1)?.actualName === "فَعَلْ"),
    "the deleted arud must be displayed explicitly as فَعَلْ");
  assert.ok(candidate.darbParses.some(parse =>
    parse.feet[0]?.rule === "القبض" && parse.feet[0]?.actualName === "فَعُول"
    && parse.feet.at(-1)?.actualName === "فَعَلْ"
  ), "the ajuz qabd and deleted darb must be named as فعول and فعلْ");
});

test("Ramal full and majzu templates recognize their distinct source-attested cadences", () => {
  const base = FOOT_CATALOG.failatun.pattern;
  const khabn = base.slice(0, 1) + base.slice(2);
  const deleted = base.slice(0, -2);
  const deletedKhabn = deleted.slice(0, 1) + deleted.slice(2);
  const maqsur = base.slice(0, -2) + "0";
  const musabbagh = base + "0";
  const kaf = base.slice(0, -1);
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });
  const hasRule = (result, key, rule) => result.candidates.some(candidate =>
    candidate.key === key && candidate.parses.some(parse => parse.feet.at(-1).rule === rule)
  );

  const fullArud = identifyMeters(scan(base + base + deleted), { meter: "ramal", role: "arud" });
  assert.ok(hasRule(fullArud, "ramal", "الحذف"));
  const fullArudMakhbun = identifyMeters(scan(base + base + deletedKhabn), { meter: "ramal", role: "arud" });
  assert.ok(hasRule(fullArudMakhbun, "ramal", "الحذف والخبن"),
    "full Ramal arud accepts the source-attested deleted-and-makhbun form فَعِلُنْ");

  const fullDarbQasr = identifyMeters(scan(base + base + maqsur), { meter: "ramal", role: "darb" });
  assert.ok(hasRule(fullDarbQasr, "ramal", "القصر"));
  assert.ok(fullDarbQasr.candidates.some(candidate =>
    candidate.key === "ramal" && candidate.parses.some(parse => parse.feet.at(-1).actualName === "فَاعِلَانْ")
  ), "the maqsur full Ramal darb is named فاعلان");

  const maqsurKhabn = maqsur.slice(0, 1) + maqsur.slice(2);
  const fullDarbMaqsurKhabn = identifyMeters(scan(base + base + maqsurKhabn), { meter: "ramal", role: "darb" });
  assert.ok(hasRule(fullDarbMaqsurKhabn, "ramal", "القصر والخبن"));
  assert.ok(fullDarbMaqsurKhabn.candidates.some(candidate =>
    candidate.key === "ramal" && candidate.parses.some(parse => parse.feet.at(-1).actualName === "فَعِلَانْ")
  ));

  const fullDarbDeleted = identifyMeters(scan(base + base + deleted), { meter: "ramal", role: "darb" });
  assert.ok(hasRule(fullDarbDeleted, "ramal", "الحذف"));
  const fullDarbDeletedKhabn = identifyMeters(scan(base + base + deletedKhabn), { meter: "ramal", role: "darb" });
  assert.ok(hasRule(fullDarbDeletedKhabn, "ramal", "الحذف والخبن"));

  const fullDarbKhabnPattern = base + base + khabn;
  const darbKhabnLicense = getMeterRuleLicense("ramal", "darb", "failatun", "الخبن");
  assert.ok(darbKhabnLicense, "the Ramal darb khabn tuple must be licensed by the form table");
  const fullDarbKhabn = identifyMeters(scan(fullDarbKhabnPattern), { meter: "ramal", role: "darb" });
  assert.ok(hasRule(fullDarbKhabn, "ramal", "الخبن"),
    "khabn is permitted in the darb, as in all Ramal feet; " + JSON.stringify({
      pattern: fullDarbKhabnPattern,
      candidates: fullDarbKhabn.candidates.map(candidate => ({
        key: candidate.key,
        feet: candidate.parses.slice(0,4).map(parse => parse.feet.map(foot => ({pattern:foot.actual,rule:foot.rule,location:foot.location})))
      })),
      nearMatches: fullDarbKhabn.nearMatches?.map(item=>({key:item.key,expected:item.expectedPattern,distance:item.distance}))
    }));
  assert.ok(fullDarbKhabn.candidates.some(candidate =>
    candidate.key === "ramal" && candidate.parses.some(parse => parse.feet.at(-1).actualName === "فَعِلاتُنْ")
  ));
  const invalidKafDarb = identifyMeters(scan(base + base + kaf), { meter: "ramal", role: "darb" });
  assert.equal(invalidKafDarb.candidates.length, 0,
    "kaf is excluded from the full Ramal darb");

  const majzuArud = identifyMeters(scan(base + khabn), { meter: "ramal-majzu", role: "arud" });
  assert.ok(hasRule(majzuArud, "ramal-majzu", "الخبن"));
  const majzuMusabbagh = identifyMeters(scan(base + musabbagh), { meter: "ramal-majzu", role: "darb" });
  assert.ok(hasRule(majzuMusabbagh, "ramal-majzu", "التسبيغ"));
  const majzuDeleted = identifyMeters(scan(base + deleted), { meter: "ramal-majzu", role: "darb" });
  assert.ok(hasRule(majzuDeleted, "ramal-majzu", "الحذف"));

  const invalidFullArud = identifyMeters(scan(base + base + base), { meter: "ramal", role: "arud" });
  assert.equal(invalidFullArud.candidates.length, 0);
  const tasriArud = identifyMeters(scan(base + base + base), { meter: "ramal", role: "arud", allowRamalTasri: true });
  assert.ok(hasRule(tasriArud, "ramal", "سالمة"));
});

test("Ramal khabn, kaf, and shakl expose their named feet in both forms", () => {
  const base = FOOT_CATALOG.failatun.pattern;
  const khabn = base.slice(0, 1) + base.slice(2);
  const kaf = base.slice(0, -1);
  const shape = khabn.slice(0, -1);
  const deleted = base.slice(0, -2);
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });

  const fullKaf = identifyMeters(scan(kaf + base + deleted), { meter: "ramal", role: "arud" });
  assert.ok(fullKaf.candidates.some(candidate =>
    candidate.key === "ramal" && candidate.parses.some(parse => parse.feet[0].actualName === "فَاعِلاتُ")
  ));

  const fullShape = identifyMeters(scan(shape + base + deleted), { meter: "ramal", role: "arud" });
  assert.ok(fullShape.candidates.some(candidate =>
    candidate.key === "ramal" && candidate.parses.some(parse => parse.feet[0].actualName === "فَعِلاتُ")
  ));

  const majzuKhabn = identifyMeters(scan(base + khabn), { meter: "ramal-majzu", role: "arud" });
  assert.ok(majzuKhabn.candidates.some(candidate =>
    candidate.key === "ramal-majzu" && candidate.parses.some(parse =>
      parse.feet.at(-1).rule === "الخبن" && parse.feet.at(-1).actualName === "فَعِلاتُنْ"
    )
  ));
});

test("Ramal full cadence pairs follow the documented arud-to-darb matrix", () => {
  const parse = rule => ({ feet: [{ rule }] });
  const allowed = [
    ["الحذف", "سالمة"],
    ["الحذف", "الخبن"],
    ["الحذف", "القصر"],
    ["الحذف", "القصر والخبن"],
    ["الحذف", "الحذف"],
    ["الحذف", "الحذف والخبن"],
    ["الحذف والخبن", "الحذف والخبن"]
  ];
  for (const [arud, darb] of allowed) {
    assert.equal(areRamalFullCadenceParsesCompatible(parse(arud), parse(darb)), true, arud + " / " + darb);
  }
  assert.equal(areRamalFullCadenceParsesCompatible(parse("سالمة"), parse("سالمة"), { allowTasri: true }), true);
  assert.equal(areRamalFullCadenceParsesCompatible(parse("سالمة"), parse("الخبن"), { allowTasri: true }), true,
    "opening tasri may retain the source-licensed makhbun darb shown in the supplied Mutanabbi scansion");
  assert.equal(areRamalFullCadenceParsesCompatible(parse("سالمة"), parse("الحذف"), { allowTasri: true }), true);
  assert.equal(areRamalFullCadenceParsesCompatible(parse("سالمة"), parse("الخبن"), { allowTasri: false }), false);
  assert.equal(areRamalFullCadenceParsesCompatible(parse("سالمة"), parse("سالمة")), false);
  assert.equal(areRamalFullCadenceParsesCompatible(parse("الحذف والخبن"), parse("الحذف")), false);
  assert.equal(areRamalFullCadenceParsesCompatible(parse("الحذف"), parse("الخبن")), true);
});

test("Ramal scanner enforces mu'aqaba when khabn is combined with deletion or qasr", () => {
  const base = FOOT_CATALOG.failatun.pattern;
  const kaf = base.slice(0, -1);
  const deleted = base.slice(0, -2);
  const deletedKhabn = deleted.slice(0, 1) + deleted.slice(2);
  const maqsur = base.slice(0, -2) + "0";
  const maqsurKhabn = maqsur.slice(0, 1) + maqsur.slice(2);
  const scan = pattern => ({ ready: true, pattern, readings: [{ mode: "given", pattern }] });

  const forbiddenArud = identifyMeters(
    scan(base + kaf + deletedKhabn),
    { meter: "ramal", role: "arud" }
  );
  assert.equal(forbiddenArud.candidates.length, 0,
    "a kaf foot cannot precede a deleted-and-makhbun arud");

  const validArud = identifyMeters(
    scan(base + base + deletedKhabn),
    { meter: "ramal", role: "arud" }
  );
  assert.ok(validArud.candidates.some(candidate =>
    candidate.key === "ramal" && candidate.parses.some(parse =>
      parse.feet.at(-1).rule === "الحذف والخبن"
    )
  ), "the compound arud remains valid when the previous foot is not makfuf");

  const forbiddenDarb = identifyMeters(
    scan(base + kaf + maqsurKhabn),
    { meter: "ramal", role: "darb" }
  );
  assert.equal(forbiddenDarb.candidates.length, 0,
    "a kaf foot cannot precede a maqsur-and-makhbun darb");

  const validDarb = identifyMeters(
    scan(base + base + maqsurKhabn),
    { meter: "ramal", role: "darb" }
  );
  assert.ok(validDarb.candidates.some(candidate =>
    candidate.key === "ramal" && candidate.parses.some(parse =>
      parse.feet.at(-1).rule === "القصر والخبن"
    )
  ), "the compound darb remains valid when the previous foot is not makfuf");
});

test("Ramal sound arud is enabled only for the first-verse Mutanabbi tasri witness", () => {
  const verse = {
    sadr: "إِنَّمَا بَدْرُ بْنُ عَمَّارٍ سَحَابُ",
    ajuz: "هَطِلٌ فِيهِ ثَوَابٌ وَعِقَابُ"
  };
  const sadrReadings = scanHemistich(verse.sadr).readings.map(reading => reading.pattern);
  const ajuzReadings = scanHemistich(verse.ajuz).readings.map(reading => reading.pattern);
  assert.ok(sadrReadings.includes(FOOT_CATALOG.failatun.pattern.repeat(3)),
    "the fully vocalized opening hemistich must scan to three sound Ramal feet: " + sadrReadings.join(", "));
  const khabnPattern = FOOT_CATALOG.failatun.pattern.slice(0, 1) + FOOT_CATALOG.failatun.pattern.slice(2);
  assert.ok(ajuzReadings.includes(khabnPattern.repeat(3)),
    "the supplied Mutanabbi example scans its second hemistich as three makhbun Ramal feet: " + ajuzReadings.join(", "));
  const rhyme = assessBasitTasriRhyme(verse.sadr, verse.ajuz);
  assert.equal(rhyme.compatible, true, JSON.stringify(rhyme));

  const firstVerse = analyzeVerse(verse.sadr, verse.ajuz, { allowRamalTasri: true });
  assert.ok(firstVerse.candidates.some(candidate => candidate.key === "ramal"), JSON.stringify({
    sadrPattern: firstVerse.sadr?.pattern,
    ajuzPattern: firstVerse.ajuz?.pattern,
    sadrCandidates: firstVerse.sadr?.identification?.candidates?.map(item => item.key),
    ajuzCandidates: firstVerse.ajuz?.identification?.candidates?.map(item => item.key),
    tasri: firstVerse.tasriAssessment
  }));

  const laterVerse = analyzeVerse(verse.sadr, verse.ajuz, { allowRamalTasri: false });
  assert.equal(laterVerse.candidates.some(candidate => candidate.key === "ramal"), false,
    "a sound arud must not be accepted outside the opening tasri");
});


test("طبقة التطبيع تحول لفظ الجلالة إلى رسمه العروضي المحدد قبل التقطيع العام", () => {
  const initial = scanHemistich("اللهُ", { pauseAtEnd: false });
  assert.equal(initial.ready, true, JSON.stringify(initial.issues));
  assert.equal(initial.normalized, "اللْاَاهُ");
  assert.equal(initial.pattern, "10101");
  assert.deepEqual(initial.trace.map(unit => unit.bit), ["1", "0", "1", "0", "1"]);
  assert.ok(initial.normalizationChanges.some(change => change.id === "allah"));

  const connected = scanHemistich("مِنَ اللهِ", { pauseAtEnd: false });
  assert.equal(connected.ready, true, JSON.stringify(connected.issues));
  assert.equal(connected.normalized, "مِنَ اللْاَاهُ");
  assert.equal(connected.pattern, "110101");
  assert.ok(connected.normalizationChanges.some(change => change.normalized === "اللْاَاهُ"));
});

test("الرسم العروضي المحدد للفظ الجلالة يبقى حرفيا دون إضافة أو حذف", () => {
  const exact = "اللْاَاهُ";
  const analysis = scanHemistich(exact, { pauseAtEnd: false });
  assert.equal(analysis.ready, true, JSON.stringify(analysis.issues));
  assert.equal(analysis.sourceNormalized, exact);
  assert.equal(analysis.normalized, exact);
  assert.deepEqual(analysis.trace.map(unit => [unit.bit, unit.reason]), [
    ["1", "hamzat-wasl-at-start"],
    ["0", "allah-exact-form-lam-sukun"],
    ["1", "allah-exact-form-fatha-alif"],
    ["0", "allah-exact-form-long-alif"],
    ["1", "allah-haa-vowel"]
  ]);
  assert.equal(analysis.pattern, "10101");
});

test("تطبيع لفظ الجلالة يحفظ همزة القطع والجر والإضافة إلى الواو", () => {
  const hamzaQat = scanHemistich("أَللهُ", { pauseAtEnd: false });
  assert.equal(hamzaQat.ready, true, JSON.stringify(hamzaQat.issues));
  assert.equal(hamzaQat.normalized, "أَلَّاهُ");
  assert.equal(hamzaQat.pattern, "10101");
  assert.equal(hamzaQat.trace[0].letter, "أ");

  const jar = scanHemistich("لِله", { pauseAtEnd: false });
  assert.equal(jar.ready, true, JSON.stringify(jar.issues));
  assert.equal(jar.normalized, "لِلَّاهِ");
  assert.equal(jar.pattern, "10101");

  const conjunctionAndJar = scanHemistich("وَلِلَّهِ", { pauseAtEnd: false });
  assert.equal(conjunctionAndJar.ready, true, JSON.stringify(conjunctionAndJar.issues));
  assert.equal(conjunctionAndJar.normalized, "وَلِلَّاهِ");
  assert.equal(conjunctionAndJar.pattern, "110101");
});

test("الأشكال الملحقة بلفظ الجلالة تمر عبر القاموس قبل القاعدة العامة", () => {
  for (const [source, normalized, expected] of [
    ["وَاللَّهُ", "وَلَّاهُ", "10101"],
    ["بِاللَّهِ", "بِلَّاهِ", "10101"],
    ["تَاللَّهِ", "تَلَّاهِ", "10101"],
    ["اللهمَّ", "اَلَّاهُمَّ", "1010101"],
    ["اللهو", "اَلَّاهُو", "101010"]
  ]) {
    const analysis = scanHemistich(source, { pauseAtEnd: false });
    assert.equal(analysis.ready, true, source + ": " + JSON.stringify(analysis.issues));
    assert.equal(analysis.normalized, normalized, source);
    assert.equal(analysis.pattern, expected, source);
  }
});

test("يا الله تقصر ألف النداء قبل لام الجلالة الساكنة وفق الاستثناء المعجمي", () => {
  const vocative = scanHemistich("يَا اللهُ", { pauseAtEnd: false });
  assert.equal(vocative.ready, true, JSON.stringify(vocative.issues));
  assert.equal(vocative.normalized, "يَ اللْاَاهُ");
  assert.equal(vocative.pattern, "10101");
  assert.ok(vocative.normalizationChanges.some(change => change.id === "vocative-ya-shortening"));
});

test("قاموس الألفات المحذوفة رسما يثبت المد في الكلمات الشائعة", () => {
  const cases = [
    ["هذا", "هَاذَا", "1010"],
    ["هذه", "هَاذِهِ", "1011"],
    ["هؤلاء", "هَاؤُلَاءِ", "101101"],
    ["ذلك", "ذَالِكَ", "1011"],
    ["طه", "طَاهَا", "1010"],
    ["لكن", "لَاكِنْ", "1010"],
    ["لَكِنَّ", "لَاكِنْنَ", "10101"],
    ["الرحمنُ", "الرْرَحْمَانُ", "1010101"]
  ];

  for (const [source, normalized, expected] of cases) {
    const analysis = scanHemistich(source, { pauseAtEnd: false });
    assert.equal(analysis.ready, true, source + ": " + JSON.stringify(analysis.issues));
    assert.equal(analysis.normalized, normalized, source);
    assert.equal(analysis.pattern, expected, source);
  }
});


test("يعتمد التقطيع الصيغ الصوتية المصححة للكلمات الخمس", () => {
  const cases = [
    ["ذَيَّاكَ", "ذَيْيَاكَ", "10101"],
    ["إلهي", "إِلَاهِي", "11010"],
    ["كذلك", "كَذَالِكَ", "11011"],
    ["لكنَّ", "لَاكِنْنَ", "10101"],
    ["الرحمن", "الرْرَحْمَانُ", "1010101"]
  ];

  for (const [source, normalized, expected] of cases) {
    const analysis = scanHemistich(source, { pauseAtEnd: false });
    assert.equal(analysis.ready, true, source + ": " + JSON.stringify(analysis.issues));
    assert.equal(analysis.normalized, normalized, source);
    assert.equal(analysis.pattern, expected, source);
  }
});

test("التطبيع لا يمدد الكلمات خارج مفردات القاموس ولا يغير شدة الحروف العادية", () => {
  const ordinary = scanHemistich("بّ", { pauseAtEnd: false });
  assert.equal(ordinary.ready, false);
  assert.ok(ordinary.issues.some(issue => issue.code === "MISSING_VOWEL" && issue.letter === "ب"));
  const ordinaryVocalized = scanHemistich("بَّ", { pauseAtEnd: false });
  assert.equal(ordinaryVocalized.ready, true, JSON.stringify(ordinaryVocalized.issues));
  assert.equal(ordinaryVocalized.pattern, "01");
});


test("القاموس لا يكرر الألف إذا كانت الألف الخنجرية مكتوبة بالفعل", () => {
  const cases = [
    ["هٰذا", "هَٰذَا", "1010", 1],
    ["هٰذه", "هَٰذِهِ", "1011", 0],
    ["ذٰلك", "ذَٰلِكَ", "1011", 0],
    ["طٰه", "طَٰهَا", "1010", 1],
    ["طٰهٰ", "طَٰهَٰ", "1010", 0],
    ["هٰؤلاء", "هَٰؤُلَاءِ", "101101", 1]
  ];
  for (const [source, normalized, expected, longVowels] of cases) {
    const analysis = scanHemistich(source, { pauseAtEnd: false });
    assert.equal(analysis.ready, true, source + ": " + JSON.stringify(analysis.issues));
    assert.equal(analysis.normalized, normalized, source);
    assert.equal(analysis.pattern, expected, source);
    assert.equal(analysis.trace.filter(unit => unit.reason === "long-vowel").length, longVowels, source);
  }
});


test("Madid preserves the sourced musaddas forms and the exact Qistas deleted-arud / abtar-darb witness", () => {
  const madid = METER_CATALOG.find(item => item.key === "madid");
  assert.ok(madid);
  assert.equal(madid.form, "مجزوء");
  assert.match(madid.formNote, /القسطاس.*مسدسة/u);

  const arudLicense = getMeterRuleLicense("madid", "arud", "failatun", "الحذف");
  const darbLicense = getMeterRuleLicense("madid", "darb", "failatun", "البتر");
  assert.equal(arudLicense?.status, "source-attested-pending-scan-cross-check");
  assert.equal(darbLicense?.status, "source-attested-pending-scan-cross-check");
  assert.ok(arudLicense.evidenceIds.includes("qistas-madid-mahdhuf-arud-abtar-darb-p106"));
  assert.ok(darbLicense.evidenceIds.includes("qistas-madid-mahdhuf-arud-abtar-darb-p106"));

  const sadrPattern = "1011010" + "10110" + "10110";
  const ajuzPattern = "1011010" + "10110" + "1010";
  const sadr = identifyMeters(
    { ready: true, pattern: sadrPattern, readings: [{ mode: "book-transcription", pattern: sadrPattern }] },
    { meter: "madid", role: "arud" }
  );
  const ajuz = identifyMeters(
    { ready: true, pattern: ajuzPattern, readings: [{ mode: "book-transcription", pattern: ajuzPattern }] },
    { meter: "madid", role: "darb" }
  );
  assert.ok(sadr.candidates.some(candidate =>
    candidate.parses.some(parse =>
      parse.feet.map(foot => foot.rule).join("|") === "سالمة|سالمة|الحذف"
    )
  ), "the صدر must end with the licensed حذف form");
  assert.ok(ajuz.candidates.some(candidate =>
    candidate.parses.some(parse =>
      parse.feet.map(foot => foot.rule).join("|") === "سالمة|سالمة|البتر"
    )
  ), "the عجز must end with the licensed بتر form");

  const verse = analyzeVerse(
    "إِنَّمَا الذَّلْفَاءُ يَاقُوتَةٌ",
    "أُخْرِجَتْ مِنْ كِيسِ دِهْقَانِ"
  );
  assert.equal(verse.sadr.ready, true, JSON.stringify(verse.sadr.issues));
  assert.equal(verse.ajuz.ready, true, JSON.stringify(verse.ajuz.issues));
  const candidate = verse.candidates.find(item => item.key === "madid");
  assert.ok(candidate, "the supplied, fully vocalized witness must resolve to Madid");
  assert.ok(candidate.cadencePairs.some(pair =>
    pair.arudParse.feet.at(-1).rule === "الحذف"
      && pair.darbParse.feet.at(-1).rule === "البتر"
  ), "the verse must match the exact source-attested cadence pair");
  const finalReading = verse.ajuz.readings.find(reading => reading.mode === "ishba");
  assert.ok(finalReading, "the final kasra may have an explicit rhyme-extension reading");
  assert.ok(finalReading.trace.some(unit =>
    unit.reason === "ishba-extension" && unit.letter === "ي"
  ), "the final kasra is extended by a non-written release yā'");

  const witness = METER_CATALOG.find(item => item.key === "madid");
  assert.equal(witness.formNote.includes("عتيق"), true,
    "the source-dependent difference between musaddas/majzu and Ateeq's tām terminology must remain visible");
});
