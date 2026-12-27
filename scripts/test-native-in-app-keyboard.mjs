import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [
  keyboard, lockedField, securityApp, writer, notebook, adhkar,
  audio, prayer, prayerUi, tasbih, anouarx, home, manifest, gradle, defense,
  defenseUnitTest, defenseInstrumentedTest, smartToolsInstrumentedTest,
  standaloneKeyboard, standaloneKeyboardDefense
] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/AnwarInAppKeyboard.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarLockedEditText.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativePrayerScreen.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt"),
  read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarKeyboardDefense.kt"),
  read("android/app/src/test/java/com/anwar/mofakira/AnwarKeyboardDefenseTest.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/AnwarKeyboardDefenseInstrumentedTest.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/AnwarKeyboardSmartToolsInstrumentedTest.kt"),
  read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnwarInAppKeyboard.kt"),
  read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnwarKeyboardDefense.kt")
]);

const standaloneSecurityApp = await read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXSecurityApplication.kt");
const caretInstrumentedTest = await read("android/app/src/androidTest/java/com/anwar/mofakira/NativeCaretPlacementInstrumentedTest.kt");

const [clipboardGuard, clipboardGuardTest, backupRules, extractionRules, privateStore] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/AnwarClipboardGuard.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/AnwarClipboardGuardInstrumentedTest.kt"),
  read("android/app/src/main/res/xml/backup_rules.xml"),
  read("android/app/src/main/res/xml/data_extraction_rules.xml"),
  read("android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt")
]);

// Local keyboard behavior and Arabic layout.
assert.match(keyboard, /class AnwarInAppKeyboard/);
assert.match(keyboard, /showSoftInputOnFocus = false/);
assert.match(keyboard, /PopupWindow\.INPUT_METHOD_NOT_NEEDED/);
assert.match(keyboard, /AnwarKeyboardKeyView\(activity\)/);
assert.match(keyboard, /performProtectedKeyAction/);
assert.match(keyboard, /panelSeal/);
assert.match(keyboard, /AnwarKeyboardDefense\.verifyKeyAction/);
assert.match(keyboard, /installPanelMonitor\(/);
assert.match(keyboard, /OnGlobalLayoutListener/);
assert.match(keyboard, /AnwarKeyboardDefense\.verifyPanelStructure/);
const monitorStart = keyboard.indexOf("private fun installPanelMonitor(");
const monitorEnd = keyboard.indexOf("private fun removePanelMonitor()", monitorStart);
assert.ok(monitorStart >= 0 && monitorEnd > monitorStart, "keyboard panel monitor block must exist");
const panelMonitorSource = keyboard.slice(monitorStart, monitorEnd);
assert.match(panelMonitorSource, /verifyPanelStructure/);
assert.doesNotMatch(panelMonitorSource, /verifyPanelIntegrity/);
assert.match(defense, /EXPECTED_LAYOUT_SHA256/);
assert.match(defense, /EXPECTED_RELEASE_CERTIFICATE_SHA256/);
assert.match(defense, /PackageManager\.GET_SIGNING_CERTIFICATES/);
assert.match(defense, /apkContentsSigners/);
assert.match(defense, /BuildConfig\.DEBUG/);
assert.match(defense, /MessageDigest\.getInstance\("SHA-256"\)/);
assert.match(defense, /isLayoutIntact\(\)/);
assert.match(defense, /isTrustedField\(/);
assert.match(defense, /FLAG_SECURE/);
assert.match(defense, /filterTouchesWhenObscured/);
assert.match(defense, /NativeObscuredTouchPolicy\.isObscured/);
assert.match(defense, /verifyKeyAction\(/);
assert.match(defense, /verifyPanelIntegrity\(/);
assert.match(defense, /verifyPanelStructure\(/);
assert.match(defense, /hasDefensiveKeyProperties\(/);
assert.match(defense, /describeTree\(/);
assert.match(defense, /AccessibilityNodeInfo\.ACTION_SET_TEXT/);
assert.match(defense, /AccessibilityNodeInfo\.ACTION_PASTE/);
assert.doesNotMatch(defense, /InputMethodService|WebView|https?:\/\/|OkHttp|Retrofit|HttpURLConnection|INTERNET|Log\.d\(/);
assert.match(defenseUnitTest, /shippedKeyboardLayoutMatchesItsPinnedIntegrityFingerprint/);
assert.match(defenseInstrumentedTest, /normalPopupAttachmentAndLayoutChangesDoNotCloseTheKeyboard/);
assert.match(defenseInstrumentedTest, /keyboardPanelIsSealedAndRuntimeMutationIsRejected/);
assert.match(defenseInstrumentedTest, /keyboardKeysRejectFullyAndPartiallyObscuredTouches/);
assert.match(defenseInstrumentedTest, /verifyKeyAction\(/);
assert.match(keyboard, /fun attach\(vararg fields: EditText\)/);
assert.match(keyboard, /fun attachManually\(vararg fields: EditText\)/);
assert.match(keyboard, /fun showFor\(field: EditText\)/);
assert.match(keyboard, /fun showForActiveField\(\): Boolean/);
assert.match(keyboard, /Character\.offsetByCodePoints/);
assert.match(keyboard, /private fun buildQuickTools/);
assert.match(keyboard, /private fun bindTextHistory/);
assert.match(keyboard, /PasswordTransformationMethod/);
assert.match(keyboard, /private fun copySelection/);
assert.match(keyboard, /private fun pasteClipboard/);
assert.match(keyboard, /MAX_HISTORY_STEPS = 16/);
assert.match(keyboard, /MAX_SNAPSHOT_CHARS = 64_000/);
assert.match(smartToolsInstrumentedTest, /quickEditToolsProvideUndoRedoAndClipboard/);
assert.match(smartToolsInstrumentedTest, /passwordFieldsNeverExposeClipboardOrHistoryTools/);
assert.match(clipboardGuard, /CLEAR_DELAY_MS = 30_000L/);
assert.match(clipboardGuard, /UUID\.randomUUID\(\)/);
assert.match(clipboardGuard, /primaryClipDescription\?\.label\?\.toString\(\) != marker/);
assert.match(clipboardGuard, /EXTRA_IS_SENSITIVE/);
assert.match(clipboardGuardTest, /copiedTextIsClearedAfterItsRetentionWindow/);
assert.match(clipboardGuardTest, /delayedCleanupDoesNotEraseNewerClipboardContent/);
assert.match(clipboardGuardTest, /copiedTextHidesSystemPreviewOnAndroid13Plus/);
assert.match(home, /AnwarClipboardGuard\.copy\(context, copied\)/);
assert.doesNotMatch(home, /clipboardManager\.setText\(/);
assert.match(keyboard, /AnwarClipboardGuard\.copy\(activity, selected\)/);
assert.match(notebook, /AnwarClipboardGuard\.copy\(this, bodyInput\.text\)/);
assert.match(writer, /AnwarClipboardGuard\.copy\(this, text\)/);
assert.match(writer, /AnwarClipboardGuard\.copy\(this, value\)/);
assert.match(privateStore, /plaintext\.fill\(0\)/);
assert.match(privateStore, /ciphertext\.fill\(0\)/);
assert.match(privateStore, /iv\.fill\(0\)/);
assert.match(privateStore, /aad\?\.fill\(0\)/);

assert.doesNotMatch(keyboard + notebook + writer, /setPrimaryClip\(/);
assert.match(manifest, /android:allowBackup="false"/);
assert.match(manifest, /android:fullBackupContent="@xml\/backup_rules"/);
assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/);
assert.match(backupRules, /<exclude domain="sharedpref" path="\."\s*\/>/);
assert.match(backupRules, /<exclude domain="database" path="\."\s*\/>/);
assert.match(extractionRules, /<cloud-backup>/);
assert.match(extractionRules, /<device-transfer>/);
assert.match(extractionRules, /<exclude domain="sharedpref" path="\."\s*\/>/);
assert.match(extractionRules, /<exclude domain="database" path="\."\s*\/>/);


assert.match(keyboard, /editable\.replace\(start, end, value\)/);
assert.match(keyboard, /editable\.delete\(previous, start\)/);
assert.match(keyboard, /isOutsideTouchable = false/);
assert.match(keyboard, /key\(field, "تم"(?:, compact = compact)?\)/);
assert.doesNotMatch(keyboard, /labels\.asReversed\(\)/);
assert.match(keyboard, /layoutDirection = View\.LAYOUT_DIRECTION_LTR/);
assert.match(keyboard, /arabicDiacritics\.chunked\(5\)/);
assert.match(keyboard, /arabicHamzaLetters = listOf\("أ", "إ", "آ"\)/);
assert.match(keyboard, /fun toggleFor\(field: EditText\)/);
assert.match(keyboard, /private var panelField: EditText\? = null/);
assert.match(keyboard, /panelField = field/);
assert.match(keyboard, /if \(panelField === field && isPanelShowing\) hide\(\)/);
assert.match(standaloneKeyboard, /private var panelField: EditText\? = null/);
assert.match(standaloneKeyboard, /if \(panelField === field && isPanelShowing\) hide\(\)/);
assert.match(standaloneKeyboard, /arabicHamzaLetters = listOf\("أ", "إ", "آ"\)/);
assert.match(standaloneKeyboard, /keyRow\(field, AnwarKeyboardLayout\.arabicHamzaLetters\)/);
assert.match(standaloneKeyboardDefense, /arabic-hamza:/);
assert.match(standaloneKeyboardDefense, /0c86bd55f42198e7668295428eebdc9b0f6505f5941ee66858f882ffd7db6d5f/);
assert.match(keyboard, /fun toggleForActiveField\(\): Boolean/);
assert.match(keyboard, /weighted\(1f, if \(compact\) 32 else if \(emphasized\) 54 else 40\)/);
assert.match(keyboard, /textSize = if \(emphasized\) 24f/);
assert.match(keyboard, /selectionBounds\(field, editable\.length\)/);
assert.match(keyboard, /normalizedAnwarSelectionBounds\(field\.selectionStart, field\.selectionEnd, length\)/);
assert.match(keyboard, /minOf\(first, second\) to maxOf\(first, second\)/);
assert.match(keyboard, /Color\.rgb\(17, 24, 39\)/);
assert.match(keyboard, /"ض ص ث ق ف غ ع ه خ ح ج د"\.split\(" "\)/);
assert.match(keyboard, /"ش س ي ب ل ا ت ن م ك ط"\.split\(" "\)/);
assert.match(keyboard, /"ئ ء ؤ ر لا ى ة و ز ظ"\.split\(" "\)/);
assert.match(keyboard, /TYPE_CLASS_NUMBER/);
assert.match(keyboard, /TYPE_TEXT_VARIATION_URI/);
for (const mark of ["َ", "ً", "ُ", "ٌ", "ِ", "ٍ", "ْ", "ّ", "ٰ", "ٓ"]) {
  assert.ok(keyboard.includes('"' + mark + '"'), "missing Arabic diacritic " + mark);
}
for (const character of ["ض", "ش", "ئ", "ة", "،", "؟", "⌫", "↵"]) {
  assert.ok(keyboard.includes(character), "missing keyboard key " + character);
}
assert.match(keyboard, /arabicNumberRow/);
assert.match(keyboard, /latinNumberRow/);
assert.match(keyboard, /punctuationRow/);
assert.doesNotMatch(keyboard, /InputMethodService|WebView|https?:\/\/|OkHttp|Retrofit|HttpURLConnection|INTERNET/);

// Hard boundary: an app field exposes no IME InputConnection and rejects
// hardware typing, paste and drag-and-drop text injection.
assert.match(lockedField, /class AnwarLockedEditText\(context: Context\) : EditText\(context\)/);
assert.match(lockedField, /showSoftInputOnFocus = false/);
assert.match(lockedField, /override fun onTouchEvent\(event: MotionEvent\): Boolean/);
assert.match(lockedField, /placeCaretAt\(event\.x, event\.y\)/);
assert.match(lockedField, /getOffsetForHorizontal\(line, layoutX\)/);
assert.match(lockedField, /isCursorVisible = true/);
assert.match(lockedField, /highlightColor = Color\.argb\(112, 184, 137, 37\)/);
assert.match(lockedField, /textCursorDrawable = GradientDrawable\(\)/);
assert.match(lockedField, /setSize\(/);
assert.match(caretInstrumentedTest, /The insertion caret must remain visible/);
assert.match(caretInstrumentedTest, /Text selection must have a visible highlight/);
assert.match(caretInstrumentedTest, /field\.textCursorDrawable/);
assert.match(lockedField, /getLongPressTimeout/);
assert.match(caretInstrumentedTest, /tappingInsideArabicWordMovesCaretAndBackspaceDeletesThere/);
assert.match(caretInstrumentedTest, /field\.dispatchTouchEvent\(down\)/);
assert.match(caretInstrumentedTest, /field\.dispatchTouchEvent\(up\)/);
assert.match(caretInstrumentedTest, /original\.removeRange\(target - 1, target\)/);
assert.match(lockedField, /onCheckIsTextEditor\(\): Boolean = false/);
assert.match(lockedField, /onCreateInputConnection\(outAttrs: EditorInfo\): InputConnection\? = null/);
assert.match(lockedField, /event\.isPrintingKey\(\)/);
assert.match(lockedField, /KEYCODE_FORWARD_DEL/);
assert.match(lockedField, /KEYCODE_NUMPAD_ENTER/);
assert.match(lockedField, /KEYCODE_V/);
assert.match(lockedField, /KEYCODE_X/);
assert.match(lockedField, /android\.R\.id\.paste/);
assert.match(lockedField, /ACTION_DROP/);
assert.match(lockedField, /AccessibilityNodeInfo\.ACTION_SET_TEXT/);
assert.match(lockedField, /AccessibilityNodeInfo\.ACTION_PASTE/);
assert.match(lockedField, /KEYCODE_INSERT/);
assert.match(lockedField, /KEYCODE_PASTE/);
assert.match(lockedField, /SOFT_INPUT_STATE_ALWAYS_HIDDEN/);
assert.match(lockedField, /hideSoftInputFromWindow/);
assert.match(lockedField, /focused !is AnwarLockedEditText/);
assert.match(lockedField, /focused\.clearFocus\(\)/);
assert.match(securityApp, /AnwarKeyboardInputShield\.install\(activity\)/);
assert.match(standaloneSecurityApp, /AnwarKeyboardInputShield\.install\(activity\)/);

// Every EditText created by these native screens must use the locked subclass.
const nativeScreens = [writer, notebook, adhkar, tasbih, anouarx];
for (const [index, source] of nativeScreens.entries()) {
  assert.match(source, /AnwarLockedEditText\(this\)/, "screen " + index + " has no locked input field");
  const withoutLocked = source.replaceAll("AnwarLockedEditText(this)", "");
  assert.doesNotMatch(withoutLocked, /EditText\(this\)/, "screen " + index + " contains an unprotected EditText");
}

// Writer and notebook keep their local keyboard; passphrases are protected too.
assert.match(writer, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(writer, /dockGlyphButton\("keyboard", "فتح أو إخفاء لوحة المفاتيح"\)/);
assert.match(writer, /titleInput\.setOnClickListener \{ inAppKeyboard\.toggleFor\(titleInput\) \}/);
assert.match(writer, /bodyInput\.setOnClickListener \{ inAppKeyboard\.toggleFor\(bodyInput\) \}/);
assert.match(writer, /inAppKeyboard\.attachCompact\(search\)/,
  "utility search must use the compact keyboard");
assert.match(writer, /inAppKeyboard\.attachCompact\(find, replace\)/,
  "find and replace fields must use the compact keyboard");
assert.match(writer, /inAppKeyboard\.attachCompact\(rows, columns\)/,
  "short numeric utility fields must use the compact keyboard");
assert.match(notebook, /titleInput\.setOnClickListener \{ inAppKeyboard\.toggleFor\(titleInput\) \}/);
assert.match(notebook, /bodyInput\.setOnClickListener \{ inAppKeyboard\.toggleFor\(bodyInput\) \}/);
assert.match(writer, /inAppKeyboard\.attachCompact\(find, replace\)/);
assert.match(writer, /inAppKeyboard\.attachCompact\(rows, columns\)/);
assert.match(writer, /inAppKeyboard\.attach\(cell\) \{ hasFocus ->/);
assert.match(writer, /inAppKeyboard\.attachCompact\(password\)/);
assert.match(notebook, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(notebook, /inAppKeyboard\.attachCompactManually\(searchField\)/);
assert.match(notebook, /inAppKeyboard\.showFor\(searchField\)/);
assert.match(notebook, /inAppKeyboard\.attachCompactManually\(tagsInput\)/);
assert.match(keyboard, /fun attachCompact\(/);
assert.match(keyboard, /fun attachCompactManually\(/);
assert.match(keyboard, /val compact = field in compactFields/);
assert.match(keyboard, /if \(!compact && !numeric && !english\)/);
assert.match(keyboard, /if \(!compact && toolsExpanded\)/);
assert.match(notebook, /editorDockGlyphButton\("keyboard", "فتح أو إخفاء لوحة المفاتيح"\)/);
assert.doesNotMatch(notebook, /toolbarIconButton\("keyboard"/);
assert.match(notebook, /inAppKeyboard\.attachCompact\(passwordInput\)/);
assert.match(notebook, /confirmInput\?\.let \{ inAppKeyboard\.attachCompact\(it\) \}/);
assert.match(adhkar, /inAppKeyboard\.attachManually\(editor\)/);
assert.match(adhkar, /inAppKeyboard\.showFor\(editor\)/);
assert.doesNotMatch(audio, /AnwarLockedEditText|EditText\(this\)|inAppKeyboard\.attach\(/, "the offline Quran/audio screen has no text-entry surface and must not require a locked input field");
// The prayer location is now selected from a supported-city dropdown, not a
// free-text field; there is deliberately no external keyboard entry surface.
assert.doesNotMatch(prayer, /EditText\(|AnwarLockedEditText|inAppKeyboard\.attach\(/);
assert.match(prayer, /NativePrayerScreen\(/);
assert.match(prayerUi, /PrayerDropdown\(/);
assert.match(prayerUi, /اختر الدولة والمدينة من قائمة المدن المدعومة/);
assert.match(tasbih, /inAppKeyboard\.attach\(customInput\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(search\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(titleInput\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(password\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(input\)/);

// Search on the launcher remains read-only to the OS and uses the local panel.
assert.match(home, /BasicTextField\(/);
assert.match(home, /readOnly = true/);
assert.match(home, /AnwarKeyboardLayout\.arabicRows/);
assert.match(home, /AnwarKeyboardLayout\.englishRows/);
assert.match(home, /AnwarKeyboardDefense\.isTrustedKeyboardEnvironment\(context\)/);
assert.match(home, /DropdownMenu\(/);
assert.match(home, /فتح أو إخفاء لوحة مفاتيح البحث/);
assert.match(home, /LocalClipboardManager\.current/);
assert.doesNotMatch(home, /AndroidView|InputMethodService/);

assert.doesNotMatch(manifest, /android\.view\.inputmethod\.InputMethodService/);
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);
assert.match(gradle, /create\("release"\)/);
assert.match(gradle, /signingConfig = signingConfigs\.getByName\("release"\)/);
const versionCode = Number(gradle.match(/versionCode = (\d+)/)?.[1] ?? 0);
assert.ok(Number.isSafeInteger(versionCode) && versionCode > 0,
  "the Golden Android release must keep a positive versionCode");
const versionName = gradle.match(/versionName = "([^"]+)"/)?.[1] ?? "";
assert.match(versionName, /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/,
  "the Golden Android versionName must remain a readable semantic version");

console.log("PASS: Golden Android rejects external IME and hardware keyboard text across native screens while retaining the local Anwar keyboard.");
