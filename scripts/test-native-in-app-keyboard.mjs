import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [keyboard, writer, notebook, adhkar, home, manifest, gradle] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/AnwarInAppKeyboard.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts")
]);

assert.match(keyboard, /class AnwarInAppKeyboard/);
assert.match(keyboard, /showSoftInputOnFocus = false/);
assert.match(keyboard, /PopupWindow\.INPUT_METHOD_NOT_NEEDED/);
assert.match(keyboard, /fun attach\(vararg fields: EditText\)/);
assert.match(keyboard, /fun attachManually\(vararg fields: EditText\)/);
assert.match(keyboard, /fun showFor\(field: EditText\)/);
assert.match(keyboard, /fun showForActiveField\(\): Boolean/);
assert.match(keyboard, /fun hide\(\)/);
assert.match(keyboard, /fun attach\(field: EditText, onFocusChanged: \(Boolean\) -> Unit\)/);
assert.match(keyboard, /Character\.offsetByCodePoints/);
assert.match(keyboard, /editable\.replace\(start, end, value\)/);
assert.match(keyboard, /editable\.delete\(previous, start\)/);
assert.match(keyboard, /refresh\(field\)/);
assert.match(keyboard, /isOutsideTouchable = true/);
assert.match(keyboard, /setOnDismissListener/);
assert.match(keyboard, /previousWindow\?\.setOnDismissListener\(null\)/);
assert.match(keyboard, /key\("تم"\)/);
assert.doesNotMatch(keyboard, /labels\.asReversed\(\)/);
assert.match(keyboard, /layoutDirection = View\.LAYOUT_DIRECTION_LTR/);
assert.match(keyboard, /keyRow\(AnwarKeyboardLayout\.arabicDiacritics, emphasized = true\)/);
assert.match(keyboard, /Color\.rgb\(17, 24, 39\)/);
assert.match(keyboard, /AnwarKeyboardGlyphView/);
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

assert.match(writer, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(writer, /dockGlyphButton\("keyboard", "فتح لوحة المفاتيح"\)/);
assert.match(writer, /inAppKeyboard\.attach\(search\)/);
assert.match(writer, /inAppKeyboard\.attach\(find, replace\)/);
assert.match(writer, /inAppKeyboard\.attach\(rows, columns\)/);
assert.match(writer, /inAppKeyboard\.attach\(cell\) \{ hasFocus ->/);
assert.match(writer, /inAppKeyboard\.attach\(input\)/);
assert.match(writer, /inAppKeyboard\.dispose\(\)/);
assert.match(writer, /val password = EditText\(this\)\.apply \{[\s\S]*?TYPE_TEXT_VARIATION_PASSWORD/);
assert.doesNotMatch(writer, /inAppKeyboard\.attach\(password/);

assert.match(notebook, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/);
assert.match(notebook, /toolbarIconButton\("keyboard", "فتح لوحة المفاتيح"\)/);
assert.match(notebook, /inAppKeyboard\.dispose\(\)/);
assert.match(adhkar, /inAppKeyboard\.attachManually\(editor\)/);
assert.match(adhkar, /inAppKeyboard\.showFor\(editor\)/);
assert.match(adhkar, /AnwarKeyboardGlyphView/);
assert.match(adhkar, /inAppKeyboard\.dispose\(\)/);

assert.match(home, /BasicTextField\(/);
assert.match(home, /readOnly = true/);
assert.doesNotMatch(home, /onFocusChanged \{ if \(it\.isFocused\) keyboardVisible = true \}/);
assert.match(home, /size\(36\.dp\)/);
assert.match(home, /DropdownMenu\(\s*expanded = keyboardVisible/);
assert.match(home, /TextFieldValue\(value, TextRange\(value\.length\)\)/);
assert.match(home, /HomeKeyboardKey\(/);
assert.match(home, /AnwarKeyboardLayout\.arabicRows/);
assert.match(home, /AnwarKeyboardLayout\.englishRows/);
assert.match(home, /AnwarKeyboardLayout\.arabicDiacritics/);
assert.match(home, /AnwarKeyboardLayout\.arabicNumberRow/);
assert.match(home, /AnwarKeyboardLayout\.latinNumberRow/);
assert.match(home, /focusManager\.clearFocus\(\)/);
assert.match(home, /HomeKeyboardKey\("تم"/);
assert.match(home, /LocalLayoutDirection provides LayoutDirection\.Ltr/);
assert.doesNotMatch(home, /row\.asReversed\(\)/);
assert.match(home, /emphasized = true/);
assert.match(home, /FontWeight\.Bold/);
assert.match(home, /DropdownMenu\(/);
assert.match(home, /فتح أو إخفاء لوحة مفاتيح البحث/);
assert.match(home, /LocalClipboardManager\.current/);
assert.match(home, /clipboardManager\.setText\(AnnotatedString\(copied\)\)/);
assert.match(home, /clipboardManager\.getText\(\)/);
assert.match(home, /HomeKeyboardKey\("نسخ"/);
assert.match(home, /HomeKeyboardKey\("لصق"/);
assert.doesNotMatch(home, /AndroidView|InputMethodService/);

assert.doesNotMatch(manifest, /android\.view\.inputmethod\.InputMethodService/);
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);
assert.match(gradle, /create\("release"\)/);
assert.match(gradle, /signingConfig = signingConfigs\.getByName\("release"\)/);
assert.match(gradle, /versionCode = 38/);
assert.match(gradle, /versionName = "0\.10\.19"/);

console.log("PASS: Golden Android shared keyboard is local-only and integrated with writing, notebook, table cells, tools, adhkar and home search. Signing identity and release configuration remain present.");
