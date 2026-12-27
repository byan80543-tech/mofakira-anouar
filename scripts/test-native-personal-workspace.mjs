import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const page = read("android/app/src/main/java/com/anwar/mofakira/NativePersonalWorkspaceActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const notebookCodec = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookCodec.kt");
const search = read("android/app/src/main/java/com/anwar/mofakira/NativeKnowledgeSearch.kt");
const keyboard = read("android/app/src/main/java/com/anwar/mofakira/AnwarInAppKeyboard.kt");
const workflow = read(".github/workflows/android-validation.yml");

assert.match(manifest, /android:name="\.NativePersonalWorkspaceActivity"[\s\S]*?android:exported="false"/,
  "personal workspace must be a private native Android activity");
assert.match(main, /Intent\(this, NativePersonalWorkspaceActivity::class\.java\)/,
  "all workspace destinations must use the native Activity");
assert.match(main, /onOpenPersonalKnowledge = \{ openWorkspace\(NativePersonalWorkspaceActivity\.PAGE_KNOWLEDGE\) \}/);
assert.match(main, /onOpenPersonalBackup = \{ openWorkspace\(NativePersonalWorkspaceActivity\.PAGE_BACKUP\) \}/);
assert.match(main, /onOpenPersonalSync = \{ openWorkspace\(NativePersonalWorkspaceActivity\.PAGE_SYNC\) \}/);
assert.match(main, /onOpenPersonalAutomation = \{ openWorkspace\(NativePersonalWorkspaceActivity\.PAGE_AUTOMATION\) \}/);
assert.match(main, /onOpenPersonalPublishing = \{ openWorkspace\(NativePersonalWorkspaceActivity\.PAGE_PUBLISHING\) \}/);

for (const [label, glyph] of [
  ["العقل الثاني والبحث", "HomeGlyph.BOOK"],
  ["الحماية والنسخ المشفر", "HomeGlyph.LOCK"],
  ["النقل المشفر بين الأجهزة", "HomeGlyph.RADIO"],
  ["الأتمتة والمهام المحلية", "HomeGlyph.CLOCK"],
  ["التصدير والنشر", "HomeGlyph.ARCHIVE"]
]) {
  assert.ok(home.includes(label) && home.includes(glyph),
    `hamburger menu entry and native icon must exist: ${label}`);
}
assert.match(page, /متاح الآن — نقل مشفر يدوي/,
  "device transfer must be a real user-initiated encrypted export");
assert.match(page, /ليست مزامنة تلقائية ثنائية الاتجاه/,
  "manual encrypted transfer must not be mislabeled as live sync");
assert.match(page, /متاح الآن — تذكير يومي محلي/,
  "the automation page must point to the implemented daily reminder");
assert.match(page, /متاح الآن — PDF و EPUB ونسخة الإنقاذ/,
  "the publishing page must represent the implemented export formats");
assert.match(page, /NativeNotebookActivity\.EXTRA_OPEN_SEARCH_AFTER_AUTH/,
  "knowledge search must pass through Android device authentication");
assert.match(page, /PAGE_BACKUP -> destination\.putExtra\([\s\S]*?EXTRA_OPEN_ENCRYPTED_BACKUP_MENU/,
  "backup page must open only encrypted backup actions after authentication");
assert.match(page, /PAGE_PUBLISHING -> destination\.putExtra\([\s\S]*?EXTRA_OPEN_BOOK_EXPORT_OPTIONS/,
  "publishing page must open the PDF export flow directly after authentication");
assert.match(notebook, /private fun showEncryptedBackupMenu\(\)/,
  "backup destination must contain a focused encrypted import/export dialog");
assert.match(notebook, /private fun showNativeBookExportOptions\(\)/,
  "publishing destination must use the focused native PDF export options");

assert.match(notebook, /searchField = AnwarLockedEditText\(this\)/,
  "search must use the protected in-app text field");
assert.match(notebook, /inAppKeyboard\.attachCompactManually\(searchField\)/,
  "knowledge search must use the compact protected keyboard");
assert.match(notebook, /inAppKeyboard\.showFor\(searchField\)/,
  "the compact search keyboard must open after device authentication");
assert.match(notebook, /tagsInput = AnwarLockedEditText\(this\)/,
  "tags must use the protected in-app text field");
assert.match(notebook, /inAppKeyboard\.attachCompactManually\(tagsInput\)/,
  "metadata tags must use the compact protected keyboard");
assert.match(notebook, /inAppKeyboard\.attachCompact\(passwordInput\)/,
  "backup and device-transfer passphrases must open the compact keyboard");
assert.match(notebook, /confirmInput\?\.let \{ inAppKeyboard\.attachCompact\(it\) \}/,
  "passphrase confirmation must use the same compact keyboard");
assert.match(keyboard, /fun attachCompact\(/);
assert.match(keyboard, /fun attachCompactManually\(/);
assert.match(keyboard, /val compact = field in compactFields/);
assert.match(keyboard, /if \(!compact && !numeric && !english\)/,
  "full writing keyboard keeps its complete diacritics rows");
assert.match(keyboard, /if \(!compact && toolsExpanded\)/,
  "full writing keyboard retains its advanced tools");
assert.match(notebook, /inAppKeyboard\.attachManually\(titleInput, bodyInput\)/,
  "the title and full writing editor remain on the original full keyboard");
assert.match(notebook, /bodyInput\.setOnClickListener \{ inAppKeyboard\.toggleFor\(bodyInput\) \}/,
  "the full writing editor retains its existing keyboard toggle");
assert.match(notebook, /NativeKnowledgeSearch\.matches\(/,
  "the notebook must use the local knowledge search implementation");
assert.match(notebook, /searchQuery = ""[\s\S]{0,180}searchField\.text\?\.clear\(\)/,
  "search query and visible input must be cleared at the lock boundary");
assert.match(notebookCodec, /private fun decodeTags\(array: JSONArray\?\): List<String> \{[\s\S]*?if \(array == null\) return emptyList\(\)/,
  "legacy records without tags must remain readable");
assert.match(notebookCodec, /private fun decodeLinks\(array: JSONArray\?\): List<NoteId> \{[\s\S]*?if \(array == null\) return emptyList\(\)/,
  "legacy records without links must remain readable");
assert.match(notebookCodec, /\.put\("tags", JSONArray\(note\.tags\)\)/);
assert.match(notebookCodec, /\.put\("links", JSONArray\(note\.links\.map \{ it\.value \}\)\)/, "typed NoteId values are converted to strings only at the JSON persistence boundary");
assert.match(notebookCodec, /\.put\("tags", JSONArray\(version\.tags\)\)/);
assert.match(notebookCodec, /\.put\("links", JSONArray\(version\.links\.map \{ it\.value \}\)\)/, "typed history relations preserve the existing string-array archive shape");
const notebookDomain = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookDomain.kt");
assert.match(notebookDomain, /@JvmInline[\s\S]*?value class NoteId/);
assert.match(notebookDomain, /data class NativeNotebookNote[\s\S]*?val id: NoteId/);
assert.match(notebookDomain, /data class NativeNotebookHistoryVersion/);
assert.match(notebookDomain, /val links: List<NoteId>/);
assert.doesNotMatch(notebook, /private data class (?:Note|HistoryVersion)\(/,
  "the Activity must not own the notebook domain models");
assert.match(notebookCodec, /\.put\("id", note\.id\.value\)/);
assert.match(notebookCodec, /private fun decodeTags\(/);
assert.match(notebookCodec, /private fun decodeLinks\(/);
assert.match(notebook, /private fun showRelatedNotes\(/);
assert.match(notebook, /private fun showLinkedNotes\(/);
assert.match(notebook, /suggestedRelatedIds\(/);
assert.match(notebook, /history = \(previous\.history \+ previous\.toHistoryVersion\(\)\)/,
  "link edits must be revisioned");
assert.match(notebook, /links = current\.links\.filterNot \{ it == note\.id \}/,
  "deleting a note must remove dangling relations");
assert.match(notebookCodec, /val validIds = parsed\.mapTo\(HashSet\(\)\)/,
  "portable archive parsing must discard dangling links");
assert.match(notebook, /version\.copy\(links = version\.links\.mapNotNull\(idRemap::get\)\)/,
  "archive merge must remap revision-history references after ID collisions");

assert.match(search, /startsWith\("ال"\)/,
  "Arabic definite-article normalization must be shared by query and content tokens");
assert.match(search, /suggestedRelatedIds\(/);
assert.match(search, /require\(unique\.size <= 12\)/);
assert.doesNotMatch(search, /SharedPreferences|RoomDatabase|SQLiteDatabase|FileOutputStream/,
  "knowledge search must not create a separate plaintext index or store");
assert.match(workflow, /node scripts\/test-native-personal-workspace\.mjs/,
  "the workspace boundary checks must run in Android CI");

console.log("Native personal workspace checks passed: native hamburger routes, private pages, authentication handoff, protected Arabic keyboard, local encrypted knowledge metadata, legacy compatibility, revision history, archive merge remapping and explicit feature states.");
