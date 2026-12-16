import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeArabicText,
  scanHemistich,
  inspectVocalization,
  splitArabicGraphemes,
  analyzeProsodyInput,
  analyzeHemistich,
  analyzeVerse,
  analyzePoem,
  METER_CATALOG,
  PROSODY_RULE_GUIDE
} from "./anwar-prosody-engine.js";
import { assessVerseMeterForm } from "./anwar-prosody-mentor.js";

test("normalizes common Arabic letter variants without deleting tashkeel", () => {
  assert.equal(normalizeArabicText("آمَنَ، أُولَى"), "آمَنَ أُولَى");
});

test("scans madda alif as a moving hamza followed by a long-vowel sukūn (/0)", () => {
  const result = scanHemistich("آ", { pauseAtEnd: false });
  assert.equal(result.normalized, "أَا");
  assert.equal(result.pattern, "10");
  assert.deepEqual(
    result.trace.map(({ bit, reason }) => ({ bit, reason })),
    [
      { bit: "1", reason: "short-vowel" },
      { bit: "0", reason: "long-vowel" }
    ]
  );
  assert.equal(result.issues.length, 0);
  assert.equal(result.normalizationChanges[0]?.id, "madda-alif-phonetic-spelling");
});

test("does not treat unvocalized input as ready for a metre verdict", () => {
  const result = inspectVocalization("ولقد ذكرتك");
  assert.equal(result.status, "needs-review");
});

test("partial tashkeel is explicitly not claimed to be complete", () => {
  const result = inspectVocalization("وَلقد ذكرتك");
  assert.equal(result.status, "needs-review");
  assert.ok(result.issueCount > 0);
  assert.match(result.warning, /ضبط/);
});

test("keeps shadda and vowel marks attached to their base letter", () => {
  assert.deepEqual(splitArabicGraphemes("الرِّماحُ"), ["ا", "ل", "رِّ", "م", "ا", "حُ"]);
});

test("fully vocalized input is passed to the experimental meter matcher", () => {
  const result = analyzeProsodyInput("مُتَفَاعِلُنْ");
  assert.equal(result.readyForMeterScan, true);
  assert.match(result.reason, /بحاجة إلى تحقق/);
});


test("rule guide explains meter changes and preserves a position-licensing warning", () => {
  assert.match(PROSODY_RULE_GUIDE["الخبن"].explanation, /الساكن الثاني/);
  assert.match(PROSODY_RULE_GUIDE["الإضمار"].explanation, /تسكين المتحرك الثاني/);
  assert.match(PROSODY_RULE_GUIDE["الحذف (قيد التوثيق)"].note, /العروض أو الضرب/);
  assert.match(PROSODY_RULE_GUIDE["القطع"].explanation, /الوتد المجموع/);
  assert.match(PROSODY_RULE_GUIDE["التذييل"].note, /متفاعلان/);
  assert.match(PROSODY_RULE_GUIDE["الترفيل"].note, /متفاعلاتن/);
  assert.match(PROSODY_RULE_GUIDE["الإضمار والقطع"].note, /الوقص أو الخزل/);
  for (const rule of ["الوقص والتذييل", "الخزل والتذييل", "الوقص والترفيل", "الخزل والترفيل"]) {
    assert.match(PROSODY_RULE_GUIDE[rule].note, /القسطاس/);
  }
});

test("hemistich analysis explains a single template candidate without claiming certainty", () => {
  const result = analyzeHemistich(
    "مُتَفَاعِلُنْ مُتَفَاعِلُنْ مُتَفَاعِلُنْ",
    { pauseAtEnd: false }
  );
  assert.equal(result.reasoning.status, "single-template-candidate");
  const kamil = result.reasoning.candidates.find(candidate => candidate.key === "kamil");
  assert.ok(kamil);
  assert.equal(kamil.parses[0].feet.length, 3);
  assert.ok(kamil.parses[0].feet.every(foot => typeof foot.explanation === "string"));
});

test("verse reasoning reports separate evidence for both hemistichs", () => {
  const result = analyzeVerse(
    "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ"
  );
  const wafir = result.reasoning.commonCandidates.find(candidate => candidate.key === "wafir");
  assert.ok(wafir);
  assert.ok(wafir.sadr.parseCount > 0);
  assert.ok(wafir.ajuz.parseCount > 0);
  assert.match(result.reasoning.caution, /لا يثبت وحده/);
});

test("poem report separates unique support from possible support", () => {
  const report = analyzePoem([[
    "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ"
  ]]);
  assert.equal(report.totalVerses, 1);
  assert.equal(report.analyzedVerses, 1);
  assert.ok(report.possibleMeters.some(meter => meter.key === "wafir"));
  assert.equal(report.needsReviewVerses, 0);
  assert.match(report.caution, /لا يثبت الكسر/);
});

test("a poem made only of the shared asab pattern is classified as hazaj, not majzu wafir", () => {
  const report = analyzePoem([[
    "مُفَاعِلْتُنْ مُفَاعِلْتُنْ",
    "مُفَاعِلْتُنْ مُفَاعِلْتُنْ"
  ]]);

  assert.equal(report.meterKey, "hazaj");
  assert.equal(report.meter, "الهزج");
  assert.deepEqual(report.possibleMeters.map(item => item.key), ["hazaj"]);
  assert.deepEqual(report.verses[0].analysis.candidates.map(item => item.key), ["hazaj"]);
  assert.match(report.message, /الحكم: بحر الهزج/u);
  assert.doesNotMatch(report.message, /احتمال|الهزج أو مجزوء الوافر/u);
});

test("one original mafaalatun foot in the poem resolves the shared pattern as majzu wafir", () => {
  const report = analyzePoem([
    [
      "مُفَاعَلَتُنْ مُفَاعِلْتُنْ",
      "مُفَاعِلْتُنْ مُفَاعِلْتُنْ"
    ],
    [
      "مُفَاعِلْتُنْ مُفَاعِلْتُنْ",
      "مُفَاعِلْتُنْ مُفَاعِلْتُنْ"
    ]
  ]);

  assert.equal(report.meterKey, "wafir-majzu");
  assert.equal(report.meter, "مجزوء الوافر");
  assert.deepEqual(report.possibleMeters.map(item => item.key), ["wafir-majzu"]);
  assert.ok(report.verses.every(item =>
    item.analysis.candidates.every(candidate => candidate.key === "wafir-majzu")
  ));
  assert.match(report.message, /ظهرت مفاعلتن على أصلها/u);
  assert.doesNotMatch(report.message, /احتمال|الهزج أو مجزوء الوافر/u);
});

test("the supplied fully vocalized line scans despite the silent plural alif and matches both majzu meters", () => {
  const line = "لَا تَذْهَبُوا لَا تَذْهَبُوا";
  const result = analyzeVerse(line, line);

  assert.equal(result.sadr.ready, true);
  assert.equal(result.ajuz.ready, true);
  assert.equal(result.sadr.pattern, "10101101010110");
  assert.equal(result.ajuz.pattern, "10101101010110");
  assert.ok(result.candidates.some(candidate => candidate.key === "rajaz-majzu"));
  assert.ok(result.candidates.some(candidate => candidate.key === "kamil-majzu"));
});

test("a poem containing only the shared mustafilun pattern prefers majzu Rajaz", () => {
  const line = "لَا تَذْهَبُوا لَا تَذْهَبُوا";
  const report = analyzePoem([[line, line]]);

  assert.equal(report.meterKey, "rajaz-majzu");
  assert.equal(report.meter, "مجزوء الرجز");
  assert.deepEqual(report.possibleMeters.map(item => item.key), ["rajaz-majzu"]);
  assert.deepEqual(report.verses[0].analysis.candidates.map(item => item.key), ["rajaz-majzu"]);
  assert.match(report.message, /مجزوء الرجز/u);
  assert.match(report.message, /لم تظهر متفاعلن على أصلها/u);
});

test("an original mutafailun foot in a later verse reclassifies shared lines as majzu Kamil", () => {
  const shared = "لَا تَذْهَبُوا لَا تَذْهَبُوا";
  const distinctive = "مُتَفَاعِلُنْ مُسْتَفْعِلُنْ";
  const report = analyzePoem([
    [shared, shared],
    [distinctive, distinctive]
  ]);

  assert.equal(report.meterKey, "kamil-majzu");
  assert.equal(report.meter, "مجزوء الكامل");
  assert.deepEqual(report.possibleMeters.map(item => item.key), ["kamil-majzu"]);
  assert.ok(report.verses.every(item =>
    item.analysis.candidates.every(candidate => candidate.key === "kamil-majzu")
  ));
  assert.match(report.message, /متفاعلن على أصلها/u);
});

test("unvocalized poem verses are reported for review, not classified as broken", () => {
  const report = analyzePoem([["ولقد ذكرتك", "وعدت إلى ذكراك"]]);
  assert.equal(report.meter, null);
  assert.equal(report.needsReviewVerses, 1);
  assert.equal(report.unmatchedVerses, 0);
  assert.match(report.message, /لم تتوفر مطابقة كافية/);
});



test("wafir majzu is a distinct two-foot form and Qistas qataf is accepted only in square darb", async () => {
  const { identifyMeters } = await import("./anwar-prosody-scanner.js");
  const pattern = "1101110" + "1101110";
  const scan = { ready: true, pattern, readings: [{ mode: "given", pattern }] };
  const result = identifyMeters(scan, { meter: "wafir-majzu", role: "arud" });
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].name, "مجزوء الوافر");
  assert.equal(result.candidates[0].form, "مجزوء");
  assert.equal(result.candidates[0].parses[0].feet.length, 2);
  assert.equal(result.candidates[0].parses[0].feet[1].rule, "سالمة");
  const qatif = "1101110" + "11010";
  const qatifScan = { ready: true, pattern: qatif, readings: [{ mode: "given", pattern: qatif }] };
  const qatifResult = identifyMeters(qatifScan, { meter: "wafir-majzu", role: "darb" });
  assert.ok(qatifResult.candidates.some(candidate =>
    candidate.parses.some(parse => parse.feet.at(-1).rule === "القطف")
  ));
  const wrongSide = identifyMeters(qatifScan, { meter: "wafir-majzu", role: "arud" });
  assert.equal(wrongSide.candidates.length, 0);
});

test("wafir majzu licenses the documented opening-foot zihaf and kharm family only", async () => {
  const { identifyMeters } = await import("./anwar-prosody-scanner.js");
  const patterns = [
    ["العصب", "1101010"],
    ["العقل", "110110"],
    ["النقص", "110101"],
    ["العضب", "101110"],
    ["الأقصم", "101010"],
    ["الأجم", "10110"],
    ["الأعقص", "10101"]
  ];
  for (const [rule, first] of patterns) {
    const pattern = first + "1101110";
    const result = identifyMeters({ ready: true, pattern, readings: [{ mode: "given", pattern }] }, { meter: "wafir-majzu", role: "arud" });
    assert.ok(result.candidates.some(candidate => candidate.parses.some(parse => parse.feet[0].rule === rule)), rule);
  }
});

test("hazaj default template remains strictly سالم and rejects unlicensed zihaf patterns", async () => {
  const { identifyMeters } = await import("./anwar-prosody-scanner.js");
  const base = "1101010" + "1101010";
  const plain = identifyMeters({ ready: true, pattern: base, readings: [{ mode: "given", pattern: base }] }, { meter: "hazaj", role: "arud" });
  assert.equal(plain.candidates.length, 1);
  for (const changed of ["101010" + "1101010", "110101" + "1101010"]) {
    const result = identifyMeters({ ready: true, pattern: changed, readings: [{ mode: "given", pattern: changed }] }, { meter: "hazaj", role: "arud" });
    assert.equal(result.candidates.length, 0);
  }
  const learnedAttempt = identifyMeters(
    { ready: true, pattern: "101010" + "1101010", readings: [{ mode: "given", pattern: "101010" + "1101010" }] },
    { meter: "hazaj", role: "arud", learnedRules: [{ meterKey: "hazaj", footKey: "mafailun", location: "hashw", change: "القبض" }] }
  );
  assert.equal(learnedAttempt.candidates.length, 0);
});


test("cut-ending majzu Basit remains distinct from the fixed-Faulun Mukhalla form", () => {
  const ending = (base, rule) => ({
    feet: [{ rule: "سالمة" }, { rule: "سالمة" }, { base, rule }]
  });
  const cutMajzu = assessVerseMeterForm({
    key: "basit-majzu",
    sadr: { parses: [ending("مفعولن", "القطع")] },
    ajuz: { parses: [ending("مفعولن", "القطع")] }
  }, METER_CATALOG);
  assert.equal(cutMajzu.status, "majzu-template");
  assert.notEqual(cutMajzu.status, "mukhalla-basit-template");

  const mukhalla = assessVerseMeterForm({
    key: "basit-mukhalla",
    sadr: { parses: [ending("فعولن", "سالمة")] },
    ajuz: { parses: [ending("فعولن", "سالمة")] }
  }, METER_CATALOG);
  assert.equal(mukhalla.status, "mukhalla-basit-template");
  assert.match(mukhalla.label, /فعولن لازمة/u);
});


test("the production poem-analysis pipeline enables cut فَعْلُنْ only for a rhyme-matched opening Basit tasri", () => {
  const sadr = "أُمِّي أَجَلُّ وَأَعْلَى شَأْنُهَا عِنْدِي";
  const ajuz = "مِنْ شَأْنِ رِيمٍ وَمِنْ لَيْلَى وَمِنْ هِنْدِ";
  const report = analyzePoem([[sadr, ajuz], [sadr, ajuz]]);

  assert.equal(report.verses[0].analysis.tasriAssessment.compatible, true);
  assert.ok(
    report.verses[0].analysis.candidates.some(candidate =>
      candidate.key === "basit" && candidate.arudParses.some(parse =>
        parse.feet.at(-1).rule === "القطع" && parse.feet.at(-1).actual === "1010"
      )
    ),
    "the opening hemistich must accept natural عِنْدِي as cut فَعْلُنْ"
  );
  assert.equal(
    report.verses[1].analysis.candidates.some(candidate =>
      candidate.key === "basit" && candidate.arudParses.some(parse =>
        parse.feet.at(-1).rule === "القطع"
      )
    ),
    false,
    "the opening tasriʿ license must not leak into later verses"
  );
});


test("poem-level pipeline recognizes a fully vocalized majzu Mutaqarib witness", () => {
  const report = analyzePoem([[
    "بَلَى إِنَّ لِي سَيِّدًا",
    "مَوَاهِبُهُ أَكْثَرُ"
  ]]);

  assert.equal(report.meterKey, "mutaqarib-majzu", report.message);
  assert.equal(report.meter, "مجزوء المتقارب");
  assert.equal(report.analyzedVerses, 1);
  assert.equal(report.unmatchedVerses, 0);
  const candidate = report.verses[0].analysis.candidates.find(item => item.key === "mutaqarib-majzu");
  assert.ok(candidate, report.verses[0].analysis.message);
});


test("an exact one-verse single-meter match receives a direct positive verdict", () => {
  const line = "مُتَفَاعِلُنْ مُتَفَاعِلُنْ مُتَفَاعِلُنْ";
  const report = analyzePoem([[line, line]]);

  assert.equal(report.meterKey, "kamil");
  assert.equal(report.isFullyMatched, true);
  assert.equal(report.status, "confirmed-match");
  assert.match(report.message, /البيت صحيح الوزن على بحر الكامل/u);
  assert.match(report.message, /أحسنت/u);
});

