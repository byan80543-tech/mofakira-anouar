import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const gate = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const session = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const writer = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const writerStore = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt");
const libraryStore = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingLibraryStore.kt");
const encryptedStore = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingEncryptedStore.kt");
const ledger = read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityLedger.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const outerGate = read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");

// The writing area has one authentication gate: Android's own device credential.
assert.match(gate, /class NativeInnerLockActivity : FragmentActivity\(\)/);
assert.match(gate, /keyguard\.isDeviceSecure/);
assert.match(gate, /BiometricPrompt/);
assert.match(gate, /Authenticators\.DEVICE_CREDENTIAL/);
assert.match(gate, /createConfirmDeviceCredentialIntent/);
assert.match(gate, /NativeSecurityLedger\.assertHealthy\(this\)/);
assert.match(gate, /completeAfterDeviceCredential\(\)/);
assert.match(gate, /NativeInnerLockSession\.completeAuthentication\(\)/);
assert.doesNotMatch(gate, /NativeInnerPattern(Store|View)|showPatternGate|handlePattern|PBKDF2|NATIVE_PATTERN_GATE|WRITING_PATTERN_CREATED/,
  "the app must not display, store or verify an additional writing pattern");
assert.match(gate, /LEGACY_PATTERN_NAMESPACE/);
assert.match(gate, /AnwarEncryptedStore\.remove/);
assert.equal(
  existsSync(new URL("../android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternStore.kt", import.meta.url)),
  false,
  "the retired local pattern verifier must be removed"
);
assert.equal(
  existsSync(new URL("../android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternView.kt", import.meta.url)),
  false,
  "the retired local pattern UI must be removed"
);

// The writing data remains protected by Android Keystore and authenticated encryption.
assert.match(encryptedStore, /setUserAuthenticationRequired\(true\)/);
assert.match(encryptedStore, /AUTH_DEVICE_CREDENTIAL/);
assert.match(encryptedStore, /AES\/GCM\/NoPadding/);
assert.match(encryptedStore, /updateAAD\(namespace/);
assert.match(writerStore, /NativeWritingEncryptedStore\.read/);
assert.match(writerStore, /NativeWritingEncryptedStore\.write/);
assert.match(libraryStore, /NativeWritingEncryptedStore\.read/);
assert.match(libraryStore, /NativeWritingEncryptedStore\.write/);
assert.match(libraryStore, /NativeSecurityLedger\.assertHealthy/);

// The security ledger remains fail-closed without collecting user content.
assert.match(ledger, /AnwarShadowLedger\(context\.applicationContext, NAMESPACE\)/);
assert.match(ledger, /verification\.isHealthy\(\)/);
assert.match(notebook, /NativeSecurityLedger\.assertHealthy\(this\)/);
assert.match(outerGate, /NativeInnerLockSession\.lockForAppBackground\(\)/);

// One editor shield saves, masks and locks the writing session. The Golden
// home retains its separate app-wide lock while protected cards stay blank.
assert.match(writer, /iconButton\("shield", "قفل الكتابة وإخفاء الصفحة"/);
assert.match(writer, /fun lockWritingNow\(\)/);
assert.match(writer, /scrubEditorForInnerLock\(\)/);
assert.match(writer, /FLAG_SECURE/);
assert.match(session, /fun lockWritingSpace\(\)/);
assert.match(session, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/);
assert.match(main, /card\.copy\(title = "", preview = "", updatedAt = 0L\)/);
assert.match(main, /private fun lockApp\(\)[\s\S]*?NativeNotebookActivity::class\.java/);
assert.match(home, /label = "قفل المفكرة"/);
assert.match(home, /writingSpaceLocked/);
assert.match(home, /visibleWritingCards/);

console.log("PASS: single Android device-credential gate, Keystore-bound encrypted writing, fail-closed ledger and one save-and-scrub shield.");
