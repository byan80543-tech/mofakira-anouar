import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = name => readFile(new URL(name, import.meta.url), "utf8");

test("the learning bulb is static, inaccessible to pointer interaction, and not a button", async () => {
  const html = await read("./index.html");
  assert.match(html, /<span class="learning-lamp" aria-hidden="true">💡<\/span>/u);
  assert.match(html, /\.learning-lamp\s*\{[^}]*pointer-events:\s*none/u);
  assert.doesNotMatch(html, /<button[^>]*learning-lamp|<a[^>]*learning-lamp/u);
});

test("the meter silently initializes its local learning store without exposing a learning panel", async () => {
  const ui = await read("./anwar-prosody-ui.js");
  const html = await read("./index.html");
  assert.match(ui, /initializeProsodyLearningEngine\(\)\.catch\(\(\)\s*=>\s*\{\}\)/u);
  assert.match(ui, /from "\.\/anwar-prosody-learning\.js"/u);
  assert.doesNotMatch(html, /id="learning-dashboard"|id="learning-library"/u);
});

test("the versioned offline shell precaches the new internal learning module", async () => {
  const worker = await read("../service-worker.js");
  assert.match(worker, /anwar-shell-2026-12-06-v354/u);
  assert.match(worker, /'\.\/prosody\/anwar-prosody-learning\.js'/u);
  assert.match(worker, /'\.\/prosody\/anwar-prosody-study-ledger\.js'/u);
});

test("the grammar no longer refers to unapproved external books or websites", async () => {
  const grammar = await read("./anwar-meter-grammar.js");
  const ruleSourceRegistry = grammar.split("export const METER_RULE_LICENSES")[0];
  assert.doesNotMatch(ruleSourceRegistry, /nyuTable|mustansiriyaTable|imamUniversity|bohoor|ouargla|https?:\/\//u);
});

test("the continuous mentor module is precached and integrated into verse analysis", async () => {
  const worker = await read("../service-worker.js");
  const engine = await read("./anwar-prosody-engine.js");
  const ui = await read("./anwar-prosody-ui.js");
  assert.match(worker, /prosody\/anwar-prosody-mentor\.js/u);
  assert.match(engine, /assessVerseMeterForm/u);
  assert.match(engine, /buildProsodyCritique/u);
  assert.match(ui, /صورة البحر/u);
});

test("prosody UI renders page-level evidence links and contextual review notes", () => {
  const ui = readFileSync(new URL("./anwar-prosody-ui.js", import.meta.url), "utf8");
  assert.match(ui, /PROSODY_STUDY_ENTRIES/u);
  assert.match(ui, /foot\.evidenceIds/u);
  assert.match(ui, /foot\.reviewNote/u);
  assert.match(ui, /evidence\.sourceUrls/u);
  assert.match(ui, /rule-license-status/u);
});
