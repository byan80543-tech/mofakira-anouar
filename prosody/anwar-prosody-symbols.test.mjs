import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normalizeProsodySymbol,
  normalizeProsodyPattern,
  prosodySymbolState,
  createProsodySymbolRow,
  calculateProsodyPatternFontSize,
  createResponsiveProsodyPatternText
} from "./anwar-prosody-symbols.js";

test("كل قيم الحركة والسكون تطبع بالشرطة المائلة والصفر", () => {
  assert.equal(normalizeProsodySymbol("1"), "/");
  assert.equal(normalizeProsodySymbol("/"), "/");
  assert.equal(normalizeProsodySymbol("١"), "/");
  assert.equal(normalizeProsodySymbol("0"), "0");
  assert.equal(normalizeProsodySymbol("o"), "0");
  assert.equal(normalizeProsodySymbol("O"), "0");
  assert.equal(normalizeProsodySymbol("٠"), "0");
  assert.equal(normalizeProsodySymbol("—"), "");
  assert.equal(normalizeProsodySymbol("–"), "");
  assert.equal(normalizeProsodySymbol("-"), "");
});

test("تطبيع الأنماط يحافظ على الترتيب ولا يغير البيانات الأصلية", () => {
  const source = ["1", "0", "/", "o", "١", "٠"];
  assert.deepEqual(normalizeProsodyPattern(source), ["/", "0", "/", "0", "/", "0"]);
  assert.deepEqual(source, ["1", "0", "/", "o", "١", "٠"]);
  assert.deepEqual(normalizeProsodyPattern("1010110"), ["/", "0", "/", "0", "/", "/", "0"]);
  assert.deepEqual(normalizeProsodyPattern("/ 0 · /"), ["/", "0", "/"]);
  assert.deepEqual(normalizeProsodyPattern("?"), ["؟"]);
  assert.deepEqual(normalizeProsodyPattern("10—/-–/"), ["/", "0", "/", "/"]);
});

test("لكل رمز فئة بصرية معروفة", () => {
  assert.equal(prosodySymbolState("1"), "is-moving");
  assert.equal(prosodySymbolState("/"), "is-moving");
  assert.equal(prosodySymbolState("0"), "is-still");
  assert.equal(prosodySymbolState("o"), "is-still");
  assert.equal(prosodySymbolState("?"), "is-unknown");
  assert.equal(prosodySymbolState("—"), "is-silent");
});

test("المحلل واللعبة والمصفوفة تستخدم خلايا الرموز، والأحجية تستخدم السطر الرسمي المتصل", async () => {
  const root = new URL("./", import.meta.url);
  for (const file of [
    "anwar-prosody-ui.js",
    "anwar-prosody-quiz.js",
    "anwar-prosody-matrix.js"
  ]) {
    const source = await readFile(new URL(file, root), "utf8");
    assert.ok(source.includes("createProsodySymbolRow("), file);
    assert.ok(source.includes("anwar-prosody-symbols.js?v=20261212-official-pattern-text"), file);
  }
  const jigsaw = await readFile(new URL("anwar-prosody-jigsaw.js", root), "utf8");
  assert.ok(jigsaw.includes("createResponsiveProsodyPatternText("));
  assert.ok(jigsaw.includes("anwar-prosody-symbols.js?v=20261212-official-pattern-text"));
  assert.doesNotMatch(jigsaw, /createProsodySymbolRow/u);
});

test("المكوّن يخرج الصفوف نفسها من الصفر والشرطة وبالحجم المرئي الموحد", () => {
  const originalDocument = globalThis.document;
  const createElement = () => ({
    className: "",
    textContent: "",
    dir: "",
    children: [],
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    append(child) { this.children.push(child); }
  });
  globalThis.document = { createElement };
  try {
    const row = createProsodySymbolRow(["1", "o", "0", "/", "—", "-", "–"]);
    assert.equal(row.dir, "rtl");
    assert.deepEqual(row.children.map(cell => cell.textContent), ["/", "0", "0", "/"]);
    assert.deepEqual(row.children.map(cell => cell.className), [
      "prosody-game-symbol is-moving",
      "prosody-game-symbol is-still",
      "prosody-game-symbol is-still",
      "prosody-game-symbol is-moving"
    ]);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});


test("السطر الرسمي يحتفظ بحجمه الأصلي ثم يصغر فقط عند تجاوز عرض إطاره", () => {
  assert.equal(calculateProsodyPatternFontSize(260, 20, 16), 16);
  assert.ok(Math.abs(calculateProsodyPatternFontSize(150, 20, 16) - 11.71875) < 0.000001);
  assert.equal(calculateProsodyPatternFontSize(90, 20, 16), 11.5);
  assert.equal(calculateProsodyPatternFontSize(260, 1, 16), 16);
});

test("السطر الرسمي يطبع الشرطة والصفر كنص متصل ولا ينشئ خلايا دائرية", () => {
  const originalDocument = globalThis.document;
  const createElement = () => ({
    className: "",
    textContent: "",
    dir: "",
    attributes: {},
    dataset: {},
    style: { fontSize: "" },
    setAttribute(name, value) { this.attributes[name] = value; }
  });
  globalThis.document = { createElement };
  try {
    const node = createResponsiveProsodyPatternText("1010/٠", "jigsaw-binary-pattern", {
      ariaLabel: "تقطيع الصدر"
    });
    assert.equal(node.textContent, "/0/0/0");
    assert.equal(node.dir, "rtl");
    assert.ok(node.className.includes("prosody-pattern-text"));
    assert.ok(node.className.includes("jigsaw-binary-pattern"));
    assert.equal(node.attributes["aria-label"], "تقطيع الصدر");
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test("خلايا اللعب المنفردة لا تحمل آلية تصغير عامة، وسطر البيت له آلية مستقلة", async () => {
  const source = await readFile(new URL("anwar-prosody-symbols.js", import.meta.url), "utf8");
  assert.ok(source.includes("createResponsiveProsodyPatternText"));
  assert.ok(source.includes("normalizeProsodyPattern(pattern).join(\"\")"));
  assert.doesNotMatch(source, /data-prosody-symbol-fit|MIN_RESPONSIVE_SYMBOL_SCALE/u);
});
