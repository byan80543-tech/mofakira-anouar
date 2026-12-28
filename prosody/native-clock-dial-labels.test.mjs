import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("كل محطة في قرص الساعة الذهبية تعرض الرمز والحرف من سجل العروض", async () => {
  const source = await readFile(
    new URL("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockScreen.kt", import.meta.url),
    "utf8"
  );
  const start = source.indexOf("displayedStations.forEachIndexed { stationIndex, station ->");
  const end = source.indexOf("// A shaped, tapered pointer", start);

  assert.notEqual(start, -1, "يجب أن يرسم القرص محطاته الاثنتي عشرة من بياناتها الفعلية.");
  assert.notEqual(end, -1, "يجب أن تبقى طبقة المحطات منفصلة عن رسم العقرب.");
  const stationRenderer = source.slice(start, end);

  assert.match(stationRenderer, /canvas\.drawText\(station\.symbol, x, symbolY, stationSymbolPaint\)/u);
  assert.match(stationRenderer, /canvas\.drawText\(station\.letter, letterX, letterBaseline, stationLetterPaint\)/u);
  assert.match(stationRenderer, /station\.symbol == "\/"/u);
  assert.match(stationRenderer, /station\.letter/u);
  assert.match(source, /val letterTrackRadius = radius \* 0\.90f/u);
  assert.match(source, /canvas\.drawCircle\(cx, cy, letterTrackRadius, stationGuidePaint\)/u);
  assert.match(source, /stationLetterPaint\.textSize = \(radius \* 0\.135f\)\.coerceAtLeast\(dp\(12f\)\)/u);
  assert.match(stationRenderer, /val letterRadius = letterTrackRadius/u);
  assert.doesNotMatch(stationRenderer, /arabicNumber\(stationIndex \+ 1\)/u);
});

test("طبقة الحروف والرموز لا تستبدل هندسة القرص أو نقطة توجيه العقرب", async () => {
  const source = await readFile(
    new URL("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockScreen.kt", import.meta.url),
    "utf8"
  );

  assert.match(source, /val numberRadius = radius \* 0\.755f/u);
  assert.match(source, /val bubbleRadius = radius \* 0\.083f/u);
  assert.match(source, /canvas\.rotate\(rotationDegrees, cx, cy\)/u);
  assert.match(source, /handPath\.quadTo\(cx - dp\(0\.7f\), cy - radius \* 0\.64f, cx, cy - radius \* 0\.73f\)/u);
  assert.match(source, /NativeClockMotion\.stationForAngle\(rotationDegrees, 12\)/u);
});
