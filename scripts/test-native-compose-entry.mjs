import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  rootGradle, appGradle, main, theme, home, writing, manifest,
  debugStrings, palette, gate, notebook, audio, radioLauncher, qrGenerator, toolCatalog, quranCatalog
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
  read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeQrGeneratorActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingToolCatalog.kt"),
  read("android/app/src/main/assets/quran-library/catalog.json")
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
has(main, "onOpenQrGenerator = { openQrGenerator() }");
has(main, "NativeNotebookActivity.EXTRA_OPEN_QR_GENERATOR_AFTER_AUTH");
has(main, "onOpenNativeWriting = { openPrimaryWriting(openTools = false, createNewNote = true) }");
has(main, "onOpenNotebook = { openPrimaryWriting(openTools = false) }");
has(main, "NativeNotebookActivity.EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, true");
has(main, "Intent(this, NativeNotebookActivity::class.java)");
assert.match(main, /NativeNotebookActivity\.EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH,\s*true/,
  "the advanced editor home shortcut passes the fresh-card handoff flag");
const writingEntry = main.slice(main.indexOf("private fun openPrimaryWriting"), main.length);
lacks(writingEntry, /EXTRA_OPEN_WRITING_AFTER_AUTH|EXTRA_OPEN_TOOL_CENTER/,
  "the home shortcut starts a fresh card-backed advanced editor, not the standalone draft path");
has(writing, 'iconButton("tools", "مركز أدوات أنوار", 42)');
has(writingEntry, "Intent(this, NativeNotebookActivity::class.java)", "writing opens through the encrypted notebook gate");
has(writingEntry, "if (openTools)", "the advanced tool center is an authenticated route");
has(writingEntry, "EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH",
  "the advanced editor starts from a new encrypted notebook card");
has(main, "setContent {");

has(theme, "lightColorScheme");
has(home, "LocalLayoutDirection provides LayoutDirection.Rtl");
has(home, "onOpenNativeWriting");
has(home, "مفكرة جديدة");
has(home, "محرر متقدم");
has(home, "HomeDrawerRow");
has(home, "onOpenNotebook");
has(home, "HomeGlyph.MENU");
has(home, "HomeGlyph.PLUS");
has(home, "HomeGold");
has(home, "Color.White");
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
has(home, 'HomeServiceItem("إذاعة أنوار المحلية للقرآن الكريم")');
lacks(home, /HomeServiceItem\("القرآن الكريم"\)|HomeServiceItem\("الدروس والمحاضرات"\)/, "empty Quran and lessons menu entries stay removed");
has(home, "مولد الباركود");
has(home, "onOpenQrGenerator");
has(home, 'HomeServiceItem("إذاعة أنوار المحلية للقرآن الكريم")');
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
has(notebook, "EXTRA_OPEN_QR_GENERATOR_AFTER_AUTH");
has(notebook, "NativeQrGeneratorActivity::class.java");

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
has(writing, 'iconButton("lock", "قفل مساحة الكتابة", 42)');
lacks(writing, /iconButton\("back", "العودة"/, "the redundant editor exit arrow stays removed");
lacks(writing, /فتح مركز أدوات أنوار/, "the writing surface does not duplicate the home tools entry");
lacks(writing, /"custom-keyboard"|showNativeArabicKeyboard/,
  "the advanced writing page uses Android's configured system keyboard without a separate custom keypad");
has(writing, 'hint = "عنوان اختياري"');
has(writing, "COMPLEX_UNIT_SP, 14f");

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

lacks(audio, /MODE_QURAN to "القرآن"|MODE_LESSONS to "الدروس"|MODE_IBTIHALAT to "الابتهالات"|private fun renderLessons|private fun renderIbtihalat/,
  "the native audio surface contains only the requested local radio");
has(audio, 'it.reciter.id == "abdelrahman-benmoussa" && it.track.surahNumber == 2');
has(audio, "player.repeatMode = Player.REPEAT_MODE_ONE");
has(radioLauncher, "player.setMediaItem(target)");
has(radioLauncher, "player.play()");
has(radioLauncher, "onIsPlayingChanged(isPlaying: Boolean)");
has(radioLauncher, "onPlayerError(error: PlaybackException)");
has(radioLauncher, "PLAYBACK_START_TIMEOUT_MS");
lacks(radioLauncher, /NativeAudioActivity::class\.java/, "radio starts without opening the audio library");
has(qrGenerator, "QRCodeWriter");
has(qrGenerator, "Intent.ACTION_CREATE_DOCUMENT");
has(qrGenerator, "image/png");
lacks(qrGenerator, /HttpURLConnection|OkHttpClient/, "QR generation remains on-device without network calls");
lacks(toolCatalog, /NativeWritingTool\("custom-keyboard"/,
  "the tools catalogue does not expose a redundant in-app keyboard");
has(toolCatalog, '"keyboard" to listOf(');
const parsedQuran = JSON.parse(quranCatalog);
assert.equal(parsedQuran.reciters.length, 1, "the radio catalog contains only the requested reciter");
assert.equal(parsedQuran.reciters[0].id, "abdelrahman-benmoussa");
assert.deepEqual(parsedQuran.reciters[0].tracks, [], "no unlicensed or absent audio is fabricated");

console.log("PASS: one protected launcher gate opens the restored native home; the second notebook entry and legacy editor route are removed.");
