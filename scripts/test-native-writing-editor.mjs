import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  activity, classifier, classifierTests, runtime, store, catalog,
  bridge, home, main, manifest, gradle, workflow, parity, encryptedStore, fileStore, notebookRepository, notebook,
  radioLaunch, baqaraFetch, releaseWorkflow, recoveryStore, recoveryTest, writingDraftRepository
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
  read("android/app/src/main/java/com/anwar/mofakira/NativeEncryptedFileStore.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AndroidNativeNotebookRepository.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt"),
  read("scripts/fetch-native-baqara-audio.sh"),
  read(".github/workflows/android-release.yml"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingRecoveryStore.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativeWritingRecoveryStoreInstrumentedTest.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingRepository.kt")
]);

const pieceTable = await read("android/app/src/main/java/com/anwar/mofakira/NativePieceTable.kt");
const poetryInsertion = await read("android/app/src/main/java/com/anwar/mofakira/NativePoetryInsertion.kt");
const systemEditText = await read("android/app/src/main/java/com/anwar/mofakira/AnwarLockedEditText.kt");

// One native full-page editor; no Compose form, no in-app PWA home and no
// separate prosody activity reachable from the writing flow.
assert.match(activity, /class NativeWritingActivity : ComponentActivity\(\)/);
assert.match(activity, /ScrollView\(this\)/);
assert.match(activity, /titleInput = AnwarSystemEditText\(this\)/);
assert.match(activity, /hint = "عنوان اختياري"/);
assert.match(activity, /setTextSize\(TypedValue\.COMPLEX_UNIT_SP, 14f\)/);
assert.match(activity, /maxLines = 1/);
assert.match(activity, /bodyInput = AnwarSystemEditText\(this\)/);
assert.doesNotMatch(activity, /dockGlyphButton\("keyboard"/,
  "the advanced editor does not reserve toolbar space for a redundant keyboard icon");
assert.match(activity, /hint = "ابدأ الكتابة هنا/);
assert.match(activity, /buildBottomDock\(\)/);
assert.match(activity, /buildCompactBottomDock\(\)/);
assert.match(activity, /WindowInsetsCompat\.Type\.ime\(\)/);
assert.match(activity, /bottomDock\.visibility = if \(imeVisible\) View\.GONE else View\.VISIBLE/);
assert.match(activity, /compactBottomDock\.visibility = if \(imeVisible\) View\.VISIBLE else View\.GONE/);
assert.match(activity, /HorizontalScrollView\(this\)/);
assert.doesNotMatch(activity, /minimumHeight = \(resources\.displayMetrics\.heightPixels/);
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
assert.match(activity, /workType = selectedWorkType,[\s\S]*?tables = tables/);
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
assert.match(activity, /writingViewModel\.restoreDraft\(snapshot\)/, "explicit discard restores the encrypted session-start draft through the lifecycle-aware ViewModel");
const writingRepository = await read("android/app/src/main/java/com/anwar/mofakira/NativeWritingRepository.kt");
assert.match(writingRepository, /withContext\(ioDispatcher\)/, "writing persistence runs on an injected background dispatcher");
assert.match(writingRepository, /Dispatchers\.IO/, "the Android repository defaults disk and crypto work to IO");
assert.match(writingRepository, /MutableStateFlow<NativeWritingUiState>/, "persistent screen state is exposed as StateFlow");
assert.match(writingRepository, /Channel<NativeWritingEffect>/, "one-time results use a buffered lifecycle-safe channel");
assert.match(writingRepository, /NativeWritingStore\.restore\(appContext, draft\)/, "the repository delegates restoration to the verified encrypted store");
assert.match(writingRepository, /operationMutex\.withLock/, "draft reads, writes and restores are serialized");
assert.match(activity, /repeatOnLifecycle\(Lifecycle\.State\.STARTED\)/, "the editor collects state only while its Activity is started");
assert.match(activity, /writingViewModel\.nextRevision\(\)/, "editor revisions come from the lifecycle-retained ViewModel");
assert.match(activity, /writingViewModel\.hasUnsavedChangesSince\(savedRevision\)/, "save acknowledgements compare against the ViewModel monotonic revision");
assert.match(writingRepository, /private var revisionCounter = 0L/, "the revision counter survives Activity recreation within the ViewModel");
assert.match(writingRepository, /fun hasUnsavedChangesSince\(savedRevision: Long\)/, "revision order is checked centrally, not against an Activity-local counter");
assert.match(activity, /items\.chunked\(3\)/, "tool tiles render as real three-column grids");
assert.match(activity, /شبكات أدوات أنوار/);
assert.doesNotMatch(activity, /Spinner\(this\)|ArrayAdapter\(/);
for (const tool of ["poem-number-lines", "poem-rhyme-ends", "poem-stanzas", "duplicate-lines-report", "word-frequency", "poem-structure-report"]) {
  assert.ok(catalog.includes('NativeWritingTool("' + tool + '"'), "missing focused Arabic writing tool: " + tool);
  assert.ok(activity.includes('"' + tool + '"'), "missing implementation for Arabic writing tool: " + tool);
}
for (const kind of ["alignment", "bullet", "indent", "quote", "divider"]) {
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
assert.doesNotMatch(activity, /LegacyWebActivity|NativeProsodyClockActivity::class\.java|onOpenProsodyClock/);
assert.match(activity, /learnButton = meter/);
assert.match(activity, /setOnClickListener \{ analyzeText\(\) \}/);
assert.match(activity, /private var analysisPinned = false/);
assert.match(activity, /setOnClickListener \{ hideAnalysisResult\(\) \}/,
  "only the dedicated dismiss control hides the pinned analysis");
assert.doesNotMatch(activity, /if \(analysisPinned\) \{\s*hideAnalysisResult\(\)/,
  "tapping the analysis action must never dismiss the displayed result");

assert.match(activity, /analysisPanel\.top - dp\(8\)/,
  "the result scrolls to its heading so the first analysis line remains visible");
assert.match(activity, /NativeEditorGlyphView\(this, "balance", AnwarAndroidPalette\.PrimaryDark\)/,
  "the analysis action uses the native balance glyph rather than a web-search magnifier");
assert.match(activity, /background = ripple\(AnwarAndroidPalette\.PrimaryContainer, 13\)/,
  "the analysis action uses a filled Android tonal control with native ripple");
assert.match(activity, /يجري تحليل القصيدة؛ ستبقى النتيجة ظاهرة حتى تختار إخفاء التحليل/,
  "the analysis action does not imply that tapping it dismisses the pinned result");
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
assert.ok(
  activity.includes("SOFT_INPUT_STATE_ALWAYS_VISIBLE") &&
    activity.includes("SOFT_INPUT_ADJUST_RESIZE"),
  "the tool-center dialog resizes for the system IME and requests visible keyboard state"
);
assert.ok(
  activity.includes("search.requestFocus()") &&
    activity.includes("inAppKeyboard.showFor(search)"),
  "opening the tool center explicitly focuses its search field and shows Android's keyboard"
);
assert.ok(
  activity.includes('contentDescription = "إغلاق مركز الأدوات والعودة إلى صفحة الكتابة"'),
  "the tool center exposes a persistent, explicit exit action"
);
assert.ok(
  activity.includes("closeCenter.setOnClickListener { dialog?.dismiss() }"),
  "the explicit exit action dismisses the tool center"
);
assert.ok(
  activity.includes("dialog?.setOnDismissListener { inAppKeyboard.dismiss() }"),
  "closing the tool center releases its IME focus cleanly"
);
assert.match(activity, /EXTRA_NOTEBOOK_HANDOFF/);
assert.match(activity, /EXTRA_NOTEBOOK_RESULT_HTML/);
assert.match(activity, /private fun finishNotebookHandoff\(requireDeviceReauth: Boolean = false\)/);
assert.match(activity, /finishNotebookHandoff\(requireDeviceReauth = true\)/);
assert.match(activity, /EXTRA_NOTEBOOK_REQUIRE_REAUTH/);
assert.match(activity, /if \(isNotebookHandoff\(\)\)/);
assert.match(activity, /if \(!isNotebookHandoff\(\)\) scheduleAutoSave\(\)/);
assert.doesNotMatch(activity, /dockGlyphButton\("clipboard", "فتح مركز أدوات أنوار"/,
  "the editor must not duplicate the tools entry already available from the home menus");
assert.doesNotMatch(activity, /showNativeArabicKeyboard|custom-keyboard/,
  "the native editor no longer exposes a separate in-app keyboard");
assert.doesNotMatch(catalog, /NativeWritingTool\("custom-keyboard"/,
  "the writing tools catalog does not duplicate Android's system keyboard");
assert.match(activity, /inAppKeyboard\.attachCompact\(search\)/,
  "the tools search field remains connected to Android's system keyboard");
assert.match(activity, /NativeWritingToolCatalog\.tools/);
assert.match(activity, /runNativeTool\(tool\)/);
assert.match(radioLaunch, /onIsPlayingChanged\(isPlaying: Boolean\)/,
  "radio success is reported only after Media3 actually begins playback");
assert.match(radioLaunch, /onPlayerError\(error: PlaybackException\)/,
  "offline Quran playback failures are surfaced clearly");
assert.match(radioLaunch, /PLAYBACK_START_TIMEOUT_MS/);
assert.match(radioLaunch, /playbackHandler\.removeCallbacks\(playbackStartTimeout\)/);
assert.match(baqaraFetch, /quran-library\/audio\/abdelrahman-benmoussa\/002\.mp3/);
assert.match(releaseWorkflow, /Prepare the offline Baqarah recording for the signed Android APK/);
assert.match(baqaraFetch, /SOURCE_DURATION[\s\S]*?duration >= 8200 && duration <= 8210/);
assert.match(baqaraFetch, /OUTPUT_CODEC/);
assert.match(baqaraFetch, /ffmpeg -hide_banner -loglevel error -i \"\$TEMP_OUTPUT\" -f null -/);
assert.match(workflow, /Verify offline Baqarah is bundled in the debug APK[\s\S]*?ASSET_PATH=\"assets\/quran-library\/audio\/abdelrahman-benmoussa\/002\.mp3\"[\s\S]*?70000000/,
  "the debug APK is inspected for the complete local Quran asset");
assert.match(releaseWorkflow, /Verify offline Baqarah is bundled in the production APK[\s\S]*?ASSET_PATH=\"assets\/quran-library\/audio\/abdelrahman-benmoussa\/002\.mp3\"[\s\S]*?70000000/,
  "the signed production APK is inspected for the complete local Quran asset");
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
assert.match(store, /AnwarEncryptedStore\.read\(context, NAMESPACE\)/,
  "legacy drafts are read for one-time verified migration");
assert.match(store, /saveChunkedDraft\(context, draft, chunkFaultInjector\)/,
  "normal writing drafts commit through the authenticated chunked storage path");
assert.match(activity, /bodyPieceTable\.onTextChanged\(text, start, before, count\)/,
  "the advanced editor tracks actual UTF-16 text edits incrementally");
assert.match(notebook, /val bodyPieceTable = NativeEditableTextIndex\(bodyInput\.text/,
  "the primary encrypted notebook-card editor shares the piece-table edit path");
assert.match(notebook, /bodyPieceTable\.onTextChanged\(s, start, before, count\)/);
assert.match(notebook, /val body = materializeBodyText\(\)/,
  "primary notebook saves materialize the indexed live text");
assert.match(pieceTable, /internal class NativeEditableTextIndex/);
assert.match(pieceTable, /if \(table\.shouldCompact\) table = table\.compact\(\)/);
assert.match(pieceTable, /value\.contentEquals\(liveText\)/,
  "the shared adapter verifies its indexed text against the live Editable before saving");
assert.match(pieceTable, /var fallbackCount: Int = 0/);
assert.match(pieceTable, /internal fun matches\(liveText: CharSequence\?\): Boolean/);


assert.match(store, /NativeEncryptedChunkStore\.save\(/,
  "the editor persists the body as independently authenticated encrypted chunks");
assert.match(store, /CHUNKED_FORMAT/);
assert.match(store, /encodeChunkPointer/);
assert.match(store, /NativeEncryptedChunkStore\.readAll/);
assert.match(store, /NativeEncryptedFileStore\.readBackupText/,
  "the metadata rollback pointer retains the immediately previous chunk set");
assert.match(store, /fun exportSnapshot\(context: Context\): String\?/);
assert.match(store, /return encodeSnapshot\(draft\)/,
  "AnouarX export remains a complete portable v1 document");
assert.match(store, /parseStoredDraftWithRecovery\(context, state\)/,
  "a damaged active chunk pointer may recover only from its authenticated previous pointer");
assert.match(store, /recoveredFromBackup: Boolean = false/);
assert.match(store, /private fun readStoredSnapshotState\(context: Context\)/);
assert.match(store, /NativeEncryptedFileStore\.readBackupText\(context, NAMESPACE\)/);
assert.match(fileStore, /fun read\(context: Context, name: String\): ReadResult\?/,
  "the writing repository observes whether the encrypted envelope itself needed backup fallback");

assert.match(store, /check\(!previousDraft\.recoveredFromBackup\)/,
  "a recovered prior draft is never silently promoted by a normal save");
assert.match(activity, /storageAvailable = !draft\.recoveredFromBackup/);
assert.match(activity, /النسخة المشفّرة السابقة للقراءة فقط/);
assert.match(store, /if \(usesRecoveryStore\(context\)\)[\s\S]*?writeStoredSnapshot\(context, encodeSnapshot\(draft\)\)/,
  "the isolated safe-recovery store retains its separate encrypted snapshot format");
assert.match(store, /private fun readStoredSnapshot\(context: Context\)/);
assert.match(store, /fun beginSafeRecovery\(context: Context\)/,
  "load failure must expose an explicit, user-approved isolated recovery action");
assert.match(store, /NativeWritingRecoveryStore\.readSnapshot/);
assert.match(store, /NativeWritingRecoveryStore\.writeSnapshot/);
assert.match(store, /if \(usesRecoveryStore\(context\)\)/,
  "recovery mode must route reads and writes away from the inaccessible original key");
assert.match(store, /legacySnapshotWasPresent/);
assert.match(activity, /setPositiveButton\("فتح مساحة مستقلة"\)/,
  "the user must explicitly choose to start the separate recovery workspace");
assert.match(activity, /startSafeWritingRecovery\(\)/);
assert.match(activity, /withContext\(Dispatchers\.IO\)/,
  "snapshot recovery runs away from the UI thread");
assert.match(recoveryStore, /anwar_native_writing_recovery_aes_gcm_v1/);
assert.match(recoveryStore, /anwar-native-writing-recovery/);
assert.match(recoveryStore, /MAGIC_V1[\s\S]*?MAGIC_V2/,
  "legacy recovery snapshots remain readable while new writes use V2");
assert.match(recoveryStore, /cipher\.updateAAD\(aad\)/,
  "recovery snapshots authenticate their storage context with AES-GCM AAD");
assert.match(recoveryStore, /recoveryAad\(\)/);
assert.match(recoveryStore, /fun readSnapshot\(context: Context\): String\?/);
assert.match(recoveryStore, /fun writeSnapshot\(context: Context, snapshot: String\)/);
assert.match(recoveryTest, /isolatedRecoverySnapshotLeavesExistingEncryptedDocumentBytesUntouched/);
assert.match(recoveryTest, /legacyV1RecoverySnapshotRemainsReadableAndNewWritesUseAadBoundV2/);
assert.match(recoveryTest, /Removing the V2 marker must not bypass its authenticated associated data/);
assert.match(recoveryTest, /assertArrayEquals/);
assert.match(encryptedStore, /fun hasStoredValue\(context: Context, namespace: String\): Boolean/);
assert.match(encryptedStore, /fun readWithExistingKeyOnly\(context: Context, namespace: String\): String\?/);
assert.match(store, /AnwarEncryptedStore\.readWithExistingKeyOnly\(context, NAMESPACE\)/,
  "the legacy recovery probe must never generate a missing preferences key");

assert.match(activity, /أبقينا ملفات التشفير الأصلية كما هي/);

assert.match(fileStore, /CipherOutputStream/);
assert.match(fileStore, /CipherInputStream/);
assert.match(fileStore, /Os\.rename/);
assert.match(fileStore, /recoveredFromBackup/);
assert.match(fileStore, /private fun getOrCreateKey\(context: Context\)/);
assert.match(fileStore, /encryptedFilesRemain/);
assert.match(fileStore, /لم ننشئ مفتاحاً بديلاً/);
assert.doesNotMatch(fileStore, /MAX_PLAINTEXT_BYTES|MAX_TEXT_CHARS|2 \* 1024 \* 1024/);
assert.match(fileStore, /val pendingCheck = decryptFile\(pending, key, name\)/,
  "the encrypted staging file is authenticated with its logical name before promotion");
assert.match(fileStore, /MAGIC_V1[\s\S]*?MAGIC_V2/,
  "the file store retains legacy V1 reads while introducing the new V2 format");
assert.match(fileStore, /cipher\.updateAAD\(aad\)/,
  "new file writes and V2 reads authenticate the associated document context");
assert.match(fileStore, /documentAad\(name\)/,
  "the authenticated context is derived from the validated logical document name");
assert.match(fileStore, /pendingCheck\.contentEquals\(plaintext\)/,
  "the authenticated staged plaintext must exactly match the requested snapshot");
assert.match(fileStore, /Os\.rename\(primary\.absolutePath, backup\.absolutePath\)/,
  "the previous verified document moves into the recovery slot without a full-file copy");
assert.doesNotMatch(fileStore, /val verified = decryptFile\(primary, key\)/,
  "the promoted file is not decrypted a second time after the same staged bytes were verified");
assert.match(store, /return draft/,
  "the writing store returns the exact draft whose encoded bytes were verified at staging");
assert.doesNotMatch(store, /val verified = load\(context\)/,
  "the same complete draft is not decrypted and parsed again after successful staging");
assert.match(store, /MAX_TEXT_CHARS = Int\.MAX_VALUE/);
assert.doesNotMatch(store, /text\.length <= MAX_TEXT_CHARS/,
  "draft text has no app-defined character-count ceiling");
assert.match(store, /data class NativeWritingTable/);
assert.match(store, /readTables\(document\.optJSONArray\("tables"\)\)/);
assert.match(store, /NativeWritingStore\.restore\(context, draft\)|fun restore\(context: Context, draft: NativeWritingDraft\)/);
assert.match(store, /updatedAtOverride: Long\? = null/);
assert.match(encryptedStore, /fun remove\(context: Context, namespace: String\)/);
assert.match(encryptedStore, /prefs\.edit\(\)\.remove\(namespace\)\.commit\(\)/);
assert.match(activity, /private var originalSessionDraft = NativeWritingDraft/);
assert.match(activity, /iconButton\("lock", "قفل مساحة الكتابة"/,
  "the native writing toolbar must provide an immediate shield control");
assert.match(activity, /private fun requestWritingLock\(\)/);
assert.match(activity, /private var requireDeviceReauthOnResume = false/);
assert.match(activity, /override fun onStop\(\)[\s\S]*?requireDeviceReauthOnResume = true/,
  "leaving the foreground marks the advanced editor for device re-authentication");
assert.match(activity, /if \(requireDeviceReauthOnResume\)[\s\S]*?launchWritingDeviceGate\(\)/,
  "returning to the advanced editor requires the Android device credential again");
assert.match(activity, /if \(!storageAvailable\)[\s\S]*?أبقينا مساحة الكتابة مفتوحة/,
  "the editor must not lock away unverified unsaved content");
assert.match(activity, /if \(saving\)[\s\S]*?lockWritingAfterSave = true/,
  "a pending save must complete before the lock is presented");
assert.match(activity, /if \(lockWritingAfterSave\)[\s\S]*?launchWritingDeviceGate\(\)/,
  "the lock action must wait for successful encrypted save verification");
assert.match(activity, /NativeNotebookActivity\.EXTRA_OPEN_WRITING_AFTER_AUTH, true/);
assert.match(notebook, /EXTRA_OPEN_WRITING_AFTER_AUTH/);
assert.match(activity, /private fun loadDraft\(\)[\s\S]*?val handoffDraft = if \(isNotebookHandoff\(\)\)[\s\S]*?text = intent\.getStringExtra\(EXTRA_NOTEBOOK_TEXT\)\.orEmpty\(\)[\s\S]*?writingViewModel\.loadDraft\(handoffDraft\)/,
  "even an empty new notebook card supplies a non-null handoff draft to the advanced editor");
assert.match(writingDraftRepository, /val draft = handoffDraft \?: repository\.loadDraft\(\)/,
  "a notebook handoff must use its supplied blank/card draft instead of restoring the shared standalone draft");
assert.match(notebook, /BiometricPrompt\(/);
assert.match(notebook, /openAfterDeviceAuthentication\(\)/);
assert.match(notebook, /if \(openWritingAfterAuth\)[\s\S]*?NativeWritingActivity::class\.java/,
  "the device credential gate must reopen the same native writing surface");

// The first writing gateway is the notebook's own editor, not the tools-center
// editor. It must receive the same IME-aware compact dock behavior.
assert.match(notebook, /val compactDock = LinearLayout\(this\)/);
assert.match(notebook, /HorizontalScrollView\(this\)/);
assert.match(notebook, /WindowInsetsCompat\.Type\.ime\(\)/);
assert.match(notebook, /ViewCompat\.setOnApplyWindowInsetsListener\(editorRoot\)/);
assert.match(notebook, /imeInsets\.bottom > 0/);
assert.match(notebook, /addOnGlobalLayoutListener/);
assert.match(notebook, /getWindowVisibleDisplayFrame\(visibleFrame\)/);
assert.match(notebook, /obscuredHeight > fallbackThreshold/);
assert.match(notebook, /updateEditorDock\(imeVisibleFromInsets \|\| obscuredHeight > fallbackThreshold\)/);
assert.match(notebook, /dock\.visibility = if \(imeVisible\) View\.GONE else View\.VISIBLE/);
assert.match(notebook, /compactDock\.visibility = if \(imeVisible\) View\.VISIBLE else View\.GONE/);
assert.match(notebook, /ViewCompat\.requestApplyInsets\(editorRoot\)/);
assert.match(notebookRepository, /NativeEncryptedFileStore\.write\([\s\S]*?NOTEBOOK_FILE/);
assert.match(notebookRepository, /FILE_STORAGE_MARKER_KEY/);
assert.doesNotMatch(notebook, /maxLines = 100|LengthFilter\(MAX_CONTENT_LENGTH\)/,
  "the primary editor does not cap the writing body by line count or input length");
for (const label of [
  "الفقرات والمحاذاة", "الخط والحجم ولون الصفحة", "تسطير النص", "إمالة النص",
  "تغليظ النص", "إدراج وأدوات الكتابة", "نوع العمل", "إدراج بيت شعري",
  "قراءة النص", "نسخ النص"
]) {
  assert.ok(notebook.includes('addCompactAction(editorDock') && notebook.includes(label),
    "the compact primary dock must retain the tool: " + label);
}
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
assert.equal((catalog.match(/ to listOf\(/g) || []).length, 51);
assert.match(catalog, /"calendar-check" to listOf/);
assert.match(catalog, /"audio" to listOf/);
assert.match(activity, /PathParser\.createPathFromPathData/);
assert.match(activity, /private fun showToolCenter/);
assert.match(activity, /iconButton\("tools", "مركز أدوات أنوار", 42\)/);
assert.match(activity, /private fun insertDividerBlock/);
assert.match(activity, /NativeDividerSpan/);
assert.match(activity, /private fun currentPoetryInsertionSelection/);
assert.match(activity, /private fun insertPoetryVerse\(selection: Pair<Int, Int>\? = null\)/);
assert.match(activity, /NativePoetryInsertion\.showInlineComposer/,
  "the advanced editor uses the same two-cell composer as the primary notebook");
assert.match(activity, /insertPoetryVerse\(insertionSelection\)/,
  "the advanced editor passes its saved caret through the insert flow");
assert.match(poetryInsertion, /val \(sadrColumn, sadrInput\)/);
assert.match(poetryInsertion, /val \(ajuzColumn, ajuzInput\)/);
assert.match(poetryInsertion, /fun insertAtSelection\(/);
assert.match(poetryInsertion, /fun showInlineComposer\(/);
assert.match(poetryInsertion, /HorizontalScrollView\(activity\)/);
assert.match(poetryInsertion, /setSingleLine\(true\)/);
assert.match(poetryInsertion, /setHorizontallyScrolling\(true\)/);
assert.match(poetryInsertion, /maxLines = 1/);
assert.match(poetryInsertion, /params.width = wanted/);
assert.match(poetryInsertion, /parent.addView\(host, insertionIndex, originalParams\)/);
assert.doesNotMatch(poetryInsertion, /AlertDialog|setPositiveButton/);
assert.match(poetryInsertion, /val separator = if/);
assert.match(poetryInsertion, /" … "/);
assert.match(poetryInsertion, /editable\.subSequence\(0, start\)/);
assert.match(poetryInsertion, /editable\.subSequence\(end, editable\.length\)/);
assert.doesNotMatch(poetryInsertion, /PREVIEW_CHARS|maxLines = 3/);
assert.match(poetryInsertion, /val firstRun = firstValue\.replace/);
assert.match(poetryInsertion, /val secondRun = secondValue\.replace/);
assert.match(poetryInsertion, /editable\.replace\(start, end, prefix \+ block \+ suffix\)/);
assert.match(systemEditText, /override fun onSelectionChanged\(selStart: Int, selEnd: Int\)/);
assert.match(systemEditText, /fun captureSavedSelection\(\)/);
assert.doesNotMatch(activity + poetryInsertion, /TabStopSpan\.Standard|\\t\\tالعجز|اكتب الشطر الأول|اكتب الشطر الثاني/,
  "native insertion no longer injects static prompt text or fragile tab stops");
assert.equal((activity.match(/dockGlyphButton\("plus"[\s\S]*?isFocusable = false/g) || []).length, 2,
  "both advanced-editor insert entry points preserve the EditText caret rather than taking focus");
assert.match(activity, /3 -> applyTextBlock\("H2"\)/);
assert.match(activity, /private fun runNativeCustomTool/);
assert.match(activity, /private fun showNativeTextTool/);

// One secure launcher gate opens one restored home and one native writer.
assert.match(home, /مفكرة جديدة/);
assert.match(home, /محرر متقدم/);
assert.match(home, /HomeDrawerRow/);
assert.match(home, /HomeGlyph\.MENU/);
assert.match(home, /HomeHeaderAction/);
assert.ok(home.includes('HomeServiceItem("ساعة العقارب العروضية")'));
assert.match(home, /onOpenPdfLibrary\(\)/);
assert.match(home, /onOpenNotebook/);
assert.match(main, /createNewNote = true/);
assert.doesNotMatch(home, /HomeLandingAction|HomeServicesLauncher|الأعمال السابقة/);
assert.doesNotMatch(main, /LegacyWebActivity|onOpenFullExperience|openSavedWorks/);
assert.match(main, /onLockApp = \{ lockApp\(\) \}/);
assert.match(main, /private fun lockApp\(\)/);
assert.match(main, /Intent\(this, NativeNotebookActivity::class\.java\)/);
assert.match(main, /NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME, true/);
assert.ok(home.includes('label = "قفل المفكرة"'));
assert.ok(home.includes("HomeGlyph.LOCK"));
assert.ok(!home.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(home, /🔒|🔐|🔓/);
assert.ok(main.includes("onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) }"));
assert.match(main, /NativeHomeScreen/);
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false, createNewNote = true) }"));
assert.ok(main.includes("onOpenNotebook = { openPrimaryWriting(openTools = false) }"));
assert.ok(main.includes("NativeNotebookActivity.EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, true"));
assert.ok(notebook.includes("rootContent.post { showEditor(null) }"));
assert.ok(!main.includes("AnouarXExternalBridge") && !main.includes("NativeAnouarXActivity"));
assert.ok(!main.includes("NativeAnouarXActivity"));
assert.ok(main.includes("private fun openPrimaryWriting(openTools: Boolean, createNewNote: Boolean = false)"));
assert.ok(main.includes("Intent(this, NativeNotebookActivity::class.java)"));
assert.match(main, /NativeNotebookActivity\.EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH,\s*true/);
const advancedEntry = main.slice(main.indexOf("private fun openPrimaryWriting"), main.length);
assert.doesNotMatch(advancedEntry, /EXTRA_OPEN_WRITING_AFTER_AUTH|NativeWritingActivity\.EXTRA_OPEN_TOOL_CENTER/,
  "the home advanced editor starts in a fresh notebook card, not the shared draft");
assert.match(notebook, /if \(openAdvancedCardWriterAfterAuth\)[\s\S]*?showEditor\(null, openAdvancedWriter = true\)/);
assert.doesNotMatch(activity, /openLegacyArchive|الأعمال السابقة/);
assert.ok(manifest.includes('android:name=".NativeAppGateActivity"'));
assert.ok(manifest.includes('android:name=".NativeWritingActivity"'));
assert.ok(manifest.includes('android:name=".NativeNotebookActivity"'));
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));

assert.match(workflow, /test-native-writing-editor\.mjs/);
assert.match(workflow, /Validate native writing editor, encrypted draft and shared prosody engine/);
assert.ok(parity.includes("80 أداة"));
assert.ok(parity.includes("12 شبكة تصنيفية"));
assert.ok(parity.includes("51 رسماً متجهياً"));

console.log("PASS: primary native writing, pinned prosody, 80 tools, Android system keyboard and verified offline Baqarah playback are wired.");
