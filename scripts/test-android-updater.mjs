import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const main = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const home = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const icon = read('android/app/src/main/res/drawable/ic_update_native.xml');
const updater = read('android/app/src/main/java/com/anwar/mofakira/AppUpdateManager.kt');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const gradle = read('android/app/build.gradle.kts');
const providerPaths = read('android/app/src/main/res/xml/update_file_paths.xml');
const releaseWorkflow = read('.github/workflows/android-release.yml');
const baqarahPreparation = read('scripts/fetch-native-baqara-audio.sh');

assert.match(main, /AppUpdateManager\(this\)/,
  'the native home must keep the in-app updater active without a toolbar button');
assert.match(main, /updateManager\?\.showUpdateDialog\(\)/,
  'the secure update flow must be reachable from the services menu');
assert.match(home, /if \(showUpdateOption\)[\s\S]*?HomeServiceItem\("تحديث مفكرة أنوار"\)/,
  'update access belongs inside the consolidated services menu for production only');
assert.match(main, /showUpdateOption = updateManager\?\.isSupported == true/,
  'debug preview packages must not advertise production updates');
assert.match(updater, /val isSupported: Boolean/,
  'the updater must expose its package support to the services menu');
assert.doesNotMatch(home, /AndroidView|ic_update_native|onCreateUpdateButton/,
  'the old refresh control must not return to the home toolbar');
assert.match(main, /updateManager\?\.onResume\(\)/,
  'the updater must resume when the native home returns to foreground');
assert.match(main, /updateManager\?\.destroy\(\)/,
  'the updater must release its receiver and animator with the native home lifecycle');
assert.match(icon, /<vector/);
assert.match(icon, /android:pathData/);
assert.doesNotMatch(main + home, /LegacyWebActivity|onOpenFullExperience/);
assert.match(updater, /releases\/latest/,
  'the updater must inspect the latest published release');
assert.match(updater, /activity\.packageName != PRODUCTION_PACKAGE/,
  'debug previews with changing package IDs must not attempt in-place production updates');
assert.match(updater, /currentInstalledVersionCode\(\)/,
  'the updater must read the installed version from Android package metadata');
assert.doesNotMatch(updater, /ImageButton|ValueAnimator|stopUpdatePulse|refreshButtonVisibility/,
  'the updater must not depend on a toolbar button or a decorative pulse');
assert.match(updater, /fun showUpdateDialog\(\)/,
  'the authenticated updater must expose its install flow to the services menu');
assert.match(updater, /pendingDialogRequest/,
  'a user request made during an update check must be presented when the check completes');
assert.match(updater, /افتح الخدمات ثم «تحديث مفكرة أنوار»/,
  'download completion must direct the user to the services menu for installation');
assert.match(updater, /isTrustedReleaseUrl/,
  'only official HTTPS release assets from this repository may be installed');
assert.match(updater, /MessageDigest\.getInstance\("SHA-256"\)/,
  'the downloaded APK must pass its published SHA-256 check');
assert.match(updater, /getPackageArchiveInfo/,
  'the APK package identity and version must be inspected before handing it to Android');
assert.match(updater, /canRequestPackageInstalls/,
  'Android unknown-source installation permission must be checked and requested explicitly');
assert.match(updater, /FileProvider\.getUriForFile/,
  'the installer must receive a safe content URI, not a raw file path');
assert.match(updater, /Intent\.ACTION_VIEW/,
  'the final install must be delegated to the Android package installer');

assert.match(manifest, /android\.permission\.REQUEST_INSTALL_PACKAGES/,
  'the release updater must declare Android install-source permission');
assert.match(manifest, /androidx\.core\.content\.FileProvider/,
  'a non-exported FileProvider must serve the verified APK');
assert.match(manifest, /android:authorities="\$\{applicationId\}\.updates"/);
assert.match(providerPaths, /<cache-path[\s\S]*?path="updates\/"/);

assert.match(gradle, /versionCode = 27/);
assert.ok(gradle.includes('versionName = "0.10.8"'));
assert.match(gradle, /create\("release"\)/,
  'a stable release signing config must be available for upgrade-compatible APKs');
assert.match(gradle, /storePassword = releasePassword/);
assert.match(gradle, /keyAlias = "anwar-release"/);
assert.match(gradle, /keyPassword = releasePassword/);

assert.match(releaseWorkflow, /ANWAR_RELEASE_PASSWORD/);
assert.doesNotMatch(releaseWorkflow, /ANWAR_RELEASE_KEYSTORE_BASE64|ANWAR_RELEASE_STORE_PASSWORD:\s*\$\{\{\s*secrets\.ANWAR_RELEASE_STORE_PASSWORD|ANWAR_RELEASE_KEY_ALIAS:\s*\$\{\{\s*secrets\.ANWAR_RELEASE_KEY_ALIAS|ANWAR_RELEASE_KEY_PASSWORD:\s*\$\{\{\s*secrets\.ANWAR_RELEASE_KEY_PASSWORD/,
  'the default-branch release listener must derive signing values from one user-managed password secret');
assert.match(releaseWorkflow, /SIGNING_PASSWORD:\s*\$\{\{\s*secrets\.ANWAR_RELEASE_PASSWORD\s*\}\}/,
  'the release gate must read the single persistent signing password secret');
assert.match(releaseWorkflow, /ANWAR_RELEASE_PASSWORD:\s*\$\{\{\s*secrets\.ANWAR_RELEASE_PASSWORD\s*\}\}/,
  'the production Gradle build must receive the same persistent signing password');
assert.match(releaseWorkflow, /anwar-release-keystore\.jks\.gpg/);
assert.match(releaseWorkflow, /Restore or create the persistent encrypted release key/);
assert.match(releaseWorkflow, /keytool -genkeypair/);
assert.match(releaseWorkflow, /gpg --batch/);
assert.match(releaseWorkflow, /gh release create/);
assert.match(releaseWorkflow, /APKSIGNER=.*\/apksigner[\s\S]*?"\$APKSIGNER" verify --verbose --print-certs/,
  "the production APK must pass Android signature verification before publication");
assert.match(releaseWorkflow, /sourceCommit:\s*process\.env\.SOURCE_COMMIT/,
  'update metadata must bind the exact validated source commit');
assert.match(releaseWorkflow, /SOURCE_COMMIT:\s*\$\{\{\s*github\.event_name == 'workflow_run'/,
  'metadata must receive the exact upstream validated commit');
assert.match(releaseWorkflow, /ANWAR_SOURCE_REVISION:/);
assert.match(releaseWorkflow, /ANWAR_BUILD_RUN_ID:/);
assert.match(releaseWorkflow, /--target "\$TARGET_COMMIT"/,
  'the Android release tag must point to the exact commit whose native validation passed');
assert.match(releaseWorkflow, /mofakira-anwar-update\.json/);
assert.match(releaseWorkflow, /sha256sum/,
  'every published update must include its APK digest');
assert.match(baqarahPreparation, /quran-library\/audio\/abdelrahman-benmoussa\/002\.mp3/,
  'the selected reciter full Baqarah recording must be prepared at the native bundled audio path');
assert.match(baqarahPreparation, /duration >= 8200 && duration <= 8210/,
  'the full-length Baqarah source and transcoded file must retain the expected two-hour duration');
assert.ok(
  releaseWorkflow.indexOf('Prepare the offline Baqarah recording for the signed Android APK')
    >= 0
    && releaseWorkflow.indexOf('Prepare the offline Baqarah recording for the signed Android APK')
      < releaseWorkflow.indexOf('Build the signed production APK'),
  'the complete offline recitation must be prepared before the signed production APK is built'
);
assert.match(releaseWorkflow, /Verify the complete offline Baqarah asset inside the production APK/,
  'publishing must verify that the Baqarah MP3 is embedded in the actual production APK');
assert.match(releaseWorkflow, /assets\/quran-library\/audio\/abdelrahman-benmoussa\/002\.mp3/,
  'production verification must target the exact bundled Baqarah asset path');
assert.match(releaseWorkflow, /ASSET_BYTES < 70000000/,
  'production publishing must reject an absent or incomplete Baqarah recording');
assert.match(releaseWorkflow, /Restore or create the persistent encrypted release key/);
assert.match(releaseWorkflow, /keytool -list -keystore/);
assert.match(releaseWorkflow, /cmp "\$KEYSTORE_PATH" "\$SIGNING_DIR\/verify\.jks"/);
assert.ok(releaseWorkflow.includes('test -s "$KEYSTORE_PATH"'),
  'the existing or newly created signing key must be verified before building');
assert.match(releaseWorkflow, /workflow_dispatch:[\s\S]*?inputs:[\s\S]*?publish:/,
  'the default-branch listener must expose an explicit manual production publish action');
assert.match(releaseWorkflow, /github\.event_name == 'workflow_dispatch'/,
  'manual production publishing remains an explicit guarded path');
assert.match(releaseWorkflow, /github\.event\.workflow_run\.conclusion == 'success'/,
  'automatic production publishing requires a successful verified build');
assert.match(releaseWorkflow, /github\.event\.workflow_run\.event == 'push'/,
  'automatic production publishing must only follow a push to the Golden branch, never a pull request run');
assert.match(releaseWorkflow, /github\.event\.workflow_run\.head_branch == 'stable\/native-golden'/,
  'automatic production publishing is limited to the Golden branch');
assert.match(releaseWorkflow, /github\.event\.workflow_run\.workflow_id == 425136865/,
  'automatic production publishing is limited to the canonical Android validation workflow');
assert.match(releaseWorkflow, /github\.event\.inputs\.publish == 'true'/,
  'the user must explicitly select publish=true');
assert.match(releaseWorkflow, /github\.ref == 'refs\/heads\/stable\/native-golden'/,
  'manual release publishing must target the Golden branch');
assert.match(releaseWorkflow, /github\.event\.workflow_run\.repository\.full_name == github\.repository/);
assert.match(releaseWorkflow, /github\.event\.workflow_run\.head_repository\.full_name == github\.repository/);
assert.doesNotMatch(releaseWorkflow, /anouarx-standalone/,
  'the release workflow must not request modules that do not exist in the Golden source branch');
assert.ok(
  releaseWorkflow.indexOf('Restore or create the persistent encrypted release key')
    < releaseWorkflow.indexOf('Build the signed production APK')
    && releaseWorkflow.indexOf('Build the signed production APK')
      < releaseWorkflow.indexOf('Publish the update release'),
  'the fixed release key must be decoded before building and publishing the Golden APK'
);

console.log('Android in-app update, package identity, SHA-256 verification, installer permission and signed release workflow checks passed.');
