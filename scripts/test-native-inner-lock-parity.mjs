import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const patternStore = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternStore.kt");
const patternView = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerPatternView.kt");
const gate = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const session = read("../android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");
const app = read("../android/app/src/main/java/com/anwar/mofakira/AnwarMofakiraApplication.kt");
const appGate = read("../android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt");
const main = read("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const writer = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const home = read("../android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const library = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingLibraryStore.kt");
const encryptedStore = read("../android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt");
const externalNotebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const manifest = read("../android/app/src/main/AndroidManifest.xml");
const web = read("../app-core.js");

assert.match(manifest, /android:name="\.AnwarMofakiraApplication"/);
assert.match(manifest, /android:name="\.NativeInnerLockActivity"/);

assert.match(patternStore, /NAMESPACE = "native_app_inner_pattern_v1"/);
assert.match(patternStore, /AnwarEncryptedStore\.write\(context, NAMESPACE, encoded\)/);
assert.match(patternStore, /PBKDF2-HMAC-SHA256/);
assert.match(patternStore, /ITERATIONS = 310_000/);
assert.match(patternStore, /MessageDigest\.isEqual\(expected, actual\)/);
assert.match(patternStore, /MIN_PATTERN_POINTS = 6/);
assert.match(patternStore, /MAX_PATTERN_POINTS = 9/);
assert.match(patternStore, /pattern\.distinct\(\)\.size == pattern\.size/);
assert.match(patternStore, /NativeInnerLockStore\.verify\(context, passphrase\)/,
  "existing installations can verify the old encrypted passphrase once before choosing a pattern");
assert.match(patternStore, /AnwarEncryptedStore\.remove\(context, LEGACY_NAMESPACE\)/,
  "the old verifier is removed only after the replacement pattern was created");

assert.match(patternView, /class NativeInnerPatternView/);
assert.match(patternView, /0\.\.8/);
assert.match(patternView, /MotionEvent\.ACTION_DOWN/);
assert.match(patternView, /MotionEvent\.ACTION_MOVE/);
assert.match(patternView, /MotionEvent\.ACTION_UP/);
assert.match(patternView, /private fun addNode/);
assert.match(patternView, /midpoint/);

assert.match(gate, /GateMode\.VERIFY_PATTERN/);
assert.match(gate, /GateMode\.CREATE_PATTERN/);
assert.match(gate, /GateMode\.MIGRATE_OLD_PASSPHRASE/);
assert.match(gate, /pendingPattern = pattern\.toList\(\)/);
assert.match(gate, /if \(first != pattern\)/);
assert.match(gate, /NativeInnerPatternStore\.verify\(this, pattern\)/);
assert.match(gate, /NativeInnerPatternStore\.create\(this, pattern\)/);
assert.match(gate, /NativeInnerLockSession\.completeAuthentication\(\)/);
assert.match(gate, /NativeWritingActivity\.EXTRA_WORK_ID, nextWorkId/);
assert.match(gate, /NativeWritingActivity\.EXTRA_OPEN_TOOL_CENTER, openToolCenter/);
assert.doesNotMatch(gate, /BiometricPrompt|KeyguardManager|createConfirmDeviceCredentialIntent/,
  "the writing-space pattern is separate from Android's device credential");

assert.match(session, /IDLE_LOCK_TIMEOUT_MS = 5L \* 60L \* 1000L/);
assert.match(session, /lockWritingSpace\(\)/);
assert.match(session, /openGate\(/);
assert.match(session, /EXTRA_NEXT_WORK_ID/);
assert.match(app, /onActivityStopped\(activity: Activity\)/);
assert.match(app, /lockForAppBackground\(\)/);
assert.match(appGate, /NativeInnerLockSession\.lockForAppBackground\(\)/);

assert.doesNotMatch(main, /NativeInnerLockHost/);
assert.match(main, /NativeWritingLibraryStore\.listLockedCards\(applicationContext\)/);
assert.match(main, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.match(main, /NativeInnerLockSession\.openGate\(/);
assert.match(main, /nextWorkId = id/);
assert.match(main, /openToolCenter = openTools/);
const cardModel = library.match(/data class NativeWritingCard\(([^)]*)\)/);
assert.ok(cardModel, "the locked home card model exists");
assert.match(cardModel[1], /val id: String/);
assert.doesNotMatch(cardModel[1], /title|preview|kind|updatedAt/,
  "the home-facing card model exposes only the opaque work ID");
assert.match(library, /fun listLockedCards\(/);
assert.match(library, /map \{ \(id, _\) -> NativeWritingCard\(id\) \}/);

assert.match(home, /HomeGlyph\.SHIELD/);
assert.match(home, /label = "قفل مكان الكتابة"/);
assert.match(home, /text = "عمل مشفّر"/);
assert.match(home, /Color\.White/);
assert.doesNotMatch(home, /card\.title|card\.preview|card\.kind|formatWritingCardDate|HomeSearchField\(/,
  "locked cards are plain white placeholders without title, excerpt, kind, date or search");

assert.match(writer, /iconButton\("shield", "قفل الكتابة وإخفاء الصفحة"/);
assert.match(writer, /private fun lockWritingNow\(\)/);
assert.match(writer, /saveDraft\(exitAfterSave = true\)/);
assert.match(writer, /private fun finishWritingSpace\(\)/);
assert.match(writer, /scrubEditorForInnerLock\(\)/);
assert.match(writer, /NativeInnerLockSession\.lockWritingSpace\(\)/);
assert.match(writer, /private fun requestExit\(\)/);
assert.match(writer, /override fun onInnerLockBackground\(\)/);
assert.match(writer, /if \(!NativeInnerLockSession\.isUnlocked\(\)\)/);
assert.match(writer, /NativeInnerLockSession\.openGate\(/);
assert.match(encryptedStore, /AES\/GCM\/NoPadding/);
assert.match(encryptedStore, /AndroidKeyStore/);

assert.match(externalNotebook, /BiometricPrompt/);
assert.match(externalNotebook, /createConfirmDeviceCredentialIntent/);
assert.match(web, /const VAULT_IDLE_LOCK_MS=5\*60\*1000/);
assert.match(web, /lockVault\('background'\)/);

console.log("PASS: the separate encrypted six-point writing pattern, legacy migration, one-tap shield, gated work entry and white metadata-free cards are wired; Android device lock remains independent.");
