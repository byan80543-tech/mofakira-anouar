import test from "node:test";
import assert from "node:assert/strict";

import {
  ORIGINAL_PROSODY_METER_KEYS,
  PROSODY_METER_CHANGE_CHALLENGES,
  deriveMeterChangeEditScript,
  createMeterChangeEditScriptFromIndexedChanges,
  applyMeterChangeEditScript,
  getProsodyMeterChangeForms,
  getProsodyMeterChangeChallengesForForm,
  createProsodyMeterChangeRound
} from "./anwar-prosody-meter-changes.js";
import {
  METER_CATALOG,
  FOOT_CATALOG,
  getMeterFootTrainingVariants
} from "./anwar-prosody-scanner.js";

test("the change game exposes all sixteen original meters", () => {
  assert.equal(ORIGINAL_PROSODY_METER_KEYS.length, 16);
  assert.equal(new Set(ORIGINAL_PROSODY_METER_KEYS).size, 16);
  for (const meterKey of ORIGINAL_PROSODY_METER_KEYS) {
    assert.ok(METER_CATALOG.some(form => form.key === meterKey), `missing base form: ${meterKey}`);
    assert.ok(getProsodyMeterChangeForms(meterKey).some(form => form.key === meterKey),
      `missing selectable original form: ${meterKey}`);
  }
});

test("the licensed challenge bank contains usable exercises", () => {
  assert.ok(PROSODY_METER_CHANGE_CHALLENGES.length > 0);
});

test("every game challenge is licensed by the exact scanner meter/form/foot/location tuple", () => {
  const ids = new Set();
  for (const challenge of PROSODY_METER_CHANGE_CHALLENGES) {
    assert.ok(!ids.has(challenge.id), `duplicate challenge: ${challenge.id}`);
    ids.add(challenge.id);

    const form = METER_CATALOG.find(item => item.key === challenge.formKey);
    assert.ok(form, `missing catalog form: ${challenge.formKey}`);
    assert.equal(form.feet[challenge.footPosition - 1], challenge.footKey);
    assert.deepEqual(challenge.meterFeet.map(item => item.footKey), form.feet);
    assert.deepEqual(challenge.meterFeet.map(item => item.pattern),
      form.feet.map(key => FOOT_CATALOG[key].pattern));
    assert.equal(FOOT_CATALOG[challenge.footKey].pattern, challenge.basePattern);
    assert.ok(["hashw", "arud", "darb"].includes(challenge.location));
    assert.ok(challenge.sourceIds.length > 0);
    assert.ok(challenge.evidenceIds.length > 0);
    assert.ok(challenge.sourceTitles.length > 0);
    assert.notEqual(challenge.reviewStatus, "provisional-pending-seven-book-verification");

    const roles = challenge.contexts;
    assert.ok(roles.length > 0);
    for (const role of roles) {
      const variants = getMeterFootTrainingVariants({
        meterKey: challenge.formKey,
        footKey: challenge.footKey,
        position: challenge.footPosition - 1,
        count: challenge.footCount,
        role
      });
      assert.ok(variants.some(variant =>
        variant.rule === challenge.rule
        && variant.pattern === challenge.targetPattern
        && variant.location === challenge.location
        && variant.license.evidenceIds.some(id => challenge.evidenceIds.includes(id))
      ), `challenge bypasses scanner licensing: ${challenge.id}`);
    }
  }
});

test("every challenge's edit plan reconstructs the scanner's exact licensed pattern", () => {
  for (const challenge of PROSODY_METER_CHANGE_CHALLENGES) {
    const operations = challenge.operations;
    assert.ok(operations.length > 0);
    assert.equal(applyMeterChangeEditScript(challenge.basePattern, operations), challenge.targetPattern);
    assert.equal(
      applyMeterChangeEditScript(
        challenge.basePattern, operations,
        operations.filter(operation => operation.type !== "keep").map(operation => operation.value)
      ),
      challenge.targetPattern
    );
    assert.equal(operations.filter(operation => operation.type !== "keep").length,
      challenge.edits.length);
  }
});

test("edit scripts handle deletion, replacement, and insertion without changing retained symbols", () => {
  const cases = [
    ["10110", "0110"],
    ["10110", "11110"],
    ["00", "100"]
  ];
  for (const [source, target] of cases) {
    const operations = deriveMeterChangeEditScript(source, target);
    assert.equal(applyMeterChangeEditScript(source, operations), target);
  }
  assert.deepEqual(deriveMeterChangeEditScript("invalid", "1010"), []);
  assert.deepEqual(deriveMeterChangeEditScript("1010", "1010"), []);
  // The generic aligner must reject multiple equally short placements.
  assert.deepEqual(deriveMeterChangeEditScript("1110110", "110110"), []);
  const exact = createMeterChangeEditScriptFromIndexedChanges("1110110", [
    { type: "delete", index: 1 }
  ]);
  assert.equal(applyMeterChangeEditScript("1110110", exact), "110110");
  assert.deepEqual(exact.filter(operation => operation.type !== "keep").map(operation => operation.sourceIndex), [1]);
});

test("round generation stays inside the selected meter form and is capped at six", () => {
  const challenge = PROSODY_METER_CHANGE_CHALLENGES[0];
  if (!challenge) return;
  const round = createProsodyMeterChangeRound(challenge.meterKey, challenge.formKey, () => 0);
  assert.ok(round.length > 0);
  assert.ok(round.length <= 6);
  assert.ok(round.every(item =>
    item.meterKey === challenge.meterKey && item.formKey === challenge.formKey
  ));
});

test("an empty rule ledger is reported as missing coverage, not a poetic prohibition", () => {
  const hazaj = getProsodyMeterChangeForms("hazaj");
  assert.ok(hazaj.some(form => form.key === "hazaj"));
  // The game may have no eligible exercise for a form; absence is not a denial.
  const formChallenges = getProsodyMeterChangeChallengesForForm("hazaj", "hazaj");
  assert.ok(Array.isArray(formChallenges));
});
