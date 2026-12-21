import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  rootGradle, appGradle, main, theme, home, writing, manifest,
  debugStrings, palette, gate, notebook, viewStyle, platformStyles,
  audio, tasbih, adhkar, prayer, library, anouarX, prosody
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
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarNativeViewStyle.kt"),
  read("android/app/src/main/res/values/styles.xml"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeLibraryActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockScreen.kt")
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
has(appGradle, "material-icons-extended");
has(appGradle, 'applicationIdSuffix = ".preview.nativecompose.v4"');

has(main, "class MainActivity : ComponentActivity(), NativeInnerLockHost");
has(main, "AnwarNativeTheme");
has(main, "NativeHomeScreen");
lacks(main, /LegacyWebActivity|onOpenFullExperience/);
lacks(main, /openSavedWorks|EXTRA_OPEN_WRITING_AFTER_AUTH/,
  "MainActivity must not open a second notebook or list screen");
has(main, "onLockApp = { lockApp() }");
has(main, "private fun lockApp()");
has(main, "NativeInnerLockSession.lockWritingSpace");
has(main, "private fun unlockWritingSpace");
has(main, "NativeInnerLockSession.openGate");
lacks(main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace")),
  /NativeNotebookActivity|EXTRA_UNLOCK_TO_HOME|finish\(\)/,
  "the home shield locks the writing area without conflating it with the outer notebook Activity");
has(main, "nextWorkId = id");
has(main, "onOpenAnouarX = { openAnouarX() }");
const anouarXEntry = main.slice(
  main.indexOf("private fun openAnouarX()"),
  main.indexOf("private fun open(")
);
has(anouarXEntry, "open(NativeAnouarXActivity::class.java)");
lacks(anouarXEntry, /getLaunchIntentForPackage|SIGNATURE_MATCH|com\.anwar\.anouarx/,
  "the AnouarX button always opens the advanced native library, not the recovery companion");
has(main, "onOpenReligiousGate = { open(ReligiousGateActivity::class.java) }");
has(main, "onOpenNativeWriting = { openPrimaryWriting(openTools = false) }");
has(main, "Intent(this, NativeWritingActivity::class.java)");
has(main, "NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openTools");
has(main, "setContent {");

has(viewStyle, "internal object AnwarNativeViewStyle");
has(viewStyle, "android.widget.Button");
has(viewStyle, "android.widget.ImageButton");
has(viewStyle, "fun button(");
has(viewStyle, "fun iconButton(");
has(viewStyle, "fun applyCard(");
has(viewStyle, "RippleDrawable(");
has(viewStyle, "contentDescription = label");
has(platformStyles, "@style/AnwarNativeButton");
has(platformStyles, "@style/AnwarNativeDialog");
has(platformStyles, "android:alertDialogTheme");
has(platformStyles, "android:minHeight">48dp");
for (const [screenName, screen] of [
  ["audio", audio], ["tasbih", tasbih], ["adhkar", adhkar],
  ["prayer", prayer], ["library", library], ["AnouarX", anouarX],
  ["prosody clock", prosody], ["notebook", notebook], ["writing editor", writing]
]) {
  has(screen, "AnwarNativeViewStyle.button", screenName + " uses the shared Android Button");
}
has(audio, "NativeRosePlayButton", "the audio app retains the original native rose play artwork");
has(tasbih, "counterBackground()", "the Tasbih retains its mechanical counter dial");
has(prosody, "NativeProsodyDialView", "the prosody clock retains its dedicated Android instrument dial");
lacks(writing, /NativeEditorGlyphView/, "editor controls no longer use hand-drawn toolbar glyphs");
lacks(notebook, /NativeNotebookToolbarGlyphView/, "notebook toolbar no longer uses hand-drawn glyphs");

has(theme, "lightColorScheme");
has(home, "LocalLayoutDirection provides LayoutDirection.Rtl");
has(home, "onOpenNativeWriting");
has(home, "عمل جديد");
has(home, "NativeMemoTopBar");
has(home, "HomeSearchField");
has(home, "OutlinedTextField");
has(home, "FilterChip");
has(home, "CardDefaults");
lacks(home, /HomeGlyph|Canvas\(/, "home icons are Material vectors rather than hand-drawn web-style glyphs");
lacks(home, /ic_launcher_artwork|غلاف مفكرة أنوار/, "the decorative shield artwork is not consuming space on the home screen");
has(home, "HomeCategoryChip");
has(home, "IconButton");
has(home, "CenterAlignedTopAppBar");
has(home, "Icons.Filled.MoreVert");
has(home, 'text = "مفكرة أنوار"', "the app name remains the centered native app-bar title");
lacks(home, /🔒|🔐|🔓/, "the lock is a native drawn icon, not a keyboard emoji");
has(home, 'label = "قفل الكتابة"');
has(home, "Icons.Filled.Lock");
has(home, "writingSpaceLocked");
has(home, "onUnlockWritingSpace");
has(home, "TopAppBarDefaults.centerAlignedTopAppBarColors");
has(home, "مكتبة AnouarX");
has(home, "HomeHeaderAction");
lacks(home, /HomeServiceItem\("مركز أدوات أنوار"|HomeServiceItem\("الخزنة الخاصة"|HomeServiceItem\("الدروس والمحاضرات"|HomeServiceItem\("مواقيت الصلاة والأذان"|HomeServiceItem\("السبحة"|HomeServiceItem\("أذكار التحصين"|HomeServiceItem\("ساعة العقارب العروضية"\)/,
  "the home service dropdown no longer duplicates editor or religious destinations");
has(home, 'HomeServiceItem("مكتبة أنوار الأصلية",');
assert.ok(home.includes('label = "القرآن الكريم والإذاعات"'));
assert.ok(home.includes("onClick = onOpenAudio"));
has(home, 'label = "جدار السبحة والخدمات الدينية"');
has(home, "Icons.Filled.Spa");
lacks(home, /onOpenNotebook|HomeLandingAction|HomeServicesLauncher|label = "المفكرة"/,
  "the restored home must not expose a second notebook button or the replacement mini-home");
lacks(home, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
has(home, "Icons.Filled.Radio");
has(home, "Icons.Filled.FolderOpen");
has(home, "onOpenArchive = onOpenAnouarX");

has(gate, "class NativeAppGateActivity");
has(gate, "NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME");
has(gate, "NativeInnerLockSession.lockForAppBackground()");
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

has(manifest, 'android:name=".AnwarMofakiraApplication"');
has(manifest, 'android:name=".NativeInnerLockActivity"');
has(manifest, 'android:name=".NativeAppGateActivity"');
has(manifest, 'android:name=".MainActivity"');
has(manifest, 'android:exported="false"');
has(manifest, 'android:name=".NativeWritingActivity"');
has(manifest, 'android:name=".NativeNotebookActivity"');
has(manifest, 'android:name=".NativeLibraryActivity"');
has(manifest, 'android:name=".NativeAnouarXActivity"');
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
has(writing, 'iconButton("more", "فتح ساعة العقارب العروضية", 38)');
has(writing, "startActivity(Intent(this, NativeProsodyClockActivity::class.java))");
lacks(writing, /openLegacyArchive|الأعمال السابقة/);

has(debugStrings, '<string name="app_name">مفكرة أنوار - معاينة Android 4</string>');
has(appGradle, "androidx.javascriptengine:javascriptengine:1.1.1");
has(appGradle, "bundleNativeProsodyEngine");
has(appGradle, "build-native-prosody-bundle.mjs");
lacks(appGradle, /androidx\.webkit|syncAnwarWebAssets|build-cloudflare-pages\.sh/);
has(palette, "#285A50");
has(palette, "#1D443C");
has(palette, "#3F7668");
has(palette, "#B88935");
has(palette, "#F4F7F4");
has(palette, "#E1EEE8");
has(palette, "#202521");
has(palette, "#5C6E65");
has(palette, "#111916");
has(palette, "#1B2520");
has(palette, "#273B32");
has(palette, "#F2F5F1");
has(palette, "#AFC0B5");
has(palette, "#465B4F");
has(palette, "#A8C9B9");
lacks(home, /paletteExpanded|selectedPalette|HomePaletteItem/);
lacks(writing, /android\.webkit|WebView|prosodyWebView/);

console.log("PASS: one protected launcher gate opens the restored native home; the second notebook entry and legacy editor route are removed.");
