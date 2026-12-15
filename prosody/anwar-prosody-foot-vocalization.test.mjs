import test from "node:test";
import assert from "node:assert/strict";
import {
  PROSODY_FOOT_VOCALIZATIONS,
  PROSODY_METER_FOOT_TEMPLATES,
  getProsodyMeterFootTemplate
} from "./anwar-prosody-foot-vocalization.js";
import { METER_CATALOG } from "./meters/index.js";
import { FOOT_CATALOG, scanHemistich } from "./anwar-prosody-scanner.js";

test("all canonical prosodic feet carry complete vocalization and preserve their binary patterns", () => {
  assert.equal(Object.keys(PROSODY_FOOT_VOCALIZATIONS).length, 10);
  assert.equal(PROSODY_FOOT_VOCALIZATIONS.mustafilun.vocalized, "مُسْتَفْعِلُنْ");

  for (const foot of Object.values(PROSODY_FOOT_VOCALIZATIONS)) {
    assert.ok(foot.vocalized, `${foot.key} needs a vocalized form`);
    assert.equal(FOOT_CATALOG[foot.key]?.vocalized, foot.vocalized);
    assert.equal(FOOT_CATALOG[foot.key]?.pattern, foot.pattern);

    const scan = scanHemistich(foot.vocalized, { pauseAtEnd: false });
    assert.equal(scan.ready, true, `${foot.key}: ${JSON.stringify(scan.issues)}`);
    assert.equal(scan.pattern, foot.pattern, `${foot.key}: ${JSON.stringify(scan)}`);
  }
});

test("fa'ilun keeps its long alif instead of being mistaken for prefixed hamzat al-wasl", () => {
  const scan = scanHemistich("فَاعِلُنْ", { pauseAtEnd: false });
  assert.equal(scan.ready, true, JSON.stringify(scan.issues));
  assert.equal(scan.pattern, "10110");
});

test("every meter form in the sixteen-family catalog resolves every foot to its vocalized reference", () => {
  assert.equal(PROSODY_METER_FOOT_TEMPLATES.length, METER_CATALOG.length);
  const families = new Set(METER_CATALOG.map(meter =>
    meter.key.replace(/-(?:majzu|manhuk|mukhalla)$/u, "")
  ));
  assert.equal(families.size, 16);

  for (const [index, meter] of METER_CATALOG.entries()) {
    const template = PROSODY_METER_FOOT_TEMPLATES[index];
    assert.equal(template.key, meter.key);
    assert.equal(template.feet.length, meter.feet.length);
    assert.deepEqual(template.feet.map(foot => foot.key), meter.feet);
    assert.ok(template.feet.every(foot => foot.letters.length === foot.pattern.length), meter.key);
    assert.ok(template.vocalizedPattern.length > 0, meter.key);
  }
});

test("البسيط التام يحل عروضه من مصفوفة العَروض والضرب إلى فَعِلُنْ لا فاعلن", () => {
  const basit = getProsodyMeterFootTemplate("basit");
  assert.ok(basit);
  const finalFoot = basit.feet.at(-1);
  assert.equal(finalFoot.key, "failun");
  assert.equal(finalFoot.variantKey, "failun-khabn");
  assert.equal(finalFoot.rule, "الخبن");
  assert.equal(finalFoot.name, "فَعِلُنْ");
  assert.equal(finalFoot.vocalized, "فَعِلُنْ");
  assert.equal(finalFoot.pattern, "1110");
  assert.deepEqual(finalFoot.letters, ["فَ", "عِ", "لُ", "نْ"]);
  const scan = scanHemistich(finalFoot.vocalized, { pauseAtEnd: false });
  assert.equal(scan.ready, true, JSON.stringify(scan.issues));
  assert.equal(scan.pattern, "1110");

  const basitMajzu = getProsodyMeterFootTemplate("basit-majzu");
  const basitMukhalla = getProsodyMeterFootTemplate("basit-mukhalla");
  assert.equal(basitMajzu.feet.at(-1).name, "مستفعلن");
  assert.equal(basitMukhalla.feet.at(-1).name, "فعولن");
});

test("split feet retain their internal prosodic segmentation", () => {
  assert.equal(PROSODY_FOOT_VOCALIZATIONS.mustafeilun.vocalized, "مُسْتَفْعِ لُنْ");
  assert.equal(PROSODY_FOOT_VOCALIZATIONS.failatun_mafruq.vocalized, "فَاعِ لَاتُنْ");
});
