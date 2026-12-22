import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

const memo = read("android/app/build.gradle.kts");
const settings = read("android/settings.gradle.kts");
const anouarx = read("android/anouarx-standalone/build.gradle.kts");
const anouarxManifest = read("android/anouarx-standalone/src/main/AndroidManifest.xml");
const reader = read("android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXReaderActivity.java");
const anouarxHtml = read("android/anouarx-standalone/src/main/assets/index.html");
const tasbih = read("ANDROID-TASBIH/app/build.gradle.kts");
const release = read(".github/workflows/android-release.yml");
const nativeBuild = read(".github/workflows/build-anwar-android.yml");
const anouarxBuild = read(".github/workflows/build-anwarx-android.yml");
const tasbihBuild = read(".github/workflows/android-tasbih-build.yml");

assert.match(settings, /include\(":app"\)/);
assert.match(settings, /include\(":anwarx"\)/);
assert.match(settings, /include\(":anouarx-standalone"\)/);

// Memo remains the original native application and keeps its established ID.
assert.match(memo, /applicationId = "com\.anwar\.mofakira"/);
assert.match(memo, /versionCode = 31/);
assert.match(memo, /versionName = "0\.10\.12"/);
assert.match(memo, /applicationIdSuffix = "\.preview\.nativecompose\.v4"/);
assert.match(memo, /bundleNativeProsodyEngine/);
assert.doesNotMatch(memo, /twa|trusted web activity/i);

// Standalone AnouarX is a document app; recovery IPC stays a protected companion capability.
assert.match(anouarx, /applicationId = "com\.anwar\.anouarx"/);
assert.match(anouarx, /versionCode = 4/);
assert.match(anouarx, /versionName = "1\.2\.0"/);
assert.match(anouarxManifest, /android:label="AnouarX"/);
assert.match(anouarxManifest, /android:icon="@drawable\/ic_anwarx_launcher"/);
assert.match(anouarxManifest, /android:name="com\.anwar\.anwarx\.AnouarXReaderActivity"/);
assert.match(anouarxManifest, /AnouarXReaderActivity[\s\S]*?android\.intent\.action\.MAIN[\s\S]*?android\.intent\.category\.LAUNCHER/);
assert.match(anouarxManifest, /AnouarXRecoveryProvider/);
assert.match(anouarxManifest, /android:protectionLevel="signature"/);
assert.doesNotMatch(anouarxManifest, /android\.permission\.INTERNET/);
assert.match(reader, /requestSystemDeviceCredential/);
assert.match(reader, /initializeDocumentViewer/);
assert.match(reader, /WebViewAssetLoader/);
assert.match(reader, /setAllowFileAccess\(false\)/);
assert.match(reader, /setAllowContentAccess\(false\)/);
assert.match(reader, /MIXED_CONTENT_NEVER_ALLOW/);
assert.match(reader, /FLAG_SECURE/);
assert.match(anouarxHtml, /connect-src 'none'/);

// Tasbihatak is a separate app with its own package and release cadence.
assert.match(tasbih, /applicationId = "com\.anouar\.tasbihatak"/);
assert.match(tasbih, /versionCode = 4/);
assert.match(tasbih, /versionName = "1\.5"/);
assert.doesNotMatch(tasbih, /applicationId = "com\.anwar\.mofakira"/);

// Official release carries both signed APKs with separate package metadata.
assert.match(release, /mofakira-anwar-release\.apk/);
assert.match(release, /mofakira-anwar-update\.json/);
assert.match(release, /anouarx-standalone-release\.apk/);
assert.match(release, /anouarx-standalone-update\.json/);
assert.match(release, /packageName:\s*'com\.anwar\.anouarx'/);
assert.match(release, /tasbihatak-release\.apk/);
assert.match(release, /tasbihatak-update\.json/);
assert.match(release, /packageName:\s*'com\.anouar\.tasbihatak'/);
assert.match(release, /test "\$MEMO_CERT" = "\$ANOUARX_CERT"/);
assert.match(release, /test "\$MEMO_CERT" = "\$TASBIH_CERT"/);
assert.match(release, /node scripts\/test-package-parity\.mjs/);
assert.match(release, /node scripts\/test-anwarx-android\.mjs/);
assert.match(release, /node scripts\/test-anouarx-local-recovery\.mjs/);
assert.match(release, /node scripts\/test-tasbihatak-ui\.mjs/);
assert.match(release, /run: gradle -p android assembleRelease/);
assert.match(release, /run: gradle -p android :anouarx-standalone:assembleRelease/);
assert.match(release, /run: gradle -p ANDROID-TASBIH --no-daemon --stacktrace assembleRelease/);

// All independent Android build pipelines observe main, Golden and recovery-source updates.
assert.match(nativeBuild, /branches:\s*\[main, stable\/native-golden, recovery\/golden-source-sync-2026-12-21\]/);
assert.match(anouarxBuild, /branches:\s*\[main, stable\/native-golden, recovery\/golden-source-sync-2026-12-21\]/);
assert.match(tasbihBuild, /branches:\s*\[main, stable\/native-golden, recovery\/golden-source-sync-2026-12-21\]/);
assert.ok(tasbihBuild.includes('"android/**"'));
assert.ok(tasbihBuild.includes('"prosody/**"'));
assert.ok(tasbihBuild.includes('"scripts/test-package-parity.mjs"'));

console.log("PASS: Memo, standalone AnouarX, Tasbihatak and signed release assets have distinct identities, aligned triggers and explicit parity gates.");
