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
assert.match(main, /NativeInnerLockSession\.lockWritingSpace/);
assert.match(main, /NativeInnerLockSession\.openGate/);
assert.match(main, /NativeInnerLockSession\.recordUserActivity\(this\)/);
assert.match(main, /FLAG_SECURE/);
const homeLock = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace"));
assert.match(homeLock, /NativeInnerLockSession\.lockWritingSpace/);
assert.doesNotMatch(homeLock, /NativeNotebookActivity|EXTRA_UNLOCK_TO_HOME|finish\(\)/,
  "the in-app shield locks the writing space, independently of device authentication");
assert.ok(main.includes("private fun unlockWritingSpace"));
assert.ok(home.includes('label = "قفل الكتابة"'));
assert.ok(home.includes("HomeGlyph.SHIELD"));
assert.ok(home.includes("writingSpaceLocked"));
assert.ok(!home.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(home, /🔒|🔐|🔓/,
  "the one-tap lock uses the native drawn icon, not a keyboard emoji");
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false) }"));
assert.ok(main.includes("Intent(this, NativeWritingActivity::class.java)"));
assert.ok(main.includes("onOpenAnouarX = { openAnouarX() }"));
const anouarXEntry = main.slice(
  main.indexOf("private fun openAnouarX()"),
  main.indexOf("private fun open(")
);
assert.match(anouarXEntry, /open\(NativeAnouarXActivity::class\.java\)/);
assert.doesNotMatch(anouarXEntry, /getLaunchIntentForPackage|SIGNATURE_MATCH|com\.anwar\.anouarx/);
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

assert.ok(innerLock.includes("class NativeInnerLockActivity : FragmentActivity"));
assert.ok(innerLock.includes("KeyguardManager"));
assert.ok(innerLock.includes("keyguard.isDeviceSecure"));
assert.ok(innerLock.includes("BiometricPrompt"));
assert.ok(innerLock.includes("Authenticators.DEVICE_CREDENTIAL"));
assert.doesNotMatch(innerLock, /BIOMETRIC_STRONG|BIOMETRIC_WEAK/);
assert.ok(innerLock.includes("createConfirmDeviceCredentialIntent"));
assert.ok(innerLock.includes("Build.VERSION.SDK_INT >= Build.VERSION_CODES.R"));
assert.doesNotMatch(innerLock, /NativePatternLockView|NativeInnerLockStore|EditText|PBKDF2/,
  "the writing gate must not collect a separate pattern or passphrase");
assert.ok(innerLockSession.includes("IDLE_LOCK_TIMEOUT_MS = 5L * 60L * 1000L"));
assert.ok(innerLockSession.includes("previousHost?.onInnerLockBackground()"));
assert.ok(innerLockSession.includes("fun openGate("));
assert.match(writing, /FLAG_SECURE/);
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
const authWritingStore = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingEncryptedStore.kt");
assert.match(writingLibrary, /NativeWritingEncryptedStore\.read\(/);
assert.match(writingLibrary, /NativeWritingEncryptedStore\.write\(/);
assert.match(writingLibrary, /check\(parseLibrarySnapshot\(readBack\) == entries\)/);
assert.match(authWritingStore, /\.setUserAuthenticationRequired\(true\)/);
assert.match(authWritingStore, /AUTH_VALIDITY_SECONDS = 300/);
assert.match(privateVault, /requestDeviceAuthentication\(/);

console.log("PASS: the writing shield uses Android device credentials; encrypted writing cards and the outer device gate remain protected.");
