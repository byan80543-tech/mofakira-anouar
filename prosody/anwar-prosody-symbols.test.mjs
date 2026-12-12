import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normalizeProsodySymbol,
  calculateProsodySymbolFitScale,
  normalizeProsodyPattern,
  prosodySymbolState,
  createProsodySymbolRow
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

test("المكوّن المشترك هو مرجع العرض في المحلل واللعبة والمصفوفة والأحجية", async () => {
  const root = new URL("./", import.meta.url);
  for (const file of [
    "anwar-prosody-ui.js",
    "anwar-prosody-quiz.js",
    "anwar-prosody-matrix.js",
    "anwar-prosody-jigsaw.js"
  ]) {
    const source = await readFile(new URL(file, root), "utf8");
    assert.ok(source.includes("createProsodySymbolRow("), file);
    assert.ok(source.includes("anwar-prosody-symbols.js?v=20261212-responsive-symbol-fit"), file);
  }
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


test("حجم الرموز يبقى أصلياً عند الاتساع ويتقلص تناسبياً عند ضيق المستطيل", () => {
  assert.equal(calculateProsodySymbolFitScale(700, 20, 27, 4), 1);
  assert.ok(Math.abs(calculateProsodySymbolFitScale(400, 20, 27, 4) - (400 / 616)) < 0.000001);
  assert.equal(calculateProsodySymbolFitScale(200, 20, 27, 4), 0.55);
  assert.equal(calculateProsodySymbolFitScale(700, 1, 27, 4), 1);
});

test("المكوّن المشترك يربط التصغير بالصف من دون استبدال رموز الحركة والسكون", async () => {
  const source = await readFile(new URL("anwar-prosody-symbols.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../service-worker.js", import.meta.url), "utf8");
  assert.ok(source.includes("new ResizeObserver"));
  assert.ok(source.includes("data-prosody-symbol-fit"));
  assert.ok(source.includes("MIN_RESPONSIVE_SYMBOL_SCALE = 0.55"));
  assert.ok(html.includes('.prosody-game-symbols[data-prosody-symbol-fit="ready"]'));
  assert.ok(html.includes("font-size:calc(var(--anwar-prosody-symbol-font-size) * var(--anwar-prosody-symbol-scale))"));
  assert.ok(worker.includes("anwar-shell-2026-12-12-v588"));
  assert.ok(worker.includes("./prosody/anwar-prosody-symbols.js?v=20261212-responsive-symbol-fit"));
});
