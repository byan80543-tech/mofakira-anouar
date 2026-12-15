import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildJigsawLevels, createJigsawPuzzle, calculateJigsawRank, auditJigsawLevels, stepJigsawSymbolScale,
  formatJigsawPatternForArabic, JIGSAW_LEVEL_KEYS, JIGSAW_RANKS
} from "./anwar-prosody-jigsaw.js";
import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import { METER_CADENCE_MATRIX } from "./meters/index.js";
import { getProsodyMeterFootTemplate } from "./anwar-prosody-foot-vocalization.js";

test("manual jigsaw symbol scaling changes only by a bounded tenth", () => {
  assert.equal(stepJigsawSymbolScale(1, -1), 0.9);
  assert.equal(stepJigsawSymbolScale(0.7, -1), 0.6);
  assert.equal(stepJigsawSymbolScale(0.6, -1), 0.6);
  assert.equal(stepJigsawSymbolScale(0.9, 1), 1);
  assert.equal(stepJigsawSymbolScale(1, 1), 1);
  assert.equal(stepJigsawSymbolScale(Number.NaN, -1), 0.9);
});

test("automatic symbol fitting is limited to the Kamil jigsaw answer frame", async () => {
  const source = await readFile(new URL("anwar-prosody-jigsaw.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.ok(source.includes('function makeAnswerCell(values, kind, mode, levelKey)'));
  assert.ok(source.includes('if (levelKey === "kamil")'));
  assert.ok(source.includes('makeAnswerCell(answers.map(answer => answer.symbols.join("")), "pattern", mode, level.key)'));
  assert.ok(source.includes('symbolRow.dataset.autoFit = "true"'));
  assert.ok(source.includes('symbolRow.dataset.symbolCount = String(symbolCount)'));
  assert.ok(source.includes('symbolRow.style.setProperty("--jigsaw-symbol-count", String(Math.max(1, symbolCount)))'));
  const fitBlock = html.slice(html.indexOf("/* تجربة محصورة في أحجية بحر الكامل"));
  assert.ok(fitBlock.includes('.jigsaw-card[data-level-key="kamil"]'));
  assert.ok(fitBlock.includes("container-type:inline-size"));
  assert.ok(fitBlock.includes("100cqi"));
  assert.ok(fitBlock.includes("var(--jigsaw-symbol-count,1)"));
  assert.ok(fitBlock.includes("overflow:hidden"));
  assert.ok(fitBlock.includes(".jigsaw-answer-pattern"));
  assert.doesNotMatch(fitBlock, /\.jigsaw-piece-main|\.jigsaw-museum|\.jigsaw-card\[data-level-key="(?:tawil|basit|rajaz|ramal|wafir)"/u);
});

test("numeric jigsaw patterns preserve canonical order for the shared RTL symbol row", () => {
  const canonical = "1010110";
  assert.equal(formatJigsawPatternForArabic(canonical), "1010110");
  assert.equal(canonical, "1010110");
  assert.equal(formatJigsawPatternForArabic("1110"), "1110");
});

test("jigsaw groups both feet lines before the two continuous scansion lines", async () => {
  const source = await readFile(new URL("anwar-prosody-jigsaw.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.ok(source.includes('createElement("strong", "jigsaw-answer-group-title", "التفعيلات")'));
  assert.ok(source.includes('createElement("strong", "jigsaw-answer-group-title", "رموز التقطيع")'));
  assert.ok(source.includes('makeSideRow(side, "name")'));
  assert.ok(source.includes('makeSideRow(side, "pattern")'));
  assert.ok(source.includes('sourceParts.join("")'), "all scansion symbols for one hemistich must form one line");
  assert.ok(source.includes('createElement("span", "jigsaw-answer-foot-group")'));
  assert.ok(source.includes("index < parts.length - 1"), "a separator belongs to the preceding foot group and never floats alone");
  assert.ok(source.includes('createProsodySymbolRow(formatJigsawPatternForArabic(value), "jigsaw-binary-pattern"'));
  assert.ok(source.includes('createProsodySymbolRow(formatJigsawPatternForArabic(value), "jigsaw-binary-pattern"'));
  assert.ok(source.includes('createProsodySymbolRow(\n      formatJigsawPatternForArabic(level.feet[0].pattern)'));
  assert.ok(source.includes("createProsodySymbolRow("));
  assert.doesNotMatch(source, /createResponsiveProsodyPatternText/u);
  assert.ok(html.includes(".jigsaw-answer-group{"));
  assert.ok(html.includes(".jigsaw-answer-row{"));
  assert.ok(html.includes(".jigsaw-answer-pattern .jigsaw-answer-part"));
  assert.ok(html.includes(".jigsaw-answer-pattern .jigsaw-answer-part>.prosody-game-symbols{"));
  assert.ok(html.includes(".jigsaw-answer-name .jigsaw-answer-value"));
  assert.ok(html.includes(".jigsaw-answer-foot-group{"));
  assert.ok(html.includes(".jigsaw-piece-tray{"));
  assert.ok(html.includes(".jigsaw-symbol-scale-control"));
  assert.ok(html.includes(".workspace{") && html.includes("max-width:none;") && html.includes("transform:none;"));
  assert.ok(html.includes("flex-flow:row nowrap"));
  assert.ok(html.includes("overflow-x:auto"));
  assert.doesNotMatch(source, /jigsaw-foot-answer|jigsaw-side-board/u);
});


test("jigsaw bank is fully visible, centered, and free of redundant guidance labels", async () => {
  const source = await readFile(new URL("anwar-prosody-jigsaw.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.ok(source.includes('createElement("strong", "jigsaw-tray-title", "بنك الحروف والرموز")'));
  assert.doesNotMatch(source, /jigsaw-side-label|jigsaw-tray-hint|قم ببناء تفعيلات بحر|انقر حروف التفعيلة|ابدأ بحروف التفعيلة/u);
  assert.ok(source.includes('sub.textContent = "×" + token.count;'));
  assert.ok(source.includes('feedback: ""'));
  assert.ok(source.includes('row.setAttribute("aria-label", side.sideName + "؛ "'));
  const finalLayout = html.slice(html.lastIndexOf("/* أحجية البحور: بنك ظاهر كامل"));
  assert.ok(finalLayout.includes(".jigsaw-work-frame{grid-template-rows:auto auto;"));
  assert.ok(finalLayout.includes(".jigsaw-board{grid-template-rows:auto auto;"));
  assert.ok(finalLayout.includes(".jigsaw-answer-row{grid-template-columns:minmax(0,1fr);"));
  assert.ok(finalLayout.includes(".jigsaw-piece-tray{grid-template-columns:repeat(auto-fit,minmax(58px,1fr));"));
  assert.ok(finalLayout.includes("height:auto;max-height:none;overflow:visible;"));
  assert.ok(finalLayout.includes(".jigsaw-museum{width:100%;max-width:1120px;margin-inline:auto;"));
  assert.ok(finalLayout.includes(".jigsaw-card-feedback:empty{display:none}"));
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
  const sharedFinal = getProsodyMeterFootTemplate("basit").feet.at(-1);
  for (const side of [level.sadrFeet, level.ajuzFeet]) {
    assert.equal(side.at(-1).name, sharedFinal.name);
    assert.equal(side.at(-1).pattern, sharedFinal.pattern);
    assert.equal(side.at(-1).variantKey, sharedFinal.variantKey);
  }
});

test("Basit jigsaw preserves the documented فَعِلُنْ letters and 1110 scansion at both endings", () => {
  const level = buildJigsawLevels().find(item => item.key === "basit");
  const puzzle = createJigsawPuzzle(level, FOOT_CATALOG, () => 0);
  const sadrIndex = level.sadrFeet.length - 1;
  const ajuzIndex = level.sadrFeet.length + level.ajuzFeet.length - 1;
  for (const index of [sadrIndex, ajuzIndex]) {
    const letters = puzzle.sequence.filter(step => step.index === index && step.kind === "letter")
      .sort((a, b) => a.partIndex - b.partIndex);
    const symbols = puzzle.sequence.filter(step => step.index === index && step.kind === "symbol")
      .sort((a, b) => a.partIndex - b.partIndex);
    assert.equal(letters.map(step => step.value).join(""), "فَعِلُنْ");
    assert.equal(symbols.map(step => step.rawValue).join(""), "1110");
  }
  assert.equal(Object.values(puzzle.pieces).some(token =>
    token.kind === "name" && token.value === "فاعلن"), false);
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

test("every board groups repeated letters and symbols into a counted mixed bank", () => {
  for (const level of buildJigsawLevels()) {
    const puzzle = createJigsawPuzzle(level, FOOT_CATALOG, () => .37);
    const expectedCount = level.sadrFeet.length + level.ajuzFeet.length;
    const tokens = Object.values(puzzle.pieces);
    const usedCounts = new Map();
    for (const step of puzzle.sequence) {
      const key = step.kind + "|" + step.value;
      usedCounts.set(key, (usedCounts.get(key) || 0) + 1);
    }
    assert.equal(puzzle.cells.length, expectedCount);
    assert.equal(puzzle.cells.every(cell => cell.letters.length === 0 && cell.symbols.length === 0), true);
    assert.equal(puzzle.sequence.length,
      [...usedCounts.values()].reduce((sum, count) => sum + count, 0));
    assert.equal(tokens.length, puzzle.tray.length);
    assert.equal(new Set(puzzle.tray).size, puzzle.tray.length);
    assert.equal(puzzle.sequence[0].kind, "letter");
    const firstFootLetterCount = puzzle.sequence.filter(step => step.index === 0 && step.kind === "letter").length;
    assert.ok(firstFootLetterCount > 0);
    assert.ok(puzzle.sequence.slice(0, firstFootLetterCount).every(step => step.kind === "letter"));
    assert.equal(puzzle.sequence[firstFootLetterCount].kind, "symbol");
    for (const [key, count] of usedCounts) {
      const [kind, value] = key.split("|");
      const token = tokens.find(item => item.kind === kind && item.value === value);
      assert.ok(token);
      assert.equal(token.count, count);
      assert.equal(token.isDistractor, false);
    }
    const expectedKeys = new Set(usedCounts.keys());
    for (const token of tokens.filter(item => item.isDistractor)) {
      assert.equal(expectedKeys.has(token.kind + "|" + token.value), false);
    }
    for (const tokenId of puzzle.tray) assert.ok(puzzle.pieces[tokenId]);
  }
});

test("every expected tafeela remains in source order as letters followed by individual scansion marks", () => {
  for (const level of buildJigsawLevels()) {
    const puzzle = createJigsawPuzzle(level, FOOT_CATALOG, () => .41);
    const expected = [...level.sadrFeet, ...level.ajuzFeet];
    for (let index = 0; index < expected.length; index += 1) {
      const foot = expected[index];
      const letters = puzzle.sequence.filter(step => step.index === index && step.kind === "letter")
        .sort((a, b) => a.partIndex - b.partIndex);
      const symbols = puzzle.sequence.filter(step => step.index === index && step.kind === "symbol")
        .sort((a, b) => a.partIndex - b.partIndex);
      assert.equal(letters.map(step => step.value).join(""), foot.name);
      assert.equal(symbols.map(step => step.rawValue).join(""), foot.pattern);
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
  assert.ok(game.includes("function makeAnswerCell(values, kind, mode, levelKey)"));
  assert.ok(game.includes("cell.letters.push(token.value)"));
  assert.ok(game.includes("cell.symbols.push(expected.rawValue)"));
  assert.ok(game.includes("jigsaw-bank"));
  assert.ok(game.includes('makeAnswerCell(answers.map(answer => answer.letters.join("")), "name", mode, level.key)'));
  assert.ok(game.includes('makeAnswerCell(answers.map(answer => answer.symbols.join("")), "pattern", mode, level.key)'));
  assert.doesNotMatch(game, /jigsaw-foot-answer/u);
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
