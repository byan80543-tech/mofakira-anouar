import test from "node:test";
import assert from "node:assert/strict";
import {
  getFreeProsodySources,
  getFreeProsodySource,
  assessVerseMeterForm,
  buildProsodyCritique,
  createProsodyStudyNote
} from "./anwar-prosody-mentor.js";

const catalog = [{ key: "tawil", name: "الطويل", feet: ["faulun", "mafailun", "faulun", "mafailun"] }];
const parse = count => ({ feet: Array.from({ length: count }, (_, i) => ({ position: i + 1 })) });
const candidate = (key, sadrCount, ajuzCount) => ({
  key,
  sadr: { parses: [parse(sadrCount)] },
  ajuz: { parses: [parse(ajuzCount)] }
});

test("free source list is limited to the seven approved books and carries rights cautions", () => {
  const sources = getFreeProsodySources();
  assert.equal(sources.length, 7);
  assert.equal(new Set(sources.map(item => item.bookId)).size, 7);
  assert.ok(sources.every(item => item.url.startsWith("https://")));
  assert.ok(sources.every(item => item.rights));
  assert.equal(getFreeProsodySource("unapproved"), null);
});

test("a base-template match is reported as a provisional complete form", () => {
  const result = assessVerseMeterForm(candidate("tawil", 4, 4), catalog);
  assert.equal(result.status, "tam-template");
  assert.equal(result.label, "تام بحسب قالب البحر الحالي");
  assert.equal(result.verified, false);
});

test("one fewer foot in both halves is only a provisional majzu candidate", () => {
  const result = assessVerseMeterForm(candidate("tawil", 3, 3), catalog);
  assert.equal(result.status, "majzu-potential");
  assert.equal(result.candidates[0], "مجزوء");
  assert.equal(result.verified, false);
});

test("unclassified foot counts are not mislabeled as broken or manhuk", () => {
  const result = assessVerseMeterForm(candidate("tawil", 2, 2), catalog);
  assert.equal(result.status, "unclassified-form");
  assert.equal(result.candidates.length, 0);
  assert.match(result.note, /لا يكفي وحده/u);
});

test("critique distinguishes missing shared templates from a proven metrical break", () => {
  const analysis = { ready: true, identification: { candidates: [], nearMatches: [{ name: "الطويل", differences: [{ type: "missing-bit", actualIndex: 4 }] }] } };
  const result = buildProsodyCritique(analysis, analysis);
  assert.equal(result.status, "unmatched-needs-review");
  assert.match(result.verdict, /ليست إثباتًا للكسر/u);
  assert.equal(result.findings[0].description, "نقص صوتي محتمل");
});

test("study notes preserve source location and cannot mutate active rules", () => {
  const note = createProsodyStudyNote({ bookId: "mizan-al-dhahab", pageNumber: 12, topicIds: ["meters"], claim: "تتغير صورة البحر بحسب موضع التفعيلة في الشطر." });
  assert.equal(note.status, "hypothesis-needs-review");
  assert.equal(note.canChangeRuntimeRules, false);
  assert.throws(() => createProsodyStudyNote({ bookId: "outside", pageNumber: 1, claim: "قاعدة عروضية طويلة بما يكفي" }), /الكتب السبعة/u);
});
