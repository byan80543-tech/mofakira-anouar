import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (path) => readFileSync(resolve(root, path), "utf8");
const paths = {
  main: "android/app/src/main/java/com/anwar/mofakira/MainActivity.kt",
  gate: "android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt",
  innerGate: "android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt",
  innerSession: "android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt",
  home: "android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt",
  archive: "android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt",
  writer: "android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt",
  runtime: "android/app/src/main/java/com/anwar/mofakira/NativeProsodyRuntime.kt",
  reader: "android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt",
  palette: "android/app/src/main/java/com/anwar/mofakira/AnwarAndroidPalette.kt",
  theme: "android/app/src/main/java/com/anwar/mofakira/AnwarNativeTheme.kt",
  manifest: "android/app/src/main/AndroidManifest.xml",
  appGradle: "android/app/build.gradle.kts",
  storageGradle: "android/anwarx/build.gradle.kts",
  storageManifest: "android/anwarx/src/main/AndroidManifest.xml",
  storage: "android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java",
  standaloneBuild: "android/anouarx-standalone/build.gradle.kts",
  standaloneManifest: "android/anouarx-standalone/src/main/AndroidManifest.xml",
  standaloneMain: "android/anouarx-standalone/src/main/java/com/anwar/anwarx/MainActivity.kt",
  standaloneReader: "android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXReaderActivity.java",
  standaloneHtml: "android/anouarx-standalone/src/main/assets/index.html",
  bridge: "prosody/native-editor-bridge.js",
  bundler: "scripts/build-native-prosody-bundle.mjs",
  webBuilder: "scripts/build-cloudflare-pages.sh"
};
const sources = Object.fromEntries(Object.entries(paths).map(([key, path]) => [key, read(path)]));

// One launcher gate authenticates with the system pattern/PIN, then opens the
// restored native home. The home itself does not expose a second notebook.
assert.match(sources.main, /NativeHomeScreen/);
assert.ok(sources.main.includes("private fun openPrimaryWriting(openTools: Boolean)"));
assert.ok(sources.main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false) }"));
assert.ok(sources.main.includes("Intent(this, NativeWritingActivity::class.java)"));
assert.ok(sources.main.includes("onOpenAnouarX = { openAnouarX() }"));
const anouarXEntry = sources.main.slice(
  sources.main.indexOf("private fun openAnouarX()"),
  sources.main.indexOf("private fun open(")
);
assert.match(anouarXEntry, /open\(NativeAnouarXActivity::class\.java\)/);
assert.doesNotMatch(anouarXEntry, /getLaunchIntentForPackage|SIGNATURE_MATCH|com\.anwar\.anouarx/);
assert.doesNotMatch(sources.main, /openSavedWorks|onOpenNotebook|EXTRA_OPEN_WRITING_AFTER_AUTH/);
assert.match(sources.main, /onLockApp = \{ lockApp\(\) \}/);
assert.match(sources.main, /private fun lockApp\(\)/);
assert.match(sources.main, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.match(sources.main, /NativeInnerLockSession\.openGate/);
assert.match(sources.main, /NativeInnerLockSession\.recordUserActivity\(this\)/);
const homeLock = sources.main.slice(
  sources.main.indexOf("private fun lockApp()"),
  sources.main.indexOf("private fun unlockWritingSpace")
);
assert.match(homeLock, /NativeInnerLockSession\.lockWritingSpace/);
assert.doesNotMatch(homeLock, /NativeNotebookActivity|EXTRA_UNLOCK_TO_HOME|finish\(\)/,
  "the writing shield locks only the editor and remains separate from the outer device gate");
assert.match(sources.main, /nextWorkId = id/);
assert.match(sources.main, /FLAG_SECURE/);
assert.match(sources.innerGate, /class NativeInnerLockActivity : FragmentActivity/);
assert.match(sources.innerGate, /KeyguardManager/);
assert.match(sources.innerGate, /keyguard\.isDeviceSecure/);
assert.match(sources.innerGate, /BiometricPrompt/);
assert.match(sources.innerGate, /Authenticators\.DEVICE_CREDENTIAL/);
assert.doesNotMatch(sources.innerGate, /BIOMETRIC_STRONG|BIOMETRIC_WEAK/);
assert.match(sources.innerGate, /createConfirmDeviceCredentialIntent/);
assert.ok(sources.innerGate.includes("Build.VERSION.SDK_INT >= Build.VERSION_CODES.R"));
assert.doesNotMatch(sources.innerGate, /NativePatternLockView|NativeInnerLockStore|EditText|PBKDF2/);
assert.equal(existsSync(resolve(root, "android/app/src/main/java/com/anwar/mofakira/NativePatternLockView.kt")), false);
assert.equal(existsSync(resolve(root, "android/app/src/main/java/com/anwar/mofakira/NativeInnerLockStore.kt")), false);
assert.match(sources.innerSession, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/);
assert.match(sources.innerSession, /lockForAppBackground\(\)/);
assert.ok(sources.home.includes('label = "قفل الكتابة"'));
assert.ok(sources.home.includes("Icons.Filled.Lock"));
assert.ok(sources.home.includes("writingSpaceLocked"));
assert.ok(sources.home.includes("Color.White"));
assert.ok(sources.home.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(sources.home, /🔒|🔐|🔓/);
assert.ok(sources.gate.includes("NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME"));
assert.ok(sources.gate.includes("NativeInnerLockSession.lockForAppBackground()"));
assert.match(sources.gate, /startActivity/);
assert.ok(sources.archive.includes("private fun authenticateBeforeOpening()"));
assert.match(sources.archive, /BiometricPrompt\.PromptInfo/);
assert.match(sources.archive, /createConfirmDeviceCredentialIntent/);
assert.match(sources.archive, /BiometricManager.Authenticators.DEVICE_CREDENTIAL/);
assert.match(sources.archive, /unlockToHome/);
assert.ok(sources.archive.includes("Intent(this, MainActivity::class.java)"));
assert.match(sources.archive, /private fun authenticateBeforeOpening\(\)/);
assert.match(sources.archive, /if \(openWritingAfterAuth\)/);
assert.match(sources.archive, /NativeWritingActivity::class\.java/);
assert.match(sources.archive, /if \(archiveOnly\) addButton\.visibility = View\.GONE/);
assert.match(sources.archive, /if \(!archiveOnly\) setOnClickListener \{ showEditor\(note\) \}/);
assert.doesNotMatch(sources.main, /LegacyWebActivity|onOpenFullExperience|WebView/);
assert.doesNotMatch(sources.home, /LegacyWebActivity|onOpenFullExperience|HomePaletteItem|paletteExpanded|selectedPalette/);
assert.doesNotMatch(sources.manifest, /LegacyWebActivity|android\.webkit|WebView/);
assert.match(sources.manifest, /android:name="\.NativeAnouarXActivity"/);
assert.equal(existsSync(resolve(root, "android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt")), false);

// One application identity palette is shared across Android activities.
// User-controlled paper and text colors remain document formatting, not app chrome.
assert.match(sources.palette, /#285A50/);
assert.match(sources.palette, /#1D443C/);
assert.match(sources.palette, /#3F7668/);
assert.match(sources.palette, /#B88935/);
assert.match(sources.palette, /#F4F7F4/);
assert.match(sources.palette, /#E1EEE8/);
assert.match(sources.palette, /#202521/);
assert.match(sources.palette, /#5C6E65/);
assert.match(sources.palette, /#111916/);
assert.match(sources.palette, /#1B2520/);
assert.match(sources.palette, /#273B32/);
assert.match(sources.palette, /#F2F5F1/);
assert.match(sources.palette, /#AFC0B5/);
assert.match(sources.palette, /#465B4F/);
assert.match(sources.palette, /#A8C9B9/);
assert.match(sources.theme, /AnwarPalette\.Primary/);
assert.doesNotMatch(sources.palette, /#09264D|#0D3B32|#C9A96A|#F7F3EA/);
assert.doesNotMatch(sources.home, /paletteExpanded|selectedPalette|HomePaletteItem/);
assert.doesNotMatch(sources.writer, /android\.webkit|WebView|prosodyWebView|LegacyWebActivity/);

// The writing editor is native; the shared prosody logic uses a headless,
// isolated AndroidX JavaScript engine, with no page, DOM, browser view or bridge.
assert.match(sources.writer, /NativeProsodyRuntime\(this\)/);
assert.doesNotMatch(sources.writer, /WebView|android\.webkit|prosodyWebView/);
assert.match(sources.runtime, /Build\.VERSION\.SDK_INT < Build\.VERSION_CODES\.O/);
assert.match(sources.runtime, /Class\.forName\(SANDBOX_CLASS\)/);
assert.match(sources.runtime, /createConnectedInstanceAsync/);
assert.match(sources.runtime, /"createIsolate"/);
assert.match(sources.runtime, /native-prosody-engine\.js/);
assert.match(sources.runtime, /evaluateJavaScriptAsync/);
assert.match(sources.runtime, /getMethod\("close"\)/);
assert.doesNotMatch(sources.runtime, /WebView|WebKit|android\.webkit|WebViewAssetLoader|window\./);
assert.match(sources.bridge, /globalThis\.analyzeNativePoem/);
assert.match(sources.bridge, /globalThis\.AnwarProsodyNativeBridge/);
assert.match(sources.bridge, /__ANWAR_NATIVE_RESPONSE/);
assert.doesNotMatch(sources.bridge, /window\.|document\.|fetch\s*\(/);

// Android stages only the calculation modules and emits a single local asset.
// It never invokes the Cloudflare Pages builder or syncs pages, CSS or HTML.
assert.match(sources.appGradle, /androidx\.javascriptengine:javascriptengine:1\.1\.1/);
assert.match(sources.appGradle, /syncNativeProsodySources/);
assert.match(sources.appGradle, /bundleNativeProsodyEngine/);
assert.match(sources.appGradle, /build-native-prosody-bundle\.mjs/);
assert.match(sources.appGradle, /assets\.srcDir\(nativeProsodyBundle\)/);
assert.doesNotMatch(sources.appGradle, /androidx\.webkit|syncAnwarWebAssets|buildCanonicalPagesArtifact|build-cloudflare-pages\.sh|ANWAR_PAGES_DIST_DIR|src\/main\/assets\/www/);
assert.doesNotMatch(sources.webBuilder, /prosody\/native-editor-bridge\.html|prosody\/native-editor-bridge\.js/);
assert.match(sources.bundler, /esbuild@0\.25\.12/);
assert.match(sources.bundler, /native-editor-bridge\.js/);
assert.match(sources.bundler, /--bundle/);
assert.match(sources.bundler, /--format=iife/);
assert.equal(existsSync(resolve(root, "prosody/native-editor-bridge.html")), false);
assert.equal(existsSync(resolve(root, "android/app/src/main/assets/www/index.html")), false);

// AnouarX uses only native Android UI; the former embedded website reader is gone.
assert.match(sources.reader, /class NativeAnouarXActivity : Activity\(\)/);
assert.doesNotMatch(sources.reader, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/);
assert.match(sources.reader, /ACTION_OPEN_DOCUMENT/);
assert.match(sources.reader, /ACTION_CREATE_DOCUMENT/);
assert.match(sources.reader, /createConfirmDeviceCredentialIntent/);
assert.match(sources.reader, /AES\/GCM\/NoPadding/);
assert.match(sources.reader, /PBKDF2-HMAC-SHA-256/);
assert.match(sources.reader, /store\.importDocument/);
assert.match(sources.reader, /store\.readDocument/);
assert.match(sources.reader, /store\.updateMetadata/);
assert.match(sources.reader, /store\.removeDocument/);
assert.match(sources.reader, /anouarx-document/);
assert.match(sources.reader, /anwar-paper-document/);
assert.match(sources.storage, /AndroidKeyStore/);
assert.match(sources.storage, /writeCatalogueAtomically/);
assert.match(sources.storageGradle, /id\("com\.android\.library"\)/);
assert.doesNotMatch(sources.storageGradle, /androidx\.webkit|assets|WebView/);
assert.doesNotMatch(sources.storageManifest, /<activity|WebView/);
assert.equal(existsSync(resolve(root, "android/anwarx/src/main/java/com/anwar/anwarx/MainActivity.java")), false);

// AnouarX is now a separate Android application. Its own reader may use the
// local WebViewAssetLoader for bundled viewer assets; this code is not part
// of Memo's APK, whose app module and manifest above remain WebView-free.
assert.match(sources.standaloneBuild, /id\("com\.android\.application"\)/);
assert.match(sources.standaloneBuild, /applicationId = "com\.anwar\.anouarx"/);
assert.match(sources.standaloneBuild, /implementation\(project\(":anwarx"\)\)/);
assert.match(sources.standaloneManifest, /com\.anwar\.anwarx\.AnouarXRecoveryProvider/);
assert.match(sources.standaloneManifest, /android:label="AnouarX"/);
assert.ok(sources.standaloneManifest.includes('android:name="com.anwar.anwarx.AnouarXReaderActivity"'));
const standaloneReaderEntry = sources.standaloneManifest.slice(
  sources.standaloneManifest.indexOf('android:name="com.anwar.anwarx.AnouarXReaderActivity"'),
  sources.standaloneManifest.indexOf("</activity>", sources.standaloneManifest.indexOf('android:name="com.anwar.anwarx.AnouarXReaderActivity"'))
);
assert.ok(standaloneReaderEntry.includes("android.intent.action.MAIN"));
assert.ok(standaloneReaderEntry.includes("android.intent.category.LAUNCHER"));
assert.ok(sources.standaloneManifest.includes('android:name="com.anwar.anwarx.MainActivity"'));
assert.ok(sources.standaloneManifest.includes('android:exported="false"'));
assert.match(sources.standaloneMain, /AnouarXRecoveryStore\(this\)\.listSnapshots\(\)/);
assert.match(sources.standaloneReader, /WebViewAssetLoader/);
assert.match(sources.standaloneReader, /MIXED_CONTENT_NEVER_ALLOW/);
assert.match(sources.standaloneReader, /appassets\.androidplatform\.net/);
assert.match(sources.standaloneHtml, /connect-src 'none'/);
assert.match(sources.standaloneHtml, /script-src 'self'/);
for (const path of [
  "android/anwarx/src/main/assets/index.html",
  "android/anwarx/src/main/assets/anwarx.js",
  "android/anwarx/src/main/assets/library.js",
  "android/anwarx/src/main/assets/styles.css"
]) assert.equal(existsSync(resolve(root, path)), false, "Legacy AnouarX browser asset remains: " + path);

// The entire storage module is browser-free; do not reintroduce a WebView later.
function collectSourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? collectSourceFiles(path) : /\.(kt|java)$/.test(entry.name) ? [path] : [];
  });
}
for (const file of collectSourceFiles(resolve(root, "android/anwarx/src/main/java"))) {
  const source = readFileSync(file, "utf8");
  assert.doesNotMatch(source, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/,
    "The AnouarX storage module must remain browser-free: " + relative(root, file).split(sep).join("/"));
}

console.log("PASS: Memo remains a native Android UI, standalone AnouarX uses isolated local document assets, and the shared prosody engine runs headlessly without shipping website pages into Memo.");
