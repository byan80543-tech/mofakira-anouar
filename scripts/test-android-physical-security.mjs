import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const notebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const writer = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const writingStore = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt");
const encryptedStore = read("../android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt");
const authWritingStore = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingEncryptedStore.kt");
const privateVault = read("../android/app/src/main/java/com/anwar/mofakira/NativePrivateVaultActivity.kt");
const anouarX = read("../android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt");
const anouarXStore = read("../android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const physicalLock = read("../android/app/src/main/java/com/anwar/mofakira/NativeSensitiveLock.kt");

assert.match(notebook, /FLAG_SECURE/, "native notebook must block ordinary screen capture");
assert.match(writer, /FLAG_SECURE/, "native writing editor must block ordinary screen capture");
assert.match(anouarX, /FLAG_SECURE/, "native AnouarX reader must block ordinary screen capture");

for (const [label, source] of [
  ["notebook keystore", notebook],
  ["private preferences keystore", encryptedStore],
  ["native writing keystore", authWritingStore],
  ["AnouarX catalogue keystore", anouarXStore],
]) {
  assert.match(source, /setIsStrongBoxBacked\(true\)/, `${label} must prefer StrongBox on supported devices`);
  assert.match(source, /StrongBoxUnavailableException/, `${label} must handle devices without StrongBox`);
  assert.match(source, /setIsStrongBoxBacked\(false\)/, `${label} must retain the normal Android Keystore fallback`);
}

assert.match(authWritingStore, /\.setUserAuthenticationRequired\(true\)/);
assert.match(authWritingStore, /setUserAuthenticationParameters\(/);
assert.match(authWritingStore, /AUTH_DEVICE_CREDENTIAL/);
assert.match(authWritingStore, /AUTH_VALIDITY_SECONDS = 300/);
assert.match(writer, /NativeWritingEncryptedStore\.isAuthenticationExpired\(error\)/);
assert.match(writer, /retrySaveAfterStorageAuthentication = true/);
assert.match(writer, /requestStorageKeyAuthentication\(\)/);
assert.match(privateVault, /requestDeviceAuthentication\(/);
assert.match(privateVault, /NativeInnerLockSession\.openGate\(/);
assert.match(physicalLock, /TYPE_ACCELEROMETER/, "physical privacy lock must support face-down detection");
assert.match(physicalLock, /TYPE_PROXIMITY/, "physical privacy lock must support pocket/covered-sensor detection");
assert.match(physicalLock, /CONFIRM_DELAY_MS = 900L/, "sensor lock must require a sustained signal");
assert.doesNotMatch(physicalLock, /deleteEntry|removeSnapshot|clear\(/, "sensor events must never destroy or clear data");

assert.match(writer, /الإخلاء الآمن إلى AnouarX/, "writer menu must expose the safe evacuation action");
assert.match(writer, /saveDraft\(exitAfterSave = true\)/, "current editor draft must be saved before leaving the editor");
assert.match(notebook, /NativeWritingStore\.exportSnapshot\(this\)/, "evacuation must include the current encrypted writing draft");
assert.match(notebook, /encodeNotes\(\)/, "evacuation must include the notebook records and their history");
assert.match(notebook, /store\.importDocument\(/, "evacuation must store the combined archive in AnouarX");
assert.match(notebook, /storedBytes!!\.contentEquals\(archiveBytes!!\)/, "evacuation must verify the stored document bytes");
assert.match(notebook, /decryptSafeAnouarXArchive\(password, storedWrapper\)/, "evacuation must decrypt and validate the saved archive");
assert.match(notebook, /verified\.writingDraftSnapshot == writingSnapshot/, "evacuation must verify the editor draft too");
assert.match(notebook, /إخلاء النسخ المحلية الآن/, "local cleanup must require an explicit second confirmation");

const cleanup = notebook.slice(notebook.indexOf("private fun completeSafeEvacuation"), notebook.indexOf("private fun clearNotebookLocalRecords"));
assert.ok(cleanup.indexOf("NativeWritingStore.removeSnapshot") < cleanup.indexOf("clearNotebookLocalRecords"), "editor draft must be removed only after the archive is verified");
assert.ok(cleanup.indexOf("clearNotebookLocalRecords") < cleanup.indexOf("deleteNotebookKeystoreKeys"), "notebook keys must be removed after encrypted records");
assert.match(cleanup, /currentNotebookSnapshot != expectedNotebookSnapshot/, "cleanup must abort if notebook data changed after verification");
assert.match(cleanup, /currentWritingSnapshot != expectedWritingDraftSnapshot/, "cleanup must abort if the editor draft changed after verification");

assert.match(writingStore, /fun exportSnapshot\(/, "writing store must expose a validated evacuation snapshot");
assert.match(writingStore, /fun restoreSnapshot\(/, "writing store must support verified restoration");
assert.match(writingStore, /fun removeSnapshot\(/, "writing store removal must compare the expected snapshot");

assert.match(anouarX, /استعادة المفكرة/, "AnouarX must expose restoration for native notebook archives");
assert.match(anouarX, /EXTRA_RESTORE_ANOUARX_DOCUMENT_ID/, "AnouarX restoration must route to the native notebook activity");
assert.match(notebook, /decryptSafeAnouarXArchive\(password, wrapper\)/, "native restore must validate the AnouarX archive");
assert.match(notebook, /NativeWritingStore\.restoreSnapshot\(this, archive\.writingDraftSnapshot\)/, "restore must recover the editor draft");
assert.match(notebook, /NATIVE_NOTEBOOK_ARCHIVE_FORMAT/, "native archive must have a versioned, explicit format marker");

console.log("Android physical security and safe AnouarX evacuation checks passed.");
