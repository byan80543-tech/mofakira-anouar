import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normalizeProsodySymbol,
  normalizeProsodyPattern,
  prosodySymbolState
} from "./anwar-prosody-symbols.js";

test("كل قيم الحركة والسكون تطبع بالشرطة المائلة والصفر", () => {
  assert.equal(normalizeProsodySymbol("1"), "/");
  assert.equal(normalizeProsodySymbol("/"), "/");
  assert.equal(normalizeProsodySymbol("١"), "/");
  assert.equal(normalizeProsodySymbol("0"), "0");
  assert.equal(normalizeProsodySymbol("o"), "0");
  assert.equal(normalizeProsodySymbol("O"), "0");
  assert.equal(normalizeProsodySymbol("٠"), "0");
});

test("تطبيع الأنماط يحافظ على الترتيب ولا يغير البيانات الأصلية", () => {
  const source = ["1", "0", "/", "o", "١", "٠"];
  assert.deepEqual(normalizeProsodyPattern(source), ["/", "0", "/", "0", "/", "0"]);
  assert.deepEqual(source, ["1", "0", "/", "o", "١", "٠"]);
  assert.deepEqual(normalizeProsodyPattern("1010110"), ["/", "0", "/", "0", "/", "/", "0"]);
  assert.deepEqual(normalizeProsodyPattern("/ 0 · /"), ["/", "0", "/"]);
  assert.deepEqual(normalizeProsodyPattern("?"), ["؟"]);
});

test("لكل رمز فئة بصرية معروفة", () => {
  assert.equal(prosodySymbolState("1"), "is-moving");
  assert.equal(prosodySymbolState("/"), "is-moving");
  assert.equal(prosodySymbolState("0"), "is-still");
  assert.equal(prosodySymbolState("o"), "is-still");
  assert.equal(prosodySymbolState("?"), "is-unknown");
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
    assert.match(source, /createProsodySymbolRow/u, file);
    assert.match(source, /anwar-prosody-symbols\.js\?v=20261211-unified-symbol-identity/u, file);
  }
});
