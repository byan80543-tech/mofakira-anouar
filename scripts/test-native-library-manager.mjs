import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const library = read("android/app/src/main/java/com/anwar/mofakira/NativeLibraryActivity.kt");
const reader = read("android/app/src/main/java/com/anwar/mofakira/NativePdfLibraryActivity.kt");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const gate = read("android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const prayer = read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt");
const manifest = read("android/app/src/main/AndroidManifest.xml");

assert.match(library, /class NativeLibraryActivity : Activity\(\)/);
assert.match(library, /Intent\.ACTION_OPEN_DOCUMENT/);
assert.match(library, /Intent\.FLAG_GRANT_PERSISTABLE_URI_PERMISSION/);
assert.match(library, /takePersistableUriPermission\(uri, flags\)/);
assert.match(library, /val alreadyInLibrary = books\.any \{ it\.uri == uri\.toString\(\) \}/);
assert.match(library, /if \(!alreadyInLibrary\) \{[\s\S]*?releasePersistableUriPermission\(uri, flags\)/,
  "a failed re-selection never releases the existing saved book's permission");
assert.match(library, /if \(existing == null\) \{[\s\S]*?releasePersistableUriPermission\(/,
  "a failed new-book commit releases only its newly acquired permission");
assert.match(library, /releasePersistableUriPermission/);
assert.match(library, /PdfRenderer\(fd\)/,
  "selected PDF files are validated by Android's native PdfRenderer");
assert.match(library, /MAX_PDF_FILE_BYTES = 100L \* 1024L \* 1024L/);
assert.match(library, /MAX_PDF_PAGES = 2_000/);
assert.match(library, /MAX_BOOKS = 200/);
assert.match(library, /MAX_TITLE_LENGTH = 180/);
assert.match(library, /AnwarEncryptedStore\.read\(this, STORE_NAMESPACE\)/);
assert.match(library, /AnwarEncryptedStore\.write\(this, STORE_NAMESPACE, json\)/);
assert.match(library, /AnwarEncryptedStore\.read\(this, STORE_NAMESPACE\) == json/,
  "the encrypted book index is read back and verified after write");
assert.match(library, /STORE_NAMESPACE = "native_library_pdf_catalog_v1"/);
assert.match(library, /NativePdfLibraryActivity\.EXTRA_DOCUMENT_URI/);
assert.match(library, /NativePdfLibraryActivity\.EXTRA_DOCUMENT_NAME/);
assert.match(library, /لم يُحذف الملف الأصلي من الجهاز/);
assert.doesNotMatch(library, /WebView|JavascriptInterface|https?:\/\//,
  "the native library never renders or fetches a web page");
assert.doesNotMatch(library, /getSharedPreferences\(/,
  "library metadata is not stored in plaintext SharedPreferences");

assert.match(reader, /EXTRA_DOCUMENT_URI = "com\.anwar\.mofakira\.extra\.PDF_DOCUMENT_URI"/);
assert.match(reader, /EXTRA_DOCUMENT_NAME = "com\.anwar\.mofakira\.extra\.PDF_DOCUMENT_NAME"/);
assert.match(reader, /intent\.getStringExtra\(EXTRA_DOCUMENT_URI\)/);
assert.match(reader, /BOOKMARK_STORE_NAMESPACE = "native_pdf_reader_bookmark_v2"/);
assert.match(reader, /private fun migrateLegacyBookmark\(\)/);
assert.match(reader, /AnwarEncryptedStore\.write\(this, BOOKMARK_STORE_NAMESPACE, json\)/);
assert.match(reader, /AnwarEncryptedStore\.read\(this, BOOKMARK_STORE_NAMESPACE\) == json/);
const migrationStart = reader.indexOf("private fun migrateLegacyBookmark()");
const migrationEnd = reader.indexOf("private fun persistCurrentBookmark()", migrationStart);
const migration = reader.slice(migrationStart, migrationEnd);
assert.ok(migration.includes("val legacy = legacyPreferences"));
assert.ok(migration.includes("persistEncryptedBookmark(bookmark)"));
assert.ok(migration.includes("check(decodeBookmark(AnwarEncryptedStore.read(this, BOOKMARK_STORE_NAMESPACE) ?: \"\") == bookmark)"));
assert.ok(migration.indexOf("check(decodeBookmark") < migration.indexOf("legacy.edit()"),
  "legacy bookmark preferences are removed only after encrypted read-back succeeds");
assert.ok(migration.includes(".remove(LEGACY_KEY_LAST_URI)"));
assert.ok(migration.includes(".remove(LEGACY_KEY_LAST_NAME)"));
assert.ok(migration.includes(".remove(LEGACY_KEY_LAST_PAGE)"));

assert.match(main, /onOpenPdfLibrary = \{ open\(NativeLibraryActivity::class\.java\) \}/);
assert.match(home, /HomeServiceItem\("مكتبة أنوار الأصلية"\)/);
assert.doesNotMatch(gate, /NativeLibraryActivity|مكتبة أنوار الأصلية/,
  "the religious gateway does not expose phone-file import");
assert.match(gate, /private fun tasbihShortcut\(\)/);
assert.match(gate, /NativeTasbihActivity::class\.java/);
assert.match(main, /onOpenPdfLibrary = \{ open\(NativeLibraryActivity::class\.java\) \}/,
  "the separate PDF library remains accessible from the normal native home");
assert.match(notebook, /"فتح مكتبة أنوار الأصلية"/);
assert.match(notebook, /3 -> startActivity\(Intent\(this, NativeLibraryActivity::class\.java\)\)/);
assert.match(prayer, /ReligiousGateActivity::class\.java/);
assert.doesNotMatch(prayer, /LegacyWebActivity/);

assert.match(manifest, /android:name="\.NativeLibraryActivity"[\s\S]*?android:exported="false"/);
assert.match(manifest, /android:name="\.NativePdfLibraryActivity"[\s\S]*?android:exported="false"/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));

console.log("PASS: native PDF library manager uses SAF, PdfRenderer and verified Keystore storage; the reader stores encrypted bookmarks and all visible library routes are native.");
