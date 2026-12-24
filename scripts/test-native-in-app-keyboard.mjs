import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [keyboard, writer, notebook, adhkar, home] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/AnwarInAppKeyboard.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt")
]);

assert.match(keyboard, /class AnwarInAppKeyboard/);
assert.match(keyboard, /showSoftInputOnFocus = false/);
assert.match(keyboard, /PopupWindow\.INPUT_METHOD_NOT_NEEDED/);
assert.match(keyboard, /Language\.ARABIC/);
assert.match(keyboard, /Language\.ENGLISH/);
for (const mark of ["َ", "ً", "ُ", "ٌ", "ِ", "ٍ", "ْ", "ّ", "ٰ"]) {
  assert.ok(keyboard.includes('"' + mark + '"'), "missing Arabic diacritic " + mark);
}
for (const character of ["ض", "ش", "ئ", "ة", "،", "؟", "⌫", "↵"]) {
  assert.ok(keyboard.includes(character), "missing keyboard key " + character);
}
assert.match(keyboard, /Character\.offsetByCodePoints/, "backspace must delete complete Unicode code points");
assert.match(keyboard, /editable\.replace\(start, end, value\)/, "typing replaces the active selection");
assert.doesNotMatch(keyboard, /WebView|https?:\/\/|INTERNET|OkHttp|Retrofit|HttpURLConnection/);
assert.match(writer, /inAppKeyboard\.attach\(titleInput, bodyInput\)/);
assert.match(writer, /inAppKeyboard\.attach\(input\)/);
assert.match(writer, /inAppKeyboard\.attach\(search\)/);
assert.match(notebook, /inAppKeyboard\.attach\(searchInput\)/);
assert.match(notebook, /inAppKeyboard\.attach\(titleInput, bodyInput\)/);
assert.match(adhkar, /inAppKeyboard\.attach\(editor\)/);
assert.match(home, /BasicTextField\(/);
assert.match(home, /HomeKeyboardKey\(/);
assert.match(home, /AnwarKeyboardLayout\.arabicRows/);
assert.match(home, /onFocusChanged/);
assert.doesNotMatch(home, /AndroidView/);
console.log("PASS: shared local Android keyboard is wired to writing, notebook search/editor, adhkar editor, tool search and home search.");
