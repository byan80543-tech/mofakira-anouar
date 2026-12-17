import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  activity, classifier, classifierTests, runtime, store, catalog,
  bridgeHtml, bridge, home, main, manifest, gradle, workflow, parity
] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingClassifier.kt"),
  read("android/app/src/test/java/com/anwar/mofakira/NativeWritingClassifierTest.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyRuntime.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingToolCatalog.kt"),
  read("prosody/native-editor-bridge.html"),
  read("prosody/native-editor-bridge.js"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts"),
  read(".github/workflows/build-anwar-android.yml"),
  read("docs/ANDROID-NATIVE-EDITOR-PARITY-MAP.md")
]);

// One native full-page editor; no Compose form, no in-app PWA home and no
// separate prosody activity reachable from the writing flow.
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
assert.match(activity, /NativeEditorGlyphView/);
assert.match(activity, /PathParser\.createPathFromPathData/);
assert.doesNotMatch(activity, /NativeWritingScreen|OutlinedTextField|androidx\.compose/);
assert.doesNotMatch(activity, /LegacyWebActivity|NativeProsodyClockActivity::class\.java|onOpenProsodyClock/);
assert.match(activity, /learnButton = learn/);
assert.match(activity, /setOnClickListener \{ analyzeText\(\) \}/);
assert.match(activity, /private var analysisPinned = false/);
assert.match(activity, /if \(analysisPinned\) \{/,
  "the Learn Prosody button toggles an already displayed result off on the second tap");
assert.match(activity, /analysisPinned = true/,
  "analysis remains pinned after the asynchronous result returns");
assert.doesNotMatch(activity, /if \(!context\.canAnalyzeProsody && ::analysisPanel\.isInitialized\)/,
  "editing or classifier refreshes must not dismiss a pinned analysis");
assert.doesNotMatch(activity, /إخفاء نتيجة الفحص/,
  "the Learn Prosody button is the single explicit dismissal control");

assert.match(activity, /analysisPanel = LinearLayout/);
assert.match(activity, /renderAnalysisResult/);
assert.match(activity, /showWorkTypeMenu/);
assert.match(activity, /NativeWritingClassifier\.resolve/);
assert.match(activity, /private fun showToolCenter/);
assert.match(activity, /iconButton\("clipboard", "فتح مركز أدوات أنوار"/);
assert.match(activity, /NativeWritingToolCatalog\.tools/);
assert.match(activity, /runNativeTool\(tool\)/);
assert.match(activity, /private fun processNativeText/);
assert.ok(activity.includes('"""(?:https?://|www\\.)[^\\s<>()]+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}"""'),
  "link extraction uses single regex escapes inside Kotlin raw strings");
assert.ok(activity.includes('"""^\\s*(-?\\d+(?:\\.\\d+)?)\\s*(km|m|cm|mm|kg|g|c|f)\\s*$"""'),
  "unit conversion uses working whitespace and number patterns inside Kotlin raw strings");
assert.match(activity, /private fun replaceToolSelection/);
assert.match(activity, /private fun captureFormats/);
assert.match(activity, /private fun restoreFormats/);
assert.match(activity, /ForegroundColorSpan/);
assert.match(activity, /BackgroundColorSpan/);
assert.match(activity, /StrikethroughSpan/);
assert.match(activity, /SuperscriptSpan/);
assert.match(activity, /SubscriptSpan/);
assert.match(activity, /RelativeSizeSpan/);
assert.match(activity, /showSpanColorPicker/);
assert.match(activity, /"relative-size"/);
assert.doesNotMatch(activity, /analyzeButton|startActivity\(Intent\(this, NativeProsodyClockActivity/);

// Context detection is local and conservative; prose/ideas/lists do not run
// prosody while a manually selected poem can include one hemistich.
assert.match(classifier, /NativeWritingKind\.POEM/);
assert.match(classifier, /NativeWritingKind\.PROSE/);
assert.match(classifier, /NativeWritingKind\.LIST/);
assert.match(classifier, /NativeWritingKind\.IDEA/);
assert.match(classifier, /canAnalyzeProsody/);
assert.match(classifierTests, /proseIsNotSentToProsodyAutomatically/);
assert.match(classifierTests, /aSingleUnmarkedLineNeedsExplicitPoemSelection/);
assert.match(classifierTests, /explicitTextAndIdeaTypesOverridePoemLookingContent/);

// Encrypted draft stores work type, format spans and page settings and verifies
// the exact content after authenticated read-back.
assert.match(store, /native-writing-draft-v1/);
assert.match(store, /AnwarEncryptedStore\.read\(context, NAMESPACE\)/);
assert.match(store, /AnwarEncryptedStore\.write\(context, NAMESPACE, encoded\)/);
assert.match(store, /val verified = load\(context\)/);
assert.match(store, /MAX_TEXT_CHARS = 50_000/);
for (const field of ["formats", "fontSizeSp", "fontFamily", "paperStyle", "workType"]) {
  assert.ok(store.includes('"'+field+'"'), "missing encrypted editor field: " + field);
}
assert.match(store, /validateFormats/);
assert.match(store, /MAX_FORMAT_SPANS = 5_000/);
assert.match(store, /"foreground", "background", "relative-size"/);
assert.match(store, /\.put\("value"/);
assert.match(store, /value\?\.matches/);

// Canonical prosody engine runs only in a restricted, invisible local bridge.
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
assert.doesNotMatch(bridge, /fetch\s*\(/);

// The web editor catalog is fully represented in Android by native models and
// vector paths. UI commands route into Android Views, not the web shell.
assert.equal((catalog.match(/NativeWritingTool\("/g) || []).length, 78);
assert.equal((catalog.match(/NativeWritingToolCategory\("/g) || []).length, 12);
assert.equal((catalog.match(/ to listOf\(/g) || []).length, 50);
assert.match(catalog, /"calendar-check" to listOf/);
assert.match(catalog, /"audio" to listOf/);
assert.match(activity, /PathParser\.createPathFromPathData/);
assert.match(activity, /private fun showToolCenter/);
assert.match(activity, /private fun runNativeCustomTool/);
assert.match(activity, /private fun showNativeTextTool/);

// Old full PWA/LegacyWebActivity route is removed. The protected local archive
// remains reachable so existing private works are not discarded.
assert.match(home, /onOpenNativeWriting/);
assert.doesNotMatch(home, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.match(home, /HomeServiceItem\("ساعة العقارب العروضية"\)/);
assert.match(home, /onOpenProsodyClock\(\)/);
assert.doesNotMatch(main, /LegacyWebActivity|onOpenFullExperience/);
assert.match(main, /onOpenProsodyClock = \{ open\(NativeProsodyClockActivity::class\.java\) \}/);
assert.match(main, /NativeHomeScreen/);
assert.match(main, /onOpenNativeWriting = \{ open\(NativeWritingActivity::class\.java\) \}/);
assert.ok(manifest.includes('android:name=".NativeWritingActivity"'));
assert.ok(manifest.includes('android:name=".NativeNotebookActivity"'));
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));

assert.match(gradle, /scripts\/build-cloudflare-pages\.sh/);
assert.match(gradle, /syncAnwarWebAssets/);
assert.match(workflow, /test-native-writing-editor\.mjs/);
assert.match(workflow, /Validate native writing editor, encrypted draft and shared prosody engine/);
assert.ok(parity.includes("78 أداة"));
assert.ok(parity.includes("12 تصنيفات"));
assert.ok(parity.includes("50 رسماً متجهياً"));

console.log("PASS: native full-page editor, in-page poem-only prosody, encrypted work type, native 78-tool catalogue and 50 vector icons are wired.");
