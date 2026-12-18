import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const session = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");
const gate = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const store = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerLockStore.kt");
const app = read("../android/app/src/main/java/com/anwar/mofakira/AnwarMofakiraApplication.kt");
const main = read("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const writer = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const manifest = read("../android/app/src/main/AndroidManifest.xml");
const externalNotebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const appGate = read("../android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const web = read("../app-core.js");

assert.match(manifest, /android:name="\.AnwarMofakiraApplication"/,
  "the app-wide lifecycle observer must be registered");
assert.match(manifest, /android:name="\.NativeInnerLockActivity"/,
  "the internal passphrase gate must be declared as a native Activity");

assert.match(store, /AnwarEncryptedStore\.write\(context, NAMESPACE, encoded\)/,
  "the legacy inner-lock verifier remains encrypted at rest for safe migration");
assert.match(store, /AnwarEncryptedStore\.write\(context, PATTERN_NAMESPACE, encoded\)/,
  "the new gesture-pattern verifier is encrypted at rest by Android Keystore");
assert.match(store, /PATTERN_FORMAT = "anwar-native-inner-pattern"/);
assert.match(store, /fun createPattern\(context: Context, pattern: IntArray\)/);
assert.match(store, /fun verifyPattern\(context: Context, pattern: IntArray\)/);
assert.match(store, /PBKDF2-HMAC-SHA256/,
  "the inner passphrase must be stretched with PBKDF2-HMAC-SHA256");
assert.match(store, /ITERATIONS = 310_000/,
  "the inner passphrase verifier must use the configured work factor");
assert.match(store, /MessageDigest\.isEqual\(expected, actual\)/,
  "passphrase verification must use constant-time digest comparison");
assert.match(store, /MIN_PASSPHRASE_CHARS = 12/,
  "new internal passphrases must meet the minimum length");

assert.match(gate, /NativeInnerLockStore\.verifyPattern\(this, attempt\)/,
  "the gate must verify the internal gesture pattern");
assert.match(gate, /NativeInnerLockStore\.verifyLegacy\(this, secret\)/,
  "legacy passphrases must still be verified once before migration to a pattern");
assert.match(gate, /Mode\.SETUP_CONFIRM/);
assert.match(gate, /Mode\.VERIFY_PATTERN/);
assert.doesNotMatch(gate, /BiometricPrompt|KeyguardManager|createConfirmDeviceCredentialIntent/,
  "the internal gate must not delegate to the Android device credential prompt");
assert.match(gate, /NativeInnerLockSession\.completeAuthentication\(\)/,
  "a successful internal check must resume the in-app session");
assert.match(gate, /finishAffinity\(\)/,
  "closing the gate must close the protected app task");

assert.match(session, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/,
  "the internal session must auto-lock after five minutes");
assert.match(session, /recordUserActivity\(activity: Activity\)/,
  "trusted user interaction must reset the idle deadline");
assert.match(session, /host\.onInnerLockTimeout\(\)/,
  "idle expiry must call the active private screen to lock");
assert.match(session, /previousHost\?\.onInnerLockBackground\(\)/,
  "backgrounding the whole app must scrub the last private host");
assert.match(session, /gateInProgress/,
  "only one internal gate may be displayed at a time");

assert.match(app, /onActivityStopped\(activity: Activity\)/,
  "app backgrounding must be detected across the whole Activity stack");
assert.match(app, /lockForAppBackground\(\)/,
  "the app-wide lifecycle must lock when no Activity remains started");
assert.match(appGate, /NativeInnerLockSession\.lockForAppBackground\(\)/,
  "reopening through the Android outer gate must still require the independent internal passphrase");
assert.match(session, /if \(SystemClock\.elapsedRealtime\(\) - lastActivityAt >= IDLE_LOCK_TIMEOUT_MS\)/,
  "returning from an internal service after the idle window must not reset the session automatically");

assert.match(main, /class MainActivity : ComponentActivity\(\), NativeInnerLockHost/,
  "the native home must participate in the internal lock session");
const homeLock = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace"));
assert.match(homeLock, /NativeInnerLockSession\.lockWritingSpace/,
  "the home shield must lock the writing space without leaving the home");
assert.doesNotMatch(homeLock, /NativeNotebookActivity/,
  "the home lock button must not call the separate Android device credential gate");
assert.match(main, /NativeInnerLockSession\.recordUserActivity\(this\)/,
  "home interaction must refresh the five-minute timeout");
assert.match(main, /FLAG_SECURE/,
  "the home task must not expose private previews in ordinary screenshots");

assert.match(writer, /class NativeWritingActivity : ComponentActivity\(\), NativeInnerLockHost/,
  "the native editor must participate in the internal lock session");
assert.match(writer, /FLAG_SECURE/,
  "the native editor must keep private writing out of ordinary screenshots");
assert.match(writer, /iconButton\("shield", "قفل الكتابة"/,
  "the editor has a dedicated shield action");
assert.match(writer, /finishWritingSpace\(\)/,
  "leaving the editor locks the writing session after the save path");
assert.match(writer, /privacyCurtain\.visibility = View\.VISIBLE/,
  "the editor is covered immediately while its encrypted draft is verified");
assert.match(writer, /override fun onInnerLockTimeout\(\)/,
  "the editor must handle idle expiration");
assert.match(writer, /if \(dirty\) saveDraft\(\) else completeForegroundInnerLock\(\)/,
  "the editor must save pending changes before showing the internal gate");
assert.match(writer, /innerLockBackgroundPending = true/,
  "a background transition during a save must defer scrubbing until the save completes");
assert.match(writer, /scrubEditorForInnerLock\(\)/,
  "decrypted editor controls must be cleared after a verified save");
assert.match(writer, /NativeWritingLibraryStore\.loadWork\(this, workId\)/,
  "the editor must reload the same saved work after successful internal authentication");
assert.match(writer, /NativeInnerLockSession\.recordUserActivity\(this\)/,
  "editor interaction must refresh the idle deadline");

assert.match(externalNotebook, /BiometricPrompt/,
  "the separate Android credential path must remain available");
assert.match(externalNotebook, /createConfirmDeviceCredentialIntent/,
  "the Android system pattern/PIN/password path must remain distinct");
assert.match(web, /const VAULT_IDLE_LOCK_MS=5\*60\*1000/,
  "the native idle duration must match the web implementation");
assert.match(web, /lockVault\('background'\)/,
  "the web app must continue to lock immediately on background transitions");

console.log("Native gesture-pattern gate, writing-only shield, five-minute timeout, verified draft locking, and outer device-lock separation checks passed.");
