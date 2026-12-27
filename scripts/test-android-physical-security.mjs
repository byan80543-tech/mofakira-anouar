import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const notebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const notebookViewModel = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookViewModel.kt");
const notebookRepository = read("../android/app/src/main/java/com/anwar/mofakira/AndroidNativeNotebookRepository.kt");
const writer = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const writingStore = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt");
const encryptedStore = read("../android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt");
const anouarX = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXActivity.kt");
const anouarXStore = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const physicalLock = read("../android/app/src/main/java/com/anwar/mofakira/NativeSensitiveLock.kt");
const physicalLockPolicy = read("../android/app/src/main/java/com/anwar/mofakira/NativeSensitiveLockPolicy.kt");

assert.ok(notebook.includes("FLAG_SECURE"), "native notebook must block ordinary screen capture");
assert.ok(writer.includes("FLAG_SECURE"), "native writing editor must block ordinary screen capture");
assert.ok(anouarX.includes("FLAG_SECURE"), "standalone AnouarX reader must block ordinary screen capture");

for (const [label, source] of [
  ["notebook keystore", notebookRepository],
  ["private preferences keystore", encryptedStore],
  ["AnouarX catalogue keystore", anouarXStore],
]) {
  assert.ok(source.includes("setIsStrongBoxBacked(true)"), label + " must prefer StrongBox on supported devices");
  assert.ok(source.includes("StrongBoxUnavailableException"), label + " must handle devices without StrongBox");
  assert.ok(source.includes("setIsStrongBoxBacked(false)"), label + " must retain the normal Android Keystore fallback");
}

assert.ok(physicalLock.includes("TYPE_ACCELEROMETER"), "physical privacy lock must support face-down detection");
assert.ok(!physicalLock.includes("TYPE_PROXIMITY"), "proximity readings must not repeatedly relock a hand-held phone");
assert.ok(!physicalLock.includes("proximityCovered"), "covered proximity state must never trigger authentication");
assert.ok(physicalLock.includes("NativeSensitiveLockPolicy"), "sensor lock must delegate to the tested debounce policy");
assert.ok(physicalLockPolicy.includes("confirmationDelayMillis: Long = 900L"), "sensor lock must require a sustained signal");
assert.ok(physicalLockPolicy.includes("faceDownZThreshold: Float = -7.5f"), "sensor lock must only trigger in a stable face-down orientation");
assert.ok(physicalLockPolicy.includes("elapsedRealtimeMillis - startedAt >= confirmationDelayMillis"), "sensor lock must wait for the full confirmation window");
assert.ok(!physicalLock.includes("deleteEntry") && !physicalLock.includes("removeSnapshot") && !physicalLock.includes("clear("), "sensor events must never destroy or clear data");

assert.ok(writer.includes("تصدير العمل إلى AnouarX"), "writer must expose the encrypted AnouarX export action");
assert.ok(writer.includes("saveDraft(exitAfterSave = true)"), "current editor draft must be saved before leaving the editor");
assert.ok(notebook.includes("NativeWritingStore.exportSnapshot(this)"), "evacuation must include the current encrypted writing draft");
assert.ok(notebook.includes("encodeNotes()"), "evacuation must include notebook records and their history");
assert.ok(notebook.includes("Intent.ACTION_CREATE_DOCUMENT"), "evacuation must create a user-selected encrypted AnouarX file");
assert.ok(notebook.includes("readBack.contentEquals(bytes)"), "evacuation must read back and compare the saved file bytes");
assert.ok(notebook.includes("decryptSafeAnouarXArchive(passwordForWorker, wrapper)"), "evacuation must decrypt and validate the archive before saving");
assert.ok(notebook.includes("passwordForWorker = password.copyOf()"), "background archive work must use a private mutable passphrase copy");
assert.ok(notebook.includes("passwordForWorker.fill('\\u0000')"), "background passphrase copies must be cleared after use");
assert.ok(notebook.includes("verified.writingDraftSnapshot == writingSnapshot"), "evacuation must verify the editor draft too");
assert.ok(notebook.includes("إخلاء النسخ المحلية الآن"), "local cleanup must require an explicit second confirmation");

const cleanup = notebook.slice(notebook.indexOf("private fun completeSafeEvacuation"), notebook.indexOf("private fun restoreAnouarXDocument"));
assert.ok(cleanup.indexOf("NativeWritingStore.removeSnapshot") < cleanup.indexOf("notebookViewModel.clearLocalRecords()"), "editor draft must be removed only after the archive is verified");
assert.ok(cleanup.indexOf("notebookViewModel.clearLocalRecords()") < cleanup.indexOf("notebookViewModel.deleteNotebookKeystoreKeys()"), "notebook keys must be removed after encrypted records");
assert.match(notebookViewModel, /suspend fun clearLocalRecords\(\)[\\s\\S]*?withContext\(ioDispatcher\)/, "local notebook cleanup runs on the IO dispatcher");
assert.match(notebookViewModel, /suspend fun deleteNotebookKeystoreKeys\(\)[\\s\\S]*?withContext\(ioDispatcher\)/, "Keystore key deletion runs on the IO dispatcher");
assert.ok(cleanup.includes("currentNotebookSnapshot != expectedNotebookSnapshot"), "cleanup must abort if notebook data changed after verification");
assert.ok(cleanup.includes("currentWritingSnapshot != expectedWritingDraftSnapshot"), "cleanup must abort if the editor draft changed after verification");
assert.ok(!cleanup.includes("AnouarXLibraryStore") && !cleanup.includes("NativeAnouarXActivity"), "cleanup has no shared-library or activity dependency");

assert.ok(writer.includes("Intent.ACTION_CREATE_DOCUMENT"), "writing export must use the Storage Access Framework");
assert.ok(writer.includes("bytes.indices.all { readBack[it] == bytes[it] }"), "writing export must verify bounded saved encrypted bytes");
assert.ok(writer.includes("encodeAnouarXPassword(pass)"), "writing export must encode a mutable password buffer");
assert.ok(writer.includes("pass.fill('\\u0000')"), "writing export must clear the password buffer");
assert.ok(!notebook.includes("com.anwar.anwarx") && !writer.includes("com.anwar.anwarx"), "Memo does not contain the standalone AnouarX package identity");
assert.ok(!notebook.includes("AnouarXExternalBridge") && !writer.includes("AnouarXExternalBridge"), "Memo has no direct runtime bridge to AnouarX");

assert.ok(!notebook.includes("AnouarXLibraryStore") && !writer.includes("AnouarXLibraryStore") && !notebook.includes("NativeAnouarXActivity") && !writer.includes("NativeAnouarXActivity"), "Memo must not import AnouarX implementation classes or storage");
assert.ok(!notebook.includes("store.importDocument(") && !notebook.includes("store.readDocument("), "Memo must not write to or read AnouarX private storage");

assert.ok(writingStore.includes("fun exportSnapshot("), "writing store must expose a validated evacuation snapshot");
assert.ok(writingStore.includes("fun restoreSnapshot("), "writing store must support verified restoration");
assert.ok(writingStore.includes("fun removeSnapshot("), "writing store removal must compare the expected snapshot");

assert.ok(anouarX.includes("استيراد"), "standalone AnouarX retains its own import action");
assert.ok(anouarX.includes("Intent.ACTION_OPEN_DOCUMENT"), "standalone AnouarX imports user-selected documents");
assert.ok(anouarX.includes("store.importDocument("), "standalone AnouarX alone owns its private document library");
assert.ok(anouarX.includes("store.readDocument("), "standalone AnouarX reads documents only from its own store");
assert.ok(anouarXStore.includes("AndroidKeyStore"), "standalone AnouarX owns a separate Keystore-backed catalogue");

console.log("Android physical security and file-only AnouarX separation checks passed.");
