import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const religiousGate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt');
const poetryInsertion = read('android/app/src/main/java/com/anwar/mofakira/NativePoetryInsertion.kt');
const autoScrollControls = read('android/app/src/main/java/com/anwar/mofakira/NativeTextAutoScrollController.kt');
const systemEditText = read('android/app/src/main/java/com/anwar/mofakira/AnwarLockedEditText.kt');
const notebookDomain = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookDomain.kt');
const sharedNotebookModels = read('android/shared-core/src/commonMain/kotlin/com/anwar/shared/core/NotebookModels.kt');
const notebookCodec = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookCodec.kt');
const portableCrypto = read('android/app/src/main/java/com/anwar/mofakira/NativePortableArchiveCrypto.kt');
const notebookRepository = read('android/app/src/main/java/com/anwar/mofakira/AndroidNativeNotebookRepository.kt');
const encryptedFileStore = read('android/app/src/main/java/com/anwar/mofakira/NativeEncryptedFileStore.kt');
assert.ok(encryptedFileStore.includes("if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)"),
  "new file-store keys prefer StrongBox on Android 9 and newer");
assert.ok(encryptedFileStore.includes("catch (unavailable: StrongBoxUnavailableException)") &&
  encryptedFileStore.includes("builder.setIsStrongBoxBacked(false)") &&
  encryptedFileStore.includes("return generator.generateKey()"),
  "StrongBox-unavailable devices retain a safe Android Keystore fallback");
assert.ok(encryptedFileStore.includes("val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey") &&
  encryptedFileStore.includes("if (existing != null) return existing"),
  "existing file-encryption keys are reused rather than rotated during upgrade");

const notebookViewModel = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookViewModel.kt');
const gradle = read('android/app/build.gradle.kts');
const nativeHome = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const legacyActivityPath = new URL('../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt', import.meta.url);
const workflow = read('.github/workflows/build-anwar-android.yml');
const migration = read('android/NATIVE_APP_MIGRATION.md');
const readme = read('android/README.md');
const debugStrings = read('android/app/src/debug/res/values/strings.xml');
const releaseStrings = read('android/app/src/main/res/values/strings.xml');

assert.match(manifest, /android:name="\.NativeNotebookActivity"[\s\S]*?android:exported="false"/,
  'the native notebook is registered as an internal Android activity');
assert.match(activity, /NativeNotebookToolbarGlyphView/);
assert.doesNotMatch(activity, /toolbarIconButton\("archive", "إدارة الأعمال والنسخ"/,
  "archive management is contextual rather than a duplicate top bar");
assert.doesNotMatch(activity, /filterContainer|searchInput|filterContainer\.addView|private fun renderFilters/,
  "the saved-work list is card-first without search and category controls");
assert.match(activity, /setOnLongClickListener[\s\S]*?showArchiveMenu\(\)/,
  "archive and backup options remain available by long-press");
assert.doesNotMatch(activity, /private fun showServicesMenu\(anchor: View\)|private fun toggleRadioPlayback/);
assert.match(nativeHome, /HomeHeaderAction/);
assert.doesNotMatch(nativeHome, /HomeServiceItem\("القرآن الكريم"\)|HomeServiceItem\("الدروس والمحاضرات"\)|HomeServiceItem\("الابتهالات"\)/,
  "empty Quran, lesson and supplication audio entries stay removed from the home services");
assert.match(nativeHome, /HomeServiceItem\("إذاعة أنوار المحلية للقرآن الكريم"\)/);
assert.match(nativeHome, /HomeServiceItem\("مركز أدوات أنوار"\)/);
assert.match(nativeHome, /HomeServiceItem\("مكتبة أنوار الأصلية"\)/);
assert.match(nativeHome, /HomeServiceItem\("ساعة العقارب العروضية"\)/);
assert.match(nativeHome, /مفكرة جديدة/);
assert.match(nativeHome, /HomeDrawerRow/);
assert.ok(nativeHome.includes("HomeGlyph.MENU"));
assert.match(nativeHome, /كتاباتي المحفوظة/);
assert.doesNotMatch(activity, /val serviceRow = LinearLayout\(this\)|streakLabel|اكتب اليوم لتبدأ سلسلتك/);
assert.match(activity, /gravity = Gravity\.TOP or Gravity\.START/);
assert.match(activity, /textAlignment = View\.TEXT_ALIGNMENT_VIEW_START/);
assert.match(home, /NativeHomeScreen/);
assert.doesNotMatch(home + nativeHome, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.match(home, /onOpenNativeWriting = \{ openPrimaryWriting\(openTools = false, createNewNote = true\) \}/);
assert.match(home, /onOpenNotebook = \{ openPrimaryWriting\(openTools = false\) \}/);
assert.match(home, /EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH,\s*true/,
  "the home advanced-writer shortcut opens a fresh card-backed session");
assert.doesNotMatch(home.slice(home.indexOf("private fun openPrimaryWriting"), home.length),
  /EXTRA_OPEN_WRITING_AFTER_AUTH/,
  "the home shortcut must not enter the legacy sticky-draft restore path");
assert.ok(!home.includes("AnouarXExternalBridge") && !home.includes("NativeAnouarXActivity"));
assert.ok(!home.includes("NativeAnouarXActivity"));
assert.match(home, /onOpenNotebook/);
assert.match(home, /onLockApp = \{ lockApp\(\) \}/);
assert.match(home, /private fun lockApp\(\)/);
assert.match(home, /Intent\(this, NativeNotebookActivity::class\.java\)/);
assert.match(home, /NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME, true/);
assert.match(home, /private fun lockApp\(\)[\s\S]*?finish\(\)/,
  "the one-tap home lock closes the unlocked home and reuses the device-auth route");
assert.ok(nativeHome.includes('label = "قفل المفكرة"'));
assert.ok(nativeHome.includes("HomeGlyph.LOCK"));
assert.ok(!nativeHome.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(nativeHome, /🔒|🔐|🔓/);
assert.match(nativeHome, /HomeDrawerRow/);
assert.ok(nativeHome.includes("HomeGlyph.MENU"));
assert.doesNotMatch(nativeHome, /HomeLandingAction|HomeServicesLauncher|label = "المفكرة"/);
assert.doesNotMatch(religiousGate, /LegacyWebActivity/);
assert.doesNotMatch(religiousGate, /NativeLibraryActivity/,
  "the religious gate no longer exposes a phone-file library shortcut");
assert.match(religiousGate, /private fun tasbihShortcut\(\)/);
assert.match(religiousGate, /NativeTasbihActivity::class\.java/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.match(nativeHome, /else Color\.White/,
  "the first native home opens into a clean white daytime surface");
assert.match(nativeHome, /HomeGlyph\.PLUS/,
  "the primary writing action uses a native plus glyph");
assert.match(nativeHome, /else HomeGold/,
  "the daylight notebook actions use the gold Android accent");
assert.equal(fs.existsSync(legacyActivityPath), false,
  "the old in-app web activity is removed while the encrypted notebook remains native");

assert.match(activity, /class NativeNotebookActivity\s*:\s*FragmentActivity\(\)/,
  'the notebook uses FragmentActivity for the AndroidX biometric authentication prompt');
assert.match(activity, /EXTRA_ARCHIVE_ONLY/);
assert.match(activity, /EXTRA_OPEN_WRITING_AFTER_AUTH/);
assert.match(activity, /if \(openWritingAfterAuth\)/);
assert.match(activity, /if \(archiveOnly\) addButton\.visibility = View\.GONE/);
assert.match(activity, /private fun showNativeBookExportOptions\(\)/);
assert.ok(activity.includes('type = "application/pdf"'),
  "ordinary saved writings remain exportable as a standard PDF document");
assert.match(activity, /REQUEST_BOOK_PDF_EXPORT/);
assert.ok(activity.includes("مختارات-من-مفكرة-أنوار.pdf"));
assert.match(activity, /if \(!archiveOnly\) setOnClickListener \{ showEditor\(note\) \}/);
const privateCard = activity.slice(
  activity.indexOf('private fun noteCard(note: NativeNotebookNote): View'),
  activity.indexOf('private fun showEditor(')
);
assert.doesNotMatch(privateCard, /note\.title|note\.text|note\.richHtml/,
  'saved cards must never render a work title, plaintext excerpt or rich-text source');
assert.doesNotMatch(activity, /🪶|💡|📜|⭐/,
  "native notebook cards contain no emoji markers");
assert.match(privateCard, /NativeNotebookToolbarGlyphView/,
  "saved-work categories use path-drawn Android glyphs");
assert.match(activity, /private fun typeGlyph\(type: String\)/);
assert.match(activity, /NativeNotebookToolbarGlyphView\(this@NativeNotebookActivity, "plus", Color\.WHITE\)/,
  "new work is opened from a native gold plus action");
assert.match(privateCard, /"عمل محفوظ"/,
  'the private card uses a fixed neutral title');
assert.match(privateCard, /"المحتوى مخفي في البطاقة"/,
  'the private card explicitly masks its contents');
assert.match(privateCard, /بطاقة عمل محفوظ؛ المحتوى مخفي/,
  'the accessibility description does not expose private text');
assert.match(privateCard, /showEditor\(note\)/,
  'opening a card remains the path that reveals its text after notebook authentication');
assert.match(notebookRepository, /NativeEncryptedFileStore\.write\([\s\S]*?NOTEBOOK_FILE[\s\S]*?getAuthBoundKeystoreKey\(\)/,
  'the notebook record is encrypted to the app-private document file');
assert.match(notebookRepository, /NativeEncryptedFileStore\.read\([\s\S]*?NOTEBOOK_FILE[\s\S]*?getAuthBoundKeystoreKey\(\)/,
  'the encrypted notebook file is verified by authenticated read-back');
assert.match(notebookRepository, /FILE_STORAGE_MARKER_KEY/,
  'the file-store migration is recorded to prevent stale preference fallback');

assert.match(activity, /card\.setOnLongClickListener[\s\S]*?togglePin\(note\)[\s\S]*?showHistory\(note\)[\s\S]*?confirmDelete\(note\)/,
  "pin, history and delete remain available in a contextual card menu");
assert.doesNotMatch(activity, /actionButton\("فتح وتحرير"|actionButton\("حذف"|actionButton\(if \(note\.pinned\)/,
  "saved cards do not show redundant action buttons");
assert.match(activity, /FLAG_SECURE/,
  'private notebook content is hidden from screenshots and recent-app previews');
assert.match(activity, /BIOMETRIC_STRONG[\s\S]*?DEVICE_CREDENTIAL/,
  'Android 11+ accepts strong biometrics or the system device credential');
assert.match(activity, /setAllowedAuthenticators\(authenticators\)/,
  'the Android biometric prompt explicitly uses the configured device-authentication policy');
assert.match(activity, /createConfirmDeviceCredentialIntent/,
  'older Android versions use the system device-credential confirmation screen');
assert.match(activity, /authenticationRequiredOnResume = true/,
  'leaving the foreground requires authentication again before reopening notes');
assert.match(activity, /toolbarIconButton\("shield-lock", "حفظ العمل وإغلاق الخزنة المشفرة"/);
assert.match(activity, /editorHeaderAction\("balance", "حلل قصيدتك"/);
assert.doesNotMatch(activity, /editorHeaderAction\("tools", "مركز الأدوات"/,
  "the primary notebook editor does not duplicate the tools entry above the page");
assert.match(activity, /fun analyzeCurrentWork\(\)/);
assert.match(activity, /editorProsodyRuntime = NativeProsodyRuntime\(this\)/);
assert.match(activity, /fun openNotebookToolCenter\(showToolCenter: Boolean = true\)/);
assert.match(activity, /EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH/);
assert.match(activity, /if \(openAdvancedCardWriterAfterAuth\)[\s\S]*?showEditor\(null, openAdvancedWriter = true\)/);
assert.match(activity, /private fun showEditor\([\s\S]*?openAdvancedWriter: Boolean = false/);
assert.match(activity, /openNotebookToolCenter\(showToolCenter = false\)/);
assert.match(activity, /else if \(openAdvancedWriter && existing == null\)[\s\S]*?closeEditor\(\)/,
  "a blank or cancelled new advanced session returns to cards without creating a draft");
assert.match(activity, /EXTRA_NOTEBOOK_HANDOFF/);
assert.match(activity, /EXTRA_NOTEBOOK_REQUIRE_REAUTH/);
assert.match(activity, /reauthenticateAfterReturn/);
assert.match(activity, /REQUEST_WRITING_TOOL_CENTER/);
const advancedReturnStart = activity.indexOf('pendingNotebookToolReturn = {');
const advancedReturnEnd = activity.indexOf(
  'val launch = Intent(this, NativeWritingActivity::class.java)',
  advancedReturnStart
);
assert.ok(advancedReturnStart >= 0 && advancedReturnEnd > advancedReturnStart,
  'the advanced editor returns through the notebook handoff callback');
const advancedReturn = activity.slice(advancedReturnStart, advancedReturnEnd);
assert.ok(advancedReturn.includes('EXTRA_NOTEBOOK_RESULT_TEXT'));
assert.ok(advancedReturn.includes('bodyInput.setText'));
assert.ok(advancedReturn.includes('The advanced writer returns content'));
assert.ok(advancedReturn.includes('saveEditor()'),
  'returning from the advanced editor saves the result into the active encrypted notebook card');
assert.ok(activity.includes('id = existing?.id ?: NoteId.generate()'),
  'the notebook save preserves the existing card identity or creates a new stable card ID');
assert.ok(activity.includes('notes[index] = updated'),
  'editing a saved card updates the card record rather than leaving the content only in the editor');
assert.ok(activity.includes('saveEncryptedStateAsync { saved ->'),
  'the card save is committed through encrypted notebook persistence');

const manualLock = activity.slice(
  activity.indexOf('private fun lockNotebookAndAuthenticate()'),
  activity.indexOf('private fun buildScreen()', activity.indexOf('private fun lockNotebookAndAuthenticate()'))
);
assert.ok(manualLock.indexOf('notes.clear()') >= 0 &&
  manualLock.indexOf('notes.clear()') < manualLock.indexOf('authenticateBeforeOpening()'),
  'manual shield locking clears in-memory notes before requesting the Android device credential');
assert.doesNotMatch(activity, /WebView|https?:\/\//,
  'the native notebook has no remote or WebView dependency');

for (const type of ['poem', 'text', 'idea']) {
  assert.ok(activity.includes('"' + type + '"'), 'native note type ' + type + ' is supported');
}
for (const feature of [
  'private fun showEditor',
  'private fun showHistory',
  'private fun confirmRestoreHistory',
  'private fun togglePin',
  'private fun confirmDelete',
  'private fun renderNotes',
  'private const val PAGE_SIZE = 50',
  'filtered.take(renderLimit)',
  'renderNotes(keepPage = true)',
  'private const val PAGE_SIZE = 50'
]) {
  assert.ok(activity.includes(feature), 'native notebook includes ' + feature);
}

assert.match(activity, /TYPE_TEXT_FLAG_MULTI_LINE/);
assert.match(sharedNotebookModels, /richHtml: String = ""/, "shared domain notes keep optional formatted HTML alongside the legacy plain-text field");
assert.match(notebookCodec, /\.put\("html", note\.richHtml\.ifBlank \{ plainTextToHtml\(note\.text\) \}\)/, "encrypted local records preserve editor formatting");
assert.match(activity, /richHtmlFromEditor\(bodyInput\.text\)/, "the editor serializes styled spans before saving");
assert.match(notebookCodec, /normalizeRichHtml\(item\.optString\("html", ""\)\)/, "legacy HTML is sanitized and retained on import");
assert.match(activity, /richHtmlToText\(existing\?\.richHtml\.orEmpty\(\)\)/, "editing a saved work restores the formatted source");
assert.match(activity, /poetryRows = Regex/, "the old web verse-row layout is recognized during migration");
assert.match(activity, /match\.groupValues\[1\]/, "both halves of a legacy vertical-verse row are retained");
assert.match(activity, /normalizeRichHtml\(Html\.toHtml\(value\)\)/, "native rich content is sanitized before it is stored");
assert.match(activity, /StyleSpan\(Typeface\.BOLD\)/, "bold formatting is available");
assert.match(activity, /StyleSpan\(Typeface\.ITALIC\)/, "italic formatting is available");
assert.match(activity, /UnderlineSpan\(\)/, "underline formatting is available");
assert.match(activity, /BackgroundColorSpan\(colors\[value\]\s*\?:\s*Color\.rgb\(255, 242, 168\)\)/, "text highlighting is available");
assert.match(activity, /ForegroundColorSpan\(selectedTextColor\)/, "selected text can receive its own color");
assert.match(activity, /AlignmentSpan\.Standard/, "paragraph alignment is stored with formatted text");
assert.match(activity, /NativePoetryInsertion\.showInlineComposer/, "the primary editor uses the native two-field verse composer");
assert.match(activity, /private fun currentPoetryInsertionSelection\(editor: EditText\)/);
assert.match(activity, /private fun insertPoetryCouplet\([\s\S]*?onInserted: \(\) -> Unit/);
assert.match(activity, /insertPoetryCouplet\(bodyInput, insertionSelection\)/,
  "the primary notebook carries the saved caret through to the composer");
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
assert.match(poetryInsertion, /AlignmentSpan\.Standard\(Layout\.Alignment\.ALIGN_CENTER\)/);
assert.match(poetryInsertion, /editable\.replace\(start, end, prefix \+ block \+ suffix\)/);
assert.doesNotMatch(activity + poetryInsertion, /TabStopSpan\.Standard|\\t\\tالعجز|اكتب الشطر الأول|اكتب الشطر الثاني/,
  "poetry insertion no longer uses a fragile tab row or literal prompt text");
assert.match(systemEditText, /override fun onSelectionChanged\(selStart: Int, selEnd: Int\)/);
assert.match(systemEditText, /rememberedSelectionStart/);
assert.match(systemEditText, /fun restoreSavedSelection\(start: Int, end: Int\)/);
assert.match(activity, /FrameLayout\.LayoutParams\(dp\(124\), dp\(44\), Gravity\.CENTER\)/,
  "the poem analysis action is centered in the page header, independent of the shield");
assert.match(activity, /FrameLayout\.LayoutParams\([\s\S]*?dp\(40\), dp\(40\), Gravity\.END or Gravity\.CENTER_VERTICAL/,
  "the encrypted shield remains anchored at the edge of the centered header");
assert.equal((activity.match(/val insertionSelection = currentPoetryInsertionSelection\(bodyInput\)/g) || []).length, 3,
  "the primary insert menu and both direct verse buttons capture the caret before insertion");
assert.equal((activity.match(/insertPoetryCouplet\(bodyInput, insertionSelection\)/g) || []).length, 3,
  "all three primary-editor verse insertion paths use the captured selection");
assert.equal((activity.match(/isFocusable = false/g) || []).length, 4,
  "the four original insertion controls retain their existing focus behavior");
assert.match(autoScrollControls, /fun createToggleButton\(\)[\s\S]*?isFocusable = true/,
  "the new Android tool-dock control remains reachable by keyboard and accessibility navigation");
assert.match(autoScrollControls, /contentDescription = "إظهار أدوات التمرير التلقائي"/,
  "the primary notebook exposes a discreet, accessible auto-scroll tool");
assert.match(autoScrollControls, /ضبط سرعة التمرير من 10 إلى 180 وحدة في الثانية/,
  "the auto-scroll speed remains adjustable without holding a finger on the document");
assert.match(autoScrollControls, /fun hidePanel\(\)[\s\S]*?panel\.visibility = android\.view\.View\.GONE/);
assert.match(poetryInsertion, /keyboard\.showFor\(editor\)/, "the composer returns focus to the document and restores the system keyboard after insertion");
assert.doesNotMatch(activity, /RecognizerIntent|REQUEST_MICROPHONE|REQUEST_SPEECH|RECORD_AUDIO|startPoetryDictation|launchPoetryDictation|إلقاء صوتي|editorDockGlyphButton\("mic"/,
  "the writing editor has no microphone, permission request or speech-recognition entry point");
assert.match(activity, /TextToSpeech\.QUEUE_FLUSH/, "the editor can read text aloud");
assert.match(activity, /"ruled" to "مخططة"/, "the original ruled page style remains available");
assert.match(activity, /"poetry" to "الشعر العمودي"/, "the original vertical poetry page remains available");
assert.match(activity, /"framed" to "مؤطرة"/, "the original framed page style remains available");
assert.doesNotMatch(activity, /weightSum = 5f|filterContainer|searchInput/);
assert.match(activity, /Gravity.TOP or Gravity.CENTER_HORIZONTAL/, "the empty-state message stays near the top of the writing area");
assert.match(activity, /applySavedAppearance\(screen\)/, "the chosen notebook appearance is restored at startup");
assert.match(activity, /AnwarAndroidPalette\.Background/, "the native notebook uses the shared Android palette");
assert.match(activity, /AnwarAndroidPalette\.PrimaryDark/, "the native notebook chrome uses the shared Android primary");
assert.doesNotMatch(activity, /preferences\.getInt\("palette_color"/, "website-like per-screen palette overrides are removed");

assert.match(notebookCodec, /\.put\("text", note\.text\)/,
  'native records store plain text using the legacy-compatible text field');
assert.match(notebookCodec, /\.put\("type", note\.type\)/);
assert.match(notebookCodec, /\.put\("pin", note\.pinned\)/);
assert.match(notebookCodec, /\.put\("ts", note\.updatedAt\)/);
assert.match(notebookCodec, /\.put\("font", note\.font\)/);
assert.match(notebookCodec, /\.put\("size", note\.sizeSp\)/);
assert.match(notebookCodec, /\.put\("textColor", note\.textColor\)/);
assert.match(notebookCodec, /\.put\("paper", note\.paper\)/);
assert.match(notebookCodec, /put\("history", encodeHistory\(note\.history\)\)/);
assert.match(sharedNotebookModels, /const val MAX_HISTORY = 15/);
assert.match(notebookCodec, /takeLast\(NativeNotebookLimits\.MAX_HISTORY\)/);
assert.match(notebookCodec, /decodeHistory\(item\.optJSONArray\("history"\)\)/);
assert.match(activity, /current\.toHistoryVersion\(\)/);
assert.match(sharedNotebookModels, /val font: String/, "font choice is part of the immutable notebook domain model");
assert.match(sharedNotebookModels, /val sizeSp: Int/, "the sizeSp field belongs to the notebook domain model");
assert.match(sharedNotebookModels, /val textColor: Int/, "the textColor field belongs to the notebook domain model");
assert.match(sharedNotebookModels, /val paper: String/, "the paper field belongs to the notebook domain model");
assert.match(activity, /private fun showOptionPicker/);
assert.match(activity, /private fun fontTypeface/);
assert.match(activity, /private fun paperBackground/);
const editorScreen = activity.slice(
  activity.indexOf('private fun showEditor'),
  activity.indexOf('private fun applyParagraphAlignment')
);
assert.match(editorScreen, /setContentView\(editorRoot\)/,
  'the protected notebook editor replaces the activity content with a real full-screen native page');
assert.match(editorScreen, /editorBackCallback = object : androidx\.activity\.OnBackPressedCallback/,
  'Android system back returns from the full-screen editor');
assert.match(editorScreen, /toolbarIconButton\("shield-lock", "حفظ العمل وإغلاق الخزنة المشفرة"\)/,
  'the page header replaces the save button with the encrypted lock shield');
assert.match(editorScreen, /saveEditor\s*\{\s*saved\s*->\s*if \(saved && !isFinishing && !isDestroyed\) \{\s*lockNotebookAndAuthenticate\(\)/,
  'the shield locks only after the encrypted card save succeeds');
assert.match(editorScreen, /saveOrCloseEditor = \{/,
  'leaving a non-empty writing page saves it as its own notebook card');
assert.match(editorScreen, /hint = "عنوان اختياري"/,
  "the optional title has a short, discreet label");
assert.match(editorScreen, /textSize = 14f/,
  "the optional title is visually subordinate to the writing body");
assert.match(editorScreen, /maxLines = 1/,
  "the optional title stays on a single compact line");
assert.doesNotMatch(editorScreen, /editorHeaderAction\("tools"|backAction|NativeNotebookToolbarGlyphView\(this@NativeNotebookActivity, "back"/,
  "the primary writing page has no redundant tools or back icon above the page");
assert.doesNotMatch(editorScreen, /editorDockGlyphButton\("keyboard"/,
  "the system keyboard is not duplicated by a keyboard icon in the writing dock");
assert.match(activity, /saveActiveEditorOnPause = \{ saveEditor\(\) \}/,
  'the current work is prepared for verified saving before the app leaves the foreground');
assert.match(activity, /override fun onPause\(\)[\s\S]*?saveActiveEditorOnPause\?\.invoke\(\)/,
  'leaving the foreground saves the active card before the notebook relocks');
assert.match(editorScreen, /saveOrCloseEditor\?\.invoke\(\) \?: closeEditor\(\)/,
  'Android Back saves the current work before returning to the cards');
assert.match(editorScreen, /editorDockGlyphButton\("list"/,
  'paragraph controls use the native dock');
assert.match(editorScreen, /editorDockTextButton\("Aa"/,
  'font settings are grouped behind the Aa dock action');
assert.doesNotMatch(editorScreen, /editorDockGlyphButton\("mic"|إلقاء صوتي|startPoetryDictation|RecognizerIntent/,
  'the writing editor exposes no microphone or speech-recognition action');
assert.match(editorScreen, /PopupMenu\(this, anchor\)/,
  'secondary options open as focused menus rather than crowded rows');
assert.doesNotMatch(editorScreen, /toolsScroll|dialog\.window/,
  'the writing page remains a full-screen native editor rather than a dialog shell');
assert.match(editorScreen, /setTitle\("ميزان أنوار"\)[\s\S]*?setCancelable\(false\)/,
  'prosody analysis uses a deliberate native progress state');
assert.match(editorScreen, /setTitle\(if \(result\.isSingleHemistich\)/,
  'analysis results are presented in a dismissible native result dialog');
assert.match(activity, /private fun textColorFor/);
assert.match(activity, /private fun exportPortableBackup/);
assert.match(activity, /private fun selectBackupFile/);
assert.match(activity, /private fun encryptPortableBackup/);
assert.match(activity, /private fun decryptPortableBackup/);
assert.match(activity, /private fun parsePortableNotes/);
assert.match(activity, /notebookCodec\.decodePortableNotes\(plaintext\)/, "portable imports pass through the pure notebook codec");
assert.match(activity, /notebookCodec\.encodePortableSnapshot\(snapshotNotes\)/, "portable snapshots are encoded by the pure notebook codec from an immutable snapshot");
assert.match(notebookCodec, /\.put\("formatVersion", FORMAT_VERSION\)/, "the local encrypted JSON version remains stable");
assert.match(notebookCodec, /\.put\("snapshotFormat", PORTABLE_FORMAT\)/, "the portable backup envelope retains its wire-format identifier");
assert.doesNotMatch(notebookCodec, /import android\./, "the notebook codec stays free of Android framework dependencies");
assert.match(notebookCodec, /NativeNotebookLimits\.MAX_NOTES/, "local and portable decoding share the domain limits");
assert.match(notebookCodec, /private fun decodeHistory\(/, "history parsing is outside the Activity");
assert.match(notebookCodec, /private fun encodeHistory\(/, "history encoding is outside the Activity");
assert.match(notebookCodec, /private fun noteTextFromJson\(/, "HTML/text conversion is isolated behind the codec");
assert.match(activity, /NativeNotebookCodec\(htmlToPlainText = \{ html -> Html\.fromHtml\(html\)\.toString\(\) \}\)/, "legacy Android HTML conversion is injected rather than coupled into the codec");
assert.doesNotMatch(activity, /private fun noteTextFromJson\(/, "Activity no longer parses note JSON");
assert.match(activity, /notebookCodec\.decodeNotes\(plain\)/, "local encrypted records are decoded through the pure codec");
assert.match(activity, /notebookCodec\.encodeNotes\(notes\.toList\(\)\)/, "local records are encoded through the pure codec");
assert.match(notebookCodec, /private fun decodeHistory\(/, "history serialization belongs to the codec");
assert.match(notebookCodec, /private fun decodeLinks\(/, "typed note links are validated at the codec boundary");
assert.match(activity, /private fun mergeImportedNotes/);
assert.match(activity, /private fun persistExportFile/);
assert.match(activity, /ACTION_CREATE_DOCUMENT/);
assert.match(activity, /ACTION_OPEN_DOCUMENT/);
assert.match(notebookRepository, /AES\/GCM\/NoPadding/);
assert.match(portableCrypto, /Mac\.getInstance\("HmacSHA256"\)/, "legacy PBKDF2 compatibility stays inside the portable archive crypto module");
assert.match(activity, /encoder\.encode\(CharBuffer\.wrap\(password\)\)/);
assert.match(portableCrypto, /private fun deriveLegacyPbkdf2\(password: CharArray/, "the legacy derivation is retained as a read-only compatibility path");
assert.match(activity, /password\.fill\('\\u0000'\)/);
assert.match(activity, /onSubmit: \(CharArray\) -> Unit/);
assert.doesNotMatch(activity, /passwordInput\.text\.toString\(\)/);
assert.doesNotMatch(activity, /confirmInput\.text\.toString\(\)/);
assert.match(portableCrypto, /LEGACY_ITERATIONS = 600_000/);
assert.match(portableCrypto, /ARGON2_KDF = "Argon2id-v1\.3"/);
assert.match(portableCrypto, /CURRENT_VERSION = 3/);
assert.match(portableCrypto, /CURRENT_CIPHER = "XChaCha20-Poly1305"/);
assert.match(portableCrypto, /AES_GCM_ARGON2_VERSION = 2/);
assert.match(portableCrypto, /AES_GCM_CIPHER = "AES-256-GCM"/);
assert.match(portableCrypto, /XCHACHA_NONCE_BYTES = 24/);
assert.match(portableCrypto, /TAG_BYTES = 16/);
assert.match(portableCrypto, /ARGON2_MEMORY_KIB = 65_536/);
assert.match(portableCrypto, /ARGON2_PASSES = 3/);
assert.match(portableCrypto, /ARGON2_PARALLELISM = 4/);
assert.match(portableCrypto, /cipher\.updateAAD\(parsed\.aad\)/);
assert.match(portableCrypto, /@Synchronized[\s\S]*?private fun deriveArgon2id/);
assert.match(activity, /NativePortableArchiveCrypto\.encrypt\(/);
assert.match(activity, /NativePortableArchiveCrypto\.decrypt\(/);
assert.match(activity, /NativePortableArchiveCrypto\.encrypt\(/,
  "normal Golden portable backups use the Argon2id writer");
const rescueArchiveBuilder = activity.slice(
  activity.indexOf("private fun buildSafeAnouarXDocument("),
  activity.indexOf("private fun decryptSafeAnouarXArchive(")
);
assert.match(rescueArchiveBuilder, /NativePortableArchiveCrypto\.encryptLegacyCompatibility\(/,
  "the established rescue transfer retains its existing recipient format");

assert.doesNotMatch(activity, /derivePortableKey|Mac\.getInstance\("HmacSHA256"\)/, "password derivation is encapsulated outside the UI Activity");
assert.match(portableCrypto, /const val FORMAT = "anwar-vault"/, "the encrypted portable envelope retains its established format identifier");
assert.match(notebookCodec, /const val PORTABLE_FORMAT = "anwar-vault"/);
assert.match(notebookCodec, /externalPwaPaper/);
assert.match(notebookCodec, /plainTextToHtml\(version\.text\)/);
assert.match(activity, /Html\.fromHtml/);
assert.match(activity, /readBack\.contentEquals\(bytes\)/);

assert.match(activity, /lockNotebookAndAuthenticate\(\)[\s\S]*?saveActiveEditorOnPause\?\.invoke\(\)/,
  "the in-app privacy lock snapshots the active editor before clearing session references");
assert.match(activity, /override fun onStop\(\)[\s\S]*?saveActiveEditorOnPause = null[\s\S]*?notes\.clear\(\)/,
  "a stopped and locked Activity releases its detached editor closure");
assert.match(activity, /val canReturnToNotebook = authenticated && notebookOpened[\s\S]*?if \(!canReturnToNotebook\) return/,
  "a delayed editor save cannot reopen the notebook after lock");
assert.match(activity, /if \(!authenticated \|\| !notebookOpened \|\| isFinishing \|\| isDestroyed\)[\s\S]*?return@saveEncryptedStateAsync/,
  "a delayed failed save cannot repopulate plaintext note models after lock");
assert.match(activity, /result\.requiresReauthentication && authenticated && notebookOpened/,
  "a storage callback cannot launch a duplicate auth prompt after lock");
assert.match(activity, /override fun onDestroy\(\)[\s\S]*?saveActiveEditorOnPause = null[\s\S]*?notes\.clear\(\)/,
  "destroyed Activities release the in-memory notebook references");

assert.match(notebookCodec, /"Amiri" -> "serif"/,
  'legacy Amiri records remain readable through the system serif family');
assert.match(activity, /textColorChoices/);
assert.match(activity, /paperChoices/);
assert.match(activity, /selectedTextSize/);
assert.match(activity, /bodyInput\.textSize = selectedTextSize\.toFloat\(\)/);
assert.match(activity, /bodyInput\.typeface = fontTypeface\(value\)/);
assert.match(activity, /bodyInput\.background = if \(selectedPaper == "plain"\) null\s+else paperBackground\(selectedPaper, 12\)/);
assert.match(notebookCodec, /root\.optInt\("formatVersion", -1\)/);
assert.match(notebookCodec, /body\.isNotBlank\(\)/,
  'empty work cannot be silently saved');

assert.match(notebookRepository, /AndroidKeyStore/);
assert.match(portableCrypto, /Cipher\.getInstance\("AES\/GCM\/NoPadding"\)/, "portable archive AES-GCM is implemented in the crypto module");
assert.match(notebookRepository, /KeyGenParameterSpec/);
assert.match(notebookRepository, /setRandomizedEncryptionRequired\(true\)/);
assert.match(notebookRepository, /private fun encryptState/);
assert.match(notebookRepository, /private fun decryptState/);
assert.match(notebookRepository, /NativeEncryptedFileStore\.write\([\s\S]*?NOTEBOOK_FILE[\s\S]*?getAuthBoundKeystoreKey\(\)/,
  'the primary notebook document is backed up and encrypted through the authenticated file store');
assert.match(notebookRepository, /NativeEncryptedFileStore\.readBackup\(/,
  'the previous encrypted document can be recovered after primary payload validation fails');
assert.match(notebookRepository, /backupReadBack/);
assert.match(notebookRepository, /val verifiedBackup = decryptAuthBoundState\(backupReadBack\)/);
assert.match(notebookRepository, /verifiedBackup\.contentEquals\(backupPlain\)/);
assert.match(notebookRepository, /decryptedBuffers\.forEach \{ it\.fill\(0\) \}/);
assert.match(notebookRepository, /codec\.decodeNotes\(plainBytes\)/,
  'the newly encoded notebook payload is validated before storage');
assert.match(encryptedFileStore, /val pendingCheck = decryptFile\(pending, key, name\)/,
  'the staged encrypted file is authenticated with its logical name before atomic promotion');
assert.match(encryptedFileStore, /MAGIC_V1[\s\S]*?MAGIC_V2/,
  'legacy encrypted files remain readable while new writes use the V2 format');
assert.match(encryptedFileStore, /cipher\.updateAAD\(aad\)/,
  'the encrypted file format authenticates its logical document context');
assert.match(encryptedFileStore, /pendingCheck\.contentEquals\(plaintext\)/,
  'the staged encrypted payload must decode to the exact requested bytes');
assert.match(encryptedFileStore, /Os\.rename\(primary\.absolutePath, backup\.absolutePath\)/,
  'the previous authenticated file becomes the recovery copy without a full-file copy');
assert.doesNotMatch(notebookRepository, /val saved = NativeEncryptedFileStore\.read\(/,
  'a duplicate full-document decrypt after a successful verified promotion is avoided');
assert.doesNotMatch(notebookRepository, /primaryMayHaveChanged/,
  'the file-backed path relies on atomic replacement and a recovery copy rather than SharedPreferences rollback');
assert.match(notebookRepository, /writable = false/);
assert.match(notebookRepository, /بوضع القراءة فقط|للقراءة فقط/,
  'backup recovery is read-only and does not overwrite an unverified primary record');
assert.match(notebookRepository, /notes_primary_v1/);
assert.match(notebookRepository, /notes_backup_v1/);
assert.match(activity, /lifecycleScope\.launch[\s\S]*?notebookViewModel\.load\(\)/,
  'the encrypted notebook is loaded without blocking the Android main thread');
assert.match(activity, /private fun saveEncryptedStateAsync\(/,
  'all UI write paths await an asynchronous persistence result');
assert.match(activity, /notebookViewModel\.save\(/,
  'the Activity delegates persistence to its lifecycle ViewModel');
assert.doesNotMatch(activity, /notebookRepository\.(?:load|save|ensureAuthBoundKeystoreKey)\(/,
  'the Activity never calls the synchronous repository directly');
assert.match(notebookViewModel, /CoroutineDispatcher = Dispatchers\.IO/,
  'notebook cryptography and disk commits default to Dispatchers.IO');
assert.match(notebookViewModel, /withContext\(ioDispatcher\)/,
  'notebook key, read, write and cleanup operations run off the main thread');
assert.match(notebookViewModel, /operationMutex\.withLock/,
  'notebook IO operations are serialized');

assert.doesNotMatch(activity, /innerHTML|loadDataWithBaseURL/,
  'saved content is rendered as ordinary Android text, not interpreted markup');

assert.doesNotMatch(home + nativeHome + religiousGate, /LegacyWebActivity/);
assert.match(activity, /"فتح مكتبة أنوار الأصلية"/);
assert.match(activity, /3 -> startActivity\(Intent\(this, NativeLibraryActivity::class\.java\)\)/);
assert.match(gradle, /val officialGoldenVersionCode = \d+/);
assert.match(gradle, /versionCode = officialGoldenVersionCode/);
assert.match(gradle, /versionName = "[0-9]+\.[0-9]+\.[0-9]+"/);
assert.match(gradle, /applicationIdSuffix = "\.preview.nativecompose.v3"/,
  'the Compose preview has its own install identity and local storage separate from stable and older previews');
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/,
  'the production application id remains unchanged');
assert.doesNotMatch(gradle, /applicationIdSuffix = "\.preview.v21"/,
  'the new preview does not replace the existing v21 preview installation');
assert.match(gradle, /versionNameSuffix = "-preview"/);
assert.match(debugStrings, /<string name="app_name">مفكرة أنوار - معاينة Android 3<\/string>/);
assert.match(releaseStrings, /<string name="app_name">مفكرة أنوار<\/string>/);
assert.doesNotMatch(debugStrings, /التجريبية/);
assert.match(workflow, /node scripts\/test-native-notebook\.mjs/);
assert.match(migration, /دفتر الكتابة الأصلي \(المرحلة الأولى\)/);
assert.match(migration, /استيراد تلقائي من Chrome\/PWA/);
assert.match(readme, /NativeNotebookActivity/);
assert.match(readme, /لا يجري استيراد أعمال خزنة الويب/);

console.log(
  'Native notebook checks passed: poem/text/idea CRUD, card-first layout and contextual actions, ' +
  'bounded plain-text records, persistent font/size/color/paper formatting, 15-version history, ' +
  'encrypted portable backup/import with historical V1 archive compatibility, Android Keystore AES-GCM, verified backup/restore, and hidden card previews.'
);
