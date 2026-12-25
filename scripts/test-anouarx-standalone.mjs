import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const gradle = read("../android/anouarx-standalone/build.gradle.kts");
const manifest = read("../android/anouarx-standalone/src/main/AndroidManifest.xml");
const backupRules = read("../android/anouarx-standalone/src/main/res/xml/backup_rules.xml");
const extractionRules = read("../android/anouarx-standalone/src/main/res/xml/data_extraction_rules.xml");
const activity = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXActivity.kt");
const store = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const securityApplication = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXSecurityApplication.kt");
const helpers = [
  "AnwarAndroidPalette.kt",
  "NativeSensitiveLock.kt",
  "NativeShadowLedger.kt",
  "AnwarInAppKeyboard.kt",
  "AnwarKeyboardDefense.kt",
  "AnwarLockedEditText.kt",
  "AnwarClipboardGuard.kt",
  "NativeObscuredTouchPolicy.kt",
  "AnouarXSecurityApplication.kt"
].map((name) => read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/" + name));

assert.match(gradle, /id\("com\.android\.application"\)/);
assert.match(gradle, /applicationId = "com\.anwar\.anwarx"/);
assert.match(gradle, /versionCode = 8/);
assert.match(gradle, /versionName = "1\.2\.1"/);
assert.match(gradle, /ANOUARX_RELEASE_CERT_SHA256/);
assert.doesNotMatch(gradle, /implementation\(project\(/);
assert.match(manifest, /android:allowBackup="false"/);
assert.match(manifest, /android:name=".AnouarXSecurityApplication"/);
assert.match(manifest, /android.permission.HIDE_OVERLAY_WINDOWS/);
assert.match(securityApplication, /AnwarKeyboardInputShield.install\(activity\)/);
assert.match(securityApplication, /FLAG_SECURE/);
assert.match(securityApplication, /setHideOverlayWindows\(true\)/);
assert.match(securityApplication, /filterTouchesWhenObscured = true/);
assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/);
assert.match(backupRules, /<exclude domain="file" path="\."\s*\/>/);
assert.match(extractionRules, /<device-transfer>/);
assert.match(extractionRules, /<exclude domain="sharedpref" path="\."\s*\/>/);
assert.match(manifest, /android:usesCleartextTraffic="false"/);
assert.match(manifest, /android:name="\.AnouarXActivity"/);
assert.match(manifest, /android:name="android\.intent\.action\.MAIN"/);
assert.doesNotMatch(manifest, /android\.permission\.INTERNET|application\/json/);
assert.match(manifest, /application\/vnd\.anouarx\.document\+json/);
assert.match(manifest, /application\/vnd\.anwar\.paper\+json/);
assert.match(activity, /class AnouarXActivity : Activity\(\)/);
assert.match(activity, /AnouarXLibraryStore\.getInstance/);
assert.match(activity, /AnwarInAppKeyboard/);
assert.match(activity, /NativeSensitiveLock/);
assert.doesNotMatch(activity, /com\.anwar\.mofakira|NativeNotebookActivity|NativeWritingActivity|NativeAnouarXActivity/);
assert.doesNotMatch(activity, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/);
assert.match(store, /AndroidKeyStore/);
assert.match(store, /AES\/GCM\/NoPadding/);
for (const source of helpers.concat(store, securityApplication)) {
  assert.doesNotMatch(source, /com\.anwar\.mofakira/);
  assert.doesNotMatch(source, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/);
}
console.log("PASS: Standalone AnouarX has its own package, private Keystore-backed catalogue, native keyboard defenses, and no direct Memo references.");
