import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const religiousGate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt');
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
assert.match(activity, /AnwarNativeViewStyle\.iconButton/);
assert.match(activity, /toolbarIconButton\("archive", "إدارة الأعمال والنسخ"/);
assert.doesNotMatch(activity, /toolbarIconButton\("tools"|toolbarIconButton\("radio"|toolbarIconButton\("theme"/);
assert.doesNotMatch(activity, /private fun showServicesMenu\(anchor: View\)|private fun toggleRadioPlayback/);
assert.match(nativeHome, /HomeHeaderAction/);
assert.ok(nativeHome.includes('label = "القرآن الكريم والإذاعات"'));
assert.ok(nativeHome.includes("onClick = onOpenAudio"));
assert.doesNotMatch(nativeHome, /HomeServiceItem\("مركز أدوات أنوار"|HomeServiceItem\("الخزنة الخاصة"|HomeServiceItem\("الدروس والمحاضرات"|HomeServiceItem\("مواقيت الصلاة والأذان"|HomeServiceItem\("السبحة"|HomeServiceItem\("أذكار التحصين"|HomeServiceItem\("ساعة العقارب العروضية"/);
assert.match(nativeHome, /HomeServiceItem\("مكتبة أنوار الأصلية",/);
assert.match(nativeHome, /Icons\.Filled\.Spa/);
assert.match(nativeHome, /label = "جدار السبحة والخدمات الدينية"/);
assert.match(nativeHome, /HomeSearchField/);
assert.match(nativeHome, /HomeCategoryChip/);
assert.doesNotMatch(activity, /val serviceRow = LinearLayout\(this\)|streakLabel|اكتب اليوم لتبدأ سلسلتك/);
assert.match(activity, /gravity = Gravity\.TOP or Gravity\.START/);
assert.match(activity, /textAlignment = View\.TEXT_ALIGNMENT_VIEW_START/);
assert.match(home, /NativeHomeScreen/);
assert.doesNotMatch(home + nativeHome, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.match(home, /onOpenNativeWriting = \{ openPrimaryWriting\(openTools = false\) \}/);
assert.match(home, /onOpenAnouarX = \{ openAnouarX\(\) \}/);
const anouarXEntry = home.slice(
  home.indexOf("private fun openAnouarX()"),
  home.indexOf("private fun open(")
);
assert.match(anouarXEntry, /open\(NativeAnouarXActivity::class\.java\)/);
assert.doesNotMatch(anouarXEntry, /getLaunchIntentForPackage|SIGNATURE_MATCH|com\.anwar\.anouarx/);
assert.doesNotMatch(home, /openSavedWorks|onOpenNotebook/);
assert.match(home, /onLockApp = \{ lockApp\(\) \}/);
assert.match(home, /private fun lockApp\(\)/);
assert.match(home, /NativeInnerLockSession\.lockWritingSpace/);
const homeLock = home.slice(home.indexOf("private fun lockApp()"), home.indexOf("private fun unlockWritingSpace"));
assert.match(homeLock, /NativeInnerLockSession\.lockWritingSpace/);
assert.doesNotMatch(homeLock, /NativeNotebookActivity|EXTRA_UNLOCK_TO_HOME|finish\(\)/,
  "the writing shield locks only the writing space, independent from device authentication");
assert.ok(home.includes("private fun unlockWritingSpace"));
assert.ok(nativeHome.includes('label = "قفل الكتابة"'));
assert.ok(nativeHome.includes("Icons.Filled.Lock"));
assert.ok(nativeHome.includes("writingSpaceLocked"));
assert.ok(nativeHome.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(nativeHome, /🔒|🔐|🔓/);
assert.doesNotMatch(nativeHome, /HomeLandingAction|HomeServicesLauncher|onOpenNotebook|label = "المفكرة"/);
assert.doesNotMatch(religiousGate, /LegacyWebActivity/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.equal(fs.existsSync(legacyActivityPath), false,
  "the old in-app web activity is removed while the encrypted notebook remains native");

assert.match(activity, /class NativeNotebookActivity\s*:\s*FragmentActivity\(\)/,
  'the notebook uses FragmentActivity for the AndroidX biometric authentication prompt');
assert.match(activity, /EXTRA_ARCHIVE_ONLY/);
assert.match(activity, /EXTRA_OPEN_WRITING_AFTER_AUTH/);
assert.match(activity, /if \(openWritingAfterAuth\)/);
assert.match(activity, /if \(archiveOnly\) addButton\.visibility = View\.GONE/);
assert.match(activity, /if \(!archiveOnly\) setOnClickListener \{ showEditor\(note\) \}/);
assert.match(activity, /if \(!storageAvailable \|\| archiveOnly\) actions\.visibility = View\.GONE/);
assert.match(activity, /if \(archiveOnly\) "الأعمال السابقة" else "أعمالي"/);
assert.match(activity, /brand\.addView\(text\("تحرير العمل"/,
  "editing an existing saved work is labeled as an editor, not a second app home");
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
assert.ok(activity.includes('toolbarIconButton("lock", "قفل المفكرة وطلب النمط")') &&
  activity.includes('lockNotebookAndAuthenticate()'),
  'the notebook shield explicitly locks the session and starts device re-authentication');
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
  'addTextChangedListener',
  'searchInput',
  'private const val PAGE_SIZE = 50',
  'filtered.take(renderLimit)',
  'renderNotes(keepPage = true)',
  'MAX_NOTES = 2500',
  'MAX_TITLE_LENGTH = 300',
  'MAX_CONTENT_LENGTH = 450_000'
]) {
  assert.ok(activity.includes(feature), 'native notebook includes ' + feature);
}

assert.match(activity, /TYPE_TEXT_FLAG_MULTI_LINE/);
assert.match(activity, /richHtml: String = ""/, "notes keep optional formatted HTML alongside the legacy plain-text field");
assert.match(activity, /put\("html", note\.richHtml\.ifBlank \{ plainTextToHtml\(note\.text\) \}\)/, "encrypted local records preserve editor formatting");
assert.match(activity, /richHtmlFromEditor\(bodyInput\.text\)/, "the editor serializes styled spans before saving");
assert.match(activity, /normalizeRichHtml\(item\.optString\("html", ""\)\)/, "legacy HTML is sanitized and retained on import");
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
assert.match(activity, /insertPoetryCouplet\(bodyInput\)/, "the editor can insert a two-part poetry line");
assert.match(activity, /val bodyInput = EditText\(this\)/, "the native writing editor remains a standard Android text field");
assert.match(activity, /InputType\.TYPE_TEXT_FLAG_MULTI_LINE/, "the editor supports multiline system-keyboard input and dictation");
assert.doesNotMatch(activity, /RecognizerIntent|SpeechRecognizer|RecognitionListener|RECORD_AUDIO|Manifest\.permission/,
  "voice dictation remains owned by the Android keyboard; the app does not request microphone access or record audio");
assert.match(activity, /TextToSpeech\.QUEUE_FLUSH/, "the editor can read text aloud");
assert.match(activity, /"ruled" to "مخططة"/, "the original ruled page style remains available");
assert.match(activity, /"poetry" to "الشعر العمودي"/, "the original vertical poetry page remains available");
assert.match(activity, /"framed" to "مؤطرة"/, "the original framed page style remains available");
assert.match(activity, /weightSum = 5f/, "all five filters share one visible row");
assert.match(activity, /LinearLayout.LayoutParams\(\s*0,\s*dp\(38\),\s*1f\s*\)/, "filter chips share the available width");
assert.match(activity, /Gravity.TOP or Gravity.CENTER_HORIZONTAL/, "the empty-state message stays near the top of the writing area");
assert.match(activity, /applySavedAppearance\(screen\)/, "the chosen notebook appearance is restored at startup");
assert.match(activity, /AnwarAndroidPalette\.Background/, "the native notebook uses the shared Android palette");
assert.match(activity, /AnwarAndroidPalette\.PrimaryDark/, "the native notebook chrome uses the shared Android primary");
assert.doesNotMatch(activity, /preferences\.getInt\("palette_color"/, "website-like per-screen palette overrides are removed");
assert.doesNotMatch(activity, /⭐|🪶|💡|📜/, "notebook card icons do not rely on keyboard emoji");
assert.match(activity, /R\.drawable\.ic_note_poem/);
assert.match(activity, /R\.drawable\.ic_note_idea/);
assert.match(activity, /R\.drawable\.ic_note_text/);

assert.match(activity, /put\("text", note\.text\)/,
  'native records store plain text using the legacy-compatible text field');
assert.match(activity, /put\("type", note\.type\)/);
assert.match(activity, /put\("pin", note\.pinned\)/);
assert.match(activity, /put\("ts", note\.updatedAt\)/);
assert.match(activity, /put\("font", note\.font\)/);
assert.match(activity, /put\("size", note\.sizeSp\)/);
assert.match(activity, /put\("textColor", note\.textColor\)/);
assert.match(activity, /put\("paper", note\.paper\)/);
assert.match(activity, /put\("history", encodeHistory\(note\.history\)\)/);
assert.match(activity, /private const val MAX_HISTORY = 15/);
assert.match(activity, /takeLast\(MAX_HISTORY\)/);
assert.match(activity, /parseHistory\(item\.optJSONArray\("history"\)\)/);
assert.match(activity, /current\.toHistoryVersion\(\)/);
assert.match(activity, /val font: String/);
assert.match(activity, /val sizeSp: Int/);
assert.match(activity, /val textColor: Int/);
assert.match(activity, /val paper: String/);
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
assert.match(editorScreen, /AnwarNativeViewStyle\.button/,
  'the page header uses a native Android save button');
assert.match(editorScreen, /label = "حفظ"/);
assert.match(editorScreen, /\) \{ saveEditor\(\) \}/,
  'the native save button calls the direct save action');
assert.match(editorScreen, /editorDockGlyphButton\("list"/,
  'paragraph controls use the native dock');
assert.match(editorScreen, /editorDockTextButton\("Aa"/,
  'font settings are grouped behind the Aa dock action');
assert.match(editorScreen, /InputType\.TYPE_TEXT_FLAG_MULTI_LINE/,
  'the Android keyboard can provide multiline text entry and user-initiated dictation');
assert.doesNotMatch(editorScreen, /editorDockGlyphButton\("mic"|RecognizerIntent|SpeechRecognizer|RECORD_AUDIO/,
  'the app does not add a microphone control or record audio; dictation remains with the system keyboard');
assert.match(editorScreen, /PopupMenu\(this, anchor\)/,
  'secondary options open as focused menus rather than crowded rows');
assert.doesNotMatch(editorScreen, /AlertDialog\.Builder\(this\)|toolsScroll|dialog\.show\(\)|dialog\.window/,
  'the writing page is not a floating dialog or a crowded scroll-card');
assert.match(activity, /private fun textColorFor/);
assert.match(activity, /private fun exportPortableBackup/);
assert.match(activity, /private fun selectBackupFile/);
assert.match(activity, /private fun encryptPortableBackup/);
assert.match(activity, /private fun decryptPortableBackup/);
assert.match(activity, /private fun parsePortableNotes/);
assert.match(activity, /private fun mergeImportedNotes/);
assert.match(activity, /private fun persistExportFile/);
assert.match(activity, /ACTION_CREATE_DOCUMENT/);
assert.match(activity, /ACTION_OPEN_DOCUMENT/);
assert.match(activity, /AES\/GCM\/NoPadding/);
assert.match(activity, /Mac\.getInstance\("HmacSHA256"\)/);
assert.match(activity, /password\.toByteArray\(StandardCharsets\.UTF_8\)/);
assert.match(activity, /PORTABLE_ITERATIONS = 600_000/);
assert.match(activity, /PORTABLE_ITERATIONS = 600_000/);
assert.match(activity, /PORTABLE_FORMAT = "anwar-vault"/);
assert.match(activity, /externalPwaPaper/);
assert.match(activity, /plainTextToHtml\(version\.text\)/);
assert.match(activity, /Html\.fromHtml/);
assert.match(activity, /readBack\.contentEquals\(bytes\)/);
assert.match(activity, /"Amiri" -> "serif"/,
  'legacy Amiri records remain readable through the system serif family');
assert.match(activity, /textColorChoices/);
assert.match(activity, /paperChoices/);
assert.match(activity, /selectedTextSize/);
assert.match(activity, /bodyInput\.textSize = selectedTextSize\.toFloat\(\)/);
assert.match(activity, /bodyInput\.typeface = fontTypeface\(value\)/);
assert.match(activity, /bodyInput\.background = if \(selectedPaper == "plain"\) null\s+else paperBackground\(selectedPaper, 12\)/);
assert.match(activity, /root\.optInt\("formatVersion", -1\)/);
assert.match(activity, /body\.isBlank\(\)/,
  'empty work cannot be silently saved');

assert.match(activity, /AndroidKeyStore/);
assert.match(activity, /AES\/GCM\/NoPadding/);
assert.match(activity, /KeyGenParameterSpec/);
assert.match(activity, /setRandomizedEncryptionRequired\(true\)/);
assert.match(activity, /private fun encryptState/);
assert.match(activity, /private fun decryptState/);
assert.match(activity, /putString\(BACKUP_KEY, oldPrimary\)/,
  'the previous encrypted record is backed up before replacing the primary record');
assert.match(activity, /backupReadBack/);
assert.match(activity, /decryptState\(backupReadBack\)\.contentEquals\(oldPlain\)/);
assert.match(activity, /verified\.contentEquals\(plain\)/,
  'the newly committed encrypted state is decrypted and compared');
assert.match(activity, /primaryMayHaveChanged/);
assert.match(activity, /storageAvailable = false/);
assert.match(activity, /بوضع القراءة فقط|للقراءة فقط/,
  'backup recovery is read-only and does not overwrite an unverified primary record');
assert.match(activity, /notes_primary_v1/);
assert.match(activity, /notes_backup_v1/);
assert.doesNotMatch(activity, /innerHTML|loadDataWithBaseURL/,
  'saved content is rendered as ordinary Android text, not interpreted markup');

assert.doesNotMatch(home + nativeHome + religiousGate, /LegacyWebActivity/);
assert.match(activity, /"فتح مكتبة أنوار الأصلية"/);
assert.match(activity, /4 -> startActivity\(Intent\(this, NativeLibraryActivity::class\.java\)\)/);
assert.match(gradle, /versionCode = 31/);
assert.ok(gradle.includes('versionName = "0.10.12"'));
assert.match(gradle, /applicationIdSuffix = "\.preview.nativecompose.v4"/,
  'the Compose preview has its own install identity and local storage separate from stable and older previews');
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/,
  'the production application id remains unchanged');
assert.doesNotMatch(gradle, /applicationIdSuffix = "\.preview.v21"/,
  'the new preview does not replace the existing v21 preview installation');
assert.match(gradle, /versionNameSuffix = "-preview"/);
assert.match(debugStrings, /<string name="app_name">مفكرة أنوار - معاينة Android 4<\/string>/);
assert.match(releaseStrings, /<string name="app_name">مفكرة أنوار<\/string>/);
assert.doesNotMatch(debugStrings, /التجريبية/);
assert.match(workflow, /node scripts\/test-native-notebook\.mjs/);
assert.match(migration, /دفتر الكتابة الأصلي \(المرحلة الأولى\)/);
assert.match(migration, /استيراد تلقائي من Chrome\/PWA/);
assert.match(readme, /NativeNotebookActivity/);
assert.match(readme, /لا يجري استيراد أعمال خزنة الويب/);

console.log(
  'Native notebook checks passed: poem/text/idea CRUD, search and filters, pinning, ' +
  'bounded plain-text records, persistent font/size/color/paper formatting, 15-version history, ' +
  'encrypted portable backup/import with legacy PWA decryption, Android Keystore AES-GCM and ' +
  'verified backup/restore.'
);
