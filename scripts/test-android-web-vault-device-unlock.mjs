import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const gate = read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const notebookRepository = read("android/app/src/main/java/com/anwar/mofakira/AndroidNativeNotebookRepository.kt");
const encryptedStore = read("android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt");
const writing = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");

// The retired WebView home must not be part of the installed Android app.
assert.doesNotMatch(main, /LegacyWebActivity|onOpenFullExperience/);
assert.doesNotMatch(home, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(writing, /LegacyWebActivity/);
await assert.rejects(
  fs.promises.readFile(new URL("../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt", import.meta.url)),
  (error) => error && error.code === "ENOENT",
  "the retired LegacyWebActivity source must remain deleted"
);

// A single app launcher requires Android's existing pattern/PIN/password gate.
assert.ok(manifest.includes('android:name=".NativeAppGateActivity"'));
assert.ok(manifest.includes("android.intent.action.MAIN"));
assert.ok(manifest.includes("android.intent.category.LAUNCHER"));
assert.equal((manifest.match(/android.intent.category.LAUNCHER/g) || []).length, 1);
assert.match(gate, /NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME/);
assert.match(gate, /startActivity/);
assert.doesNotMatch(main, /openSavedWorks/);
assert.ok(main.includes("onOpenNotebook = { openPrimaryWriting(openTools = false) }"));
const writingEntry = main.slice(main.indexOf("private fun openPrimaryWriting"), main.length);
assert.match(writingEntry, /Intent\(this, NativeNotebookActivity::class\.java\)/,
  "the writing destination must be the encrypted notebook behind the device gate");
assert.match(writingEntry, /NativeNotebookActivity\.EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH/,
  "the advanced editor opens only through the authenticated fresh-card route");
assert.doesNotMatch(writingEntry, /EXTRA_OPEN_WRITING_AFTER_AUTH|NativeWritingActivity\.EXTRA_OPEN_TOOL_CENTER/,
  "the home shortcut cannot restore the standalone sticky draft");
assert.match(main, /onLockApp = \{ lockApp\(\) \}/);
assert.match(main, /private fun lockApp\(\)/);
assert.match(main, /Intent\(this, NativeNotebookActivity::class\.java\)/);
assert.match(main, /putExtra\(NativeNotebookActivity\.EXTRA_UNLOCK_TO_HOME, true\)/);
assert.match(main, /private fun lockApp\(\)[\s\S]*?finish\(\)/,
  "the home lock leaves the unlocked home before asking Android to authenticate");
assert.ok(home.includes('label = "قفل المفكرة"'));
assert.ok(home.includes("HomeGlyph.LOCK"));
assert.ok(!home.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(home, /🔒|🔐|🔓/,
  "the one-tap lock uses the native drawn icon, not a keyboard emoji");
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false, createNewNote = true) }"));
assert.ok(main.includes("NativeNotebookActivity.EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, true"));
assert.ok(notebook.includes("rootContent.post { showEditor(null) }"));
assert.ok(main.includes("Intent(this, NativeNotebookActivity::class.java)"));
assert.ok(!main.includes("AnouarXExternalBridge") && !main.includes("NativeAnouarXActivity"));
assert.ok(!main.includes("NativeAnouarXActivity"));
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.match(home, /HomeDrawerRow/);
assert.ok(home.includes("HomeGlyph.MENU"));
assert.doesNotMatch(home, /HomeLandingAction|HomeServicesLauncher|label = "المفكرة"/);
assert.ok(notebook.includes("private fun authenticateBeforeOpening()"));
assert.match(notebook, /unlockToHome/);
assert.ok(notebook.includes("Intent(this, MainActivity::class.java)"));
assert.ok(notebook.includes("if (openWritingAfterAuth)"));
assert.match(notebook, /if \(openAdvancedCardWriterAfterAuth\)[\s\S]*?showEditor\(null, openAdvancedWriter = true\)/,
  "the protected notebook starts the advanced editor only after successful authentication");
assert.match(notebook, /EXTRA_ARCHIVE_ONLY/);
assert.ok(notebook.includes("if (archiveOnly) addButton.visibility = View.GONE"));
assert.ok(notebook.includes("if (!archiveOnly) setOnClickListener { showEditor(note) }"));

assert.match(notebook, /ensureAuthBoundKeystoreKey\(\)/);
assert.match(notebookRepository, /private fun ensureAuthBoundKeystoreKeyInternal\(\)/);
assert.match(notebook, /BiometricManager\.Authenticators\.DEVICE_CREDENTIAL/);
assert.match(notebookRepository, /setUserAuthenticationRequired\(true\)/);
assert.match(notebookRepository, /setUserAuthenticationParameters\(/);
assert.match(notebook, /openAfterDeviceAuthentication\(\)/);
assert.match(notebook, /REQUEST_DEVICE_UNLOCK/);
assert.match(notebook, /notes\.clear\(\)/,
  "the native archive clears in-memory note content when the activity is backgrounded");
assert.match(notebook, /FLAG_SECURE/);
assert.match(encryptedStore, /AES\/GCM\/NoPadding/);
assert.match(encryptedStore, /AndroidKeyStore/);
assert.match(notebookRepository, /setUserAuthenticationRequired\(true\)/);

// Writing drafts are separately encrypted and read back before being considered saved.
const writingRepository = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingRepository.kt");
assert.match(writing, /writingViewModel\.loadDraft/);
assert.match(writing, /writingViewModel\.saveDraft/);
assert.match(writingRepository, /NativeWritingStore\.load\(appContext\)/);
assert.match(writingRepository, /NativeWritingStore\.save\(/);
assert.match(writing, /NativeWritingClassifier\.resolve/);

console.log("PASS: legacy WebView home is retired; the protected native archive remains device-authenticated and encrypted.");
