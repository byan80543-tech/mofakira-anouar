import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const gate = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const session = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const writer = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const outerGate = read("android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const archive = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");

// The writing shield delegates to Android's own device credential UI.
// It never captures or stores a second, app-created pattern.
assert.match(gate, /class NativeInnerLockActivity : FragmentActivity\(\)/);
assert.match(gate, /KeyguardManager/);
assert.match(gate, /keyguard\.isDeviceSecure/);
assert.match(gate, /BiometricPrompt/);
assert.match(gate, /setAllowedAuthenticators\([\s\S]*?Authenticators\.DEVICE_CREDENTIAL/);
assert.doesNotMatch(gate, /BIOMETRIC_STRONG|BIOMETRIC_WEAK/);
assert.match(gate, /createConfirmDeviceCredentialIntent/);
assert.match(gate, /Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.R/);
assert.match(gate, /onAuthenticationSucceeded/);
assert.match(gate, /completeAndOpen\(\)/);
assert.doesNotMatch(gate, /NativePatternLockView|NativeInnerLockStore|EditText|SETUP_CONFIRM/);
assert.equal(
  existsSync(new URL("../android/app/src/main/java/com/anwar/mofakira/NativePatternLockView.kt", import.meta.url)),
  false,
  "the old app-drawn pattern surface must not remain in the Android source tree"
);

// The writing shield remains local to the writing area and preserves blank cards.
assert.match(session, /fun lockWritingSpace\(\)/);
assert.match(session, /sessionUnlocked = false/);
assert.match(session, /previousHost\?\.onInnerLockBackground\(\)/);
const lockAction = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace"));
assert.match(lockAction, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.doesNotMatch(lockAction, /NativeNotebookActivity|finish\(\)/);
assert.match(main, /card\.copy\(title = "", preview = "", updatedAt = 0L\)/);
assert.match(main, /writingSpaceLocked = true/);
assert.match(main, /onUnlockWritingSpace = \{ unlockWritingSpace\(\) \}/);
assert.match(home, /glyph = HomeGlyph\.SHIELD/);
assert.match(home, /label = "قفل الكتابة"/);
assert.match(home, /writingSpaceLocked ->/);
assert.match(home, /background\(Color\.White\)/);
assert.match(home, /onUnlockWritingSpace/);

// The editor covers content first and locks only after the verified encrypted save.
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

// The outer Android credential gate remains distinct; both use the OS credential.
assert.match(outerGate, /NativeInnerLockSession\.lockForAppBackground\(\)/);
assert.match(archive, /BiometricPrompt/);
assert.match(archive, /createConfirmDeviceCredentialIntent/);
assert.match(archive, /BiometricManager\.Authenticators\.DEVICE_CREDENTIAL/);

console.log("PASS: writing shield uses the real Android device credential; blank cards, verified save-before-lock, and independent writing session remain intact.");
