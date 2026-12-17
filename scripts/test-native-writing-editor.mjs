import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [activity, classifier, runtime, store, bridgeHtml, bridge, home, main, manifest, gradle, workflow, parity] =
  await Promise.all([
    read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyRuntime.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt"),
    read("prosody/native-editor-bridge.html"),
    read("prosody/native-editor-bridge.js"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
    read("android/app/src/main/AndroidManifest.xml"),
    read("android/app/build.gradle.kts"),
    read(".github/workflows/build-anwar-android.yml"),
    read("scripts/test-android-unified-web-shell.mjs")
  ]);

assert.match(activity, /class NativeWritingActivity : ComponentActivity\(\)/);
assert.match(activity, /ScrollView\(this\)/);
assert.match(activity, /titleInput = EditText\(this\)/);
assert.match(activity, /bodyInput = EditText\(this\)/);
assert.match(activity, /hint = "ابدأ الكتابة هنا/);
assert.match(activity, /buildBottomDock\(\)/);
assert.match(activity, /dockTextButton\("Aa"/);
assert.match(activity, /dockTextButton\("U"/);
assert.match(activity, /dockTextButton\("\/"/);
assert.match(activity, /dockTextButton\("B"/);
assert.match(activity, /dockGlyphButton\("plus"/);
assert.match(activity, /showInsertMenu\(\)/);
assert.match(activity, /applyInlineFormat\("bold"\)/);
assert.match(activity, /applyInlineFormat\("italic"\)/);
assert.match(activity, /applyInlineFormat\("underline"\)/);
assert.match(activity, /NativeEditorGlyphView/);
assert.match(activity, /NativeWritingFormatSpan/);\nassert.match(activity, /NativeWritingClassifier\.resolve/);\nassert.match(activity, /renderAnalysisResult/);\nassert.match(activity, /analysisPanel/);\nassert.doesNotMatch(activity, /NativeProsodyClockActivity::class\\.java|AlertDialog\\.Builder\\(this\\)\\s*\\.setTitle\\(if \\(result\\.isSingleHemistich/);\nassert.match(activity, /showWorkTypeMenu/);\nassert.match(classifier, /enum class NativeWritingKind/);\nassert.match(classifier, /canAnalyzeProsody/);\nassert.match(classifier, /"auto"/);\nassert.match(classifier, /"poem"/);\nassert.match(classifier, /"text"/);\nassert.match(classifier, /"idea"/);
assert.doesNotMatch(activity, /NativeWritingScreen|OutlinedTextField|androidx\.compose/);
assert.match(activity, /NativeWritingStore\.load/);
assert.match(activity, /NativeWritingStore\.save/);
assert.match(activity, /NativeProsodyRuntime/);
assert.match(activity, /View\.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS/);
assert.match(activity, /prosodyRuntime\.destroy\(\)/);

assert.match(store, /native-writing-draft-v1/);
assert.match(store, /AnwarEncryptedStore\.read\(context, NAMESPACE\)/);
assert.match(store, /AnwarEncryptedStore\.write\(context, NAMESPACE, encoded\)/);
assert.match(store, /val verified = load\(context\)/);
assert.match(store, /MAX_TEXT_CHARS = 50_000/);
assert.match(store, /"formats"/);
assert.match(store, /"fontSizeSp"/);
assert.match(store, /"fontFamily"/);
assert.match(store, /"paperStyle"/);\nassert.match(store, /"workType"/);
assert.match(store, /validateFormats/);
assert.match(store, /MAX_FORMAT_SPANS = 5_000/);

assert.match(runtime, /WebViewAssetLoader\.Builder\(\)/);
assert.match(runtime, /WebViewCompat\.addWebMessageListener/);
assert.match(runtime, /setOf\(SITE_ORIGIN\)/);
assert.match(runtime, /isMainFrame && sourceOrigin\.toString\(\)/);
assert.ok(runtime.includes("uri.path == BRIDGE_PATH"));
assert.ok(runtime.includes("MAX_PENDING_REQUESTS = 1"));
assert.ok(runtime.includes('Uri.parse(webView.url ?: "").path == BRIDGE_PATH'));
assert.match(runtime, /allowFileAccess = false/);
assert.match(runtime, /allowContentAccess = false/);
assert.match(runtime, /window\.analyzeNativePoem\(\$payload\)/);
assert.doesNotMatch(runtime, /addJavascriptInterface/);
assert.doesNotMatch(runtime, /webView\.isDestroyed/);

for (const sharedModule of [
  "analyzeHemistichWithLearning",
  "analyzePoemWithLearning",
  "analyzePoemQafiya"
]) {
  assert.ok(bridge.includes(sharedModule), "native bridge must call canonical module: " + sharedModule);
}
assert.ok(bridgeHtml.includes("Content-Security-Policy"));
assert.ok(bridgeHtml.includes('<script type="module" src="./native-editor-bridge.js"></script>'));
assert.ok(!bridgeHtml.includes('<script type="module">'));
assert.match(bridge, /parsePoemText/);
assert.match(bridge, /MAX_VERSES/);
assert.match(bridge, /window\.analyzeNativePoem/);
assert.match(bridge, /AnwarProsodyNativeBridge\?\.postMessage/);
assert.match(bridge, /شطر مفرد/);
assert.match(bridge, /لا يُحكم على القافية من شطر مفرد/);
assert.doesNotMatch(bridge, /fetch\s*\(/,
  "the native bridge itself must not send poem text to a network endpoint");

assert.match(home, /onOpenNativeWriting/);
assert.doesNotMatch(home, /ساعة العقارب العروضية|onOpenProsodyClock/);

assert.match(home, /text = "\+ عمل جديد"/);
assert.match(home, /HomeGlyphIcon/);
assert.match(home, /HomeGlyph\.LOCK/);
assert.match(home, /HomeGlyph\.RADIO/);
assert.doesNotMatch(home, /symbol = "🔒"|symbol = "◉"|symbol = "▣"|symbol = "▤"|Text\("🌷"/);
assert.doesNotMatch(activity, /NativeProsodyClockActivity::class\.java/);
assert.match(activity, /تعلم العروض/);
assert.ok(main.includes("onOpenNativeWriting = { open(NativeWritingActivity::class.java) }"));
assert.doesNotMatch(main, /NativeProsodyClockActivity|onOpenProsodyClock|LegacyWebActivity|onOpenFullExperience/);
assert.ok(manifest.includes('android:name=".NativeWritingActivity"'));\nassert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.match(main, /NativeHomeScreen/,
  "the production app enters through its native Compose home");
assert.match(main, /onOpenFullExperience = \{ open\(LegacyWebActivity::class\.java\) \}/,
  "the full PWA remains a separate destination, not the native clock renderer");
assert.doesNotMatch(main, /BuildConfig\.DEBUG/);

assert.match(gradle, /scripts\/build-cloudflare-pages\.sh/);
assert.match(gradle, /syncAnwarWebAssets/);
assert.ok(parity.includes('"prosody/native-editor-bridge.html"'));
assert.ok(parity.includes('"prosody/native-editor-bridge.js"'));
assert.match(workflow, /test-native-writing-editor\.mjs/);
assert.match(workflow, /Validate native writing editor, encrypted draft and shared prosody engine/);

console.log("PASS: native writing editor, encrypted draft boundary, and shared offline prosody bridge are wired.");
