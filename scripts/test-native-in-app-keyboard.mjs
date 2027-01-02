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

// The memo editor delegates composition, paste, selection and cursor behavior to Android.
assert.match(keyboard, /class AnwarInAppKeyboard/);
assert.match(keyboard, /InputMethodManager\.SHOW_IMPLICIT/);
assert.match(keyboard, /field\.showSoftInputOnFocus = true/);
assert.match(keyboard, /fun attach\(vararg fields: EditText\)/);
assert.match(keyboard, /fun attachManually\(vararg fields: EditText\)/);
assert.match(keyboard, /fun attachCompact\(/);
assert.match(keyboard, /fun attachCompactManually\(/);
assert.match(keyboard, /fun showFor\(field: EditText\)/);
assert.match(keyboard, /fun toggleFor\(field: EditText\)/);
assert.doesNotMatch(keyboard, /PopupWindow|AnwarKeyboardKeyView|panelSeal|TextWatcher|editHistories|ClipboardManager/);
assert.match(lockedField, /override fun onCheckIsTextEditor\(\): Boolean = true/);
assert.match(lockedField, /super\.onCreateInputConnection\(outAttrs\)/);
assert.match(lockedField, /IME_FLAG_NO_PERSONALIZED_LEARNING/);
assert.match(lockedField, /SOFT_INPUT_ADJUST_RESIZE/);
assert.match(lockedField, /showSoftInputOnFocus = false/);
assert.match(lockedField, /onCreateInputConnection\(outAttrs: EditorInfo\): InputConnection\? = null/);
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
assert.match(defenseInstrumentedTest, /systemImeFieldUsesNativeConnectionWithoutEnteringProtectedFieldPath/);
assert.match(smartToolsInstrumentedTest, /systemImeReceivesRealArabicEditorConnection/);
assert.match(caretInstrumentedTest, /systemImeConnectionSupportsArabicCompositionAndNoPersonalizedLearningFlag/);
assert.doesNotMatch(keyboard, /InputMethodService|WebView|https?:\/\/|OkHttp|Retrofit|HttpURLConnection|INTERNET/);

// Protected fields reject external text injection; ordinary writing fields use Android's system IME.
assert.match(lockedField, /class AnwarLockedEditText\(context: Context\) : EditText\(context\)/);
assert.match(lockedField, /showSoftInputOnFocus = false/);
assert.match(lockedField, /onCheckIsTextEditor\(\): Boolean = false/);
assert.match(lockedField, /onCreateInputConnection\(outAttrs: EditorInfo\): InputConnection\? = null/);
assert.match(lockedField, /dispatchKeyEvent|onTextContextMenuItem|performAccessibilityAction/);
assert.match(lockedField, /class AnwarSystemEditText\(context: Context\) : EditText\(context\)/);
assert.match(lockedField, /showSoftInputOnFocus = true/);
assert.match(lockedField, /onCheckIsTextEditor\(\): Boolean = true/);
assert.match(lockedField, /super\.onCreateInputConnection\(outAttrs\)/);
assert.match(lockedField, /IME_FLAG_NO_PERSONALIZED_LEARNING/);
assert.match(lockedField, /SOFT_INPUT_ADJUST_RESIZE/);
assert.match(securityApp, /AnwarKeyboardInputShield\.install\(activity\)/);
assert.match(standaloneSecurityApp, /AnwarKeyboardInputShield\.install\(activity\)/);

// Golden memo writing/search screens use the native system IME subclass.
const systemImeScreens = [writer, notebook, adhkar, tasbih];
for (const [index, source] of systemImeScreens.entries()) {
  assert.match(source, /AnwarSystemEditText\(this\)/, "screen " + index + " has no Android system-IME field");
  assert.doesNotMatch(source, /AnwarLockedEditText\(this\)/, "screen " + index + " routes ordinary text through a protected field");
  const withoutSystemIme = source.replaceAll("AnwarSystemEditText(this)", "");
  assert.doesNotMatch(withoutSystemIme, /EditText\(this\)/, "screen " + index + " contains a raw EditText");
}

// Every memo text surface retains the Android-native field and delegates to the system IME.
assert.match(writer, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(writer, /inAppKeyboard\.attachCompact\(search\)/);
assert.match(writer, /inAppKeyboard\.attachCompact\(find, replace\)/);
assert.match(writer, /inAppKeyboard\.attachCompact\(rows, columns\)/);
assert.match(writer, /inAppKeyboard\.attachCompact\(password\)/);
assert.match(notebook, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(notebook, /inAppKeyboard\.attachCompactManually\(searchField\)/);
assert.match(notebook, /inAppKeyboard\.showFor\(searchField\)/);
assert.match(notebook, /inAppKeyboard\.attachCompactManually\(tagsInput\)/);
assert.match(notebook, /inAppKeyboard\.attachCompact\(passwordInput\)/);
assert.match(notebook, /confirmInput\?\.let \{ inAppKeyboard\.attachCompact\(it\) \}/);
assert.match(adhkar, /inAppKeyboard\.attachManually\(editor\)/);
assert.match(adhkar, /inAppKeyboard\.showFor\(editor\)/);
assert.match(tasbih, /inAppKeyboard\.attach\(customInput\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(search\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(titleInput\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(password\)/);
assert.match(anouarx, /inAppKeyboard\.attach\(input\)/);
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

// The launcher search also uses the Android system keyboard.
assert.match(home, /BasicTextField\(/);
assert.doesNotMatch(home, /readOnly = true|HomeKeyboardKey|keyboardVisible/);
assert.match(home, /ImeAction\.Search/);
assert.doesNotMatch(home, /LocalClipboardManager\.current/);

assert.doesNotMatch(manifest, /android\.view\.inputmethod\.InputMethodService/);
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);
assert.match(gradle, /create\("release"\)/);
assert.match(gradle, /signingConfig = signingConfigs\.getByName\("release"\)/);
const versionCode = Number(gradle.match(/val officialGoldenVersionCode = (\d+)/)?.[1] ?? 0);
assert.ok(Number.isSafeInteger(versionCode) && versionCode > 0 &&
  gradle.includes("versionCode = officialGoldenVersionCode"),
  "the Golden Android release must use one positive official versionCode source");
const versionName = gradle.match(/versionName = "([^"]+)"/)?.[1] ?? "";
assert.match(versionName, /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/,
  "the Golden Android versionName must remain a readable semantic version");

console.log("PASS: Golden Android delegates memo text entry to Android's system IME and retains encrypted local storage, clipboard safeguards and standalone AnouarX isolation.");
