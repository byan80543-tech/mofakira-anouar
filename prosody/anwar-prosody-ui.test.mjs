import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pairHemistichLines } from "./anwar-poem-input.js";

const root = new URL("./", import.meta.url);

test("prosody page is a clean paired-hemistich writing surface", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /class="poem-grid"/u);
  assert.match(html, /id="sadr"/u);
  assert.match(html, /id="ajuz"/u);
  assert.match(html, /مستواك/u);
  assert.match(html, /id="analyze-poem"/u);
  assert.doesNotMatch(html, /مختبر محلي لتحليل النطق|أثر تعلم المصباح|الكتب التي قُرئت/u);
});

test("poem feedback uses existing analysis and evidence without exposing internal learning details", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(ui, /analyzePoemWithLearning/u);
  assert.match(ui, /PROSODY_WITNESSES/u);
  assert.match(ui, /سليم مبدئيًا/u);
  assert.match(ui, /يحتاج مراجعة/u);
  assert.match(ui, /scan-unit/u);
  assert.match(ui, /error/u);
  assert.match(ui, /good/u);
  assert.match(ui, /مواضع تحتاج إلى فحص/u);
  assert.match(ui, /القراءة الصوتية الموافقة/u);
  assert.match(ui, /phoneticChanges/u);
  assert.doesNotMatch(ui, /أثر تعلم المصباح|الكتب التي قُرئت|الصفحات المفهرسة|المعارف المعتمدة/u);
});


test("the editor exposes meter-guided alternate readings as explicit user choices", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(ui, /meterGuidedAlternatives/u);
  assert.match(ui, /قراءات بديلة يساندها الوزن/u);
  assert.match(ui, /جرّب هذه القراءة/u);
  assert.match(ui, /adoptSuggestedVocalization\(item\.index, alternative\)/u);
});

test("an unmatched extra line in one column continues the last paired hemistich", () => {
  const paired = pairHemistichLines(
    "أَنَا أَفْضَلُ الشُّعَرَاءِ أَعْتَرِفُ",
    "وَأُحِبُّ أَهْلَ الشِّعْرِ\nوَالْأَدَبِ"
  );
  assert.deepEqual(paired.verses, [{
    sadr: "أَنَا أَفْضَلُ الشُّعَرَاءِ أَعْتَرِفُ",
    ajuz: "وَأُحِبُّ أَهْلَ الشِّعْرِ وَالْأَدَبِ"
  }]);
  assert.deepEqual(paired.continuations, [{ side: "ajuz", count: 1 }]);
});

test("matching line counts remain separate verses", () => {
  const paired = pairHemistichLines("صدر 1\nصدر 2", "عجز 1\nعجز 2");
  assert.deepEqual(paired.verses, [
    { sadr: "صدر 1", ajuz: "عجز 1" },
    { sadr: "صدر 2", ajuz: "عجز 2" }
  ]);
  assert.deepEqual(paired.continuations, []);
});

test("an orphan hemistich is blocked rather than analyzed as an incomplete verse", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.ok(ui.includes("if (verses.some(verse => !verse || !verse[0] || !verse[1]))"));
});

test("both hemistich fields preserve whole words and share the height of the longer side", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.ok(html.includes("#sadr,#ajuz{height:auto;resize:none;overflow-x:auto;overflow-y:hidden;white-space:pre-wrap;overflow-wrap:normal;word-break:normal;hyphens:none}"));
  assert.ok(!html.includes("overflow-wrap:break-word"));
  assert.ok(html.includes('id="sadr" placeholder="اكتب الشطر الأول هنا..." spellcheck="false" autocapitalize="off" wrap="soft"'));
  assert.ok(html.includes('id="ajuz" placeholder="اكتب الشطر الثاني هنا..." spellcheck="false" autocapitalize="off" wrap="soft"'));
  assert.ok(ui.includes("function resizePoemFields()"));
  assert.ok(ui.includes("const sharedHeight = fields.reduce("));
  assert.ok(ui.includes("getPoemFieldHeight(field.scrollHeight)"));
  assert.ok(ui.includes('field.style.overflowY = "hidden"'));
  assert.ok(ui.includes('window.addEventListener("resize", resizePoemFields'));
  assert.ok(ui.includes("new ResizeObserver(resizePoemFieldsWhenWidthChanges)"));
  assert.ok(ui.includes("resizePoemFields();\\nif (document.fonts?.ready)"));
  assert.ok(ui.includes("await refreshLevelIndicator();"));
});
