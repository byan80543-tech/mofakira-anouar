import test from "node:test";
import assert from "node:assert/strict";
import {
  PROSODY_CLOCK_INTERVAL_MS,
  PROSODY_CLOCK_STATIONS,
  advanceProsodyClockIndex,
  getProsodyClockStation
} from "./anwar-prosody-clock.js";

test("الساعة العروضية تتحرك بفاصل ثابت قدره ثانيتان", () => {
  assert.equal(PROSODY_CLOCK_INTERVAL_MS, 2000);
});

test("قرص الساعة يضم اثنتي عشرة محطة، وكل محطة رمز واحد وحرف واحد", () => {
  assert.equal(PROSODY_CLOCK_STATIONS.length, 12);
  for (const station of PROSODY_CLOCK_STATIONS) {
    assert.ok(["/", "0"].includes(station.symbol));
    assert.equal(typeof station.letter, "string");
    assert.ok(station.letter.length > 0);
    assert.ok(station.id);
  }
});

test("تمييز المتحرك والساكن محفوظ في كل محطة ولا يعتمد على العشوائية", () => {
  const moving = PROSODY_CLOCK_STATIONS.filter(station => station.symbol === "/");
  const still = PROSODY_CLOCK_STATIONS.filter(station => station.symbol === "0");
  assert.equal(moving.length, 6);
  assert.equal(still.length, 6);
  assert.ok(moving.every(station => station.state === "متحرك"));
  assert.ok(still.every(station => station.state === "ساكن"));
});

test("أمثلة المد تعرض الألف والياء بوصفهما ساكنتين في الوزن مع بيان سياقهما", () => {
  const alif = PROSODY_CLOCK_STATIONS.find(station => station.id === "still-alif-madd");
  const ya = PROSODY_CLOCK_STATIONS.find(station => station.id === "still-ya-madd");
  assert.deepEqual([alif.symbol, alif.letter, alif.example], ["0", "ا", "قَالَ"]);
  assert.deepEqual([ya.symbol, ya.letter, ya.example], ["0", "ي", "فِي"]);
  assert.match(alif.note, /امتدادًا للفتحة/u);
  assert.match(ya.note, /امتدادًا للكسرة/u);
});

test("الانتقال يتحرك محطة واحدة ويلتف من آخر القرص إلى أوله", () => {
  assert.equal(advanceProsodyClockIndex(0), 1);
  assert.equal(advanceProsodyClockIndex(10), 11);
  assert.equal(advanceProsodyClockIndex(11), 0);
});

test("قراءة المحطة تقبل الفهرس السالب وتعيد الموضع الصحيح", () => {
  assert.equal(getProsodyClockStation(0).id, "moving-fatha");
  assert.equal(getProsodyClockStation(12).id, "moving-fatha");
  assert.equal(getProsodyClockStation(-1).id, "still-nun-sukun");
  assert.throws(() => getProsodyClockStation(1.5), TypeError);
  assert.throws(() => advanceProsodyClockIndex("1"), TypeError);
});
