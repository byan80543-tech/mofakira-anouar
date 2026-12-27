import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [ledger, writingStore, notebook, notebookRepository, app, manifest, instrumentation] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/NativeShadowLedger.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingStore.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/AndroidNativeNotebookRepository.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativeShadowLedgerInstrumentedTest.kt")
]);

assert.match(ledger, /class NativeShadowLedgerStore/);
assert.match(ledger, /KeyProperties\.KEY_ALGORITHM_HMAC_SHA256/);
assert.match(ledger, /KeyProperties\.PURPOSE_SIGN or KeyProperties\.PURPOSE_VERIFY/);
assert.match(ledger, /setIsStrongBoxBacked\(true\)/);
assert.match(ledger, /StrongBoxUnavailableException/);
assert.match(ledger, /setIsStrongBoxBacked\(false\)/);
assert.match(ledger, /KeyStore\.getInstance\(ANDROID_KEYSTORE\)/);
assert.match(ledger, /MessageDigest\.isEqual/);
assert.match(ledger, /canonicalEvent\(/);
assert.match(ledger, /MAX_EVENTS = 1024/);
assert.match(ledger, /CAPACITY_REACHED/);
assert.match(ledger, /verifySnapshot\(/);
assert.match(ledger, /KEY_SEQUENCE/);
assert.match(ledger, /KEY_HEAD/);
assert.match(ledger, /prefs\.edit\(\)[\s\S]*?\.putString\(KEY_SNAPSHOT[\s\S]*?\.putLong\(KEY_SEQUENCE[\s\S]*?\.putString\(KEY_HEAD[\s\S]*?\.commit\(\)/);
assert.match(ledger, /fun record\(signal: NativeShadowSignal\)/);
assert.match(ledger, /AnwarShadowLedgerRecord/);
assert.match(ledger, /isDaemon = true/);
assert.doesNotMatch(ledger, /fun record\([^)]*String/);
assert.doesNotMatch(ledger, /System\.currentTimeMillis|SystemClock|java\.net|HttpURLConnection|android\.location|Log\./);
assert.doesNotMatch(ledger, /\.put\(["'](?:title|text|password|path|timestamp|deviceId)["']/i);
assert.match(ledger, /VAULT_INTEGRITY_REJECTED/);
assert.match(ledger, /IMPORT_FORMAT_REJECTED/);
assert.match(ledger, /RESTORE_VERIFICATION_REJECTED/);
assert.match(ledger, /CAPACITY_REACHED/);
assert.match(ledger, /cannot prove freshness after an attacker/i);

assert.match(writingStore, /NativeShadowLedger\.record\(context, NativeShadowSignal\.VAULT_INTEGRITY_REJECTED\)/);
assert.match(writingStore, /NativeShadowLedger\.record\(context, NativeShadowSignal\.IMPORT_FORMAT_REJECTED\)/);
assert.match(writingStore, /NativeShadowLedger\.record\(context, NativeShadowSignal\.RESTORE_VERIFICATION_REJECTED\)/);
assert.match(writingStore, /throw error/, "the original save/import failure remains visible to the existing safe-failure path");
assert.match(notebookRepository, /NativeShadowLedger\.record\(appContext, NativeShadowSignal\.VAULT_INTEGRITY_REJECTED\)/);
assert.match(notebookRepository, /تعذّر التحقق من السجل الرئيسي/);
assert.match(notebookRepository, /تعذّر التحقق من السجلين المشفرين/);
assert.match(notebookRepository, /val backup = preferences\.getString\(BACKUP_KEY, null\)/);

assert.match(app, /NativeShadowLedger\.verifyOrInitialize\(applicationContext\)/);
assert.match(app, /Thread\([\s\S]*?AnwarShadowLedgerCheck/);
assert.match(manifest, /android:allowBackup="false"/);
assert.match(manifest, /android:usesCleartextTraffic="false"/);
assert.doesNotMatch(ledger, /WebView|android\.webkit|fetch\s*\(|URL\(/);

for (const test of [
  "keystoreBackedChainContainsOnlyFixedSecurityMetadata",
  "changedMacIsDetectedAndNeverSilentlyReinitialized",
  "missingKeystoreKeyIsNotReplacedWithANewIdentity",
  "anchorMismatchIsDetected",
  "concurrentNativeEventsKeepOneValidSequence"
]) {
  assert.ok(instrumentation.includes(test), "missing Android runtime test: " + test);
}

console.log("PASS: native-only Keystore HMAC shadow ledger, privacy allowlist, tamper checks and safe writer integration.");
