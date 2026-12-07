import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("./", import.meta.url);

test("prosody page is a clean paired-hemistich writing surface", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /class="poem-grid"/u);
  assert.match(html, /id="sadr"/u);
  assert.match(html, /id="ajuz"/u);
  assert.match(html, /class="level-label">مستواك</u);
  assert.match(html, /id="analyze-poem"/u);
  assert.doesNotMatch(html, /مختبر محلي لتحليل النطق|أثر تعلم المصباح|الكتب التي قُرئت/u);
});

test("poem feedback uses existing analysis and evidence without exposing internal learning details", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(ui, /analyzePoemWithLearning/u);
  assert.match(ui, /PROSODY_WITNESSES/u);
  assert.match(ui, /سليم مبدئيًا/u);
  assert.match(ui, /يحتاج مراجعة/u);
  assert.match(ui, /scan-unit.*error/u);
  assert.match(ui, /scan-unit.*good/u);
  assert.match(ui, /مواضع تحتاج إلى فحص/u);
  assert.doesNotMatch(ui, /أثر تعلم المصباح|الكتب التي قُرئت|الصفحات المفهرسة|المعارف المعتمدة/u);
});
