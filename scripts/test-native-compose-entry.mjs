import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  rootGradle, appGradle, main, theme, home, writing, manifest,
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

const has = (source, value, label = value) => {
  assert.ok(source.includes(value), "Missing expected source contract: " + label);
};
const lacks = (source, pattern, label) => {
  assert.doesNotMatch(source, pattern, label);
};

has(rootGradle, "org.jetbrains.kotlin.plugin.compose");
has(appGradle, "compose = true");
has(appGradle, "buildConfig = true");
has(appGradle, "compose-bom:2026.06.01");
has(appGradle, "activity-compose:1.13.0");
has(appGradle, 'applicationIdSuffix = ".preview.nativecompose.v3"');

has(main, "class MainActivity : ComponentActivity()");
has(main, "AnwarNativeTheme");
has(main, "NativeHomeScreen");
lacks(main, /LegacyWebActivity|onOpenFullExperience/);
lacks(main, /openSavedWorks/,
  "MainActivity must not expose a legacy saved-works route");
has(main, "onLockApp = { lockApp() }");
has(main, "private fun lockApp()");
has(main, "NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME, true");
has(main, "finish()");
lacks(main, /AnouarXExternalBridge|NativeAnouarXActivity|com\.anwar\.anwarx/, "Memo does not know or launch the AnouarX package");
has(main, "onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) }");
has(main, "onOpenNativeWriting = { openPrimaryWriting(openTools = false, createNewNote = true) }");
has(main, "onOpenNotebook = { openPrimaryWriting(openTools = false) }");
has(main, "NativeNotebookActivity.EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, true");
has(main, "Intent(this, NativeNotebookActivity::class.java)");
has(main, "NativeNotebookActivity.EXTRA_OPEN_WRITING_AFTER_AUTH, true");
has(main, "NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, true");
const writingEntry = main.slice(main.indexOf("private fun openPrimaryWriting"), main.length);
has(writingEntry, "Intent(this, NativeNotebookActivity::class.java)", "writing opens through the encrypted notebook gate");
has(writingEntry, "if (openTools)", "the advanced tool center is an authenticated route");
has(main, "setContent {");

has(theme, "lightColorScheme");
has(home, "LocalLayoutDirection provides LayoutDirection.Rtl");
has(home, "onOpenNativeWriting");
has(home, "صفحة كتابة جديدة");
has(home, "HomeDrawerRow");
has(home, "onOpenNotebook");
has(home, "HomeGlyph.MENU");
has(home, "HomeGlyphIcon");
has(home, "private enum class HomeGlyph");
has(home, "HomeGlyph.TOOLS");
lacks(home, /text = "مفكرة أنوار"/, "the app name is not duplicated in the home action bar");
lacks(home, /🔒|🔐|🔓/, "the lock is a native drawn icon, not a keyboard emoji");
has(home, 'label = "قفل المفكرة"');
has(home, "HomeGlyph.LOCK");
has(home, "Arrangement.SpaceEvenly");
has(home, "الأرشيف");
has(home, "HomeHeaderAction");
has(home, 'HomeServiceItem("مركز أدوات أنوار")');
has(home, 'HomeServiceItem("القرآن الكريم")');
has(home, 'HomeServiceItem("إذاعة أنوار المحلية للقرآن الكريم")');
has(home, 'HomeServiceItem("الدروس والمحاضرات")');
has(home, 'HomeServiceItem("مواقيت الصلاة والأذان")');
has(home, 'HomeServiceItem("مكتبة أنوار الأصلية")');
has(home, 'HomeServiceItem("ساعة العقارب العروضية")');
has(home, "كتاباتي المحفوظة");
lacks(home, /HomeLandingAction|HomeServicesLauncher|label = "المفكرة"/,
  "the native writing shell must not expose a replacement mini-home");
lacks(home, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
has(home, "HomeGlyph.RADIO");
has(home, "HomeGlyph.ARCHIVE");
has(home, "onOpenPdfLibrary()");

has(gate, "class NativeAppGateActivity");
has(gate, "NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME");
has(gate, "startActivity");
has(notebook, "private fun authenticateBeforeOpening()");
has(notebook, "ensureAuthBoundKeystoreKey()");
has(notebook, "BiometricManager.Authenticators.DEVICE_CREDENTIAL");
has(notebook, "setAllowedAuthenticators(authenticators)");
has(notebook, "unlockToHome");
has(notebook, "Intent(this, MainActivity::class.java)");
has(notebook, "if (unlockToHome) {");
lacks(notebook.slice(notebook.indexOf("if (unlockToHome) {"), notebook.indexOf("if (openWritingAfterAuth) {")),
  /buildScreen\(|loadNotes\(/,
  "the successful app-gate branch must navigate straight to MainActivity without loading the old notebook");
has(notebook, "REQUEST_DEVICE_UNLOCK");

has(manifest, 'android:name=".NativeAppGateActivity"');
has(manifest, 'android:name=".MainActivity"');
has(manifest, 'android:exported="false"');
has(manifest, 'android:name=".NativeWritingActivity"');
has(manifest, 'android:name=".NativeNotebookActivity"');
has(manifest, 'android:name=".NativeLibraryActivity"');
lacks(manifest, /android:name=".NativeAnouarXActivity"/, "AnouarX is no longer an in-Memo activity");
has(manifest, "android.intent.action.MAIN");
has(manifest, "android.intent.category.LAUNCHER");
assert.equal((manifest.match(/android.intent.category.LAUNCHER/g) || []).length, 1,
  "the secure gate is the app's only launcher");
const mainManifestStart = manifest.indexOf('android:name=".MainActivity"');
const mainManifestEnd = manifest.indexOf("</activity>", mainManifestStart);
assert.ok(mainManifestStart >= 0 && mainManifestEnd > mainManifestStart, "the internal MainActivity declaration is present");
lacks(manifest.slice(mainManifestStart, mainManifestEnd), /android.intent.category.LAUNCHER/, "MainActivity is not a launcher");
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));

has(writing, 'text = "حلل قصيدتك"');
has(writing, "setOnClickListener { analyzeText() }");
has(writing, "NativeWritingClassifier.resolve");
has(writing, "analysisPanel");
lacks(writing, /NativeProsodyClockActivity::class\.java|openLegacyArchive|الأعمال السابقة/);

has(debugStrings, '<string name="app_name">مفكرة أنوار - معاينة Android 3</string>');
has(appGradle, "androidx.javascriptengine:javascriptengine:1.1.1");
has(appGradle, "bundleNativeProsodyEngine");
has(appGradle, "build-native-prosody-bundle.mjs");
lacks(appGradle, /androidx\.webkit|syncAnwarWebAssets|build-cloudflare-pages\.sh/);
has(palette, "#305B6C");
has(palette, "#23434F");
has(palette, "#F4F7F8");
lacks(home, /paletteExpanded|selectedPalette|HomePaletteItem/);
lacks(writing, /android\.webkit|WebView|prosodyWebView/);

console.log("PASS: one protected launcher gate opens the restored native home; the second notebook entry and legacy editor route are removed.");
