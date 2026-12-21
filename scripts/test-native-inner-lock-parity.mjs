import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const session = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");
const gate = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const app = read("../android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt");
const main = read("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const writer = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const manifest = read("../android/app/src/main/AndroidManifest.xml");
const externalNotebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const appGate = read("../android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const web = read("../app-core.js");

assert.match(manifest, /android:name="\.NativeSecurityApplication"/);
assert.match(manifest, /android:name="\.NativeInnerLockActivity"/);

// The writing gate is a real OS credential request, with a pre-Android-11 fallback.
assert.match(gate, /class NativeInnerLockActivity : FragmentActivity\(\)/);
assert.match(gate, /keyguard\.isDeviceSecure/);
assert.match(gate, /BiometricPrompt/);
assert.match(gate, /setAllowedAuthenticators\([\s\S]*?Authenticators\.DEVICE_CREDENTIAL/);
assert.doesNotMatch(gate, /BIOMETRIC_STRONG|BIOMETRIC_WEAK/,
  "the inner writing gate must require device credential, not substitute biometrics");
assert.match(gate, /createConfirmDeviceCredentialIntent/);
assert.match(gate, /Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.R/);
assert.match(gate, /onActivityResult/);
assert.match(gate, /resultCode == RESULT_OK/);
assert.match(gate, /NativeInnerLockSession\.completeAuthentication\(\)/);
assert.match(gate, /completeAfterDeviceCredential\(\)/);
assert.match(gate, /NativeSecurityLedger\.assertHealthy\(this\)/);
assert.doesNotMatch(gate, /NativeInnerPatternStore|NativeInnerPatternView|NativePatternLockView|NativeInnerLockStore|EditText|PBKDF2|showPatternGate|handlePattern/,
  "the app must not collect or verify an additional app-owned pattern or passphrase");

assert.match(session, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/);
assert.match(session, /recordUserActivity\(activity: Activity\)/);
assert.match(session, /host\.onInnerLockTimeout\(\)/);
assert.match(session, /previousHost\?\.onInnerLockBackground\(\)/);
assert.match(session, /gateInProgress/);

assert.match(app, /onActivityStopped\(activity: Activity\)/);
assert.match(app, /lockForAppBackground\(\)/);
assert.match(appGate, /NativeInnerLockSession\.lockForAppBackground\(\)/);

assert.match(main, /class MainActivity : ComponentActivity\(\), NativeInnerLockHost/);
// The Golden home lock remains the independent app-wide notebook/device gate.
// The inner writer shield and its timeout mask only the protected work cards.
const homeLock = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace"));
assert.match(homeLock, /NativeNotebookActivity::class\.java/);
assert.match(homeLock, /NativeNotebookActivity\.EXTRA_UNLOCK_TO_HOME/);
assert.doesNotMatch(homeLock, /NativeInnerLockSession\.lockWritingSpace/);
assert.match(main, /NativeInnerLockSession\.recordUserActivity\(this\)/);
assert.match(main, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.match(main, /card\.copy\(title = "", preview = "", updatedAt = 0L\)/);
assert.match(main, /NativeWritingLibraryStore\.listWorks\(applicationContext\)/);
assert.match(main, /FLAG_SECURE/);

assert.match(writer, /class NativeWritingActivity : ComponentActivity\(\), NativeInnerLockHost/);
assert.match(writer, /FLAG_SECURE/);
const topToolbar = writer.slice(
  writer.indexOf("private fun buildTopToolbar()"),
  writer.indexOf("private fun buildBottomDock()")
);
assert.match(topToolbar, /iconButton\("back", "العودة"/,
  "The editor must retain a separate back-to-home control."
);
assert.match(topToolbar, /iconButton\("shield", "قفل الكتابة وإخفاء الصفحة"[\s\S]*?lockWritingNow\(\)/,
  "The single shield must invoke the dedicated save-and-lock action."
);
assert.equal(
  [...topToolbar.matchAll(/iconButton\("shield"/g)].length,
  1,
  "The editor toolbar must not contain a second shield that only exits."
);
assert.match(writer, /finishWritingSpace\(\)/);
assert.match(writer, /privacyCurtain\.visibility = View\.VISIBLE/);
assert.match(writer, /override fun onInnerLockTimeout\(\)/);
assert.match(writer, /if \(dirty\) saveDraft\(\) else completeForegroundInnerLock\(\)/);
assert.match(writer, /innerLockBackgroundPending = true/);
assert.match(writer, /scrubEditorForInnerLock\(\)/);
assert.match(writer, /NativeWritingLibraryStore\.loadWork\(this, workId\)/);
assert.match(writer, /NativeInnerLockSession\.recordUserActivity\(this\)/);

assert.match(externalNotebook, /BiometricPrompt/);
assert.match(externalNotebook, /createConfirmDeviceCredentialIntent/);
assert.match(web, /const VAULT_IDLE_LOCK_MS=5\*60\*1000/);
assert.match(web, /lockVault\('background'\)/);

console.log("Native system-credential writing gate, writing-only shield, five-minute timeout, and verified draft locking checks passed.");
