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
  getProsodyClockMovementReason,
  getProsodyClockStation,
  getProsodyClockWindow
} from "./anwar-prosody-clock.js";
import { ORIGINAL_PROSODY_METER_KEYS } from "./anwar-prosody-game-atlas.js";

test("الساعة تحافظ على وقفة مقدارها ثانيتان بين الحروف", () => {
  assert.equal(PROSODY_CLOCK_INTERVAL_MS, 2000);
});

test("الساعة تشرح سبب الحركة والسكون من ضبط الحرف", () => {
  assert.equal(getProsodyClockMovementReason("فَ", "/"), "عليه فتحة");
  assert.equal(getProsodyClockMovementReason("عُ", "/"), "عليه ضمة");
  assert.equal(getProsodyClockMovementReason("لِ", "/"), "عليه كسرة");
  assert.equal(getProsodyClockMovementReason("نْ", "0"), "عليه سكون");
  assert.equal(getProsodyClockMovementReason("ا", "0"), "حرف مد لا يحمل حركة مستقلة");
  assert.equal(
    getProsodyClockMovementReason("م", "0"),
    "سكونه مثبت في النمط العروضي المعتمد للتفعيلة"
  );
  assert.throws(() => getProsodyClockMovementReason("فَ", "x"), TypeError);
});

test("مرشد الساعة يركّز على تعليم المتحرك والساكن", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.match(source, /مرشد ساعة أنوار العروضية/u);
  assert.match(source, /تعلّم كيف يتكوّن الوزن من المتحرك والساكن/u);
  assert.match(source, /عليه فتحة أو ضمة أو كسرة/u);
  assert.match(source, /حرف عليه سكون أو حرف مد/u);
  assert.match(source, /تتبّع الحروف حرفًا حرفًا/u);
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
  assert.equal(PROSODY_CLOCK_CYCLE.length, PROSODY_CLOCK_SEQUENCE.length);
  for (let index = 0; index < PROSODY_CLOCK_CYCLE.length; index += 1) {
    const window = getProsodyClockWindow(index);
    assert.equal(window.length, 12);
    assert.equal(window[index % 12].id, getProsodyClockStation(index).id);
  }
});

test("البسيط التام يعرض عروضه الأخيرة مخبونة فَعِلُنْ في الساعة وتسلسل التفعيلات", () => {
  const basit = PROSODY_CLOCK_METERS.find(meter => meter.key === "basit");
  assert.ok(basit);
  assert.equal(basit.feet.at(-1).name, "فَعِلُنْ");
  assert.equal(basit.feet.at(-1).vocalized, "فَعِلُنْ");
  assert.equal(basit.feet.at(-1).rule, "الخبن");
  assert.deepEqual(basit.feet.at(-1).letters, ["فَ", "عِ", "لُ", "نْ"]);
  assert.deepEqual(basit.feet.at(-1).pattern, ["1", "1", "1", "0"]);
  assert.equal(basit.patternText.split(" · ").at(-1), "فَعِلُنْ");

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

test("اكتمال البحر الأخير يعيد المسار إلى أوله مباشرة دون تكرار حروف", () => {
  const lastIndex = PROSODY_CLOCK_SEQUENCE.length - 1;
  assert.equal(getProsodyClockStation(lastIndex).meterKey, "mutadarik");
  assert.equal(advanceProsodyClockIndex(lastIndex), 0);
  assert.equal(getProsodyClockStation(0).id, PROSODY_CLOCK_SEQUENCE[0].id);
});

test("النافذة تعرض المستقبل باتجاه دوران العقرب حتى عند نهاية التسلسل", () => {
  const index = PROSODY_CLOCK_SEQUENCE.length - 1;
  const window = getProsodyClockWindow(index, 11);
  assert.equal(window[11].id, getProsodyClockStation(index).id);
  assert.equal(window[0].id, getProsodyClockStation(0).id);
  const manualWindow = getProsodyClockWindow(17, 5);
  assert.equal(manualWindow[5].id, getProsodyClockStation(17).id);
  assert.equal(manualWindow[11].id, getProsodyClockStation(23).id);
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
  assert.match(source, /radial-gradient\(circle at 50% 42%/u);
  assert.match(source, /repeating-conic-gradient/u);
  assert.match(source, /--clock-hand-length:calc\(32% - 27px\)/u);
  assert.match(source, /clip-path:polygon\(50% 0,100% 100%,50% 78%,0 100%\)/u);
  assert.match(source, /--clock-angle/u);
  assert.match(source, /PROSODY_CLOCK_METERS/u);
});


test("واجهة الساعة تعرض الحروف والرموز في موضعين منفصلين وتبقي العقرب قصيرًا", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.match(source, /--letter-x/u);
  assert.match(source, /--letter-y/u);
  assert.match(source, /station-letter/u);
  assert.match(source, /station-symbol/u);
  assert.match(source, /top:calc\(50% - var\(--clock-hand-length\)\);width:2\.5px;height:var\(--clock-hand-length\)/u);
  assert.match(source, /--clock-hand-length:calc\(32% - 24\.5px\)/u);
});

test("الساعة تحتفظ بأدوات التحكم والحفظ المحلي دون أصوات نقر", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  for (const feature of [
    "stepBackward", "advanceStep", "jumpToNextMeter", "changeMeter",
    "autoJumpMeters", "stepPauseMs",
    "localStorage", "visibilitychange", "completedCycles"
  ]) assert.ok(source.includes(feature), "missing clock feature: " + feature);
  assert.doesNotMatch(source, /AudioContext|playTickSound|soundEnabled|النبضة الصوتية/u);
});

test("الرمز النشط يحمل وهجًا ذهبيًا شعاعيًا ثابتًا ومندمجًا في مادته", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.match(source, /radial-gradient\(circle at 36% 29%,#fffce0 0%,#fff1b0 14%,#ffdc72 34%,#f2b844 55%,#dca83e 68%,#704d1e 100%\)/u);
  assert.match(source, /0 0 22px 8px rgba\(255,168,38,\.24\)/u);
  assert.doesNotMatch(source, /prosody-clock-solar-pulse|animation:.*infinite/u);
});


test("تسلسل التفعيلات والرموز يبدأ من اليمين ولا ينكسر إلى صفوف متعددة", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.match(source, /\.prosody-clock-meter-pattern\{display:flex;direction:rtl;flex-direction:row;justify-content:flex-start;align-items:baseline;flex-wrap:nowrap/u);
  assert.match(source, /\.prosody-clock-meter-pattern-item[^\n]*white-space:nowrap/u);
  assert.match(source, /meterPattern\.replaceChildren\(\)/u);
  assert.match(source, /meterPattern\.append\(patternItem\)/u);
  assert.match(source, /patternItem\.setAttribute\("dir", "rtl"\)/u);
  assert.match(source, /\.prosody-clock-token-strip,#prosody-clock-game \.prosody-clock-feet\{display:flex;direction:rtl;flex-direction:row;justify-content:flex-start;align-items:center;flex-wrap:nowrap/u);
  assert.match(source, /createBinarySequence\(unit\.pattern\)/u);
  assert.match(source, /createBinarySequence\(tick\.footPattern\)/u);
  assert.match(source, /sequence\.setAttribute\("dir", "rtl"\)/u);
  assert.doesNotMatch(source, /\.prosody-clock-unit-card code\{[^}]*direction:ltr/u);
  assert.doesNotMatch(source, /meterPattern\.textContent\s*=\s*meter\.patternText/u);
});



test("محور ساعة أنوار يعود إلى قرصه المعدني الأصلي دون كتابة على المحور", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.ok(source.includes('data-rights-holder", "Anouar Oumlili"'));
  assert.ok(source.includes('data-rights-location", "Al Hoceima, Morocco'));
  assert.ok(source.includes("#prosody-clock-game .prosody-clock-hub{position:absolute;z-index:6;left:50%;top:50%;width:25px;height:25px"));
  assert.ok(source.includes("#prosody-clock-game .prosody-clock-hub:before"));
  assert.ok(source.includes('hub.setAttribute("aria-hidden", "true")'));
  assert.ok(!source.includes("hubSvg"));
  assert.ok(!source.includes("rightsTextPath"));
  assert.ok(!source.includes("prosody-clock-rights-seal"));
  assert.ok(source.includes("footer.append(status, runStatus)"));
});

test("الساعة تخفف التحديثات المتكررة ولا تفرض إعادة تخطيط متزامنة عند كل نبضة", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.match(source, /function renderFoot\(foot, tick\)/u);
  assert.match(source, /tokenNodes\.forEach\(\(token, index\) => token\.classList\.toggle/u);
  assert.match(source, /window\.requestAnimationFrame\(/u);
  assert.doesNotMatch(source, /void specimen\.offsetWidth/u);
});

test("توثيق ابتكار الساعة يحل محل الوصف العام بخط نظام أندرويد وألوان متناسقة", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("anwar-prosody-clock.js", import.meta.url), "utf8");
  assert.match(source, /node\("span", "prosody-clock-attribution-name", "ANOUAR OUMLELILI"\)/u);
  assert.match(source, /The Original Inventor of the Prosodic Clock — Al Hoceima, Morocco\./u);
  assert.match(source, /Original Innovation · All Rights Reserved · No Copying, Reproduction, Imitation, or AI-Based Recreation Permitted\./u);
  assert.doesNotMatch(source, /تتبّع حرفي دقيق لتفعيلات البحور الستة عشر/u);
  assert.doesNotMatch(source, /مرصد الزمن الموزون|prosody-clock-kicker/u);
  assert.match(source, /font-family:Roboto,"Noto Sans",system-ui,sans-serif/u);
  assert.match(source, /prosody-clock-attribution-name\{color:#8de4d1/u);
  assert.match(source, /prosody-clock-attribution-rights\{color:#d6bd80/u);
});
