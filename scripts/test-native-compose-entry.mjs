import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  rootGradle, appGradle, mainActivity, theme, home, writing, manifest,
  debugStrings, palette, gate, notebook
] = await Promise.all([
  read("android/build.gradle.kts"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarNativeTheme.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/src/debug/res/values/strings.xml"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarAndroidPalette.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt")
]);

assert.match(rootGradle, /org\\.jetbrains\\.kotlin\\.plugin\\.compose/);
assert.match(appGradle, /buildFeatures\\s*\\{/);
assert.match(appGradle, /compose\\s*=\\s*true/);
assert.match(appGradle, /buildConfig\\s*=\\s*true/);
assert.match(appGradle, /compose-bom:2026\\.06\\.01/);
assert.match(appGradle, /activity-compose:1\\.13\\.0/);
assert.match(appGradle, /applicationIdSuffix\\s*=\\s*"\\.preview\\.nativecompose\\.v3"/);

assert.match(mainActivity, /class MainActivity : ComponentActivity\\(\\)/);
assert.match(mainActivity, /AnwarNativeTheme/);
assert.match(mainActivity, /NativeHomeScreen/);
assert.doesNotMatch(mainActivity, /LegacyWebActivity|onOpenFullExperience/);
assert.doesNotMatch(mainActivity, /NativeNotebookActivity|openSavedWorks|EXTRA_OPEN_WRITING_AFTER_AUTH/,
  "the main home must not open a second notebook or list screen");
assert.match(mainActivity, /onOpenAnouarX = \\{ open\\(NativeAnouarXActivity::class\\.java\\) \\}/);
assert.match(mainActivity, /onOpenProsodyClock = \\{ open\\(NativeProsodyClockActivity::class\\.java\\) \\}/);
assert.match(mainActivity, /onOpenNativeWriting = \\{ openPrimaryWriting\\(openTools = false\\) \\}/);
assert.match(mainActivity, /Intent\\(this, NativeWritingActivity::class\\.java\\)/);
assert.match(mainActivity, /NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openTools/);
assert.match(mainActivity, /setContent\\s*\\{/);

assert.match(theme, /lightColorScheme/);
assert.match(home, /LocalLayoutDirection provides LayoutDirection\\.Rtl/);
assert.match(home, /onOpenNativeWriting/);
assert.match(home, /\\+ عمل جديد/);
assert.match(home, /NativeMemoTopBar/);
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.match(home, /HomeGlyphIcon/);
assert.match(home, /private enum class HomeGlyph/);
assert.match(home, /HomeGlyph\\.TOOLS/);
assert.match(home, /مفكرة أنوار/);
assert.match(home, /مكتبة AnouarX/);
assert.match(home, /HomeHeaderAction/);
assert.match(home, /HomeServiceItem\\("مركز أدوات أنوار"\\)/);
assert.match(home, /HomeServiceItem\\("القرآن الكريم"\\)/);
assert.match(home, /HomeServiceItem\\("الإذاعات المباشرة"\\)/);
assert.match(home, /HomeServiceItem\\("الدروس والمحاضرات"\\)/);
assert.match(home, /HomeServiceItem\\("مواقيت الصلاة والأذان"\\)/);
assert.match(home, /HomeServiceItem\\("مكتبة أنوار الأصلية"\\)/);
assert.match(home, /HomeServiceItem\\("ساعة العقارب العروضية"\\)/);
assert.doesNotMatch(home, /onOpenNotebook|HomeLandingAction|HomeServicesLauncher|label = "المفكرة"/,
  "the restored home does not expose a second notebook button or the replacement mini-home");
assert.doesNotMatch(home, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.match(home, /HomeGlyph\\.RADIO/);
assert.match(home, /HomeGlyph\\.ARCHIVE/);
assert.match(home, /onOpenArchive = onOpenAnouarX/);

assert.match(gate, /class NativeAppGateActivity/);
assert.match(gate, /NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME/);
assert.match(gate, /startActivity/);
assert.match(notebook, /private fun authenticateBeforeOpening\\(\\)/);
assert.match(notebook, /ensureAuthBoundKeystoreKey\\(\\)/);
assert.match(notebook, /BiometricManager.Authenticators.DEVICE_CREDENTIAL/);
assert.match(notebook, /setAllowedAuthenticators\\(authenticators\\)/);
assert.match(notebook, /pattern, PIN, or password|نمط\\/رمز قفل الجهاز/);
assert.match(notebook, /unlockToHome/);
assert.match(notebook, /Intent\\(this, MainActivity::class\\.java\\)/);
assert.doesNotMatch(notebook, /if \\(unlockToHome\\)[\\s\\S]{0,260}buildScreen\\(\\)/,
  "successful app unlock branches to the main home before building the legacy notebook list");

assert.match(manifest, /android:name="\\.NativeAppGateActivity"[\\s\\S]*?android:exported="true"[\\s\\S]*?android:launchMode|android:name="\\.NativeAppGateActivity"/);
assert.match(manifest, /android:name="\\.NativeAppGateActivity"[\\s\\S]*?android.intent.action.MAIN[\\s\\S]*?android.intent.category.LAUNCHER/);
assert.match(manifest, /android:name="\\.MainActivity"[\\s\\S]*?android:exported="false"/);
assert.doesNotMatch(manifest, /android:name="\\.MainActivity"[\\s\\S]*?android.intent.category.LAUNCHER/);
assert.equal((manifest.match(/android.intent.category.LAUNCHER/g) || []).length, 1,
  "the secure gate is the app's only launcher");
assert.match(manifest, /android:name="\\.NativeWritingActivity"/);
assert.match(manifest, /android:name="\\.NativeNotebookActivity"/);
assert.match(manifest, /android:name="\\.NativeLibraryActivity"/);
assert.match(manifest, /android:name="\\.NativeAnouarXActivity"/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));

assert.match(writing, /text = "حلل قصيدتك"/);
assert.doesNotMatch(writing, /تعلم العروض/);
assert.match(writing, /setOnClickListener \\{ analyzeText\\(\\) \\}/);
assert.doesNotMatch(writing, /NativeProsodyClockActivity::class\\.java|startActivity\\(Intent\\(this, NativeProsodyClockActivity/);
assert.match(writing, /NativeWritingClassifier\\.resolve/);
assert.match(writing, /analysisPanel/);
assert.doesNotMatch(writing, /openLegacyArchive|الأعمال السابقة/,
  "the main writer does not expose the legacy second notebook");

assert.match(debugStrings, /<string name="app_name">مفكرة أنوار - معاينة Android 3<\\/string>/);
assert.match(appGradle, /androidx\\.javascriptengine:javascriptengine:1\\.1\\.1/);
assert.match(appGradle, /bundleNativeProsodyEngine/);
assert.match(appGradle, /build-native-prosody-bundle\\.mjs/);
assert.doesNotMatch(appGradle, /androidx\\.webkit|syncAnwarWebAssets|build-cloudflare-pages\\.sh/);
assert.match(palette, /#305B6C/);
assert.match(palette, /#23434F/);
assert.match(palette, /#F4F7F8/);
assert.doesNotMatch(home, /paletteExpanded|selectedPalette|HomePaletteItem/);
assert.doesNotMatch(writing, /android\\.webkit|WebView|prosodyWebView/);

console.log("PASS: one protected launcher gate opens the restored native home; the second notebook entry and legacy editor route are removed.");
