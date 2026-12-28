import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path) {
  return readFile(new URL(path, import.meta.url), "utf8");
}

test("ساعة Android مبنية كأداة Views أصلية ذات قرص تفاعلي واحد", async () => {
  const [activity, store, screen, catalog, gradle, motion, motionTests] = await Promise.all([
    source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockActivity.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockStore.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockScreen.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockCatalog.kt"),
    source("../android/app/build.gradle.kts"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeClockMotion.kt"),
    source("../android/app/src/test/java/com/anwar/mofakira/NativeClockMotionTest.kt")
  ]);

  assert.match(activity, /class NativeProsodyClockActivity : Activity\(\)/u);
  assert.match(activity, /setContentView\(clockUi\)/u);
  assert.match(activity, /Handler\(Looper\.getMainLooper\(\)\)/u);
  assert.match(activity, /scheduleAutoAdvance/u);
  assert.match(activity, /NativeProsodyClockStore\.read\(this, catalog\)/u);
  assert.match(activity, /NativeProsodyClockStore\.write\(applicationContext, catalog, latest\)/u);
  assert.match(activity, /motionStep = saved\.motionStep/u);
  assert.match(activity, /PERSIST_INTERVAL_MS = 5_000L/u);
  assert.match(activity, /storageExecutor\.schedule/u);
  assert.match(activity, /persist\(force = true\)/u);
  assert.match(activity, /pendingSnapshot = snapshot/u);
  assert.doesNotMatch(activity, /getSharedPreferences|SharedPreferences|setContent\s*\{|WebView|NativeProsodyClockScreen\(/u);
  assert.match(store, /AnwarEncryptedStore\.readPreferencesJson/u);
  assert.match(store, /AnwarEncryptedStore\.write/u);
  assert.match(store, /put\("motionStep", state\.motionStep\)/u);
  assert.match(store, /optInt\("motionStep", stepOffset\)/u);
  assert.match(store, /archiveRemainingLegacyPreferences/u);

  assert.match(screen, /class NativeProsodyClockUi\s*\(/u);
  assert.match(screen, /class NativeProsodyDialView\s*\(/u);
  assert.match(screen, /override fun onDraw\(canvas: Canvas\)/u);
  assert.match(screen, /stationSymbolPaint/u);
  assert.match(screen, /stationLetterPaint/u);
  assert.match(screen, /LinearGradient/u);
  assert.match(screen, /handPath\.moveTo/u);
  assert.match(screen, /handShapePaint\.shader = handShader/u);
  assert.match(screen, /canvas\.rotate\(rotationDegrees, cx, cy\)/u);
  assert.match(screen, /canvas\.drawText\(station\.symbol, x, symbolY, stationSymbolPaint\)/u);
  assert.match(screen, /canvas\.drawText\(station\.letter, letterX, letterBaseline, stationLetterPaint\)/u);
  assert.match(screen, /val letterTrackRadius = radius \* 0\.90f/u);
  assert.match(screen, /canvas\.drawCircle\(cx, cy, letterTrackRadius, stationGuidePaint\)/u);
  assert.match(screen, /stationLetterPaint\.textSize = \(radius \* 0\.135f\)\.coerceAtLeast\(dp\(12f\)\)/u);
  assert.match(screen, /val letterRadius = letterTrackRadius/u);
  assert.doesNotMatch(screen, /arabicNumber\(stationIndex \+ 1\)/u);
  assert.match(screen, /stations pairs its prosody symbol with the Arabic letter/u);
  assert.match(screen, /renderFootTokens\(state\.foot, state\.tick\.letterIndex\)/u);
  assert.match(screen, /ValueAnimator\.ofFloat/u);
  assert.match(screen, /override fun onTouchEvent\(event: MotionEvent\)/u);
  assert.match(screen, /displayedStations\.forEachIndexed/u);
  assert.match(screen, /station\.letter/u);
  assert.match(screen, /station\.symbol/u);
  assert.match(screen, /catalog\.window\(state\.currentIndex, state\.activeSlot, state\.autoJumpMeters\)/u);
  assert.match(screen, /onSizeChanged\(w: Int, h: Int/u);
  assert.match(screen, /ACTION_CANCEL/u);
  assert.match(screen, /performHapticFeedback/u);
  assert.match(screen, /RippleDrawable/u);
  assert.match(screen, /GradientDrawable/u);
  assert.match(screen, /tokens|renderFootTokens/u);
  assert.match(screen, /تلقائي|تثبيت البحر/u);
  assert.match(screen, /الوحدات الإيقاعية/u);
  assert.match(screen, /الخطوة التالية/u);
  assert.doesNotMatch(screen, /androidx\.compose|WebView|verticalScroll|animateFloatAsState|ClockPanel/u);

  assert.match(motion, /stationForAngle/u);
  assert.match(motion, /shortestDelta/u);
  assert.match(motionTests, /touchAnglesSnapToTheNearestClockStation/u);
  assert.match(motionTests, /forwardWrapContinuesPastOneFullTurnWithoutReversing/u);
  assert.match(motionTests, /stationSelectionUsesTheShortestDirection/u);

  assert.match(catalog, /prosody-clock-catalog\.json/u);
  assert.match(catalog, /stationCount == 12/u);
  assert.match(catalog, /meterArray\.length\(\) == 16/u);
  assert.match(gradle, /exportNativeProsodyClockCatalog/u);
  assert.match(gradle, /scripts\/export-native-prosody-clock-catalog\.mjs/u);
  assert.match(gradle, /generated\/native-clock-assets/u);
});

test("سجل الساعة المرفق Android بيانات محايدة ولا يحتوي صفحة أو محرك عرض ويب", async () => {
  const [exporter, catalogTest, activity, screen] = await Promise.all([
    source("./export-native-prosody-clock-catalog.mjs"),
    source("./test-native-prosody-clock-catalog.mjs"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockActivity.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockScreen.kt")
  ]);

  assert.match(exporter, /buildNativeProsodyClockCatalog/u);
  assert.match(exporter, /schemaVersion: 1/u);
  assert.match(exporter, /PROSODY_METER_FOOT_TEMPLATES/u);
  assert.match(exporter, /PROSODY_GAME_COMPONENTS/u);
  assert.doesNotMatch(exporter, /document\.|window\.|WebView|native-clock\.html|CLOCK_STYLES/u);
  assert.match(catalogTest, /ORIGINAL_PROSODY_METER_KEYS/u);
  assert.match(catalogTest, /canonical/u);
  assert.doesNotMatch(activity, /native-clock\.html|anwar-prosody-clock\.js|WebView/u);
  assert.doesNotMatch(screen, /WebView|https?:\/\//u);
});

test("الساعة العروضية أداة Android أصلية مستقلة ويمكن فتحها من قائمة الأدوات", async () => {
  const [main, home, writing, manifest] = await Promise.all([
    source("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
    source("../android/app/src/main/AndroidManifest.xml")
  ]);

  assert.doesNotMatch(main, /BuildConfig\.DEBUG/u);
  assert.match(main, /NativeHomeScreen/u);
  assert.match(main, /onOpenProsodyClock = \{ open\(NativeProsodyClockActivity::class\.java\) \}/u);
  assert.match(home, /HomeServiceItem\("ساعة العقارب العروضية"\)/u);
  assert.match(home, /onOpenProsodyClock\(\)/u);
  assert.doesNotMatch(writing, /NativeProsodyClockActivity::class\.java|startActivity\(Intent\(this, NativeProsodyClockActivity/u);
  assert.match(manifest, /android:name="\.NativeProsodyClockActivity"[\s\S]*?android:exported="false"/u);
});
