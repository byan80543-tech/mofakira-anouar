import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const main = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const home = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const icon = read('android/app/src/main/res/drawable/ic_update_native.xml');
const updater = read('android/app/src/main/java/com/anwar/mofakira/AppUpdateManager.kt');
const networkPolicy = read('android/app/src/main/java/com/anwar/mofakira/NativeUpdateRedirectPolicy.kt');
const networkTests = read('android/app/src/test/java/com/anwar/mofakira/NativeUpdateRedirectPolicyTest.kt');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const gradle = read('android/app/build.gradle.kts');
const providerPaths = read('android/app/src/main/res/xml/update_file_paths.xml');
const releaseWorkflow = read('.github/workflows/android-release.yml');
const androidBuildWorkflow = read('.github/workflows/build-anwar-android.yml');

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
assert.match(updater, /pendingAutomaticUpdateDialog = true/,
  'a newly published release must schedule its update dialog automatically');
assert.match(updater, /showAvailableUpdateDialog\(available\)/,
  'the available update dialog must be shown without requiring the services menu');
assert.match(updater, /pendingPreparedDialog = true/,
  'a verified download must schedule the installation-ready dialog');
assert.match(updater, /if \(activity\.hasWindowFocus\(\)\) showPreparedUpdateDialog\(\)/,
  'the installation-ready dialog must appear automatically when the app is visible');
assert.doesNotMatch(updater, /اكتمل تنزيل التحديث والتحقق من سلامته\. افتح الخدمات/,
  'download completion must not require the user to navigate to services for the install prompt');
assert.match(updater, /NativeUpdateRedirectPolicy\.isAllowedInitialRequest\(address, accept\)/,
  'metadata and binary release requests must pass an exact source allowlist');
assert.match(updater, /instanceFollowRedirects = false/,
  'the updater must never delegate redirects to HttpURLConnection');
assert.match(updater, /resolveAssetRedirect/,
  'the updater must validate the destination of each release-asset redirect');
assert.match(updater, /if \(status in 300\.\.399\)[\s\S]*?resolveAssetRedirect/,
  'only one explicitly validated release-asset redirect may be followed');
assert.match(networkPolicy, /release-assets\.githubusercontent\.com/);
assert.match(networkPolicy, /ASSET_CDN_PREFIX/);
assert.match(networkPolicy, /readUtf8Bounded/);
assert.match(networkTests, /onlyOneRedirectToTheGitHubReleaseAssetCdnIsAccepted/);
assert.match(networkTests, /binaryRequestsAreLimitedToThisRepositoryReleaseAssets/);

assert.match(updater, /isTrustedReleaseUrl/,
  'only official HTTPS release assets from this repository may be installed');
assert.match(updater, /getReleaseMetadata\(metadataAsset\)/,
  'the update manifest must be read through the dedicated release-asset resolver');
assert.ok(updater.includes('getJson(apiUrl, "application/octet-stream")'),
  'the updater must support GitHub release asset API downloads');
assert.match(updater, /isTrustedReleaseAssetApiUrl/,
  'the release asset API URL must be restricted to this repository and numeric asset IDs');
assert.ok(updater.includes('getJson(browserUrl, "application/octet-stream")'),
  'the updater must keep a safe browser-download fallback for the release manifest');
assert.match(updater, /Cache-Control", "no-cache"/);
assert.match(updater, /Pragma", "no-cache"/);
assert.match(updater, /مفكرتك محدّثة بالفعل/,
  'the updater must distinguish an already-current installation from an update lookup failure');
assert.match(updater, /تعذّر الاتصال بخادم تحديث مفكرة أنوار/,
  'the updater must report connectivity failures separately');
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

assert.match(gradle, /val officialGoldenVersionCode = \d+/,
  'the production Android package must declare one positive official Golden versionCode');
assert.match(gradle, /versionCode = officialGoldenVersionCode/,
  'the Android variant must consume the official Golden versionCode');
assert.match(gradle, /versionName = "\d+\.\d+\.\d+"/,
  'the production Android package must declare a semantic versionName');
const configuredVersionCode = Number(gradle.match(/val officialGoldenVersionCode = (\d+)/)?.[1] ?? 0);
assert.ok(Number.isSafeInteger(configuredVersionCode) && configuredVersionCode > 0,
  'the versionCode must remain a positive integer for installable updates');
assert.match(gradle, /create\("release"\)/,
  'a stable release signing config must be available for upgrade-compatible APKs');

assert.match(releaseWorkflow, /ANWAR_RELEASE_PASSWORD/);
assert.doesNotMatch(releaseWorkflow, /ANWAR_RELEASE_KEYSTORE_BASE64|ANWAR_RELEASE_STORE_PASSWORD|ANWAR_RELEASE_KEY_ALIAS|ANWAR_RELEASE_KEY_PASSWORD/,
  'the release pipeline must require only one user-managed password secret');
assert.ok(releaseWorkflow.includes("awk '/^val officialGoldenVersionCode =/ { print $4; exit }' android/app/build.gradle.kts"),
  'the signed update metadata must use the official Golden versionCode source');
assert.match(releaseWorkflow, /anwar-release-keystore\.jks\.gpg/);
assert.match(releaseWorkflow, /Restore or create the persistent encrypted release key/);
assert.match(releaseWorkflow, /keytool -genkeypair/);
assert.match(releaseWorkflow, /gpg --batch/);
assert.match(releaseWorkflow, /gh release create/);

assert.match(androidBuildWorkflow, /push:\s*\n\s*branches:\s*\[main, stable\/native-golden\]/,
  'the native golden branch must run the Android verification build after every update');
assert.match(releaseWorkflow, /workflow_run:[\s\S]*?branches:\s*\n\s*- stable\/native-golden/,
  'only the golden branch may trigger signed Android update publishing');
assert.match(releaseWorkflow, /github\.ref == 'refs\/heads\/stable\/native-golden'/,
  'manual release publishing must be restricted to the golden branch');
assert.match(releaseWorkflow, /github\.event\.workflow_run\.head_branch == 'stable\/native-golden'/,
  'automatic release publishing must use the verified golden branch commit');
assert.doesNotMatch(releaseWorkflow, /head_branch == 'main'/,
  'the general main branch must never replace the golden Android update channel');
assert.match(releaseWorkflow, /mofakira-anwar-update\.json/);
assert.match(releaseWorkflow, /sha256sum/,
  'every published update must include its APK digest');
assert.match(releaseWorkflow, /Restore or create the persistent encrypted release key/);
assert.match(releaseWorkflow, /keytool -list -keystore/);
assert.match(releaseWorkflow, /cmp "\$KEYSTORE_PATH" "\$SIGNING_DIR\/verify\.jks"/);
assert.ok(releaseWorkflow.includes('test -s "$KEYSTORE_PATH"'),
  'the existing or newly created signing key must be verified before building');
assert.ok(
  releaseWorkflow.indexOf('Restore or create the persistent encrypted release key')
    < releaseWorkflow.indexOf('Build the signed production APK')
    && releaseWorkflow.indexOf('Build the signed production APK')
      < releaseWorkflow.indexOf('Publish the update release'),
  'the release key must be verified before the signed APK is built and published'
);

console.log('Android in-app update, package identity, SHA-256 verification, installer permission and signed release workflow checks passed.');
