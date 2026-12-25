import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const notebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const writer = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const writingStore = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt");
const encryptedStore = read("../android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt");
const bridge = read("../android/app/src/main/java/com/anwar/mofakira/AnouarXExternalBridge.kt");
const anouarX = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXActivity.kt");
const anouarXStore = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const physicalLock = read("../android/app/src/main/java/com/anwar/mofakira/NativeSensitiveLock.kt");

assert.match(notebook, /FLAG_SECURE/, "native notebook must block ordinary screen capture");
assert.match(writer, /FLAG_SECURE/, "native writing editor must block ordinary screen capture");
assert.match(anouarX, /FLAG_SECURE/, "standalone AnouarX reader must block ordinary screen capture");

for (const [label, source] of [
  ["notebook keystore", notebook],
  ["private preferences keystore", encryptedStore],
  ["AnouarX catalogue keystore", anouarXStore],
]) {
  assert.match(source, /setIsStrongBoxBacked\\(true\\)/, `${label} must prefer StrongBox on supported devices`);
  assert.match(source, /StrongBoxUnavailableException/, `${label} must handle devices without StrongBox`);
  assert.match(source, /setIsStrongBoxBacked\\(false\\)/, `${label} must retain the normal Android Keystore fallback`);
}

assert.match(physicalLock, /TYPE_ACCELEROMETER/, "physical privacy lock must support face-down detection");
assert.match(physicalLock, /TYPE_PROXIMITY/, "physical privacy lock must support pocket/covered-sensor detection");
assert.match(physicalLock, /CONFIRM_DELAY_MS = 900L/, "sensor lock must require a sustained signal");
assert.doesNotMatch(physicalLock, /deleteEntry|removeSnapshot|clear\\(/, "sensor events must never destroy or clear data");

assert.match(writer, /تصدير العمل إلى AnouarX/, "writer must expose the encrypted AnouarX export action");
assert.match(writer, /saveDraft\\(exitAfterSave = true\\)/, "current editor draft must be saved before leaving the editor");
assert.match(notebook, /NativeWritingStore\\.exportSnapshot\\(this\\)/, "evacuation must include the current encrypted writing draft");
assert.match(notebook, /encodeNotes\\(\\)/, "evacuation must include notebook records and their history");
assert.match(notebook, /ACTION_CREATE_DOCUMENT/, "evacuation must create a user-selected encrypted AnouarX file");
assert.match(notebook, /readBack\\.contentEquals\\(bytes\\)/, "evacuation must read back and compare the saved file bytes");
assert.match(notebook, /decryptSafeAnouarXArchive\\(passwordForWorker, wrapper\\)/, "evacuation must decrypt and validate the archive before saving");
assert.match(notebook, /passwordForWorker = password\\.copyOf\\(\\)/, "background archive work must use a private mutable passphrase copy");
assert.match(notebook, /passwordForWorker\\.fill\\('\\\\u0000'\\)/, "background passphrase copies must be cleared after use");
assert.match(notebook, /verified\\.writingDraftSnapshot == writingSnapshot/, "evacuation must verify the editor draft too");
assert.match(notebook, /إخلاء النسخ المحلية الآن/, "local cleanup must require an explicit second confirmation");

const cleanup = notebook.slice(notebook.indexOf("private fun completeSafeEvacuation"), notebook.indexOf("private fun clearNotebookLocalRecords"));
assert.ok(cleanup.indexOf("NativeWritingStore.removeSnapshot") < cleanup.indexOf("clearNotebookLocalRecords"), "editor draft must be removed only after the archive is verified");
assert.ok(cleanup.indexOf("clearNotebookLocalRecords") < cleanup.indexOf("deleteNotebookKeystoreKeys"), "notebook keys must be removed after encrypted records");
assert.match(cleanup, /currentNotebookSnapshot != expectedNotebookSnapshot/, "cleanup must abort if notebook data changed after verification");
assert.match(cleanup, /currentWritingSnapshot != expectedWritingDraftSnapshot/, "cleanup must abort if the editor draft changed after verification");
assert.match(cleanup, /archiveUri: Uri/, "cleanup is tied to the verified user-selected file, not a shared library ID");

assert.match(writer, /ACTION_CREATE_DOCUMENT/, "writing export must use the Storage Access Framework");
assert.match(writer, /readBack\\.contentEquals\\(bytes\\)/, "writing export must verify the saved encrypted bytes");
assert.match(writer, /encodeAnouarXPassword\\(pass\\)/, "writing export must encode a mutable password buffer");
assert.match(writer, /pass\\.fill\\('\\\\u0000'\\)/, "writing export must clear the password buffer");
assert.match(bridge, /com\\.anwar\\.anwarx/, "handoff targets only the separately installed AnouarX package");
assert.match(bridge, /Intent\\(Intent\\.ACTION_VIEW\\)/, "cross-app document exchange uses an explicit file-view intent");

assert.doesNotMatch(notebook + writer, /AnouarXLibraryStore|NativeAnouarXActivity|com\\.anwar\\.anwarx/, "Memo must not import AnouarX implementation classes or storage");
assert.doesNotMatch(notebook, /store\\.importDocument\\(|store\\.readDocument\\(/, "Memo must not write to or read AnouarX private storage");

assert.match(writingStore, /fun exportSnapshot\\(/, "writing store must expose a validated evacuation snapshot");
assert.match(writingStore, /fun restoreSnapshot\\(/, "writing store must support verified restoration");
assert.match(writingStore, /fun removeSnapshot\\(/, "writing store removal must compare the expected snapshot");

assert.match(anouarX, /استيراد/, "standalone AnouarX retains its own import action");
assert.match(anouarX, /ACTION_OPEN_DOCUMENT/, "standalone AnouarX imports user-selected documents");
assert.match(anouarX, /store\\.importDocument\\(/, "standalone AnouarX alone owns its private document library");
assert.match(anouarX, /store\\.readDocument\\(/, "standalone AnouarX reads documents only from its own store");
assert.match(anouarXStore, /AndroidKeyStore/, "standalone AnouarX owns a separate Keystore-backed catalogue");

console.log("Android physical security and file-only AnouarX separation checks passed.");
