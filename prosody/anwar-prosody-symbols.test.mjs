import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normalizeProsodySymbol,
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
  assert.equal(normalizeProsodySymbol("—"), "—");
  assert.equal(normalizeProsodySymbol("-"), "—");
});

test("تطبيع الأنماط يحافظ على الترتيب ولا يغير البيانات الأصلية", () => {
  const source = ["1", "0", "/", "o", "١", "٠"];
  assert.deepEqual(normalizeProsodyPattern(source), ["/", "0", "/", "0", "/", "0"]);
  assert.deepEqual(source, ["1", "0", "/", "o", "١", "٠"]);
  assert.deepEqual(normalizeProsodyPattern("1010110"), ["/", "0", "/", "0", "/", "/", "0"]);
  assert.deepEqual(normalizeProsodyPattern("/ 0 · /"), ["/", "0", "/"]);
  assert.deepEqual(normalizeProsodyPattern("?"), ["؟"]);
  assert.deepEqual(normalizeProsodyPattern("10—/"), ["/", "0", "—", "/"]);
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
    assert.ok(source.includes("anwar-prosody-symbols.js?v=20261211-silent-carrier-fixed-symbols"), file);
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
    const row = createProsodySymbolRow(["1", "o", "0", "/", "—"]);
    assert.equal(row.dir, "rtl");
    assert.deepEqual(row.children.map(cell => cell.textContent), ["/", "0", "0", "/", "—"]);
    assert.deepEqual(row.children.map(cell => cell.className), [
      "prosody-game-symbol is-moving",
      "prosody-game-symbol is-still",
      "prosody-game-symbol is-still",
      "prosody-game-symbol is-moving",
      "prosody-game-symbol is-silent"
    ]);
    assert.equal(row.children[4].attributes["aria-label"], "حرف مكتوب لا ينطق في هذا الموضع");
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
