import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildJigsawLevels, createJigsawPuzzle, calculateJigsawRank, auditJigsawLevels,
  formatJigsawPatternForArabic, JIGSAW_LEVEL_KEYS, JIGSAW_RANKS
} from "./anwar-prosody-jigsaw.js";
import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import { METER_CADENCE_MATRIX } from "./meters/index.js";

test("numeric jigsaw patterns preserve canonical order for the shared RTL symbol row", () => {
  const canonical = "1010110";
  assert.equal(formatJigsawPatternForArabic(canonical), "1010110");
  assert.equal(canonical, "1010110");
  assert.equal(formatJigsawPatternForArabic("1110"), "1110");
});

test("jigsaw board tracks and binary pattern tiles use right-to-left presentation", async () => {
  const source = await readFile(new URL("anwar-prosody-jigsaw.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.ok(source.includes('track.dir = "rtl"'));
  assert.ok(source.includes("formatJigsawPatternForArabic(value)"));
  assert.ok(source.includes('createProsodySymbolRow(formatJigsawPatternForArabic(value), "jigsaw-binary-pattern")'));
  assert.ok(html.includes(".jigsaw-binary-pattern{direction:rtl"));
  assert.ok(html.includes(".jigsaw-piece-sub{"));
});

test("the first six cards follow the supplied reference order", () => {
  assert.deepEqual(buildJigsawLevels().slice(0, 6).map(level => level.key),
    ["kamil", "tawil", "basit", "rajaz", "ramal", "wafir"]);
});

test("all sixteen cards expose independent, complete hemistich templates", () => {
  const levels = buildJigsawLevels();
  assert.equal(levels.length, 16);
  assert.deepEqual(levels.map(level => level.key), JIGSAW_LEVEL_KEYS);
  assert.equal(new Set(levels.map(level => level.name)).size, 16);
  for (const level of levels) {
    const canonical = METER_CATALOG.find(item => item.key === level.key);
    assert.deepEqual(level.feet.map(foot => foot.footKey), canonical.feet);
    assert.deepEqual(level.sadrFeet.map(foot => foot.footKey), canonical.feet);
    assert.deepEqual(level.ajuzFeet.map(foot => foot.footKey), canonical.feet);
    assert.equal(level.pieceCount, level.sadrFeet.length + level.ajuzFeet.length);
    for (const foot of [...level.sadrFeet, ...level.ajuzFeet]) {
      assert.ok(foot.name.length > 0);
      assert.match(foot.pattern, /^[01]+$/u);
    }
  }
});

test("Tawil training board uses the documented maqbud ending in both hemistichs", () => {
  const level = buildJigsawLevels().find(item => item.key === "tawil");
  for (const side of [level.sadrFeet, level.ajuzFeet]) {
    assert.equal(side.at(-1).name, "مفاعلن");
    assert.equal(side.at(-1).pattern, "110110");
    assert.equal(side.at(-1).cadenceRule, "القبض");
  }
});

test("Basit tam displays the khabn arud and darb as فَعِلُنْ", () => {
  const level = buildJigsawLevels().find(item => item.key === "basit");
  for (const side of [level.sadrFeet, level.ajuzFeet]) {
    assert.equal(side.at(-1).name, "فَعِلُنْ");
    assert.equal(side.at(-1).pattern, "1110");
  }
});

test("Basit jigsaw exposes the documented فَعِلُنْ letters and scansion symbols at both endings", () => {
  const level = buildJigsawLevels().find(item => item.key === "basit");
  const puzzle = createJigsawPuzzle(level, FOOT_CATALOG, () => 0);
  const sadrIndex = level.sadrFeet.length - 1;
  const ajuzIndex = level.sadrFeet.length + level.ajuzFeet.length - 1;
  for (const index of [sadrIndex, ajuzIndex]) {
    const letters = Object.values(puzzle.pieces)
      .filter(token => !token.isDistractor && token.originalIndex === index && token.kind === "letter")
      .sort((a, b) => a.partIndex - b.partIndex);
    const symbols = Object.values(puzzle.pieces)
      .filter(token => !token.isDistractor && token.originalIndex === index && token.kind === "symbol")
      .sort((a, b) => a.partIndex - b.partIndex);
    assert.equal(letters.map(token => token.value).join(""), "فَعِلُنْ");
    assert.equal(symbols.map(token => token.rawValue).join(""), "1110");
  }
  const distractorNames = [...new Set(Object.values(puzzle.pieces)
    .filter(token => token.isDistractor && token.kind === "letter")
    .map(token => token.footKey))].map(footKey => Object.values(puzzle.pieces)
      .filter(token => token.isDistractor && token.footKey === footKey && token.kind === "letter")
      .sort((a, b) => a.partIndex - b.partIndex)
      .map(token => token.value).join(""));
  assert.equal(distractorNames.includes("فاعلن"), false);
});

test("Ramal tam shows the deleted ending used by its default board", () => {
  const level = buildJigsawLevels().find(item => item.key === "ramal");
  assert.equal(level.sadrFeet.at(-1).name, "فاعلن");
  assert.equal(level.ajuzFeet.at(-1).name, "فاعلن");
  assert.equal(level.sadrFeet.at(-1).pattern, "10110");
  assert.equal(level.ajuzFeet.at(-1).pattern, "10110");
});

test("Saree tam shows its tayy-and-kashf ending as فاعلن", () => {
  const level = buildJigsawLevels().find(item => item.key === "saree");
  assert.equal(level.sadrFeet.at(-1).name, "فاعلن");
  assert.equal(level.ajuzFeet.at(-1).name, "فاعلن");
  assert.equal(level.sadrFeet.at(-1).pattern, "10110");
  assert.equal(level.ajuzFeet.at(-1).pattern, "10110");
});

test("Munsarih tam shows the tayy ending as مستعلن", () => {
  const level = buildJigsawLevels().find(item => item.key === "munsarih");
  assert.equal(level.sadrFeet.at(-1).name, "مُسْتَعْلُنْ");
  assert.equal(level.ajuzFeet.at(-1).name, "مُسْتَعْلُنْ");
  assert.equal(level.sadrFeet.at(-1).pattern, "101110");
  assert.equal(level.ajuzFeet.at(-1).pattern, "101110");
});

test("Muqtadib majzu shows the transferred tayy ending as مفتعلن", () => {
  const level = buildJigsawLevels().find(item => item.key === "muqtadib");
  assert.equal(level.sadrFeet.at(-1).name, "مُفْتَعِلُنْ");
  assert.equal(level.ajuzFeet.at(-1).name, "مُفْتَعِلُنْ");
  assert.equal(level.sadrFeet.at(-1).pattern, "101110");
  assert.equal(level.ajuzFeet.at(-1).pattern, "101110");
});

test("the hidden jigsaw guard validates every meter against its source cadence matrix", () => {
  const levels = buildJigsawLevels();
  assert.deepEqual(auditJigsawLevels(levels), []);
  for (const level of levels) {
    const source = METER_CADENCE_MATRIX[level.key];
    assert.ok(source?.evidenceIds?.length, level.key + " has source evidence");
    for (const [side, feet] of [["arud", level.sadrFeet], ["darb", level.ajuzFeet]]) {
      const ending = feet.at(-1);
      const matches = source.forms.flatMap(form => form[side] || []).filter(item =>
        item.output.normalize("NFC").replace(/\p{M}/gu, "")
          === ending.name.normalize("NFC").replace(/\p{M}/gu, "")
        && (item.rule || "سالمة") === ending.cadenceRule
      );
      assert.ok(matches.length > 0, level.key + " " + side + " ending is source-licensed");
      assert.match(ending.pattern, /^[01]+$/u);
    }
  }
});

test("the hidden guard rejects corrupted binary endings instead of rendering them", () => {
  const original = buildJigsawLevels();
  const corrupted = original.map(level => {
    if (level.key !== "basit") return level;
    const sadrFeet = level.sadrFeet.map((foot, index) => index === level.sadrFeet.length - 1
      ? Object.freeze({ ...foot, pattern: "10110" })
      : foot);
    return Object.freeze({ ...level, sadrFeet: Object.freeze(sadrFeet) });
  });
  const issues = auditJigsawLevels(corrupted);
  assert.ok(issues.some(issue => issue.key === "basit"));
});

test("the hidden guard checks internal feet, not only the two endings", () => {
  const original = buildJigsawLevels();
  const corrupted = original.map(level => {
    if (level.key !== "hazaj") return level;
    const sadrFeet = level.sadrFeet.map((foot, index) => index === 0
      ? Object.freeze({ ...foot, pattern: "11111" })
      : foot);
    return Object.freeze({
      ...level,
      feet: Object.freeze(sadrFeet),
      sadrFeet: Object.freeze(sadrFeet)
    });
  });
  assert.ok(auditJigsawLevels(corrupted).some(issue => issue.key === "hazaj"));
});

test("the hidden guard rejects a final foot name that disagrees with its source cadence", () => {
  const original = buildJigsawLevels();
  const corrupted = original.map(level => {
    if (level.key !== "tawil") return level;
    const ajuzFeet = level.ajuzFeet.map((foot, index) => index === level.ajuzFeet.length - 1
      ? Object.freeze({ ...foot, name: "مفاعيلن" })
      : foot);
    return Object.freeze({ ...level, ajuzFeet: Object.freeze(ajuzFeet) });
  });
  const issues = auditJigsawLevels(corrupted);
  assert.ok(issues.some(issue => issue.key === "tawil"));
});

test("the game uses documented tām and mujzūʾ form labels rather than generic labels", () => {
  const byKey = new Map(buildJigsawLevels().map(level => [level.key, level]));
  assert.equal(byKey.get("hazaj").form, "مجزوء");
  assert.equal(byKey.get("mudari").form, "مجزوء");
  assert.equal(byKey.get("muqtadib").form, "مجزوء");
  assert.equal(byKey.get("mujtath").form, "مجزوء");
  assert.equal(byKey.get("saree").form, "تام");
  assert.equal(byKey.get("munsarih").form, "تام");
});

test("every board begins empty with a mixed bank of individual letters and symbols", () => {
  for (const level of buildJigsawLevels()) {
    const puzzle = createJigsawPuzzle(level, FOOT_CATALOG, () => .37);
    const expectedCount = level.sadrFeet.length + level.ajuzFeet.length;
    const tokens = Object.values(puzzle.pieces);
    const correct = tokens.filter(token => !token.isDistractor);
    const distractors = tokens.filter(token => token.isDistractor);
    assert.equal(puzzle.cells.length, expectedCount);
    assert.equal(puzzle.cells.every(cell => cell.letters.length === 0 && cell.symbols.length === 0), true);
    assert.equal(correct.length, puzzle.sequence.length);
    assert.ok(correct.some(token => token.kind === "letter"));
    assert.ok(correct.some(token => token.kind === "symbol"));
    assert.equal(puzzle.tray.length, tokens.length);
    assert.equal(new Set(puzzle.tray).size, puzzle.tray.length);
    assert.equal(puzzle.sequence[0].kind, "letter");
    const firstFootLetterCount = correct.filter(token => token.originalIndex === 0 && token.kind === "letter").length;
    assert.ok(firstFootLetterCount > 0);
    assert.ok(puzzle.sequence.slice(0, firstFootLetterCount).every(step => step.kind === "letter"));
    assert.equal(puzzle.sequence[firstFootLetterCount].kind, "symbol");
    assert.equal(new Set(distractors.map(token => token.footKey)).size, 2);
    const used = new Set([...level.sadrFeet, ...level.ajuzFeet].map(foot => foot.footKey));
    for (const token of distractors) assert.equal(used.has(token.footKey), false);
    for (const tokenId of puzzle.tray) assert.ok(puzzle.pieces[tokenId]);
  }
});

test("every expected tafeela is split into its Arabic graphemes followed by individual scansion marks", () => {
  for (const level of buildJigsawLevels()) {
    const puzzle = createJigsawPuzzle(level, FOOT_CATALOG, () => .41);
    const expected = [...level.sadrFeet, ...level.ajuzFeet];
    for (let index = 0; index < expected.length; index += 1) {
      const foot = expected[index];
      const letters = Object.values(puzzle.pieces)
        .filter(token => !token.isDistractor && token.originalIndex === index && token.kind === "letter")
        .sort((a, b) => a.partIndex - b.partIndex);
      const symbols = Object.values(puzzle.pieces)
        .filter(token => !token.isDistractor && token.originalIndex === index && token.kind === "symbol")
        .sort((a, b) => a.partIndex - b.partIndex);
      assert.equal(letters.map(token => token.value).join(""), foot.name);
      assert.equal(symbols.map(token => token.rawValue).join(""), foot.pattern);
    }
  }
});

test("base foot spellings still match the canonical scanner catalogue", () => {
  for (const level of buildJigsawLevels()) {
    const canonical = METER_CATALOG.find(item => item.key === level.key);
    for (let index = 0; index < canonical.feet.length; index += 1) {
      const key = canonical.feet[index];
      const catalogFoot = FOOT_CATALOG[key];
      assert.equal(level.feet[index].footKey, key);
      if (index !== canonical.feet.length - 1
          || !["tawil", "basit", "ramal", "saree", "munsarih", "muqtadib"].includes(level.key)) {
        assert.equal(level.feet[index].name, catalogFoot.name);
      }
      assert.match(catalogFoot.pattern, /^[01]+$/u);
    }
  }
});

test("jigsaw uses one-click letter-and-symbol construction and rejects drag-and-drop", async () => {
  const game = await readFile(new URL("anwar-prosody-jigsaw.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.ok(game.includes('kind: "letter"'));
  assert.ok(game.includes('kind: "symbol"'));
  assert.ok(game.includes("function chooseToken(level, tokenId)"));
  assert.ok(game.includes('classList.add("is-wrong")'));
  assert.ok(game.includes("أحسنت! "));
  assert.ok(game.includes("function makeAnswerCell(value, kind, mode)"));
  assert.ok(game.includes("cell.letters.push(token.value)"));
  assert.ok(game.includes("cell.symbols.push(expected.rawValue)"));
  assert.ok(game.includes("jigsaw-bank"));
  assert.ok(!game.includes('addEventListener("pointerdown"'));
  assert.ok(!game.includes('addEventListener("dragstart"'));
  assert.ok(!game.includes("activePointerDrag"));
  assert.ok(html.includes(".jigsaw-work-frame{"));
  assert.ok(html.includes(".jigsaw-piece.is-wrong{"));
  assert.ok(html.includes("jigsaw-error-flash"));
});

test("rank thresholds remain monotonic and bounded", () => {
  assert.equal(calculateJigsawRank(0).name, "طالب مجتهد");
  assert.equal(calculateJigsawRank(300).name, "متقن التقطيع");
  assert.equal(calculateJigsawRank(700).name, "فارس البحور");
  assert.equal(calculateJigsawRank(1200).name, "خبير البحور");
  assert.equal(calculateJigsawRank(1850).name, "ملك العروض");
  assert.equal(calculateJigsawRank(-10).name, JIGSAW_RANKS[0].name);
});
