import test from "node:test";
import assert from "node:assert/strict";
import { ALL_METER_DATA, METER_DATA_BY_KEY, METER_RUNTIME_BY_KEY, METER_RULE_LICENSES, METER_FORM_RULE_LICENSES, METER_RULE_EVIDENCE, METER_CATALOG, PROSODY_WITNESSES } from "./meters/index.js";

const EXPECTED_METERS = ["tawil","madid","basit","wafir","kamil","hazaj","rajaz","ramal","saree","munsarih","khafif","mudari","muqtadib","mujtath","mutaqarib","mutadarik"];

test("each classical meter has exactly one independent definition module", () => {
  assert.deepEqual(ALL_METER_DATA.map(item => item.key), EXPECTED_METERS);
  assert.deepEqual(Object.keys(METER_DATA_BY_KEY), EXPECTED_METERS);
  assert.equal(new Set(ALL_METER_DATA).size, EXPECTED_METERS.length);
});

test("meter-owned rule tables do not contain another meter keys", () => {
  for (const meter of ALL_METER_DATA) {
    for (const field of ["formRuleLicenses","ruleEvidence","cadenceMatrix","reviewQueue"]) {
      const value = meter[field];
      const keys = Array.isArray(value) ? value.map(item => item.meterKey) : Object.keys(value);
      for (const key of keys) assert.ok(key === meter.key || key.startsWith(meter.key + "-"), field + " entry " + key + " leaked into " + meter.key);
    }
    for (const item of meter.catalog) assert.ok(item.key === meter.key || item.key.startsWith(meter.key + "-"), "catalog entry leaked into " + meter.key);
    for (const witness of meter.witnesses) assert.equal(witness.meterKey, meter.key);
  }
});

test("registry preserves existing public meter families and variant counts", () => {
  assert.equal(Object.keys(METER_RULE_LICENSES).length, 16);
  assert.equal(Object.keys(METER_FORM_RULE_LICENSES).length, 12);
  assert.equal(Object.keys(METER_RULE_EVIDENCE).length, 23);
  assert.equal(METER_CATALOG.length, 25);
  assert.equal(PROSODY_WITNESSES.length, 3);
});

test("a meter module is a separate object from every other meter module", () => {
  const ramal = METER_DATA_BY_KEY.ramal;
  const basit = METER_DATA_BY_KEY.basit;
  assert.notEqual(ramal, basit);
  assert.notEqual(ramal.formPolicies, basit.formPolicies);
  assert.deepEqual(Object.keys(ramal.formPolicies), ["ramal"]);
  assert.deepEqual(Object.keys(basit.formPolicies), ["basit"]);
});

test("every catalog form dispatches only to its owning meter runtime", () => {
  const catalogKeys = METER_CATALOG.map(item => item.key).sort();
  assert.deepEqual(Object.keys(METER_RUNTIME_BY_KEY).sort(), catalogKeys);
  assert.equal(new Set(Object.values(METER_RUNTIME_BY_KEY)).size, EXPECTED_METERS.length);
  for (const meter of ALL_METER_DATA) {
    const runtime = METER_RUNTIME_BY_KEY[meter.key];
    assert.ok(runtime, "missing runtime for " + meter.key);
    assert.ok(runtime.keys.includes(meter.key));
    for (const form of meter.catalog) {
      assert.equal(METER_RUNTIME_BY_KEY[form.key], runtime,
        "runtime ownership leaked for " + form.key);
    }
    assert.equal(typeof runtime.allowVariant, "function");
    assert.equal(typeof runtime.addPreCompoundVariants, "function");
    assert.equal(typeof runtime.addPostCompoundVariants, "function");
  }
});
