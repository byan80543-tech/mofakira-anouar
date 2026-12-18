import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [rootGradle, appGradle, mainActivity, theme, home, writing, manifest, debugStrings, palette] = await Promise.all([
  read("android/build.gradle.kts"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarNativeTheme.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/src/debug/res/values/strings.xml"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarAndroidPalette.kt")
]);

assert.match(rootGradle, /org\.jetbrains\.kotlin\.plugin\.compose/);
assert.match(appGradle, /buildFeatures\s*\{/);
assert.match(appGradle, /compose\s*=\s*true/);
assert.match(appGradle, /buildConfig\s*=\s*true/);
assert.match(appGradle, /compose-bom:2026\.06\.01/);
assert.match(appGradle, /activity-compose:1\.13\.0/);
assert.match(appGradle, /applicationIdSuffix\s*=\s*"\.preview\.nativecompose\.v3"/);

assert.match(mainActivity, /class MainActivity : ComponentActivity\(\)/);
assert.match(mainActivity, /AnwarNativeTheme/);
assert.match(mainActivity, /NativeHomeScreen/);
assert.doesNotMatch(mainActivity, /LegacyWebActivity|onOpenFullExperience/);
assert.match(mainActivity, /onOpenProsodyClock = \{ open\(NativeProsodyClockActivity::class\.java\) \}/);
assert.doesNotMatch(mainActivity, /BuildConfig\.DEBUG/);
assert.match(mainActivity, /setContent\s*\{/);

for (const screen of [
  "NativeNotebookActivity",
  "NativeWritingActivity",
  "NativePrayerActivity",
  "NativeAudioActivity",
  "NativeTasbihActivity",
  "NativeAdhkarActivity",
  "NativeLibraryActivity"
]) {
  assert.ok(mainActivity.includes(screen), "Missing native destination: " + screen);
}

assert.match(theme, /lightColorScheme/);
assert.match(home, /LocalLayoutDirection provides LayoutDirection\.Rtl/);
assert.match(home, /onOpenNativeWriting/);
assert.match(home, /text = "\+ عمل جديد"/);
assert.match(home, /NativeMemoTopBar/);
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.match(home, /HomeGlyphIcon/);
assert.match(home, /HomeGlyph\.TOOLS/);
assert.match(home, /RoundedCornerShape\(14\.dp\)/,
  'the memo name and native pen are integrated in one compact Android identity chip');
assert.match(home, /size\(width = 32\.dp, height = 32\.dp\)/,
  'top gateways are compact circular Android controls');
assert.match(home, /label = "المفكرة"/);
assert.match(home, /Spacer\(Modifier\.height\(2\.dp\)\)/,
  'the search field is raised under the native toolbar');
assert.match(home, /BorderStroke\(1\.dp, Color\.White\.copy/);
assert.doesNotMatch(home, /HomeGlyph\.FLOWER|اكتب اليوم لتبدأ سلسلتك/);
assert.doesNotMatch(home, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.match(home, /HomeServiceItem\("ساعة العقارب العروضية"\)/);
assert.match(home, /HomeServiceItem\("مكتبة أنوار الأصلية"\)/);
assert.match(mainActivity, /onOpenPdfLibrary = \{ open\(NativeLibraryActivity::class\.java\) \}/);
assert.match(home, /onOpenProsodyClock\(\)/);
assert.doesNotMatch(home, /HomeServiceItem\("الخزنة المحلية"\)/, "the duplicate legacy notebook entry is removed from the services menu");
assert.match(home, /onOpenNotebook = onOpenNotebook/);
assert.match(home, /onClick = onOpenNotebook/);
assert.match(home, /تشغيل الإذاعة مباشرة/);
assert.match(home, /الخدمات والأدوات/);
assert.match(home, /HomeServiceItem\("مركز أدوات أنوار"\)/);
assert.match(home, /onOpenWritingTools/);
assert.match(mainActivity, /NativeWritingActivity\.EXTRA_OPEN_TOOL_CENTER/);
assert.match(mainActivity, /onOpenNativeWriting = \{ openPrimaryWriting\(openTools = false\) \}/);
assert.match(mainActivity, /onOpenNotebook = \{ openPrimaryWriting\(openTools = false\) \}/);
assert.match(mainActivity, /private fun openPrimaryWriting\(openTools: Boolean\)/);
assert.match(mainActivity, /NativeNotebookActivity\.EXTRA_OPEN_WRITING_AFTER_AUTH/);
assert.match(mainActivity, /NativeWritingActivity\.EXTRA_OPEN_TOOL_CENTER, openTools/);
assert.match(writing, /getBooleanExtra\(EXTRA_OPEN_TOOL_CENTER, false\)/);
assert.match(writing, /if \(storageAvailable && openToolCenterAfterLoad\)/);
assert.match(writing, /showToolCenter\(\)/);
assert.match(writing, /items\.chunked\(3\)/);
assert.doesNotMatch(home, /اكتب اليوم لتبدأ سلسلتك|onCreateUpdateButton/);
assert.doesNotMatch(home, /HomeServiceItem\("الخزنة المحلية"\)/);
assert.match(mainActivity, /NativeRadioQuickLaunchActivity::class\.java/);
assert.match(manifest, /android:name="\.NativeRadioQuickLaunchActivity"/);

assert.match(manifest, /android:name="\.MainActivity"/);
assert.match(manifest, /android:exported="true"/);
assert.match(manifest, /android:name="\.NativeWritingActivity"/);
assert.match(manifest, /android:name="\.NativeNotebookActivity"/);
assert.match(manifest, /android:name="\.NativeLibraryActivity"/);
assert.match(manifest, /android:name="\.NativePdfLibraryActivity"/, "the internal PDF reader is reached through the native library manager.");
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));

assert.match(writing, /text = "حلل قصيدتك"/);
assert.doesNotMatch(writing, /تعلم العروض/);
assert.match(writing, /setOnClickListener \{ analyzeText\(\) \}/);
assert.doesNotMatch(writing, /NativeProsodyClockActivity::class\.java|startActivity\(Intent\(this, NativeProsodyClockActivity/);
assert.match(writing, /NativeWritingClassifier\.resolve/);
assert.match(writing, /analysisPanel/);

assert.match(debugStrings, /<string name="app_name">مفكرة أنوار - معاينة Android 3<\/string>/);
assert.match(appGradle, /androidx\.javascriptengine:javascriptengine:1\.1\.1/);
assert.match(appGradle, /bundleNativeProsodyEngine/);
assert.match(appGradle, /build-native-prosody-bundle\.mjs/);
assert.doesNotMatch(appGradle, /androidx\.webkit|syncAnwarWebAssets|build-cloudflare-pages\.sh/);
assert.match(palette, /#305B6C/);
assert.match(palette, /#23434F/);
assert.match(palette, /#F4F7F8/);
assert.doesNotMatch(home, /paletteExpanded|selectedPalette|HomePaletteItem/);
assert.doesNotMatch(writing, /android\.webkit|WebView|prosodyWebView/);

console.log("PASS: Android starts on one native home; the old PWA home and separate prosody route are absent.");
