import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  PROSODY_MATRIX_TOKEN_SEEDS,
  createMatrixTokenDeck,
  formatMatrixPatternForArabic,
  getMatrixFootChallenges,
  getMatrixMeterChallenges,
  getMatrixMeterCampaignProgress,
  getMatrixMeterScansionLines,
  getMatrixFootLetterUnits,
  getMatrixMeterLetterGroups,
  MATRIX_ARABIC_LETTERS,
  MATRIX_ARABIC_HAMZA_FORMS,
  MATRIX_ARABIC_MARK_OPTIONS,
  composeMatrixMeterLetterEntry,
  isMatrixMaddContextValid
} from "./anwar-prosody-matrix.js";
import {
  METER_CADENCE_MATRIX,
  METER_REQUIRED_FOOT_RULES,
  METER_RULE_LICENSES
} from "./meters/index.js";

function seededRandom(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (1664525 * value + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test("لوحة الحروف الافتراضية تحتوي مئة قطعة ثنائية فقط بمعرّفات مستقلة", () => {
  const deck = createMatrixTokenDeck(100, seededRandom());
  assert.equal(deck.length, 100);
  assert.equal(new Set(deck.map(item => item.id)).size, 100);
  assert.ok(deck.every(item => item.symbol === "1" || item.symbol === "0"));
  assert.ok(deck.some(item => item.symbol === "1"));
  assert.ok(deck.some(item => item.symbol === "0"));
  assert.ok(deck.every(item => item.glyph && item.why && item.context));
});

test("لا تختزل الشدة في رمز واحد داخل لوحة الحركة والسكون", () => {
  const shadda = PROSODY_MATRIX_TOKEN_SEEDS.find(item => item.glyph === "شَّ");
  const doubled = PROSODY_MATRIX_TOKEN_SEEDS.find(item => item.glyph === "بّ");
  assert.equal(shadda.symbol, "mixed");
  assert.deepEqual(shadda.decomposition.map(item => [item.glyph, item.symbol]), [["شْ","0"],["شَ","1"]]);
  assert.equal(doubled.symbol, "mixed");
  assert.deepEqual(doubled.decomposition.map(item => [item.glyph, item.symbol]), [["بْ","0"],["بِ","1"]]);
});

test("تركيب البحور يعرض الصدر والعجز ويتحقق من نهايتيهما مستقلتين", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.match(source, /getMatrixMeterLetterGroups\(item\)/u);
  assert.match(source, /foot\.units\.forEach/u);
  assert.match(source, /piece\.glyph === unit\.glyph/u);
  assert.match(source, /piece\.symbol === unit\.symbol/u);
  assert.match(source, /matrix-meter-letter-slot/u);
  assert.match(source, /راجع الحروف والحركات والسواكن في مواضعها/u);
});

test("مثال حرب يفكك الحرف المفتوح والساكن والمضموم تفكيكًا ثابتًا", () => {
  const ra = PROSODY_MATRIX_TOKEN_SEEDS.find(item => item.glyph === "رْ");
  assert.equal(ra.symbol, "0");
  assert.equal(ra.context, "حَرْبُ");
  assert.match(ra.why, /علامة السكون/u);
  assert.deepEqual(ra.decomposition.map(item => [item.glyph, item.symbol]), [
    ["حَ","1"],["رْ","0"],["بُ","1"]
  ]);
});

test("أمثلة حرف المد وحرف اللين تميز بين الحركة القصيرة والزمن الساكن", () => {
  const alif = PROSODY_MATRIX_TOKEN_SEEDS.find(item => item.glyph === "ا" && item.context === "بَابُ");
  const waw = PROSODY_MATRIX_TOKEN_SEEDS.find(item => item.glyph === "وْ");
  const ya = PROSODY_MATRIX_TOKEN_SEEDS.find(item => item.glyph === "يْ");
  assert.equal(alif.symbol, "0");
  assert.equal(waw.symbol, "0");
  assert.equal(ya.symbol, "0");
  assert.match(alif.why, /حرف مد ساكن/u);
  assert.match(ya.why, /حرف لين ساكن/u);
});

test("يحفظ نمط المصفوفة ترتيب الوزن الأصلي وتعرضه الحاوية من اليمين", () => {
  assert.equal(formatMatrixPatternForArabic("1101010"), "1101010");
  assert.equal(formatMatrixPatternForArabic("1010110"), "1010110");
  assert.equal(formatMatrixPatternForArabic("1110"), "1110");
  const lines = getMatrixMeterScansionLines({
    sadrFeet: [{ pattern: "1010" }, { pattern: "0110" }],
    ajuzFeet: [{ pattern: "1100" }, { pattern: "0011" }]
  });
  assert.equal(lines[0].pattern, "1010 · 0110");
  assert.equal(lines[1].pattern, "1100 · 0011");
});

test("قوالب التفعيلات والبحور في واجهة المصفوفة تبدأ بصرياً من اليمين", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.ok(source.includes('createProsodySymbolRow(formatMatrixPatternForArabic(item.pattern), "matrix-pattern-row")'));
  assert.ok(source.includes("formatMatrixPatternForArabic(foot.pattern)"));
  const shared = await readFile(new URL("anwar-prosody-symbols.js", import.meta.url), "utf8");
  assert.ok(shared.includes('row.dir = "rtl"'));
  assert.ok(source.includes('pattern: (meter.sadrFeet || []).map(foot => formatMatrixPatternForArabic(foot.pattern)).join(" · ")'));
  assert.ok(!source.includes('.reverse().join(" · ")'));
});
test("تحديات التفعيلات مأخوذة من سجل التفعيلات الرسمي", () => {
  const challenges = getMatrixFootChallenges();
  assert.equal(challenges.length, 10);
  assert.equal(new Set(challenges.map(item => item.key)).size, 10);
  for (const item of challenges) {
    assert.ok(item.name);
    assert.match(item.pattern, /^[01]+$/u);
  }
});

test("تحديات البحور تستند إلى كتالوج البحور وتحتفظ بترتيب تفعيلاته", () => {
  const challenges = getMatrixMeterChallenges();
  assert.equal(challenges.length, 16);
  assert.equal(new Set(challenges.map(item => item.key)).size, 16);
  for (const meter of challenges) {
    assert.ok(meter.name);
    assert.ok(meter.feet.length > 0);
    assert.ok(meter.feet.every(foot => foot.name && /^[01]+$/u.test(foot.pattern)));
  }
  const tawil = challenges.find(item => item.key === "tawil");
  assert.deepEqual(tawil.feet.map(item => item.key), ["faulun","mafailun","faulun","mafailun"]);
  const basit = challenges.find(item => item.key === "basit");
  assert.deepEqual(basit.feet.map(item => item.key), ["mustafilun","failun","mustafilun","failun"]);
  for (const halfLine of [basit.sadrFeet, basit.ajuzFeet]) {
    assert.equal(halfLine.length, 4);
    assert.equal(halfLine.at(-1).key, "failun");
    assert.equal(halfLine.at(-1).name, "فَعِلُنْ");
    assert.equal(halfLine.at(-1).pattern, "1110");
    assert.equal(halfLine.at(-1).rule, "الخبن");
    assert.equal(halfLine.at(-1).variantKey, "failun-khabn");
    assert.deepEqual(halfLine.at(-1).letters, ["فَ", "عِ", "لُ", "نْ"]);
    assert.notEqual(halfLine.at(-1).name, "فاعلن");
  }
  assert.equal(basit.sadrFeet.at(-1).side, "sadr");
  assert.equal(basit.ajuzFeet.at(-1).side, "ajuz");
  assert.ok(challenges.every(item => item.sadrFeet.length === item.feet.length
    && item.ajuzFeet.length === item.feet.length));
  assert.ok(METER_RULE_LICENSES.basit.arud.failun.includes("الخبن"));
  assert.ok(METER_RULE_LICENSES.basit.darb.failun.includes("الخبن"));
  assert.ok(METER_REQUIRED_FOOT_RULES.basit.arud.failun.includes("الخبن"));
  assert.ok(METER_REQUIRED_FOOT_RULES.basit.darb.failun.includes("الخبن"));
  const basitTami = METER_CADENCE_MATRIX.basit.forms.find(form => form.form === "تام");
  assert.ok(basitTami.arud.some(item => item.rule === "الخبن" && item.output === "فَعِلُن"));
  assert.ok(basitTami.darb.some(item => item.rule === "الخبن" && item.output === "فَعِلُن"));
});

test("تقدم تحدي البحور متسلسل ولا يعيد المتعلم إلى البحر الأول بعد إتمام المراحل", () => {
  const meters = getMatrixMeterChallenges();
  const empty = getMatrixMeterCampaignProgress(meters, new Set());
  assert.deepEqual(empty, {
    completedCount: 0,
    totalCount: 16,
    nextMeterIndex: 0,
    isComplete: false
  });

  const partialKeys = new Set(meters.slice(0, 9).map(item => item.key));
  const partial = getMatrixMeterCampaignProgress(meters, partialKeys);
  assert.equal(partial.completedCount, 9);
  assert.equal(partial.totalCount, 16);
  assert.equal(partial.nextMeterIndex, 9);
  assert.equal(partial.isComplete, false);

  const complete = getMatrixMeterCampaignProgress(meters, new Set(meters.map(item => item.key)));
  assert.equal(complete.completedCount, 16);
  assert.equal(complete.nextMeterIndex, -1);
  assert.equal(complete.isComplete, true);
});

test("التقطيع النهائي يعرض الصدر والعجز كسطرين مستقلين وبترتيب الرموز العربي", () => {
  const basit = getMatrixMeterChallenges().find(item => item.key === "basit");
  const lines = getMatrixMeterScansionLines(basit);
  assert.deepEqual(lines.map(line => line.label), ["الصدر", "العجز"]);
  assert.equal(lines[0].pattern, basit.sadrFeet.map(foot => foot.pattern).join(" · "));
  assert.equal(lines[1].pattern, basit.ajuzFeet.map(foot => foot.pattern).join(" · "));
  assert.equal(lines[0].pattern, "1010110 · 10110 · 1010110 · 1110");
  assert.equal(lines[1].pattern, "1010110 · 10110 · 1010110 · 1110");
});

test("مرحلة البحور لا تتيح الانتقال الدائري وتلغي اعتماد المستوى عند تعديل الحل", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.match(source, /state\.meterCompletedKeys\.add\(item\.key\)/u);
  assert.match(source, /state\.meterCompletedKeys\.delete\(item\.key\)/u);
  assert.match(source, /state\.meterCampaignComplete = true/u);
  assert.match(source, /matrixRestartMeters/u);
  assert.doesNotMatch(source, /state\.meterIndex\s*=\s*\(state\.meterIndex\s*\+\s*1\)\s*%\s*meters\.length/u);
});

test("كل تفعيلة في البحور الستة عشر تُبنى من وحدات حروف يطابق مجموعها نمط الحركة والسكون", () => {
  for (const meter of getMatrixMeterChallenges()) {
    const sides = getMatrixMeterLetterGroups(meter);
    assert.deepEqual(sides.map(side => side.key), ["sadr", "ajuz"]);
    for (const side of sides) {
      assert.equal(side.feet.length, meter.feet.length, meter.name + " " + side.label);
      for (const foot of side.feet) {
        const units = getMatrixFootLetterUnits(foot);
        assert.ok(units.length > 0, meter.name + " " + foot.name);
        assert.equal(units.map(unit => unit.symbol).join(""), foot.pattern,
          meter.name + " " + foot.name + " must preserve its exact pattern");
        assert.ok(units.every(unit => unit.glyph && (unit.symbol === "1" || unit.symbol === "0")));
      }
    }
  }
});

test("خاتمة البسيط المخبونة تُفكك إلى فَعِلُنْ لا فاعلن", () => {
  const basit = getMatrixMeterChallenges().find(item => item.key === "basit");
  for (const side of getMatrixMeterLetterGroups(basit)) {
    const ending = side.feet.at(-1);
    assert.equal(ending.name, "فَعِلُنْ");
    assert.deepEqual(ending.units.map(unit => [unit.glyph, unit.symbol]), [
      ["فَ","1"],["عِ","1"],["لُ","1"],["نْ","0"]
    ]);
  }
});


test("لوحة التحدي توفر الأبجدية العربية مرتبة وتقبل الحروف الخاصة", () => {
  assert.equal(MATRIX_ARABIC_LETTERS.length, 28);
  assert.equal(new Set(MATRIX_ARABIC_LETTERS).size, 28);
  assert.equal(MATRIX_ARABIC_LETTERS[0], "ا");
  assert.equal(MATRIX_ARABIC_LETTERS.at(-1), "ي");
  assert.deepEqual(MATRIX_ARABIC_HAMZA_FORMS, ["ء","أ","إ","ؤ","ئ","ى","آ"]);
  assert.ok(MATRIX_ARABIC_MARK_OPTIONS.some(item => item.key === "sukun"));
  assert.ok(MATRIX_ARABIC_MARK_OPTIONS.some(item => item.key === "madd"));
  assert.ok(!MATRIX_ARABIC_MARK_OPTIONS.some(item => item.key === "shadda"));
  assert.ok(MATRIX_ARABIC_MARK_OPTIONS.some(item => item.key === "shadda-fatha"));
  assert.ok(MATRIX_ARABIC_MARK_OPTIONS.some(item => item.key === "shadda-dammatan"));
});

test("تركيب الحروف يميز الحركة والسكون والمد والشدة إلى وحدات عروضية", () => {
  assert.deepEqual(composeMatrixMeterLetterEntry("ف", "fatha"), [
    { glyph: "فَ", symbol: "1" }
  ]);
  assert.deepEqual(composeMatrixMeterLetterEntry("ن", "sukun"), [
    { glyph: "نْ", symbol: "0" }
  ]);
  assert.deepEqual(composeMatrixMeterLetterEntry("ا", "madd"), [
    { glyph: "ا", symbol: "0" }
  ]);
  assert.deepEqual(composeMatrixMeterLetterEntry("و", "madd"), [
    { glyph: "وْ", symbol: "0" }
  ]);
  assert.deepEqual(composeMatrixMeterLetterEntry("ب", "shadda"), []);
  for (const mark of ["shadda-fatha", "shadda-damma", "shadda-kasra"]) {
    const units = composeMatrixMeterLetterEntry("ب", mark);
    assert.deepEqual(units.map(unit => unit.symbol), ["0", "1"]);
  }
  for (const mark of ["shadda-fathatan", "shadda-dammatan", "shadda-kasratan"]) {
    const units = composeMatrixMeterLetterEntry("ب", mark);
    assert.deepEqual(units.map(unit => unit.symbol), ["0", "1", "0"]);
    assert.equal(units[2].glyph, "نْ");
  }
  assert.deepEqual(composeMatrixMeterLetterEntry("ب", "madd"), []);
  assert.deepEqual(composeMatrixMeterLetterEntry("x", "fatha"), []);
});

test("إدخال المصفوفة المتتابع والدفعي يستغني عن بنك القطع السفلي", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.match(source, /matrixMeterInputMode/u);
  assert.match(source, /matrixApplyMeterBatch/u);
  assert.match(source, /state\.meterBatch\.flat\(\)/u);
  assert.match(source, /state\.meterActiveSlot = findNextEmptyMeterSlot/u);
  assert.match(source, /matrixMeterMark/u);
  assert.doesNotMatch(source, /matrixMeterPiece/u);
});


test("الإدخال يحافظ على موضع تمرير لوحة الحروف بعد كل ضغطة", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.match(source, /const previousScroll = previousStage \? \{/u);
  assert.match(source, /previousScroll\.atBottom\s*\?\s*nextStage\.scrollHeight/u);
  assert.match(source, /requestAnimationFrame\(\(\) => \{/u);
  assert.match(source, /scrollToKeyboard: true/u);
  assert.match(source, /window\.scrollTo\(pageScroll\.left, pageScroll\.top\)/u);
});


test("الحرف المشدد يدخل مع حركته دفعة واحدة ولا يحبس مؤشر الإدخال", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /meterPendingShadda|pendingMark/u);
  assert.match(source, /state\.meterActiveSlot = findNextEmptyMeterSlot\(startIndex \+ units\.length\)/u);
  assert.match(source, /"shadda-fatha"/u);
  assert.match(source, /"shadda-fathatan"/u);
  assert.match(source, /"shadda-dammatan"/u);
  assert.match(source, /"shadda-kasratan"/u);
});


test("آ تبنى صوتيا من همزة مفتوحة وألف مد ساكنة", () => {
  assert.deepEqual(composeMatrixMeterLetterEntry("آ", "fatha"), [
    { glyph: "أَ", symbol: "1" },
    { glyph: "ا", symbol: "0" }
  ]);
});

test("المد الطويل مرتبط بحركة الحرف السابق ولا يقبل في أي سياق", () => {
  assert.equal(isMatrixMaddContextValid("آ", ""), true);
  assert.equal(isMatrixMaddContextValid("ا", "بَ"), true);
  assert.equal(isMatrixMaddContextValid("و", "بُ"), true);
  assert.equal(isMatrixMaddContextValid("ي", "بِ"), true);
  assert.equal(isMatrixMaddContextValid("ا", "بُ"), false);
  assert.equal(isMatrixMaddContextValid("و", "بَ"), false);
  assert.equal(isMatrixMaddContextValid("ي", "بَ"), false);
  assert.equal(isMatrixMaddContextValid("و", "بْ"), false);
});

test("لوحة الحروف تدعم التنوين بوحدتين صوتيتين ولا تختزل النون", () => {
  assert.deepEqual(composeMatrixMeterLetterEntry("ب", "fathatan"), [
    { glyph: "بً", symbol: "1" },
    { glyph: "نْ", symbol: "0" }
  ]);
  assert.deepEqual(composeMatrixMeterLetterEntry("ب", "dammatan"), [
    { glyph: "بٌ", symbol: "1" },
    { glyph: "نْ", symbol: "0" }
  ]);
});

test("التراجع عن الاستبدال والمسح يعيد الخانة السابقة بدل فقدها", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.match(source, /const previous = state\.meterDraft\.slice\(startIndex, startIndex \+ units\.length\)/u);
  assert.match(source, /previous\.previous\?\.\[offset\]/u);
  assert.match(source, /state\.meterUndoStack\.push\(\{ startIndex: index, ids: \[\], previous:/u);
});

test("زر الحروف يحمل أيقونة متجهية ودلالة وصول واضحة", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.match(source, /function createMatrixLettersIcon\(\)/u);
  assert.match(source, /button\.append\(createMatrixLettersIcon\(\)\)/u);
  assert.match(source, /button\.setAttribute\("aria-label", label\)/u);
});


test("تراجع المسح يعيد القطعة التي كانت في الخانة", async () => {
  const source = await readFile(new URL("anwar-prosody-matrix.js", import.meta.url), "utf8");
  assert.match(source, /if \(!previous\.ids\.length\) \{[\s\S]*?state\.meterDraft\[previous\.startIndex \+ offset\] = oldId \|\| null/u);
});
