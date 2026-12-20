import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  activity, classifier, classifierTests, runtime, store, catalog,
  bridge, home, main, manifest, gradle, workflow, parity, encryptedStore,
  libraryStore, innerSession, innerGate, appGate
] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingClassifier.kt"),
  read("android/app/src/test/java/com/anwar/mofakira/NativeWritingClassifierTest.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyRuntime.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingToolCatalog.kt"),
  read("prosody/native-editor-bridge.js"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts"),
  read(".github/workflows/build-anwar-android.yml"),
  read("docs/ANDROID-NATIVE-EDITOR-PARITY-MAP.md"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingLibraryStore.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt")
]);
const authWritingStore = await read("android/app/src/main/java/com/anwar/mofakira/NativeWritingEncryptedStore.kt");
const privateVault = await read("android/app/src/main/java/com/anwar/mofakira/NativePrivateVaultActivity.kt");

// One native full-page editor; the prosody clock is reached from its compact
// three-dot toolbar control rather than duplicated in the home menu.
assert.match(activity, /class NativeWritingActivity : ComponentActivity\(\), NativeInnerLockHost/);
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
assert.match(activity, /textDirection = View\.TEXT_DIRECTION_RTL/);
assert.match(activity, /gravity = Gravity\.TOP or Gravity\.START/);
assert.match(activity, /textAlignment = View\.TEXT_ALIGNMENT_VIEW_START/);
assert.match(activity, /"justifyRight" -> applyParagraphAlignment\(Layout\.Alignment\.ALIGN_NORMAL\)/);
assert.match(activity, /"justifyLeft" -> applyParagraphAlignment\(Layout\.Alignment\.ALIGN_OPPOSITE\)/);
assert.match(activity, /TableLayout\(this\)/);
assert.match(activity, /gravity = Gravity\.CENTER_VERTICAL or Gravity\.START/);
assert.match(activity, /val tablesHtml = writingTables\.joinToString/);
assert.match(activity, /TableRow\(this\)/);
assert.match(activity, /writingTables\.addAll\(draft\.tables\)/);
assert.match(activity, /selectedWorkType, tables/);
assert.match(activity, /dockGlyphButton\("table", "إدراج جدول حقيقي"/);
assert.match(activity, /dockGlyphButton\("file", "تصدير العمل إلى AnouarX"/);
assert.match(activity, /private fun updateSelectedTable/);
assert.match(activity, /حدد إحدى خلايا الجدول أولاً/);
assert.match(activity, /rows = table\.rows \+ 1/);
assert.match(activity, /columns = table\.columns \+ 1/);
assert.match(activity, /writingTables\.removeAt\(tableIndex\)/);
assert.match(activity, /if \(hasFocus\) selectedTableId = table\.id/);
assert.doesNotMatch(activity, /saveButton|حفظ العمل الآن|حفظ الآن/);
assert.match(activity, /text = "حلل قصيدتك"/, "the top toolbar identifies the prosody action without repeating the memo brand");
assert.match(activity, /إخفاء التحليل/, "the result panel exposes a dedicated user-controlled dismiss action");
assert.match(activity, /private fun hideAnalysisResult/);
assert.match(activity, /private fun hasPersistableContent/);
assert.match(activity, /if \(!hasPersistableContent\(\)\)/, "empty writing sessions are not saved as empty records");
assert.match(activity, /private fun confirmDiscardAndExit/);
assert.match(activity, /NativeWritingLibraryStore\.restoreWork\(this, workId, snapshot\)/, "explicit discard restores only the selected work without touching other cards");
assert.match(activity, /NativeWritingLibraryStore\.loadWork\(this, workId\)/, "each writer session loads the selected independent work");
assert.match(activity, /NativeWritingLibraryStore\.saveWork\(this, workId/ , "autosave updates only the selected independent work");
assert.match(activity, /items\.chunked\(3\)/, "tool tiles render as real three-column grids");
assert.match(activity, /شبكات أدوات أنوار/);
assert.doesNotMatch(activity, /Spinner\(this\)|ArrayAdapter\(/);
for (const tool of ["poem-number-lines", "poem-rhyme-ends", "poem-stanzas", "duplicate-lines-report", "word-frequency", "poem-structure-report"]) {
  assert.ok(catalog.includes('NativeWritingTool("' + tool + '"'), "missing focused Arabic writing tool: " + tool);
  assert.ok(activity.includes('"' + tool + '"'), "missing implementation for Arabic writing tool: " + tool);
}
for (const kind of ["alignment", "bullet", "indent", "quote"]) {
  assert.ok(activity.includes('"' + kind + '"'));
  assert.ok(store.includes('"' + kind + '"'), "paragraph span must persist in encrypted draft: " + kind);
}
assert.match(activity, /private fun applyParagraphAlignment/);
assert.match(activity, /private fun applyParagraphSpan/);
assert.match(activity, /private fun restoreOriginalDraftAndExit/);
assert.match(activity, /تصدير العمل إلى AnouarX/);
assert.match(activity, /NativeEditorGlyphView/);
assert.match(activity, /PathParser\.createPathFromPathData/);
assert.doesNotMatch(activity, /NativeWritingScreen|OutlinedTextField|androidx\.compose/);
assert.doesNotMatch(activity, /LegacyWebActivity|onOpenProsodyClock/);
assert.match(activity, /iconButton\("more", "فتح ساعة العقارب العروضية", 38\)/);
assert.match(activity, /startActivity\(Intent\(this, NativeProsodyClockActivity::class\.java\)\)/,
  "the three-dot editor action opens the native prosody clock directly");
assert.match(activity, /learnButton = meter/);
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
assert.match(activity, /dockGlyphButton\("clipboard", "فتح مركز أدوات أنوار"/);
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
assert.doesNotMatch(activity, /analyzeButton/);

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
assert.match(store, /NativeWritingEncryptedStore\.read\(context, NAMESPACE\)/);
assert.match(store, /NativeWritingEncryptedStore\.write\(context, NAMESPACE, snapshot\)/);
assert.match(store, /parseSnapshot\(snapshot\)/);
assert.match(store, /val verified = load\(context\)/);
assert.match(store, /MAX_TEXT_CHARS = 50_000/);
assert.match(store, /data class NativeWritingTable/);
assert.match(store, /readTables\(document\.optJSONArray\("tables"\)\)/);
assert.match(store, /verified\.tables == draft\.tables/);
assert.match(store, /NativeWritingStore\.restore\(context, draft\)|fun restore\(context: Context, draft: NativeWritingDraft\)/);
assert.match(store, /updatedAtOverride: Long\? = null/);
assert.match(encryptedStore, /fun remove\(context: Context, namespace: String\)/);
assert.match(encryptedStore, /prefs\.edit\(\)\.remove\(namespace\)\.commit\(\)/);
assert.match(activity, /private var originalSessionDraft = NativeWritingDraft/);
assert.doesNotMatch(activity, /openLegacyArchive|الأعمال السابقة/,
  "the new writing screen does not expose a second notebook");
assert.match(main, /openPrimaryWriting\(openTools = true\)/);
assert.match(store, /MAX_TABLE_CELLS/);
for (const field of ["formats", "fontSizeSp", "fontFamily", "paperStyle", "workType"]) {
  assert.ok(store.includes('"'+field+'"'), "missing encrypted editor field: " + field);
}
assert.match(store, /validateFormats/);
assert.match(store, /MAX_FORMAT_SPANS = 5_000/);
assert.match(store, /"foreground", "background", "relative-size"/);
assert.match(store, /\.put\("value"/);
assert.match(store, /value\?\.matches/);
assert.match(store, /fun encodeDraftSnapshot\(/);
assert.match(store, /NativeWritingLibraryStore\.latestDraftFromSnapshot/);

assert.match(libraryStore, /anwar-native-writing-library/);
assert.match(libraryStore, /NativeWritingEncryptedStore\.read\(/);
assert.match(libraryStore, /NativeWritingEncryptedStore\.write\(/);
assert.match(authWritingStore, /\.setUserAuthenticationRequired\(true\)/);
assert.match(authWritingStore, /AUTH_DEVICE_CREDENTIAL/);
assert.match(authWritingStore, /AUTH_VALIDITY_SECONDS = 300/);
assert.match(authWritingStore, /AnwarEncryptedStore\.read\(context, namespace\)/);
assert.match(authWritingStore, /AnwarEncryptedStore\.remove\(context, namespace\)/);
assert.match(authWritingStore, /check\(verified == legacy\)/);
assert.match(authWritingStore, /isAuthenticationExpired/);
assert.match(activity, /retrySaveAfterStorageAuthentication/);
assert.match(activity, /requestStorageKeyAuthentication\(\)/);
assert.match(main, /NativeWritingEncryptedStore\.isAuthenticationExpired\(error\)/);
assert.match(main, /NativeInnerLockSession\.openGate\(/);
assert.match(privateVault, /class NativePrivateVaultActivity : Activity\(\), NativeInnerLockHost/);
assert.match(privateVault, /requestDeviceAuthentication\(/);
assert.match(privateVault, /NativeInnerLockSession\.openGate\(/);
assert.match(privateVault, /override fun onInnerLockAuthenticated\(\)/);
assert.match(libraryStore, /fun listWorks\(/);
assert.match(libraryStore, /fun loadWork\(/);
assert.match(libraryStore, /fun saveWork\(/);
assert.match(libraryStore, /private fun readEntries\(/);
assert.match(libraryStore, /NativeWritingStore\.parseSnapshot\(stored\)/, "the previous singleton draft is validated before migration");
assert.match(libraryStore, /persistEntries\(context, migrated\)/, "the legacy draft is moved into the encrypted card collection");
assert.match(libraryStore, /MAX_WORKS = 160/);
assert.match(libraryStore, /MAX_LIBRARY_BYTES = 2 \* 1024 \* 1024/);

// The canonical prosody engine runs in AndroidX's isolated JavaScript engine.
// The UI and document contain no browser view, page, WebView client or DOM.
assert.match(runtime, /Build\.VERSION\.SDK_INT < Build\.VERSION_CODES\.O/);
assert.match(runtime, /Class\.forName\(SANDBOX_CLASS\)/);
assert.match(runtime, /createConnectedInstanceAsync/);
assert.match(runtime, /"createIsolate"/);
assert.match(runtime, /JS_FEATURE_PROMISE_RETURN/);
assert.match(runtime, /JS_FEATURE_EVALUATE_FROM_FD/);
assert.match(runtime, /native-prosody-engine\.js/);
assert.match(runtime, /evaluateJavaScriptAsync/);
assert.match(runtime, /getMethod\("close"\)/);
assert.match(runtime, /sandbox\?\.javaClass\?\.getMethod\("close"\)/);
assert.doesNotMatch(runtime, /WebView|WebKit|android\.webkit|WebViewAssetLoader|window\.analyzeNativePoem/);
assert.doesNotMatch(activity, /WebView|android\.webkit|prosodyWebView|AnouarXReaderActivity/);

for (const sharedModule of [
  "analyzeHemistichWithLearning",
  "analyzePoemWithLearning",
  "analyzePoemQafiya"
]) {
  assert.ok(bridge.includes(sharedModule), "native engine must call canonical module: " + sharedModule);
}
assert.match(bridge, /parsePoemText/);
assert.match(bridge, /MAX_VERSES/);
assert.match(bridge, /globalThis\.analyzeNativePoem/);
assert.match(bridge, /globalThis\.AnwarProsodyNativeBridge/);
assert.match(bridge, /__ANWAR_NATIVE_RESPONSE/);
assert.match(bridge, /شطر مفرد/);
assert.match(bridge, /لا يُحكم على القافية من شطر مفرد/);
assert.doesNotMatch(bridge, /window\.|document\.|fetch\s*\(/);

assert.match(gradle, /syncNativeProsodySources/);
assert.match(gradle, /bundleNativeProsodyEngine/);
assert.match(gradle, /build-native-prosody-bundle\.mjs/);
assert.match(gradle, /androidx\.javascriptengine:javascriptengine:1\.1\.1/);
assert.doesNotMatch(gradle, /androidx\.webkit|syncAnwarWebAssets|build-cloudflare-pages\.sh/);
assert.doesNotMatch(gradle, /src\/main\/assets\/prosody/);

// The web editor catalog is fully represented in Android by native models and
// vector paths. UI commands route into Android Views, not the web shell.
assert.equal((catalog.match(/NativeWritingTool\("/g) || []).length, 80);
assert.equal((catalog.match(/NativeWritingToolCategory\("/g) || []).length, 12);
assert.equal((catalog.match(/ to listOf\(/g) || []).length, 50);
assert.match(catalog, /"calendar-check" to listOf/);
assert.match(catalog, /"audio" to listOf/);
assert.match(activity, /PathParser\.createPathFromPathData/);
assert.match(activity, /private fun showToolCenter/);
assert.match(activity, /private fun runNativeCustomTool/);
assert.match(activity, /private fun showNativeTextTool/);

// One secure launcher gate opens one restored home and one native writer.
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.match(home, /HomeHeaderAction/);
assert.ok(!home.includes('HomeServiceItem("ساعة العقارب العروضية")'));
assert.ok(home.includes('HomeServiceItem("مكتبة أنوار الأصلية")'));
assert.ok(home.includes('label = "جدار السبحة والخدمات الدينية"'));
assert.ok(home.includes('HomeGlyph.TASBIH'));
assert.ok(home.includes('label = "القرآن الكريم والإذاعات"'));
assert.ok(home.includes("onClick = onOpenAudio"));
assert.doesNotMatch(home, /HomeServiceItem\("مركز أدوات أنوار"|HomeServiceItem\("الخزنة الخاصة"|HomeServiceItem\("الدروس والمحاضرات"|HomeServiceItem\("مواقيت الصلاة والأذان"|HomeServiceItem\("السبحة"|HomeServiceItem\("أذكار التحصين"/);
assert.match(home, /onOpenArchive = onOpenAnouarX/);
assert.doesNotMatch(home, /HomeLandingAction|HomeServicesLauncher|onOpenNotebook|الأعمال السابقة/);
assert.doesNotMatch(main, /LegacyWebActivity|onOpenFullExperience|openSavedWorks|onOpenNotebook|EXTRA_OPEN_WRITING_AFTER_AUTH/);
assert.match(main, /onLockApp = \{ lockApp\(\) \}/);
assert.match(main, /private fun lockApp\(\)/);
assert.match(main, /NativeInnerLockSession\.lockWritingSpace/);
assert.match(main, /NativeInnerLockSession\.openGate/);
assert.match(main, /NativeInnerLockSession\.recordUserActivity\(this\)/);
const homeLock = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace"));
assert.match(homeLock, /NativeInnerLockSession\.lockWritingSpace/);
assert.doesNotMatch(homeLock, /NativeNotebookActivity|EXTRA_UNLOCK_TO_HOME|finish\(\)/);
assert.match(main, /nextWorkId = id/);
assert.match(activity, /override fun onInnerLockTimeout\(\)/);
assert.match(activity, /override fun onInnerLockBackground\(\)/);
assert.match(activity, /completeForegroundInnerLock\(\)/);
assert.match(activity, /scrubEditorForInnerLock\(\)/);
assert.match(activity, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.match(activity, /privacyCurtain\.visibility = View\.VISIBLE/);
assert.match(activity, /iconButton\("shield", "قفل الكتابة"/);
assert.match(innerSession, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/);
assert.match(innerSession, /previousHost\?\.onInnerLockBackground\(\)/);
assert.match(innerGate, /BiometricPrompt/);
assert.match(innerGate, /Authenticators\.DEVICE_CREDENTIAL/);
assert.match(innerGate, /createConfirmDeviceCredentialIntent/);
assert.doesNotMatch(innerGate, /NativeInnerLockStore|NativePatternLockView|EditText/);
assert.match(appGate, /NativeInnerLockSession\.lockForAppBackground\(\)/);
assert.ok(home.includes('label = "قفل الكتابة"'));
assert.ok(home.includes("HomeGlyph.SHIELD"));
assert.ok(home.includes("writingSpaceLocked"));
assert.ok(!home.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(home, /🔒|🔐|🔓/);
assert.ok(main.includes("onOpenReligiousGate = { open(ReligiousGateActivity::class.java) }"));
assert.match(main, /NativeHomeScreen/);
assert.match(main, /NativeWritingLibraryStore\.listWorks\(applicationContext\)/);
assert.match(main, /NativeWritingActivity\.EXTRA_WORK_ID, id/);
assert.match(home, /visibleWritingCards/);
assert.match(home, /onOpenWritingWork\(card\.id\)/);
assert.match(home, /writingCardsLoading/);
assert.match(home, /writingStorageError/);
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false) }"));
assert.ok(main.includes("onOpenAnouarX = { openAnouarX() }"));
const anouarXEntry = main.slice(
  main.indexOf("private fun openAnouarX()"),
  main.indexOf("private fun open(")
);
assert.match(anouarXEntry, /open\(NativeAnouarXActivity::class\.java\)/);
assert.doesNotMatch(anouarXEntry, /getLaunchIntentForPackage|SIGNATURE_MATCH|com\.anwar\.anouarx/);
assert.ok(main.includes("private fun openPrimaryWriting(openTools: Boolean)"));
assert.match(main, /private fun openWritingTools\(\)[\s\S]*?writingCards\.firstOrNull\(\)\?\.id/,
  "the tools shortcut reopens the latest saved work rather than creating a blank duplicate");
assert.ok(main.includes("Intent(this, NativeWritingActivity::class.java)"));
assert.ok(main.includes("NativeWritingActivity.EXTRA_OPEN_TOOL_CENTER, openTools"));
assert.doesNotMatch(activity, /openLegacyArchive|الأعمال السابقة/);
assert.ok(manifest.includes('android:name=".NativeAppGateActivity"'));
assert.ok(manifest.includes('android:name=".NativeInnerLockActivity"'));
assert.ok(manifest.includes('android:name=".AnwarMofakiraApplication"'));
assert.ok(manifest.includes('android:name=".NativeWritingActivity"'));
assert.ok(manifest.includes('android:name=".NativeNotebookActivity"'));
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.ok(manifest.includes('android:name=".NativeLessonsQuickLaunchActivity"'));

assert.match(workflow, /test-native-writing-editor\.mjs/);
assert.match(workflow, /Validate native writing editor, encrypted draft and shared prosody engine/);
assert.ok(parity.includes("80 أداة"));
assert.ok(parity.includes("12 شبكة تصنيفية"));
assert.ok(parity.includes("50 رسماً متجهياً"));

console.log("PASS: primary native writing, independent encrypted work cards, verified legacy migration, autosave isolation, pinned prosody, paragraph spans and 80 functional tools are wired.");
