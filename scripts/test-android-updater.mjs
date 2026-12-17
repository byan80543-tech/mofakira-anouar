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

assert.match(main, /AppUpdateManager\(this, updateButton\)/,
  'the native home must connect the in-app updater');
assert.match(home, /AndroidView\([\s\S]*?R\.drawable\.ic_update_native/,
  'the update affordance must be a native control in the single Android home');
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
assert.match(updater, /ValueAnimator\.ofFloat\(1f, 1\.075f\)/,
  'a compatible available update must animate the native update indicator');
assert.match(updater, /if \(updateAvailable && !destroyed\)/,
  'the update indicator must pulse only while a compatible update is available');
assert.match(updater, /stopUpdatePulse\(\)/,
  'the pulse must stop when the update is ready or the activity is destroyed');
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

assert.match(gradle, /versionCode = 23/);
assert.ok(gradle.includes('versionName = "0.10.4"'));
assert.match(gradle, /create\("release"\)/,
  'a stable release signing config must be available for upgrade-compatible APKs');

assert.match(releaseWorkflow, /ANWAR_RELEASE_KEYSTORE_BASE64/);
assert.match(releaseWorkflow, /ANWAR_RELEASE_STORE_PASSWORD/);
assert.match(releaseWorkflow, /ANWAR_RELEASE_KEY_ALIAS/);
assert.match(releaseWorkflow, /ANWAR_RELEASE_KEY_PASSWORD/);
assert.match(releaseWorkflow, /gh release create/);
assert.match(releaseWorkflow, /mofakira-anwar-update\.json/);
assert.match(releaseWorkflow, /sha256sum/,
  'every published update must include its APK digest');
assert.match(releaseWorkflow, /Decode the private release keystore/);
assert.match(releaseWorkflow, /KEYSTORE_BASE64/);
assert.ok(releaseWorkflow.includes('test -s "$KEYSTORE_PATH"'),
  'the private signing key must be decoded and verified before building');
assert.ok(
  releaseWorkflow.indexOf('Decode the private release keystore')
    < releaseWorkflow.indexOf('Build the signed production APK')
    && releaseWorkflow.indexOf('Build the signed production APK')
      < releaseWorkflow.indexOf('Publish the update release'),
  'the release key must be verified before the signed APK is built and published'
);

console.log('Android in-app update, package identity, SHA-256 verification, installer permission and signed release workflow checks passed.');
