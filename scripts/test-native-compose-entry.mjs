import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [rootGradle, appGradle, mainActivity, theme, home, writing, manifest, debugStrings] = await Promise.all([
  read("android/build.gradle.kts"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarNativeTheme.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/src/debug/res/values/strings.xml")
]);

assert.match(rootGradle, /org\.jetbrains\.kotlin\.plugin\.compose/);
assert.match(appGradle, /buildFeatures\s*\{/);
assert.match(appGradle, /compose\s*=\s*true/);
assert.match(appGradle, /buildConfig\s*=\s*true/);
assert.match(appGradle, /buildConfig = true/);
assert.match(appGradle, /compose-bom:2026\.06\.01/);
assert.match(appGradle, /activity-compose:1\.13\.0/);
assert.match(appGradle, /applicationIdSuffix\s*=\s*"\.preview\.nativecompose\.v2"/);

assert.match(mainActivity, /class MainActivity : ComponentActivity\(\)/);
assert.match(mainActivity, /LegacyWebActivity::class\.java/);
assert.match(mainActivity, /AnwarNativeTheme/);
assert.match(mainActivity, /NativeHomeScreen/);
assert.doesNotMatch(mainActivity, /BuildConfig\.DEBUG/);
assert.match(mainActivity, /setContent\s*\{/);
assert.match(mainActivity, /onOpenProsodyClock = \{ open\(NativeProsodyClockActivity::class\.java\) \}/);

for (const screen of [
  "NativeNotebookActivity",
  "NativeWritingActivity",
  "NativePrayerActivity",
  "NativeAudioActivity",
  "NativeTasbihActivity",
  "NativeAdhkarActivity",
  "NativePdfLibraryActivity",
  "NativeProsodyClockActivity",
  "LegacyWebActivity"
]) {
  assert.ok(mainActivity.includes(screen), `Missing entry route: ${screen}`);
}

assert.match(theme, /lightColorScheme/);
assert.match(home, /LocalLayoutDirection provides LayoutDirection\.Rtl/);
assert.match(home, /onOpenFullExperience/);
assert.match(manifest, /android:name="\.MainActivity"/);
assert.match(manifest, /android:exported="true"/);
assert.match(debugStrings, /<string name="app_name">مفكرة أنوار - معاينة Android 2<\/string>/);

assert.match(home, /onOpenFullExperience/);
assert.match(home, /onOpenNativeWriting/);
assert.match(home, /HomeServiceItem\("النسخة الكاملة"\)/);
assert.match(home, /HomeServiceItem\("ساعة العقارب العروضية"\)/);
assert.match(home, /onOpenProsodyClock\(\)/);
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.match(home, /text = "\+ عمل جديد"/);
assert.match(home, /NativeMemoTopBar/);
assert.ok(manifest.includes('android:name=".NativeWritingActivity"'));
assert.ok(manifest.includes('android:name=".NativeProsodyClockActivity"'));
assert.match(home, /text = "مفكرة أنوار"/);
assert.match(home, /HomeServiceItem\("الخزنة المحلية"\)/);
assert.match(home, /onOpenNotebook\(\)/);
assert.match(writing, /NativeProsodyClockActivity::class\.java/);
assert.match(writing, /تعلم العروض/);
assert.match(writing, /buildBottomDock\(\)/);
assert.match(writing, /bodyInput = EditText\(this\)/);
assert.ok(
  home.indexOf('HomeServiceItem("ساعة العقارب العروضية")') < home.indexOf('HomeServiceItem("النسخة الكاملة")'),
  "the native prosody clock remains available before the separate full legacy experience"
);
assert.ok(mainActivity.includes('onOpenNativeWriting = { open(NativeWritingActivity::class.java) }'));
assert.ok(mainActivity.includes('onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) }'));
assert.match(mainActivity, /onOpenNotebook = \{ open\(NativeNotebookActivity::class\.java\) \}/);
assert.match(mainActivity, /onOpenFullExperience = \{ open\(LegacyWebActivity::class\.java\) \}/);
assert.match(appGradle, /scripts\/build-cloudflare-pages\.sh/);
assert.match(appGradle, /syncAnwarWebAssets/);

console.log("PASS: production launches the native Compose home, prioritizes writing and the native clock, and keeps the legacy destination separate.");
