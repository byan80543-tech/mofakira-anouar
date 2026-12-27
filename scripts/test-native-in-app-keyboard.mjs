import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [keyboard, field, securityApp, writer, notebook, adhkar, tasbih, manifest, gradle, home] =
  await Promise.all([
    read("android/app/src/main/java/com/anwar/mofakira/AnwarInAppKeyboard.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/AnwarLockedEditText.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt"),
    read("android/app/src/main/AndroidManifest.xml"),
    read("android/app/build.gradle.kts"),
    read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt")
  ]);

assert.match(field, /class AnwarLockedEditText\(context: Context\) : EditText\(context\)/);
assert.match(field, /override fun onCheckIsTextEditor\(\): Boolean = true/);
assert.match(field, /super\.onCreateInputConnection\(outAttrs\)/);
assert.match(field, /IME_FLAG_NO_PERSONALIZED_LEARNING/);
assert.doesNotMatch(field, /onCreateInputConnection\(outAttrs: EditorInfo\): InputConnection\? = null/);
assert.doesNotMatch(field, /showSoftInputOnFocus = false|dispatchKeyEvent|onTextContextMenuItem|ACTION_DROP/);

assert.match(keyboard, /InputMethodManager\.SHOW_IMPLICIT/);
assert.match(keyboard, /field\.showSoftInputOnFocus = true/);
assert.doesNotMatch(keyboard, /PopupWindow|AnwarKeyboardKeyView|panelSeal|AnwarKeyboardDefense\.verifyKeyAction/);
assert.doesNotMatch(keyboard, /TextWatcher|editHistories|ClipboardManager|setPrimaryClip/);
assert.match(field, /SOFT_INPUT_ADJUST_RESIZE/);
assert.doesNotMatch(field, /SOFT_INPUT_STATE_ALWAYS_HIDDEN|hideSoftInputFromWindow/);

assert.match(securityApp, /AnwarKeyboardInputShield\.install\(activity\)/);
assert.match(securityApp, /FLAG_SECURE/);
assert.match(securityApp, /setHideOverlayWindows/);

for (const [name, source] of [
  ["writer", writer], ["notebook", notebook], ["adhkar", adhkar], ["tasbih", tasbih]
]) {
  assert.match(source, /AnwarLockedEditText\(this\)/, name + " must use the native system-IME field");
}
assert.match(writer, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(notebook, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(home, /private fun HomeSearchField/);
assert.doesNotMatch(home, /readOnly = true|HomeKeyboardKey|keyboardVisible/);
assert.match(home, /autoCorrectEnabled = false/);
assert.match(manifest, /android:allowBackup="false"/);
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);
assert.match(gradle, /signingConfig = signingConfigs\.getByName\("release"\)/);

console.log("PASS: Golden Android writing fields use Android's system InputConnection and request no personalized IME learning; native composition, selection and paste remain enabled.");
