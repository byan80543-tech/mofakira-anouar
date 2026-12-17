import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [rootGradle, appGradle, mainActivity, theme, home, manifest, debugStrings] = await Promise.all([
  read("android/build.gradle.kts"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarNativeTheme.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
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
assert.match(mainActivity, /if\s*\(!BuildConfig\.DEBUG\)/);
assert.match(mainActivity, /LegacyWebActivity::class\.java/);
assert.match(mainActivity, /AnwarNativeTheme/);
assert.match(mainActivity, /NativeHomeScreen/);

for (const screen of [
  "NativeNotebookActivity",
  "NativeWritingActivity",
  "NativePrayerActivity",
  "NativeAudioActivity",
  "NativeTasbihActivity",
  "NativeAdhkarActivity",
  "NativePdfLibraryActivity",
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

assert.match(home, /onClick = onOpenFullExperience/);
assert.match(home, /onOpenNativeWriting/);
assert.match(home, /title = "محرر أنوار لأندرويد"/);
assert.ok(manifest.includes('android:name=".NativeWritingActivity"'));
assert.match(home, /text = "مفكرة أنوار"/);
assert.match(home, /المحرر الكامل وميزان العروض والقافية من حزمة الويب الموحدة/);
assert.match(home, /title = "الدفتر المحلي المستقل"/);
assert.match(home, /description = "أعمال منفصلة مشفرة على الجهاز"/);
assert.match(home, /onClick = onOpenNotebook/);
assert.ok(
  home.indexOf('text = "مفكرة أنوار"') < home.indexOf('title = "الدفتر المحلي المستقل"'),
  "the canonical full editor is the primary entry and the separate local notebook is secondary"
);
assert.ok(mainActivity.includes('onOpenNativeWriting = { open(NativeWritingActivity::class.java) }'));
assert.match(mainActivity, /onOpenNotebook = \{ open\(NativeNotebookActivity::class\.java\) \}/);
assert.match(mainActivity, /onOpenFullExperience = \{ open\(LegacyWebActivity::class\.java\) \}/);
assert.match(appGradle, /scripts\/build-cloudflare-pages\.sh/);
assert.match(appGradle, /syncAnwarWebAssets/);

console.log("PASS: native Compose preview is isolated, RTL-aware, and preserves the complete legacy experience.");
