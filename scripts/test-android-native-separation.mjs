import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (path) => readFileSync(resolve(root, path), "utf8");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const gate = read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const writer = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const runtime = read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyRuntime.kt");
const palette = read("android/app/src/main/java/com/anwar/mofakira/AnwarAndroidPalette.kt");
const theme = read("android/app/src/main/java/com/anwar/mofakira/AnwarNativeTheme.kt");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const appGradle = read("android/app/build.gradle.kts");
const settings = read("android/settings.gradle.kts");
const standaloneSettings = read("android/anouarx-standalone/settings.gradle.kts");
const nativeBridge = read("prosody/native-editor-bridge.js");
const standaloneGradle = read("android/anouarx-standalone/build.gradle.kts");
const standaloneManifest = read("android/anouarx-standalone/src/main/AndroidManifest.xml");
const standaloneActivity = read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXActivity.kt");
const standaloneStore = read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const standaloneSecurity = read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXSecurityApplication.kt");

// One launcher gate authenticates with the system pattern/PIN, then opens the native home.
assert.ok(main.includes("NativeHomeScreen"));
assert.ok(main.includes("private fun openPrimaryWriting(openTools: Boolean, createNewNote: Boolean = false)"));
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false, createNewNote = true) }"));
assert.ok(main.includes("onOpenNotebook = { openPrimaryWriting(openTools = false) }"));
assert.ok(main.includes("NativeNotebookActivity.EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, true"));
assert.ok(notebook.includes("rootContent.post { showEditor(null) }"));
assert.ok(main.includes("Intent(this, NativeNotebookActivity::class.java)"));
assert.match(main, /NativeNotebookActivity\.EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH,\s*true/,
  "the advanced editor is launched through the authenticated fresh-card route");
const writingEntry = main.slice(main.indexOf("private fun openPrimaryWriting"), main.length);
assert.doesNotMatch(writingEntry, /EXTRA_OPEN_WRITING_AFTER_AUTH|NativeWritingActivity\.EXTRA_OPEN_TOOL_CENTER/,
  "the home shortcut cannot restore a standalone sticky draft");
assert.match(notebook, /if \(openAdvancedCardWriterAfterAuth\)[\s\S]*?showEditor\(null, openAdvancedWriter = true\)/,
  "the new card editor is opened from inside the authenticated notebook after unlock");
assert.ok(!main.includes("AnouarXExternalBridge") && !main.includes("NativeAnouarXActivity"));
assert.ok(!main.includes("NativeAnouarXActivity"));
assert.ok(!main.includes("com.anwar.anwarx.AnouarXActivity"));
assert.ok(!home.includes("openSavedWorks"));
assert.ok(home.includes("onOpenNotebook"));
assert.ok(home.includes("HomeDrawerRow"));
assert.ok(home.includes("HomeGlyph.MENU"));
assert.ok(home.includes('label = "قفل المفكرة"'));
assert.ok(home.includes("HomeGlyph.LOCK"));
assert.ok(!home.includes('text = "مفكرة أنوار"'));
assert.ok(!/🔒|🔐|🔓/.test(home));
assert.ok(gate.includes("NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME"));
assert.ok(gate.includes("startActivity"));
assert.ok(notebook.includes("private fun authenticateBeforeOpening()"));
assert.ok(notebook.includes("BiometricManager.Authenticators.DEVICE_CREDENTIAL"));
assert.ok(notebook.includes("unlockToHome"));
assert.ok(notebook.includes("Intent(this, MainActivity::class.java)"));
assert.ok(notebook.includes("private fun authenticateBeforeOpening()"));
assert.ok(notebook.includes("if (openWritingAfterAuth)"));
assert.ok(notebook.includes("NativeWritingActivity::class.java"));
assert.ok(!main.includes("LegacyWebActivity") && !home.includes("LegacyWebActivity"));
assert.ok(!manifest.includes("LegacyWebActivity"));
assert.ok(!manifest.includes(".NativeAnouarXActivity"));
assert.equal(existsSync(resolve(root, "android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt")), false);

// Shared Android palette remains native and consistent.
assert.ok(palette.includes("#305B6C"));
assert.ok(palette.includes("#23434F"));
assert.ok(palette.includes("#F4F7F8"));
assert.ok(palette.includes("#E7EEF1"));
assert.ok(theme.includes("AnwarPalette.Primary"));
assert.ok(!/#09264D|#0D3B32|#C9A96A|#F7F3EA/.test(palette));
assert.ok(!/paletteExpanded|selectedPalette|HomePaletteItem/.test(home));

// Writing and notebook are native Android views, with a headless isolated prosody engine.
assert.ok(writer.includes("NativeProsodyRuntime(this)"));
assert.ok(!/WebView|android\.webkit|prosodyWebView|LegacyWebActivity/.test(writer));
assert.ok(runtime.includes("Build.VERSION.SDK_INT < Build.VERSION_CODES.O"));
assert.ok(runtime.includes('Class.forName(SANDBOX_CLASS)'));
assert.ok(runtime.includes("createConnectedInstanceAsync"));
assert.ok(runtime.includes('"createIsolate"'));
assert.ok(runtime.includes("native-prosody-engine.js"));
assert.ok(runtime.includes("evaluateJavaScriptAsync"));
assert.ok(runtime.includes('getMethod("close")'));
assert.ok(!/WebView|WebKit|android\.webkit|WebViewAssetLoader|window\./.test(runtime));
assert.ok(nativeBridge.includes("globalThis.analyzeNativePoem"));
assert.ok(nativeBridge.includes("globalThis.AnwarProsodyNativeBridge"));
assert.ok(nativeBridge.includes("__ANWAR_NATIVE_RESPONSE"));
assert.ok(!/window\.|document\.|fetch\s*\(/.test(nativeBridge));
assert.ok(appGradle.includes("androidx.javascriptengine:javascriptengine:1.1.1"));
assert.ok(appGradle.includes("syncNativeProsodySources"));
assert.ok(appGradle.includes("bundleNativeProsodyEngine"));
assert.ok(appGradle.includes("build-native-prosody-bundle.mjs"));
assert.ok(appGradle.includes("assets.srcDir(nativeProsodyBundle)"));
const sources = { appGradle };
assert.doesNotMatch(sources.appGradle, /androidx\.webkit|syncAnwarWebAssets|buildCanonicalPagesArtifact|build-cloudflare-pages\.sh|ANWAR_PAGES_DIST_DIR|src\/main\/assets\/www/);
assert.ok(!appGradle.includes('implementation(project(":anwarx"))'));
assert.ok(!settings.includes('include(":anwarx")'));
assert.ok(!settings.includes('include(":anouarx-standalone")'));
assert.ok(standaloneSettings.includes('rootProject.name = "AnouarX"'));
assert.ok(standaloneSettings.includes('id("com.android.application") version "8.13.2"'));
assert.ok(!/LegacyWebActivity|android\.webkit|WebView/.test(manifest));
assert.ok(!existsSync(resolve(root, "prosody/native-editor-bridge.html")));
assert.ok(!existsSync(resolve(root, "android/app/src/main/assets/www/index.html")));

// The Memo has only a file-based handoff to a separately installed AnouarX package.
assert.ok(writer.includes("Intent.ACTION_CREATE_DOCUMENT"));
assert.ok(writer.includes("Intent.ACTION_CREATE_DOCUMENT"));
assert.ok(!writer.includes("AnouarXExternalBridge"));
assert.ok(notebook.includes("Intent.ACTION_CREATE_DOCUMENT"));
assert.ok(notebook.includes("Intent.ACTION_OPEN_DOCUMENT"));
assert.ok(notebook.includes("readBack.contentEquals(bytes)"));
assert.ok(notebook.includes("Intent.ACTION_CREATE_DOCUMENT"));
assert.ok(!notebook.includes("AnouarXExternalBridge"));
assert.ok(!/NativeAnouarXActivity|AnouarXLibraryStore|com\.anwar\.anwarx|AnouarXExternalBridge/.test(notebook + writer + main));
assert.ok(!notebook.includes("store.importDocument(") && !notebook.includes("store.readDocument("));
assert.ok(!existsSync(resolve(root, "android/app/src/main/java/com/anwar/mofakira/AnouarXExternalBridge.kt")));

// Standalone AnouarX is a separate Android application with no network or Memo runtime dependency.
assert.ok(standaloneGradle.includes('id("com.android.application")'));
assert.ok(standaloneGradle.includes('applicationId = "com.anwar.anwarx"'));
assert.ok(standaloneGradle.includes("ANOUARX_RELEASE_CERT_SHA256"));
assert.ok(!/implementation\(project\(/.test(standaloneGradle));
assert.ok(standaloneManifest.includes('android:allowBackup="false"'));
assert.ok(standaloneManifest.includes('android:name=".AnouarXSecurityApplication"'));
assert.ok(!/android\.permission\.INTERNET|application\/json/.test(standaloneManifest));
assert.ok(standaloneManifest.includes("application/vnd.anouarx.document+json"));
assert.ok(standaloneManifest.includes("application/vnd.anwar.paper+json"));
assert.ok(standaloneActivity.includes("class AnouarXActivity : Activity()"));
assert.ok(standaloneActivity.includes("AnouarXLibraryStore.getInstance"));
assert.ok(standaloneActivity.includes("AnwarInAppKeyboard"));
assert.ok(standaloneActivity.includes("NativeSensitiveLock"));
assert.ok(!/com\.anwar\.mofakira|NativeNotebookActivity|NativeWritingActivity|NativeAnouarXActivity|android\.webkit|WebView|JavascriptInterface/.test(standaloneActivity));
assert.ok(standaloneStore.includes("AndroidKeyStore"));
assert.ok(standaloneStore.includes("AES/GCM/NoPadding"));
assert.ok(standaloneSecurity.includes("AnwarKeyboardInputShield.install(activity)"));
assert.ok(standaloneSecurity.includes("FLAG_SECURE"));
assert.ok(standaloneSecurity.includes("setHideOverlayWindows(true)"));
assert.ok(!/com\.anwar\.mofakira|android\.webkit|WebView/.test(standaloneStore + standaloneSecurity));

console.log("PASS: Memo and AnouarX are separate Android apps; Memo exchanges only encrypted user-selected files, while the shared prosody engine remains headless and native.");
