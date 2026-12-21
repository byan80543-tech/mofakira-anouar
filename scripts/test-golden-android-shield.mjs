import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const lock = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockActivity.kt");
const writer = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const encrypted = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingEncryptedStore.kt");
const ledger = read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityLedger.kt");
const shadow = read("android/anwarx/src/main/java/com/anwar/anwarx/AnwarShadowLedger.java");
const anouarx = read("android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt");
const library = read("android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const pdfLibrary = read("android/app/src/main/java/com/anwar/mofakira/NativeLibraryActivity.kt");
const pdfReader = read("android/app/src/main/java/com/anwar/mofakira/NativePdfLibraryActivity.kt");
const fingerprint = read("android/app/src/main/java/com/anwar/mofakira/NativeBuildFingerprint.kt");
const recovery = read("android/app/src/main/java/com/anwar/mofakira/AnouarXRecoveryActivity.kt");
const networkPolicy = read("android/app/src/main/java/com/anwar/mofakira/NativeNetworkPolicy.kt");
const gradle = read("android/app/build.gradle.kts");

assert.match(manifest, /android:allowBackup="false"/);
assert.match(manifest, /android:usesCleartextTraffic="false"/);
assert.match(manifest, /android:name="\.NativeAnouarXActivity"/);
assert.match(manifest, /android:permission="com\.anwar\.anouarx\.permission\.RECOVERY"/);
assert.doesNotMatch(manifest, /android:name="\.LegacyWebActivity"/);

assert.match(lock, /BiometricManager\.Authenticators\.DEVICE_CREDENTIAL/);
assert.match(lock, /completeAfterDeviceCredential/);
assert.match(lock, /NativeSecurityLedger\.assertHealthy/);
assert.doesNotMatch(lock, /NativeInnerPatternStore|NativeInnerPatternView|PBKDF2|showPatternGate|handlePattern|WRITING_PATTERN_CREATED|NATIVE_PATTERN_GATE/,
  "the golden writing gate must rely on the Android credential only");

assert.match(encrypted, /setUserAuthenticationRequired\(true\)/);
assert.match(encrypted, /AUTH_DEVICE_CREDENTIAL/);
assert.match(encrypted, /AES\/GCM\/NoPadding/);
assert.match(encrypted, /updateAAD\(namespace/);
assert.match(writer, /lockWritingNow\(\)/);
assert.match(writer, /requestStorageKeyAuthentication\(\)/);
const topToolbar = writer.slice(
  writer.indexOf("private fun buildTopToolbar()"),
  writer.indexOf("private fun buildBottomDock()")
);
assert.match(topToolbar, /iconButton\("back", "العودة"/,
  "The editor must retain a distinct navigation control."
);
assert.equal(
  [...topToolbar.matchAll(/iconButton\("shield"/g)].length,
  1,
  "The writing toolbar must expose exactly one shield; a duplicate exit shield is redundant."
);
assert.match(writer, /scrubEditorForInnerLock\(\)/);
const saveDraftBody = writer.slice(
  writer.indexOf("private fun saveDraft("),
  writer.indexOf("private fun hasPersistableContent()")
);
const reauthSuccessStart = saveDraftBody.indexOf("if (storageReauthSaveInProgress)");
assert.notEqual(reauthSuccessStart, -1, "The successful save path must handle storage re-authentication.");
const reauthSuccessBlock = saveDraftBody.slice(
  reauthSuccessStart,
  saveDraftBody.indexOf("if (revision == saveRevision)", reauthSuccessStart)
);
assert.ok(reauthSuccessBlock.includes("storageReauthSaveInProgress = false"));
assert.ok(reauthSuccessBlock.includes("hidePrivacyCurtain()"),
  "A successful save after Keystore re-authentication must remove the privacy curtain."
);

assert.match(ledger, /AnwarShadowLedger\(context\.applicationContext, NAMESPACE\)/);
assert.match(ledger, /verification\.isHealthy\(\)/);
for (const event of ["WRITING_SAVE_VERIFIED", "RECOVERY_EXPORT_VERIFIED", "RECOVERY_RESTORE_VERIFIED", "WRITING_PATTERN_CREATED", "ANOUARX_IMPORT_VERIFIED"]) {
  assert.ok(shadow.includes(event), "Missing shadow event: " + event);
}
assert.match(anouarx, /NativeSecurityLedger\.assertHealthy/);
assert.match(anouarx, /NativeAnouarXIntentPolicy\.isSupportedDocumentUri/);
assert.match(anouarx, /MAX_DOCUMENT_BYTES/);
assert.match(library, /context\.getFilesDir\(\)/);
assert.match(library, /validateId/);
assert.match(library, /writeDocumentAtomically/);
assert.match(notebook, /NativeSecurityLedger\.assertHealthy\(this\)/);
assert.match(notebook, /readLimited\(input, MAX_PORTABLE_FILE_BYTES\)/);
assert.match(pdfLibrary, /NativeAnouarXIntentPolicy\.isSupportedDocumentUri/);
assert.match(pdfLibrary, /PDF_REFERENCE_SAVED/);
assert.match(pdfReader, /NativeAnouarXIntentPolicy\.isSupportedDocumentUri/);
assert.match(pdfReader, /MAX_PDF_FILE_BYTES/);
assert.match(pdfReader, /MAX_PDF_PAGES/);
assert.match(pdfLibrary, /NativeInnerLockHost/);
assert.match(pdfLibrary, /NativeInnerLockSession\.openGate/);
assert.match(pdfLibrary, /onInnerLockBackground/);
assert.match(pdfLibrary, /onInnerLockGateCancelled/);
assert.match(pdfLibrary, /books\.clear\(\)/);
assert.match(pdfLibrary, /NativeSecurityLedger\.assertHealthy/);
assert.match(pdfReader, /NativeInnerLockHost/);
assert.match(pdfReader, /NativeInnerLockSession\.openGate/);
assert.match(pdfReader, /onInnerLockBackground/);
assert.match(pdfReader, /onInnerLockGateCancelled/);
assert.match(pdfReader, /pageImage\.setImageDrawable\(null\)/);
assert.match(pdfReader, /NativeSecurityLedger\.assertHealthy/);
assert.match(pdfReader, /NativeSecurityLedger\.record/);
assert.match(anouarx, /if \(count == 0\)/);
assert.match(recovery, /if \(count == 0\)/);

assert.match(networkPolicy, /isAllowedUpdateMetadata/);
assert.match(networkPolicy, /isAllowedAudioCatalog/);
assert.match(networkPolicy, /isAllowedAudioMedia/);
assert.match(networkPolicy, /readUtf8Bounded/);
assert.match(fingerprint, /MessageDigest\.getInstance\("SHA-256"\)/);
assert.match(gradle, /ANWAR_SOURCE_REVISION/);
assert.match(gradle, /ANWAR_BUILD_RUN_ID/);
assert.match(gradle, /versionCode = 24/);
assert.match(gradle, /versionName = "0\.10\.5"/,
  "the Golden package version and identity remain unchanged by the security integration");
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);

console.log("PASS: native golden shield contracts; no web/TWA source is modified by this test.");
