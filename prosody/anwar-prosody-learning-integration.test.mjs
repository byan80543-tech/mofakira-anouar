import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = name => readFile(new URL(name, import.meta.url), "utf8");

test("the learning mark is discreet and the level indicator is the only visible progress cue", async () => {
  const html = await read("./index.html");
  assert.match(html, /<span class="lamp" aria-hidden="true">💡<\\/span>/u);
  assert.match(html, /class="level-row" aria-label="مستواك"/u);
  assert.doesNotMatch(html, /أثر تعلم المصباح|الصفحات المفهرسة|المعارف المعتمدة/u);
  assert.doesNotMatch(html, /<button[^>]*class="lamp"/u);
});

test("the poem page uses the existing analysis bridge without showing its internal details", async () => {
  const ui = await read("./anwar-prosody-ui.js");
  const html = await read("./index.html");
  assert.match(ui, /analyzePoemWithLearning/u);
  assert.match(ui, /getProsodyLearningRuntimeStatus/u);
  assert.doesNotMatch(ui, /renderLearningImpact|أثر تعلم المصباح|الصفحات المفهرسة|المعارف المعتمدة/u);
  assert.match(html, /id="results"/u);
});

test("the versioned offline shell precaches the prosody page and its existing learning modules", async () => {
  const worker = await read("../service-worker.js");
  assert.match(worker, /anwar-shell-2026-12-07-v392/u);
  assert.ok(worker.includes("./prosody/index.html"));
  assert.ok(worker.includes("./prosody/anwar-prosody-runtime-learning.js"));
  assert.match(worker, /'\\.\\/prosody\\/anwar-prosody-learning\\.js'/u);
  assert.match(worker, /'\\.\\/prosody\\/anwar-prosody-study-ledger\\.js'/u);
});

test("the grammar no longer refers to unapproved external books or websites", async () => {
  const grammar = await read("./anwar-meter-grammar.js");
  const ruleSourceRegistry = grammar.split("export const METER_RULE_LICENSES")[0];
  assert.doesNotMatch(ruleSourceRegistry, /nyuTable|mustansiriyaTable|imamUniversity|bohoor|ouargla|https?:\\/\\//u);
});

test("the continuous mentor module remains in the engine and offline shell", async () => {
  const worker = await read("../service-worker.js");
  const engine = await read("./anwar-prosody-engine.js");
  const ui = await read("./anwar-prosody-ui.js");
  assert.match(worker, /prosody\\/anwar-prosody-mentor\\.js/u);
  assert.match(engine, /assessVerseMeterForm/u);
  assert.match(engine, /buildProsodyCritique/u);
  assert.match(ui, /criticalReview/u);
});

test("prosody UI shows one sourced classical witness and concise diagnostic feedback", async () => {
  const ui = await read("./anwar-prosody-ui.js");
  assert.match(ui, /PROSODY_WITNESSES/u);
  assert.match(ui, /witness\\.sourceUrl/u);
  assert.match(ui, /criticalReview/u);
  assert.doesNotMatch(ui, /PROSODY_STUDY_ENTRIES|foot\\.evidenceIds|rule-license-status/u);
});

import { applyVerifiedProsodyKnowledge } from "./anwar-prosody-runtime-learning.js";
import { identifyMeters, FOOT_CATALOG } from "./anwar-prosody-scanner.js";

test("verified Lamp knowledge reaches analysis only on an exact meter, foot, position and change match", () => {
  const foot = { position: 2, base: "مفاعيلن", actual: "مفاعلن", rule: "القبض", positionKind: "hashw" };
  const candidate = { key: "tawil", name: "الطويل", sadr: { parses: [{ feet: [foot] }] }, ajuz: { parses: [] } };
  const source = {
    source: "mizan-al-dhahab", pageNumber: 42, section: "الزحاف",
    reviewer: "مراجع عروض", rationale: "قورنت القاعدة بموضعها في نص الكتاب وسياق الباب.",
    knowledge: { kind: "meter-rule", meterKey: "tawil", footKey: "مفاعيلن", location: "hashw", change: "القبض", statement: "يجوز القبض في مفاعيلن في حشو الطويل." }
  };
  const result = applyVerifiedProsodyKnowledge({ reasoning: { commonCandidates: [candidate] } }, {
    approvedSourceIds: ["mizan-al-dhahab"], verifiedKnowledge: [source]
  });
  assert.equal(result.learning.applicableRuleCount, 1);
  assert.equal(result.reasoning.commonCandidates[0].learningEvidence[0].pageNumber, 42);
  assert.match(result.learning.explanation, /طبّق الميزان قاعدة اعتمدها المصباح/u);
});

test("unmatched or unverified study material never changes runtime analysis", () => {
  const candidate = { key: "tawil", name: "الطويل", sadr: { parses: [{ feet: [{ position: 2, base: "مفاعيلن", actual: "مفاعلن", rule: "القبض", positionKind: "hashw" }] }] }, ajuz: { parses: [] } };
  const result = applyVerifiedProsodyKnowledge({ status: "single-candidate", candidates: [{ key: "tawil" }], reasoning: { commonCandidates: [candidate] } }, {
    approvedSourceIds: ["mizan-al-dhahab"], verifiedKnowledge: []
  });
  assert.equal(result.learning.verifiedKnowledgeCount, 0);
  assert.equal(result.learning.applicableRuleCount, 0);
  assert.equal(result.reasoning.commonCandidates[0].learningEvidence.length, 0);
});

test("verified learned meter rules can unlock a previously unlicensed foot variation in the live matcher", () => {
  const pattern = "11010" + "101010" + "11010" + "1101010";
  const scan = { ready: true, pattern, readings: [{ mode: "given", pattern }] };
  const withoutLearning = identifyMeters(scan, { meter: "basit", role: "arud" });
  const withLearning = identifyMeters(scan, {
    meter: "tawil",
    role: "arud",
    learnedRules: [{
      meterKey: "tawil",
      footKey: "مفاعيلن",
      location: "hashw",
      change: "الوقص"
    }]
  });
  assert.equal(withoutLearning.candidates.length, 0);
  assert.equal(withLearning.candidates.length, 1);
  assert.equal(withLearning.candidates[0].parses[0].feet[1].rule, "الوقص");
  assert.equal(withLearning.candidates[0].parses[0].feet[1].license.status, "verified-learned-source");
});


test("learned meter rules never cross between full Kamil and majzu Kamil", () => {
  const base = FOOT_CATALOG.mutafailun.pattern;
  const shortened = base.slice(0, -2);
  const fullPattern = base + base + shortened;
  const majzuPattern = base + shortened;
  const fullRule = {
    meterKey: "kamil", footKey: "متفاعلن", location: "darb", change: "الحذف"
  };
  const majzuRule = {
    meterKey: "kamil-majzu", footKey: "متفاعلن", location: "darb", change: "الحذف"
  };
  const full = identifyMeters(
    { ready: true, pattern: fullPattern, readings: [{ mode: "given", pattern: fullPattern }] },
    { meter: "kamil", role: "darb", learnedRules: [fullRule] }
  );
  assert.ok(full.candidates.some(candidate => candidate.key === "kamil"));
  const leakedToMajzu = identifyMeters(
    { ready: true, pattern: majzuPattern, readings: [{ mode: "given", pattern: majzuPattern }] },
    { meter: "kamil-majzu", role: "darb", learnedRules: [fullRule] }
  );
  assert.equal(leakedToMajzu.candidates.length, 0);
  const majzu = identifyMeters(
    { ready: true, pattern: majzuPattern, readings: [{ mode: "given", pattern: majzuPattern }] },
    { meter: "kamil-majzu", role: "darb", learnedRules: [majzuRule] }
  );
  assert.ok(majzu.candidates.some(candidate => candidate.key === "kamil-majzu"));
});
