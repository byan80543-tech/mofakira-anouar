import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const store = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockStore.kt");
const patternView = read("android/app/src/main/java/com/anwar/mofakira/NativePatternLockView.kt");
const gate = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const session = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const writer = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const outerGate = read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const archive = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");

// The gesture is a native 3×3 control with the usual skipped-dot midpoint rule.
assert.match(patternView, /class NativePatternLockView/);
assert.match(patternView, /MIN_DOTS = 4/);
assert.match(patternView, /centers\(\)/);
assert.match(patternView, /requestDisallowInterceptTouchEvent\(true\)/);
assert.match(patternView, /val middle = \(\(previousRow \+ nextRow\) \/ 2\)/);
assert.match(patternView, /middle !in selected/);
assert.match(patternView, /onPatternComplete\?\.invoke\(completed\)/);
assert.doesNotMatch(patternView, /EditText|Password|WebView/);

// Only a salted PBKDF2 verifier is stored, inside the Android-Keystore encrypted namespace.
assert.match(store, /PATTERN_FORMAT = "anwar-native-inner-pattern"/);
assert.match(store, /PATTERN_NAMESPACE = "native_app_inner_pattern_v1"/);
assert.match(store, /AnwarEncryptedStore\.write\(context, PATTERN_NAMESPACE, encoded\)/);
assert.match(store, /PBKDF2-HMAC-SHA256/);
assert.match(store, /ITERATIONS = 310_000/);
assert.match(store, /MessageDigest\.isEqual\(expected, actual\)/);
assert.match(store, /pattern\.toSet\(\)\.size == pattern\.size/);
assert.match(store, /Arrays\.fill\(secret, '\\u0000'\)/);
assert.match(store, /PATTERN_LOCKOUT_START_ATTEMPT = 5/);
assert.match(store, /PATTERN_LOCKOUT_MAX_MS = 15 \* 60 \* 1000L/);
assert.match(store, /patternLockoutRemainingMs\(context: Context\)/);
assert.match(store, /registerPatternFailure\(context\)/);
assert.match(store, /clearPatternFailures\(context\)/);

// New users create and confirm a pattern; existing passphrase users migrate after one valid check.
assert.match(gate, /NativePatternLockView\(this\)/);
assert.match(gate, /NativeInnerLockStore\.createPattern\(this, pattern\)/);
assert.match(gate, /NativeInnerLockStore\.verifyPattern\(this, attempt\)/);
assert.match(gate, /NativeInnerLockStore\.verifyLegacy\(this, secret\)/);
assert.match(gate, /Mode\.SETUP_CONFIRM/);
assert.match(gate, /Mode\.VERIFY_PATTERN/);
assert.match(gate, /showPatternCooldown\(\)/);
assert.match(gate, /NativeInnerLockSession\.completeAuthentication\(\)/);
assert.doesNotMatch(gate, /BiometricPrompt|KeyguardManager|createConfirmDeviceCredentialIntent/);

// Locking the writing area does not lock the app home or call the outer credential gate.
assert.match(session, /fun lockWritingSpace\(\)/);
assert.match(session, /sessionUnlocked = false/);
assert.match(session, /previousHost\?\.onInnerLockBackground\(\)/);
const lockAction = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace"));
assert.match(lockAction, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.doesNotMatch(lockAction, /openGate|NativeNotebookActivity|finish\(\)/);
assert.match(main, /card\.copy\(title = "", preview = "", updatedAt = 0L\)/);
assert.match(main, /writingSpaceLocked = true/);
const entry = main.slice(main.indexOf("private fun openWritingWork"));
assert.match(entry, /NativeInnerLockSession\.openGate/);
assert.match(entry, /nextWorkId = id/);
assert.match(main, /onUnlockWritingSpace = \{ unlockWritingSpace\(\) \}/);
assert.match(home, /glyph = HomeGlyph\.SHIELD/);
assert.match(home, /label = "قفل الكتابة"/);
assert.match(home, /writingSpaceLocked ->/);
assert.match(home, /background\(Color\.White\)/);
assert.match(home, /onUnlockWritingSpace/);

// Exiting the editor covers the content first and locks only after the verified save completes.
assert.match(writer, /iconButton\("shield", "قفل الكتابة"/);
assert.match(writer, /privacyCurtain = LinearLayout\(this\)/);
assert.match(writer, /showPrivacyCurtain\(\)/);
assert.match(writer, /fun finishWritingSpace\(\)/);
assert.match(writer, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.match(writer, /NativeWritingLibraryStore\.saveWork\(this, workId/);
assert.match(writer, /حُفظ العمل وتحققنا من قراءته/);
assert.match(writer, /if \(lockOnExit\) finishWritingSpace\(\)/);
assert.match(writer, /scrubEditorForInnerLock\(\)/);
assert.match(writer, /FLAG_SECURE/);

// The phone/device authentication path remains separate and unchanged.
assert.match(outerGate, /NativeInnerLockSession\.lockForAppBackground\(\)/);
assert.match(archive, /BiometricPrompt/);
assert.match(archive, /createConfirmDeviceCredentialIntent/);
assert.match(archive, /BiometricManager\.Authenticators\.DEVICE_CREDENTIAL/);

console.log("PASS: native gesture-pattern verifier, retry delay, writing-only shield, blank cards, verified save-before-lock, and separate Android device gate.");
