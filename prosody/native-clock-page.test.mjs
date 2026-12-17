import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("صفحة الساعة المستقلة تستخدم محرك الساعة العروضية الأصلي", async () => {
  const source = await readFile(new URL("./native-clock.html", import.meta.url), "utf8");

  assert.match(source, /id="prosody-clock-game"/u);
  assert.match(source, /await import\([\s\S]*?"\.\/anwar-prosody-clock\.js\?v=20261215-clock-letter-teaching-guide-1"/u);
  assert.match(source, /clockModule\.mountProsodyClock\(root\)/u);
  assert.match(source, /clockState = "mounted"/u);
  assert.match(source, /clockState = "failed"/u);
  assert.match(source, /window\.addEventListener\("pagehide",[\s\S]*?unmountClock\?\.\(\)/u);
  assert.match(source, /window\.addEventListener\("pageshow",[\s\S]*?root\.dataset\.mounted/u);
  assert.match(source, /الساعة العروضية/u);
  assert.match(source, /العودة إلى ميزان أنوار/u);
});

test("صفحة الساعة لا تنشئ سجل بحور أو تسلسل حروف مستقلًا", async () => {
  const source = await readFile(new URL("./native-clock.html", import.meta.url), "utf8");

  assert.doesNotMatch(source, /ORIGINAL_PROSODY_METER_KEYS|PROSODY_METER_FOOT_TEMPLATES|PROSODY_CLOCK_SEQUENCE/u);
  assert.doesNotMatch(source, /setInterval\(|setTimeout\(/u);
});
