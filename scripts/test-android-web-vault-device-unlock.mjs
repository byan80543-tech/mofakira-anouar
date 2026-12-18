import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const gate = read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const encryptedStore = read("android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt");
const privateVault = read("android/app/src/main/java/com/anwar/mofakira/NativePrivateVaultActivity.kt");
const privateVaultStore = read("android/app/src/main/java/com/anwar/mofakira/NativePrivateVaultStore.kt");
const writing = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const innerLock = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const innerLockStore = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockStore.kt");
const innerPatternStore = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternStore.kt");
const innerPatternView = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternView.kt");
const innerLockSession = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");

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
assert.ok(manifest.includes('android:name=".AnwarMofakiraApplication"'));
assert.ok(manifest.includes('android:name=".NativeInnerLockActivity"'));
assert.ok(manifest.includes('android:name=".NativeAppGateActivity"'));
assert.ok(manifest.includes("android.intent.action.MAIN"));
assert.ok(manifest.includes("android.intent.category.LAUNCHER"));
assert.equal((manifest.match(/android.intent.category.LAUNCHER/g) || []).length, 1);
assert.match(gate, /NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME/);
assert.match(gate, /NativeInnerLockSession\.lockForAppBackground\(\)/);
assert.match(gate, /startActivity/);
assert.doesNotMatch(main, /openSavedWorks|onOpenNotebook|EXTRA_OPEN_WRITING_AFTER_AUTH/);
assert.match(main, /onLockApp = \{ lockApp\(\) \}/);
assert.match(main, /private fun lockApp\(\)/);
assert.match(main, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.match(main, /NativeWritingLibraryStore\.listLockedCards\(applicationContext\)/);
assert.match(main, /nextWorkId = id/);
assert.match(main, /openToolCenter = openTools/);
assert.match(main, /NativeInnerLockSession\.openGate\(/);
assert.match(main, /FLAG_SECURE/);
const homeLock = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun openPrivateVault"));
assert.match(homeLock, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.ok(home.includes('label = "قفل مكان الكتابة"'));
assert.ok(home.includes("HomeGlyph.SHIELD"));
assert.ok(home.includes('text = "عمل مشفّر"'));
assert.doesNotMatch(home, /card\.title|card\.preview|card\.kind|formatWritingCardDate|HomeGlyph\.LOCK/);
assert.doesNotMatch(home, /🔒|🔐|🔓/,
  "the one-tap lock uses the native drawn icon, not a keyboard emoji");
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false) }"));
assert.match(main, /NativeInnerLockSession\.openGate\(/);
assert.match(main, /nextWorkId = id/);
assert.match(innerLock, /NativeWritingActivity\.EXTRA_WORK_ID, nextWorkId/);
assert.ok(main.includes("onOpenAnouarX = { open(NativeAnouarXActivity::class.java) }"));
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.doesNotMatch(home, /HomeLandingAction|HomeServicesLauncher|onOpenNotebook|label = "المفكرة"/);
assert.ok(notebook.includes("private fun authenticateBeforeOpening()"));
assert.match(notebook, /unlockToHome/);
assert.ok(notebook.includes("Intent(this, MainActivity::class.java)"));
assert.ok(notebook.includes("if (openWritingAfterAuth)"));
assert.match(notebook, /EXTRA_ARCHIVE_ONLY/);
assert.ok(notebook.includes("if (archiveOnly) addButton.visibility = View.GONE"));
assert.ok(notebook.includes("if (!archiveOnly) setOnClickListener { showEditor(note) }"));

assert.match(innerLock, /NativeInnerPatternStore\.verify\(this, pattern\)/);
assert.match(innerLock, /NativeInnerPatternStore\.create\(this, pattern\)/);
assert.match(innerLock, /pendingPattern = pattern\.toList\(\)/);
assert.doesNotMatch(innerLock, /BiometricPrompt|KeyguardManager|createConfirmDeviceCredentialIntent/,
  "the in-app writing pattern must not call Android's system device credential prompt");
assert.match(innerPatternStore, /AnwarEncryptedStore\.write\(context, NAMESPACE, encoded\)/);
assert.match(innerPatternStore, /PBKDF2-HMAC-SHA256/);
assert.match(innerPatternStore, /MessageDigest\.isEqual\(expected, actual\)/);
assert.match(innerPatternStore, /MIN_PATTERN_POINTS = 6/);
assert.match(innerPatternView, /class NativeInnerPatternView/);
assert.match(innerPatternView, /MotionEvent\.ACTION_MOVE/);
assert.match(innerPatternStore, /NativeInnerLockStore\.verify\(context, passphrase\)/,
  "old passphrase installations can migrate to a new pattern");
assert.match(innerLockStore, /AnwarEncryptedStore\.write\(context, NAMESPACE, encoded\)/);
assert.match(innerLockSession, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/);
assert.match(innerLockSession, /previousHost\?\.onInnerLockBackground\(\)/);
assert.match(writing, /override fun onInnerLockTimeout\(\)/);
assert.match(writing, /completeForegroundInnerLock\(\)/);
assert.match(writing, /scrubEditorForInnerLock\(\)/);
assert.match(notebook, /ensureAuthBoundKeystoreKey\(\)/);
assert.match(notebook, /BiometricManager\.Authenticators\.DEVICE_CREDENTIAL/);
assert.match(notebook, /setUserAuthenticationRequired\(true\)/);
assert.match(notebook, /setUserAuthenticationParameters\(/);
assert.match(notebook, /openAfterDeviceAuthentication\(\)/);
assert.match(notebook, /REQUEST_DEVICE_UNLOCK/);
assert.match(notebook, /notes\.clear\(\)/,
  "the native archive clears in-memory note content when the activity is backgrounded");
assert.match(notebook, /FLAG_SECURE/);
assert.match(encryptedStore, /AES\/GCM\/NoPadding/);
assert.match(encryptedStore, /AndroidKeyStore/);
assert.ok(manifest.includes('android:name=".NativePrivateVaultActivity"'));
assert.match(privateVaultStore, /HmacSHA256/);
assert.match(privateVaultStore, /AES\/GCM\/NoPadding/);
assert.match(privateVaultStore, /moveWorkToPrivateVault/);
assert.match(privateVaultStore, /restoreWorkFromPrivateVault/);
assert.doesNotMatch(privateVault, /createConfirmDeviceCredentialIntent|BiometricPrompt/);
assert.match(privateVault, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/);
assert.match(privateVault, /Handler\(Looper\.getMainLooper\(\)\)/);
assert.match(privateVault, /override fun onUserInteraction\(\)/);
assert.match(privateVault, /clearUnlockedSession\(/);
assert.match(privateVault, /workPreviewDialog\?\.dismiss\(\)/);
assert.match(privateVault, /!unlocked \|\| session !== active/);
assert.match(privateVault, /clearUnlockedSession\(/);
assert.match(privateVault, /قُفلت الخزنة عند انتقال التطبيق إلى الخلفية/);
assert.match(privateVault, /انتهت مدة الجلسة الخاصة/);
assert.match(privateVaultStore, /MIN_NEW_PASSPHRASE_CHARS = 12/);
assert.match(privateVaultStore, /MIN_LEGACY_PASSPHRASE_CHARS = 10/);
assert.match(privateVault, /NativePrivateVaultStore\.unlock/);
assert.match(privateVault, /NativePrivateVaultStore\.create/);
assert.match(home, /onMoveWorkToPrivateVault/);
assert.match(main, /NativePrivateVaultActivity/);
assert.match(notebook, /setUserAuthenticationRequired\(true\)/);

// Each writing card has its own ID; autosaves update only that work in the
// authenticated encrypted collection and are read back before being accepted.
assert.match(writing, /NativeWritingLibraryStore\.loadWork\(this, workId\)/);
assert.match(writing, /NativeWritingLibraryStore\.saveWork\(this, workId/);
assert.match(writing, /NativeWritingClassifier\.resolve/);
const writingLibrary = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingLibraryStore.kt");
assert.match(writingLibrary, /data class NativeWritingCard\(val id: String\)/);
assert.match(writingLibrary, /fun listLockedCards\(/);
const lockedCardLoader = writingLibrary.slice(
  writingLibrary.indexOf("fun listLockedCards"),
  writingLibrary.indexOf("fun loadWork")
);
assert.match(lockedCardLoader, /NativeWritingCard\(id\)/);
assert.doesNotMatch(lockedCardLoader, /NativeWritingCard\(id,|title =|preview =|kind =/,
  "the home receives only an opaque identifier for each blank card");
assert.match(writing, /iconButton\("shield", "قفل الكتابة وإخفاء الصفحة"/);
assert.match(writing, /private fun finishWritingSpace\(\)/);
assert.match(writing, /saveDraft\(exitAfterSave = true\)/);
assert.match(writingLibrary, /AnwarEncryptedStore\.read\(context, NativeWritingStore\.NAMESPACE\)/);
assert.match(writingLibrary, /AnwarEncryptedStore\.write\(context, NativeWritingStore\.NAMESPACE, encoded\)/);
assert.match(writingLibrary, /check\(parseLibrarySnapshot\(readBack\) == entries\)/);

console.log("PASS: encrypted writing pattern, blank cards, one-tap shield, private archive vault and outer Android device credential remain separate.");
