import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const library = read("android/app/src/main/java/com/anwar/mofakira/NativeLibraryActivity.kt");
const reader = read("android/app/src/main/java/com/anwar/mofakira/NativePdfLibraryActivity.kt");
const gate = read("android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const prayer = read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt");
const manifest = read("android/app/src/main/AndroidManifest.xml");

assert.match(library, /class NativeLibraryActivity : Activity\(\)/);
assert.match(library, /Intent\.ACTION_OPEN_DOCUMENT/);
assert.match(library, /Intent\.FLAG_GRANT_PERSISTABLE_URI_PERMISSION/);
assert.match(library, /takePersistableUriPermission\(uri, flags\)/);
assert.match(library, /releasePersistableUriPermission/);
assert.match(library, /if \(!storageAvailable\) \{[\s\S]{0,250}releasePersistableUriPermission/,
  "a failed encrypted catalog write releases the newly acquired document permission");
assert.match(library, /PdfRenderer\(fd\)/, "selected files are validated by Android's native PDF renderer");
assert.match(library, /MAX_PDF_FILE_BYTES = 100L \* 1024L \* 1024L/);
assert.match(library, /MAX_PDF_PAGES = 2_000/);
assert.match(library, /MAX_BOOKS = 200/);
assert.match(library, /AnwarEncryptedStore\.read\(this, STORE_NAMESPACE\)/,
  "the library reads its index through the Android Keystore-backed encrypted store");
assert.match(library, /AnwarEncryptedStore\.write\(this, STORE_NAMESPACE, json\)/,
  "the library persists its index using authenticated encrypted storage");
assert.match(library, /AnwarEncryptedStore\.read\(this, STORE_NAMESPACE\) == json/,
  "the encrypted index is read back and compared after saving");
assert.match(library, /STORE_NAMESPACE = "native_library_pdf_catalog_v1"/);
assert.match(library, /NativePdfLibraryActivity\.EXTRA_DOCUMENT_URI/);
assert.match(library, /NativePdfLibraryActivity\.EXTRA_DOCUMENT_NAME/);
assert.match(library, /لم يُحذف الملف الأصلي من الجهاز/);
assert.doesNotMatch(library, /WebView|JavascriptInterface|https?:\/\//,
  "the native library has no embedded browser or remote file upload");
assert.doesNotMatch(library, /getSharedPreferences\(/,
  "the PDF collection metadata is not stored as plaintext SharedPreferences");

assert.match(reader, /EXTRA_DOCUMENT_URI = "com\.anwar\.mofakira\.extra\.PDF_DOCUMENT_URI"/);
assert.match(reader, /EXTRA_DOCUMENT_NAME = "com\.anwar\.mofakira\.extra\.PDF_DOCUMENT_NAME"/);
assert.match(reader, /intent\.getStringExtra\(EXTRA_DOCUMENT_URI\)/);
assert.match(reader, /preferredName: String\? = null/);
assert.match(reader, /openPdf\(initialUri, restoreLastPage = false/);
assert.match(reader, /PdfRenderer\(descriptor\)/);

assert.match(gate, /NativeLibraryActivity::class\.java/);
assert.match(gate, /مكتبة أنوار الأصلية/);
assert.doesNotMatch(gate, /LegacyWebActivity/,
  "the visible library gateway no longer opens the old web application");
assert.match(notebook, /فتح مكتبة أنوار الأصلية/);
assert.match(notebook, /3 -> startActivity\(Intent\(this, NativeLibraryActivity::class\.java\)\)/);
assert.doesNotMatch(notebook, /startActivity\(Intent\(this, LegacyWebActivity::class\.java\)\)/,
  "the archive's former full-services web route is removed");
assert.match(prayer, /ReligiousGateActivity::class\.java/);
assert.doesNotMatch(prayer, /LegacyWebActivity/,
  "the prayer screen now returns to the native religious gateway");

assert.match(manifest, /android:name="\.NativeLibraryActivity"[\s\S]*?android:exported="false"/,
  "the native library activity is registered as internal to the app");
assert.match(manifest, /android:name="\.LegacyWebActivity"[\s\S]*?android:exported="false"/,
  "the compatibility screen remains private while the migration is incomplete");

console.log("Native library manager checks passed: SAF persistent grants, PDF validation limits, encrypted catalog read-back, native reader routing and retired visible legacy-web routes.");
