import test from "node:test";
import assert from "node:assert/strict";
import { buildNativeProsodyClockCatalog } from "./export-native-prosody-clock-catalog.mjs";
import { PROSODY_METER_FOOT_TEMPLATES } from "../prosody/anwar-prosody-foot-vocalization.js";
import { ORIGINAL_PROSODY_METER_KEYS } from "../prosody/anwar-prosody-game-atlas.js";

test("Android receives the same canonical sixteen-meter clock data in a neutral JSON contract", () => {
  const catalog = buildNativeProsodyClockCatalog();

  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.intervalMs, 2000);
  assert.equal(catalog.stationCount, 12);
  assert.deepEqual(catalog.meters.map((meter) => meter.key), ORIGINAL_PROSODY_METER_KEYS);
  assert.equal(catalog.meters.length, 16);
  assert.equal(catalog.units.length, 6);

  for (const [meterIndex, meter] of catalog.meters.entries()) {
    const source = PROSODY_METER_FOOT_TEMPLATES.find((item) => item.key === meter.key);
    assert.ok(source, `Missing canonical source for ${meter.key}`);
    assert.equal(meter.name, source.name);
    assert.equal(meter.form, source.form);
    assert.equal(meter.feet.length, source.feet.length);

    for (const [footIndex, foot] of meter.feet.entries()) {
      const canonical = source.feet[footIndex];
      assert.equal(foot.vocalized, canonical.vocalized);
      assert.equal(foot.pattern, canonical.pattern);
      assert.deepEqual(foot.letters, canonical.letters);
      assert.equal(foot.letters.length, foot.pattern.length);
      assert.ok([...foot.pattern].every((bit) => bit === "1" || bit === "0"));
    }
  }
});

test("the native catalog contains data only, not web markup or browser presentation code", () => {
  const serialized = JSON.stringify(buildNativeProsodyClockCatalog());
  assert.doesNotMatch(serialized, /<html|<style|document\.|window\.|WebView|CSS|font-family/iu);
});
