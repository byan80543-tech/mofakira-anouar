import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const activity = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativePdfLibraryActivity.kt", import.meta.url),
  "utf8"
);
const gate = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt", import.meta.url),
  "utf8"
);
const main = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt", import.meta.url),
  "utf8"
);
const home = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt", import.meta.url),
  "utf8"
);
const notebook = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt", import.meta.url),
  "utf8"
);
const manifest = readFileSync(
  new URL("../android/app/src/main/AndroidManifest.xml", import.meta.url),
  "utf8"
);

assert.match(activity, /class NativePdfLibraryActivity : Activity\(\)/);
assert.match(activity, /PdfRenderer\(descriptor\)/,
  "PDF pages are rendered by Android's native PdfRenderer.");
assert.match(activity, /renderer\.openPage\(index\)/);
assert.match(activity, /PdfRenderer\.Page\.RENDER_MODE_FOR_DISPLAY/);
assert.match(activity, /page\.render\(bitmap, null, null/);
assert.match(activity, /Bitmap\.createBitmap\(/);
assert.match(activity, /MAX_BITMAP_PIXELS/,
  "Rendered page bitmaps have an explicit memory ceiling.");
assert.match(activity, /descriptor\.statSize/,
  "Known PDF file sizes are checked before opening a renderer.");
assert.match(activity, /fileSize <= 0L/,
  "PDF files with unknown or empty size are rejected instead of bypassing the file-size limit.");
assert.match(activity, /MAX_PDF_FILE_BYTES = 100L \* 1024L \* 1024L/,
  "The native reader rejects PDFs larger than the documented 100 MiB limit.");
assert.match(activity, /MAX_PDF_PAGES = 2_000/,
  "The native reader rejects pathological page counts before rendering.");
assert.match(activity, /MAX_RENDER_WIDTH = 2400/);
assert.match(activity, /MAX_BITMAP_PIXELS = 8_000_000L/,
  "Each rendered page is bounded to an 8 megapixel bitmap for mid-range Android devices.");

assert.match(activity, /Intent\.ACTION_OPEN_DOCUMENT/);
assert.match(activity, /type = PDF_MIME/);
assert.match(activity, /private const val PDF_MIME = "application\/pdf"/);
assert.match(activity, /takePersistableUriPermission\(uri, grantedFlags\)/,
  "The user-selected document grant can be retained for reopening the same file.");
assert.match(activity, /OpenableColumns\.DISPLAY_NAME/,
  "The local reader displays the selected document name.");
assert.match(activity, /private fun openLastDocument\(\)/);
assert.ok(activity.includes('EXTRA_DOCUMENT_URI = "com.anwar.mofakira.extra.PDF_DOCUMENT_URI"'));
assert.ok(activity.includes('EXTRA_DOCUMENT_NAME = "com.anwar.mofakira.extra.PDF_DOCUMENT_NAME"'));
assert.ok(activity.includes("intent.getStringExtra(EXTRA_DOCUMENT_URI)"));
assert.ok(activity.includes('BOOKMARK_STORE_NAMESPACE = "native_pdf_reader_bookmark_v2"'));
assert.ok(activity.includes("private fun readBookmark(): ReaderBookmark?"));
assert.ok(activity.includes("private fun migrateLegacyBookmark()"));
assert.ok(activity.includes("private fun persistEncryptedBookmark(bookmark: ReaderBookmark)"));
assert.ok(activity.includes("AnwarEncryptedStore.write(this, BOOKMARK_STORE_NAMESPACE, json)"));
assert.ok(activity.includes("AnwarEncryptedStore.read(this, BOOKMARK_STORE_NAMESPACE) == json"));
assert.ok(activity.includes('LEGACY_PREFERENCES_NAME = "anwar_native_pdf_library_v1"'));
const migrationStart = activity.indexOf("private fun migrateLegacyBookmark()");
const migrationEnd = activity.indexOf("private fun persistCurrentBookmark()", migrationStart);
const migration = activity.slice(migrationStart, migrationEnd);
assert.ok(migration.includes("val legacy = legacyPreferences"));
assert.ok(migration.includes("persistEncryptedBookmark(bookmark)"));
assert.ok(migration.includes("check(decodeBookmark(AnwarEncryptedStore.read(this, BOOKMARK_STORE_NAMESPACE) ?: \"\") == bookmark)"));
assert.ok(migration.indexOf("check(decodeBookmark") < migration.indexOf("legacy.edit()"),
  "legacy plaintext bookmark keys are removed only after encrypted read-back succeeds");
assert.ok(migration.includes(".remove(LEGACY_KEY_LAST_URI)"));
assert.ok(migration.includes(".remove(LEGACY_KEY_LAST_NAME)"));
assert.ok(migration.includes(".remove(LEGACY_KEY_LAST_PAGE)"));
assert.doesNotMatch(activity, /preferences\.edit\(\)\.put(String|Int)\(KEY_LAST/,
  "new PDF bookmark updates never write the legacy plaintext preferences");
assert.match(activity, /private fun changePage\(delta: Int\)/);
assert.match(activity, /private fun renderCurrentPage\(\)/);
assert.match(activity, /Executors\.newSingleThreadExecutor\(\)/,
  "Page rendering does not block the main UI thread.");
assert.match(activity, /synchronized\(renderLock\)/,
  "The PDF renderer and file descriptor are serialized while pages render or close.");
assert.match(activity, /private const val MAX_RENDER_WIDTH = 2400/);
assert.match(activity, /private const val MAX_BITMAP_PIXELS = 8_000_000L/);
assert.doesNotMatch(activity, /WebView|JavascriptInterface|http:\/\/|https:\/\//,
  "The local PDF reader has no WebView bridge or remote book fetch.");

assert.doesNotMatch(gate, /NativeLibraryActivity::class\.java|مكتبة أنوار الأصلية/,
  "The religious-services gateway no longer exposes the phone-file library shortcut.");
assert.match(gate, /private fun tasbihShortcut\(\)/);
assert.match(gate, /NativeTasbihActivity::class\.java/,
  "the removed religious-gate library action is replaced by the native Tasbih screen.");
assert.ok(main.includes("onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) }"),
  "the native home still routes to the separate PDF library.");
assert.ok(home.includes('HomeServiceItem("مكتبة أنوار الأصلية")'),
  "the normal home retains its PDF library entry.");
assert.ok(notebook.includes('"فتح مكتبة أنوار الأصلية"'),
  "the saved-work archive retains access to the separate PDF library.");
assert.doesNotMatch(gate, /LegacyWebActivity|openLibraryOptions/,
  "the religious gateway does not expose a legacy web route.");
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.match(manifest, /android:name="\.NativePdfLibraryActivity"[\s\S]*?android:exported="false"/,
  "The native PDF reader is registered as a private Android activity.");
assert.match(manifest, /android:name="\.NativeLibraryActivity"[\s\S]*?android:exported="false"/,
  "The native PDF library manager is registered as a private Android activity.");

console.log("Native local PDF reader, persisted document access, page rendering and library fallback checks passed.");
