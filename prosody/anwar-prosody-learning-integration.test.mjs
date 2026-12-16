import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = name => readFile(new URL(name, import.meta.url), "utf8");

test("the new dashboard displays only real analysis indicators instead of a decorative learning score", async () => {
  const html = await read("./index.html");
  assert.ok(html.includes('id="indicator-compatible"'));
  assert.ok(html.includes('id="indicator-readiness"'));
  assert.ok(html.includes('id="meter-summary"'));
  assert.ok(html.includes('id="meter-library"'));
  assert.doesNotMatch(html, /class="lamp"|class="level-row"|100% Balanced/u);
  assert.doesNotMatch(html, /أثر تعلم المصباح|الصفحات المفهرسة|المعارف المعتمدة/u);
});

test("the redesigned poem page retains the local learning and vocalization bridge without exposing its internals", async () => {
  const ui = await read("./anwar-prosody-ui.js");
  const html = await read("./index.html");
  assert.ok(ui.includes("analyzePoemWithLearning"));
  assert.ok(ui.includes("parsePoemText"));
  assert.ok(html.includes('id="poem-text"'));
  assert.ok(html.includes('id="analysis-results"'));
  const learner = await read("./anwar-prosody-learning.js");
  assert.ok(learner.includes('"anwar:prosody-learning-progress"'));
  assert.ok(learner.includes("completionPercent: cumulativeProgress.completionPercent"));
  assert.doesNotMatch(ui, /getProsodyLearningRuntimeStatus|refreshLevelIndicator|renderLearningImpact|أثر تعلم المصباح|الصفحات المفهرسة|المعارف المعتمدة/u);
});

test("the versioned offline shell precaches the prosody page and its existing learning modules", async () => {
  const worker = await read("../service-worker.js");
  assert.match(worker, /anwar-shell-\d{4}-\d{2}-\d{2}-v[0-9]+/u);
  assert.ok(worker.includes("./prosody/index.html"));
  assert.ok(worker.includes("./prosody/anwar-prosody-runtime-learning.js"));
  assert.ok(worker.includes("./prosody/anwar-prosody-tashkeel-bridge.js"));
  assert.ok(worker.includes("./prosody/anwar-prosody-learning.js"));
  assert.ok(worker.includes("./prosody/anwar-prosody-study-ledger.js"));
});

test("the grammar no longer refers to unapproved external books or websites", async () => {
  const grammar = await read("./anwar-meter-grammar.js");
  const ruleSourceRegistry = grammar.split("export const METER_RULE_LICENSES")[0];
  assert.doesNotMatch(ruleSourceRegistry, /nyuTable|mustansiriyaTable|imamUniversity|bohoor|ouargla|https?:\/\//u);
});

test("the continuous mentor module remains in the engine and offline shell", async () => {
  const worker = await read("../service-worker.js");
  const engine = await read("./anwar-prosody-engine.js");
  const ui = await read("./anwar-prosody-ui.js");
  assert.ok(worker.includes("prosody/anwar-prosody-mentor.js"));
  assert.ok(engine.includes("assessVerseMeterForm"));
  assert.ok(engine.includes("buildProsodyCritique"));
  assert.ok(ui.includes("criticalReview"));
});

test("prosody UI shows one classical witness by poet attribution and concise diagnostic feedback", async () => {
  const ui = await read("./anwar-prosody-ui.js");
  assert.ok(ui.includes("PROSODY_WITNESSES"));
  assert.ok(ui.includes("witness.poet"));
  assert.ok(ui.includes("witness.meterName"));
  assert.ok(ui.includes("witness.sadr"));
  assert.ok(ui.includes("witness.ajuz"));
  assert.doesNotMatch(ui, /witness\.sourceUrl|مصدر الشاهد/u);
  assert.ok(ui.includes("criticalReview"));
  assert.doesNotMatch(ui, /PROSODY_STUDY_ENTRIES|foot\.evidenceIds|rule-license-status/u);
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


test("majzu Wafir keeps Qistas qataf limited to square darb despite learned candidates", () => {
  const base = FOOT_CATALOG.mafaalatun.pattern;
  const qatf = base.slice(0, 4) + "0" + base.slice(5);
  const darbPattern = base + qatf.slice(0, -2);
  const darb = identifyMeters(
    { ready: true, pattern: darbPattern, readings: [{ mode: "given", pattern: darbPattern }] },
    { meter: "wafir-majzu", role: "darb", learnedRules: [{
      meterKey: "wafir-majzu", footKey: "mafaalatun", location: "darb", change: "القطف"
    }] }
  );
  assert.ok(darb.candidates.some(candidate =>
    candidate.parses.some(parse => parse.feet.at(-1).rule === "القطف")
  ));

  const arud = identifyMeters(
    { ready: true, pattern: darbPattern, readings: [{ mode: "given", pattern: darbPattern }] },
    { meter: "wafir-majzu", role: "arud", learnedRules: [{
      meterKey: "wafir-majzu", footKey: "mafaalatun", location: "arud", change: "القطف"
    }] }
  );
  assert.equal(arud.candidates.length, 0);

  const hashwPattern = qatf.slice(0, -2) + base;
  const hashw = identifyMeters(
    { ready: true, pattern: hashwPattern, readings: [{ mode: "given", pattern: hashwPattern }] },
    { meter: "wafir-majzu", role: "darb", learnedRules: [{
      meterKey: "wafir-majzu", footKey: "mafaalatun", location: "hashw", change: "القطف"
    }] }
  );
  assert.equal(hashw.candidates.length, 0);
});

test("verified Wafir knowledge never crosses from full form into majzu Wafir evidence", async () => {
  const { applyVerifiedProsodyKnowledge } = await import("./anwar-prosody-runtime-learning.js");
  const foot = { position: 2, base: "مفاعلتن", actual: "مفاعلْتن", rule: "العصب", positionKind: "darb" };
  const candidate = { key: "wafir-majzu", name: "مجزوء الوافر", sadr: { parses: [] }, ajuz: { parses: [{ feet: [foot] }] } };
  const fullFormRule = {
    source: "ahda-sabil", pageNumber: 37, reviewer: "مراجع عروض",
    rationale: "قاعدة موثقة لصورة الوافر التام فقط بعد مقابلة موضعها.",
    knowledge: { kind: "meter-rule", meterKey: "wafir", footKey: "مفاعلتن", location: "darb", change: "العصب", statement: "قاعدة خاصة بالوافر التام." }
  };
  const result = applyVerifiedProsodyKnowledge({ reasoning: { commonCandidates: [candidate] } }, {
    approvedSourceIds: ["ahda-sabil"], verifiedKnowledge: [fullFormRule]
  });
  assert.equal(result.reasoning.commonCandidates[0].learningEvidence.length, 0);
  assert.equal(result.learning.applicableRuleCount, 0);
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

test("poem analysis runs the local diacritizer before the meter engine and preserves source text", async () => {
  const runtime = await read("./anwar-prosody-runtime-learning.js");
  const bridge = await read("./anwar-prosody-tashkeel-bridge.js");
  assert.ok(runtime.includes("prepareVersesWithTashkeel"));
  assert.ok(runtime.includes("analyzePoem(prepared.verses"));
  assert.ok(bridge.includes("createLocalTashkeelEngine"));
  assert.ok(bridge.includes("originalSadr"));
  assert.ok(bridge.includes("suggestedSadr"));
});

test("the UI exposes only complete machine diacritization for explicit adoption", async () => {
  const ui = await read("./anwar-prosody-ui.js");
  const bridge = await read("./anwar-prosody-tashkeel-bridge.js");
  const runtime = await read("./anwar-prosody-runtime-learning.js");
  assert.ok(ui.includes("اقتراح التشكيل الآلي"));
  assert.ok(ui.includes("اعتماد التشكيل في النص"));
  assert.ok(ui.includes("suggestion?.usedForAnalysis"));
  assert.ok(ui.includes("اقتراح تشكيل غير مكتمل — لم يُستخدم في فحص الوزن"));
  assert.ok(bridge.includes("inspectVocalization(proposed).ready"));
  assert.ok(bridge.includes("result.usedForAnalysis = sadrComplete && ajuzComplete"));
  assert.ok(runtime.includes('"proposal-incomplete"'));
  assert.ok(ui.includes("adoptSuggestedVocalization"));
});


test("meter-guided tashkeel receives the verified rules from the local book learner", async () => {
  const bridge = await read("./anwar-prosody-tashkeel-bridge.js");
  const runtime = await read("./anwar-prosody-runtime-learning.js");
  assert.match(bridge, /options\.learnedRules \?\? \[\]/u);
  assert.match(runtime, /prepareVersesWithTashkeel\(verses, undefined, \{ learnedRules: context\.learnedRules \}\)/u);
});
