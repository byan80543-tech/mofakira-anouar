import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");
const recoveryStore = read("android/anwarx/src/main/java/com/anwar/anwarx/AnouarXRecoveryStore.java");
const recoveryProvider = read("android/anwarx/src/main/java/com/anwar/anwarx/AnouarXRecoveryProvider.java");
const memoLibrary = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingLibraryStore.kt");
const recoveryClient = read("android/app/src/main/java/com/anwar/mofakira/AnouarXRecoveryClient.kt");
const mainActivity = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const recoveryActivity = read("android/app/src/main/java/com/anwar/mofakira/AnouarXRecoveryActivity.kt");
const memoManifest = read("android/app/src/main/AndroidManifest.xml");
const anouarxManifest = read("android/anouarx-standalone/src/main/AndroidManifest.xml");
const standaloneBuild = read("android/anouarx-standalone/build.gradle.kts");
const standaloneActivity = read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/MainActivity.kt");
const readerActivity = read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXReaderActivity.java");
const standaloneIndex = read("android/anouarx-standalone/src/main/assets/index.html");
const libraryActivity = read("android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt");
const lockSession = read("android/app/src/main/java/com/anwar/mofakira/NativeInnerLockSession.kt");

assert.match(recoveryStore, /AndroidKeyStore/);
assert.match(recoveryStore, /AES\/GCM\/NoPadding/);
assert.match(recoveryStore, /cipher\.init\(Cipher\.ENCRYPT_MODE, getKey\(true\)\)/);
assert.match(recoveryStore, /iv = cipher\.getIV\(\)/);
assert.doesNotMatch(recoveryStore, /random\.nextBytes\(iv\)/);
assert.match(recoveryStore, /setKeySize\(256\)/);
assert.match(recoveryStore, /MessageDigest\.getInstance\("SHA-256"\)/);
assert.match(recoveryStore, /writeSynced\(temporary, encoded\)/);
assert.match(recoveryStore, /temporary\.renameTo\(destination\)/);
assert.match(recoveryStore, /readEnvelope\(destination\)/);
assert.match(recoveryStore, /MAX_GENERATIONS = 32/);
assert.match(recoveryStore, /privateVaultExcluded/);
assert.match(recoveryStore, /root\.has\("privateVault"\)/);
assert.match(recoveryStore, /sourcePackage/);

assert.match(recoveryProvider, /PackageManager\.SIGNATURE_MATCH/);
assert.match(recoveryProvider, /Binder\.getCallingUid\(\)/);
assert.match(recoveryProvider, /ParcelFileDescriptor\.createPipe\(\)/);
assert.match(recoveryProvider, /METHOD_BACKUP_RESULT/);
assert.match(recoveryProvider, /MAX_SNAPSHOT_BYTES/);
assert.doesNotMatch(recoveryProvider, /putString\("snapshot"/);

assert.match(memoLibrary, /AnouarXRecoveryClient\.scheduleBackup\(context\)/);
assert.match(memoLibrary, /fun createRecoverySnapshot\(/);
assert.match(memoLibrary, /val entries = entriesFromSnapshot\(stored\)/);
assert.doesNotMatch(memoLibrary.slice(memoLibrary.indexOf("internal fun createRecoverySnapshot"), memoLibrary.indexOf("internal fun restoreRecoverySnapshot")), /readEntries\(context\)/);
assert.match(memoLibrary, /fun restoreRecoverySnapshot\(/);
assert.match(memoLibrary, /sourcePackage/);
assert.match(memoLibrary, /privateVaultExcluded/);
assert.match(memoLibrary, /!root\.has\("privateVault"\)/);
assert.match(memoLibrary, /MAX_LIBRARY_BYTES = 2 \* 1024 \* 1024/);
assert.match(memoLibrary, /privateVaultExcluded/);
assert.match(memoLibrary, /val merged = LinkedHashMap\(existing\)/);
assert.match(memoLibrary, /if \(targetId in merged\) targetId = UUID\.randomUUID\(\)\.toString\(\)/);
assert.match(memoLibrary, /persistLibrary\(context, merged, privateVault\)/);
assert.match(recoveryClient, /ExistingWorkPolicy\.KEEP/);
assert.match(recoveryClient, /isAuthenticationExpired\(error\)/);
assert.match(recoveryClient, /waiting-for-device-auth/);
assert.match(recoveryClient, /Result\.failure\(\)/);
const mainOnResume = mainActivity.slice(
  mainActivity.indexOf("override fun onResume()"),
  mainActivity.indexOf("override fun onUserInteraction()")
);
assert.match(mainOnResume, /if \(!NativeInnerLockSession\.isUnlocked\(\)\)[\s\S]*?return[\s\S]*?scheduleBackup/);
assert.doesNotMatch(
  mainActivity.slice(0, mainActivity.indexOf("override fun onResume()")),
  /scheduleBackup/,
  "Automatic AnouarX backup must not start before the writing-space credential and pattern are verified."
);
assert.match(recoveryClient, /isAuthenticationExpired\(error\)/);
assert.match(recoveryClient, /waiting-for-device-auth/);
assert.match(recoveryClient, /Result\.failure\(\)/);
assert.match(recoveryClient, /openOutputStream\(streamUri, "w"\)/);
assert.match(recoveryClient, /METHOD_BACKUP_RESULT/);
assert.match(recoveryActivity, /NativeInnerLockSession\.openGate\(/);
assert.match(recoveryActivity, /NativeInnerLockHost/);
assert.match(recoveryActivity, /onInnerLockAuthenticated\(\)/);
assert.match(recoveryActivity, /onInnerLockGateCancelled\(\)/);
assert.doesNotMatch(recoveryActivity, /BiometricPrompt/);
assert.match(recoveryActivity, /readBoundedRecoverySnapshot/);
assert.match(recoveryActivity, /NativeWritingLibraryStore\.MAX_LIBRARY_BYTES/);
assert.match(recoveryActivity, /sourcePackage/);
assert.match(recoveryActivity, /privateVaultExcluded/);
assert.match(lockSession, /onInnerLockGateCancelled\(\)/);
assert.match(recoveryActivity, /restoreRecoverySnapshot\(applicationContext, snapshot\)/);
assert.match(recoveryActivity, /الأعمال الموجودة لن تُستبدل/);
assert.match(memoManifest, /com\.anwar\.anouarx\.permission\.RECOVERY/);
assert.match(memoManifest, /com\.anwar\.anouarx\.recovery/);
assert.match(anouarxManifest, /android:protectionLevel="signature"/);
assert.match(anouarxManifest, /AnouarXRecoveryProvider/);
assert.match(anouarxManifest, /android:label="AnouarX"/);
assert.match(anouarxManifest, /ic_anwarx_launcher/);
assert.match(anouarxManifest, /android:name="com\.anwar\.anwarx\.AnouarXReaderActivity"/);
assert.match(anouarxManifest, /AnouarXReaderActivity[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
assert.doesNotMatch(anouarxManifest, /android:name="com\.anwar\.anwarx\.MainActivity"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
assert.match(readerActivity, /requestSystemDeviceCredential/);
assert.match(readerActivity, /initializeDocumentViewer/);
assert.match(readerActivity, /WebViewAssetLoader/);
assert.match(readerActivity, /setAllowFileAccess\(false\)/);
assert.match(readerActivity, /setAllowContentAccess\(false\)/);
assert.match(readerActivity, /MIXED_CONTENT_NEVER_ALLOW/);
assert.match(readerActivity, /FLAG_SECURE/);
assert.match(readerActivity, /AnouarXBridge/);
assert.match(standaloneIndex, /connect-src 'none'/);
assert.match(standaloneIndex, /<title>AnouarX<\/title>/);
assert.doesNotMatch(standaloneActivity, /android\.webkit|WebView/);
assert.match(anouarxManifest, /android:exported="true"/);
assert.match(standaloneBuild, /id\("com\.android\.application"\)/);
assert.match(standaloneBuild, /applicationId = "com\.anwar\.anouarx"/);
assert.match(standaloneBuild, /implementation\(project\(":anwarx"\)\)/);
assert.doesNotMatch(anouarxManifest, /android\.permission\.INTERNET/);
assert.match(standaloneActivity, /AnouarXRecoveryStore\(this\)\.listSnapshots\(\)/);
assert.match(standaloneActivity, /openMemoRestore\(id\)/);
assert.match(libraryActivity, /headerAction\("النجاة"/);
assert.match(libraryActivity, /AnwarNativeViewStyle\.button/);
assert.match(libraryActivity, /AnwarNativeViewStyle\.applyCard/);

console.log("AnouarX local recovery bridge checks passed.");
