import test from "node:test";
import assert from "node:assert/strict";
import {
  PROSODY_CLOCK_INTERVAL_MS,
  PROSODY_CLOCK_STATION_COUNT,
  PROSODY_CLOCK_METERS,
  PROSODY_CLOCK_SEQUENCE,
  PROSODY_CLOCK_CYCLE,
  PROSODY_CLOCK_METER_STARTS,
  PROSODY_CLOCK_STATIONS,
  advanceProsodyClockIndex,
  getProsodyClockStation,
  getProsodyClockWindow
} from "./anwar-prosody-clock.js";
import { ORIGINAL_PROSODY_METER_KEYS } from "./anwar-prosody-game-atlas.js";

test("الساعة تحافظ على وقفة مقدارها ثانيتان بين الحروف", () => {
  assert.equal(PROSODY_CLOCK_INTERVAL_MS, 2000);
});

test("مسار الساعة يتبع البحور الستة عشر الأصلية بترتيب سجل أنوار", () => {
  assert.equal(PROSODY_CLOCK_METERS.length, 16);
  assert.deepEqual(PROSODY_CLOCK_METERS.map(meter => meter.key), ORIGINAL_PROSODY_METER_KEYS);
  assert.ok(PROSODY_CLOCK_METERS.every(meter => meter.feet.length > 0));
  assert.ok(PROSODY_CLOCK_METERS.every(meter =>
    meter.feet.every(foot => foot.letters.length === foot.pattern.length)
  ));
});

test("كل حرف في التفعيلات مرتبط مباشرة بنمط التفعيلة الصوتي دون تخمين أو فهرسة منفصلة", () => {
  for (const meter of PROSODY_CLOCK_METERS) {
    for (const foot of meter.feet) {
      assert.ok(foot.letters.length > 0, meter.key + " / " + foot.name);
      assert.ok(foot.pattern.every(bit => bit === "1" || bit === "0"));
      assert.equal(foot.letters.length, foot.pattern.length);
    }
  }
});

test("فعولن في أول الطويل تعرض حروفها الخمسة مضبوطة وفق النمط المسجل", () => {
  const tawil = PROSODY_CLOCK_METERS.find(meter => meter.key === "tawil");
  assert.ok(tawil);
  assert.deepEqual(tawil.feet.map(foot => foot.name), [
    "فعولن", "مفاعيلن", "فعولن", "مفاعيلن"
  ]);
  assert.deepEqual(tawil.feet[0].letters, ["فَ", "عُ", "و", "لُ", "نْ"]);
  assert.deepEqual(tawil.feet[0].pattern, ["1", "1", "0", "1", "0"]);
});

test("القرص يحتفظ باثنتي عشرة محطة تعرض نافذة متتابعة من الحروف", () => {
  assert.equal(PROSODY_CLOCK_STATION_COUNT, 12);
  assert.equal(PROSODY_CLOCK_STATIONS.length, 12);
  assert.ok(PROSODY_CLOCK_SEQUENCE.length > 12);
  assert.equal(PROSODY_CLOCK_CYCLE.length % 12, 0);
  for (let index = 0; index < PROSODY_CLOCK_CYCLE.length; index += 1) {
    const window = getProsodyClockWindow(index);
    assert.equal(window.length, 12);
    assert.equal(window[index % 12].id, getProsodyClockStation(index).id);
  }
});

test("كل تفعيلة تنتهي عند حدها ثم تبدأ التالية دون قطع أو تكرار", () => {
  const tawilStart = PROSODY_CLOCK_METER_STARTS.tawil;
  const madidStart = PROSODY_CLOCK_METER_STARTS.madid;
  const lastTawilIndex = PROSODY_CLOCK_SEQUENCE.map(item => item.meterKey)
    .lastIndexOf("tawil");
  assert.equal(advanceProsodyClockIndex(lastTawilIndex), madidStart);
  assert.equal(getProsodyClockStation(tawilStart).meterKey, "tawil");
  assert.equal(getProsodyClockStation(madidStart).meterKey, "madid");
  assert.equal(getProsodyClockStation(lastTawilIndex).meterKey, "tawil");
});

test("اكتمال البحر الأخير يعيد المسار إلى أوله بسلاسة", () => {
  const lastSourceIndex = PROSODY_CLOCK_SEQUENCE.length - 1;
  const nextAfterLastBahr = advanceProsodyClockIndex(lastSourceIndex);
  assert.equal(getProsodyClockStation(nextAfterLastBahr).id, PROSODY_CLOCK_SEQUENCE[0].id);
  const lastCycleTick = getProsodyClockStation(PROSODY_CLOCK_CYCLE.length - 1);
  const expectedCycleTail = PROSODY_CLOCK_SEQUENCE[
    (PROSODY_CLOCK_CYCLE.length - 1) % PROSODY_CLOCK_SEQUENCE.length
  ];
  assert.equal(lastCycleTick.id, expectedCycleTail.id);
  assert.equal(advanceProsodyClockIndex(PROSODY_CLOCK_CYCLE.length - 1), 0);
});

test("الانتقال يدويًا إلى محطة يظل داخل النافذة نفسها", () => {
  const window = getProsodyClockWindow(17);
  assert.equal(window[5].id, getProsodyClockStation(17).id);
  assert.equal(window[11].id, getProsodyClockStation(23).id);
});

test("حساب الموضع يرفض القيم غير الصحيحة ويطبع الالتفاف الدوري", () => {
  assert.equal(getProsodyClockStation(0).meterKey, "tawil");
  assert.equal(getProsodyClockStation(PROSODY_CLOCK_CYCLE.length).meterKey, "tawil");
  assert.equal(advanceProsodyClockIndex(-1), 0);
  assert.throws(() => getProsodyClockStation(1.5), TypeError);
  assert.throws(() => advanceProsodyClockIndex("1"), TypeError);
});

test("تصميم الساعة معدني هادئ والعقرب أقصر من نصف قطر القرص ويملك رأس سهم", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.match(source, /radial-gradient\(circle at 50% 50%/u);
  assert.match(source, /repeating-conic-gradient/u);
  assert.match(source, /height:36\.5%/u);
  assert.match(source, /border-bottom:10px solid/u);
  assert.match(source, /--clock-angle/u);
  assert.match(source, /PROSODY_CLOCK_METERS/u);
});
