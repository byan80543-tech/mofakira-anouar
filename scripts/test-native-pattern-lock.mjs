import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const gate = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const patternStore = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternStore.kt");
const patternView = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternView.kt");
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
const archive = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");

// Android device credential and the independent local pattern are separate gates.
assert.match(gate, /class NativeInnerLockActivity : FragmentActivity\(\)/);
assert.match(gate, /KeyguardManager/);
assert.match(gate, /keyguard\.isDeviceSecure/);
assert.match(gate, /BiometricPrompt/);
assert.match(gate, /setAllowedAuthenticators\([\s\S]*?Authenticators\.DEVICE_CREDENTIAL/);
assert.match(gate, /createConfirmDeviceCredentialIntent/);
assert.match(gate, /NativeSecurityLedger\.assertHealthy\(this\)/);
assert.match(gate, /NativeInnerPatternStore\.verify\(this, pattern\)/);
assert.match(gate, /NativeInnerPatternStore\.create\(this, pattern\)/);
assert.match(gate, /WRITING_PATTERN_CREATED/);
assert.match(gate, /completeAndOpen\(\)/);

assert.match(patternStore, /PBKDF2-HMAC-SHA256/);
assert.match(patternStore, /ITERATIONS = 310_000/);
assert.match(patternStore, /MIN_PATTERN_POINTS = 6/);
assert.match(patternStore, /MessageDigest\.isEqual/);
assert.match(patternStore, /MAX_LOCKOUT_MS/);
assert.match(patternStore, /lockedUntil/);
assert.match(patternView, /MotionEvent\.ACTION_DOWN/);
assert.match(patternView, /MotionEvent\.ACTION_MOVE/);
assert.match(patternView, /MotionEvent\.ACTION_UP/);
assert.match(patternView, /contentDescription/);
assert.equal(
  existsSync(new URL("../android/app/src/main/java/com/anwar/mofakira/NativePatternLockView.kt", import.meta.url)),
  false,
  "the retired legacy pattern surface must not remain in the Android source tree"
);

// The writing area uses a key that the Android Keystore itself gates.
assert.match(encryptedStore, /setUserAuthenticationRequired\(true\)/);
assert.match(encryptedStore, /setUserAuthenticationParameters\([\s\S]*?AUTH_DEVICE_CREDENTIAL/);
assert.match(encryptedStore, /AUTH_VALIDITY_SECONDS = 300/);
assert.match(encryptedStore, /updateAAD\(namespace/);
assert.match(encryptedStore, /removeMatchingLegacyCopy/);
assert.match(writerStore, /NativeWritingEncryptedStore\.read/);
assert.match(writerStore, /NativeWritingEncryptedStore\.write/);
assert.match(libraryStore, /NativeWritingEncryptedStore\.read/);
assert.match(libraryStore, /NativeWritingEncryptedStore\.write/);
assert.match(libraryStore, /NativeSecurityLedger\.assertHealthy/);

// The ledger never accepts user content and stops protected work if its proof fails.
assert.match(ledger, /AnwarShadowLedger\(context\.applicationContext, NAMESPACE\)/);
assert.match(ledger, /verification\.isHealthy\(\)/);
assert.match(ledger, /سجل سلامة الحماية/);
assert.match(notebook, /NativeSecurityLedger\.assertHealthy\(this\)/);
assert.match(notebook, /RECOVERY_RESTORE_VERIFIED/);

// The editor covers content, verifies encrypted save, then scrubs before locking.
assert.match(writer, /iconButton\("shield", "قفل الكتابة وإخفاء الصفحة"/);
assert.match(writer, /fun lockWritingNow\(\)/);
assert.match(writer, /privacyCurtain = LinearLayout\(this\)/);
assert.match(writer, /showPrivacyCurtain\(\)/);
assert.match(writer, /NativeWritingLibraryStore\.saveWork\(this, workId/);
assert.match(writer, /requestStorageKeyAuthentication\(\)/);
assert.match(writer, /isAuthenticationExpired\(error\)/);
assert.match(writer, /scrubEditorForInnerLock\(\)/);
assert.match(writer, /FLAG_SECURE/);

// Existing blank-card privacy, app gate and native archive authentication remain in place.
assert.match(session, /fun lockWritingSpace\(\)/);
assert.match(session, /sessionUnlocked = false/);
assert.match(session, /previousHost\?\.onInnerLockBackground\(\)/);
assert.match(main, /card\.copy\(title = "", preview = "", updatedAt = 0L\)/);
assert.match(main, /writingSpaceLocked = true/);
assert.match(home, /glyph = HomeGlyph\.SHIELD/);
assert.match(home, /label = "قفل الكتابة"/);
assert.match(home, /writingSpaceLocked ->/);
assert.match(outerGate, /NativeInnerLockSession\.lockForAppBackground\(\)/);
assert.match(archive, /BiometricPrompt/);
assert.match(archive, /createConfirmDeviceCredentialIntent/);

console.log("PASS: Android credential + independent pattern + auth-bound writing key + fail-closed shadow ledger + save-and-scrub shield.");
