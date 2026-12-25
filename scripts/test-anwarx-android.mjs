import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const memoManifest = read("../android/app/src/main/AndroidManifest.xml");
const memoGradle = read("../android/app/build.gradle.kts");
const standaloneManifest = read("../android/anouarx-standalone/src/main/AndroidManifest.xml");
const standaloneGradle = read("../android/anouarx-standalone/build.gradle.kts");
const standaloneActivity = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXActivity.kt");
const standaloneStore = read("../android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const nativeWriting = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const nativeNotebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const bridge = read("../android/app/src/main/java/com/anwar/mofakira/AnouarXExternalBridge.kt");
const palette = read("../android/app/src/main/java/com/anwar/mofakira/AnwarAndroidPalette.kt");
const cryptoSource = read("../vault-crypto.js");

assert.ok(!memoGradle.includes('implementation(project(":anwarx"))'));
assert.ok(!memoManifest.includes(".NativeAnouarXActivity"));
assert.ok(!memoManifest.includes('android:mimeType="application/json"'));
assert.ok(!nativeWriting.includes("AnouarXLibraryStore"));
assert.ok(!nativeWriting.includes("NativeAnouarXActivity"));
assert.ok(!nativeNotebook.includes("AnouarXLibraryStore"));
assert.ok(!nativeNotebook.includes("NativeAnouarXActivity"));
assert.ok(nativeWriting.includes("Intent.ACTION_CREATE_DOCUMENT"));
assert.ok(nativeWriting.includes("bytes.indices.all { readBack[it] == bytes[it] }"));
assert.ok(nativeNotebook.includes("Intent.ACTION_CREATE_DOCUMENT"));
assert.ok(nativeNotebook.includes("Intent.ACTION_OPEN_DOCUMENT"));
assert.ok(nativeNotebook.includes("readBack.contentEquals(bytes)"));
assert.ok(bridge.includes('PACKAGE_NAME = "com.anwar.anwarx"'));
assert.ok(bridge.includes("Intent.ACTION_VIEW"));

assert.ok(standaloneGradle.includes('id("com.android.application")'));
assert.ok(standaloneGradle.includes('applicationId = "com.anwar.anwarx"'));
assert.ok(standaloneGradle.includes("ANOUARX_RELEASE_CERT_SHA256"));
assert.ok(!standaloneGradle.includes('implementation(project('));
assert.ok(standaloneManifest.includes('android:allowBackup="false"'));
assert.ok(standaloneManifest.includes("android:usesCleartextTraffic=\\"false\\""));
assert.ok(!/android\.permission\.INTERNET|application\/json/.test(standaloneManifest));
assert.ok(standaloneManifest.includes("application/vnd.anouarx.document+json"));
assert.ok(standaloneManifest.includes("application/vnd.anwar.paper+json"));

assert.match(standaloneActivity, /class AnouarXActivity : Activity\(\)/);
assert.doesNotMatch(standaloneActivity, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/);
assert.match(standaloneActivity, /createConfirmDeviceCredentialIntent/);
assert.match(standaloneActivity, /FLAG_SECURE/);
assert.match(standaloneActivity, /ACTION_OPEN_DOCUMENT/);
assert.match(standaloneActivity, /ACTION_CREATE_DOCUMENT/);
assert.match(standaloneActivity, /store\.importDocument\(/);
assert.match(standaloneActivity, /store\.readDocument\(/);
assert.match(standaloneActivity, /store\.updateMetadata\(/);
assert.match(standaloneActivity, /store\.removeDocument\(/);
assert.match(standaloneActivity, /PBKDF2-HMAC-SHA-256/);
assert.match(standaloneActivity, /HmacSHA256/);
assert.match(standaloneActivity, /AES\/GCM\/NoPadding/);
assert.match(standaloneActivity, /GCMParameterSpec\(128, iv\)/);
assert.match(standaloneActivity, /aes\.updateAAD\(aad\)/);
assert.match(standaloneActivity, /KDF_ITERATIONS = 600_000/);
assert.match(standaloneActivity, /"anwar-vault"/);
assert.match(standaloneActivity, /"AES-256-GCM"/);
assert.match(standaloneActivity, /"anouarx-document"/);
assert.match(standaloneActivity, /"anwar-paper-document"/);
assert.match(standaloneActivity, /"anouarx-document-content"/);
assert.match(standaloneActivity, /"anwar-paper-content"/);
assert.match(standaloneActivity, /PrintManager/);
assert.match(standaloneActivity, /HtmlCompat\.fromHtml/);
assert.match(standaloneActivity, /normalize\(openedText\)/);
assert.match(standaloneActivity, /bookmark_/);

assert.match(standaloneStore, /AndroidKeyStore/);
assert.match(standaloneStore, /AES\/GCM\/NoPadding/);
assert.match(standaloneStore, /GCMParameterSpec/);
assert.match(standaloneStore, /CATALOG_AAD/);
assert.match(standaloneStore, /writeCatalogueAtomically/);
assert.match(standaloneStore, /SHA-256/);
assert.match(standaloneStore, /MAX_LIBRARY_BYTES/);
assert.match(standaloneStore, /MAX_ITEMS/);
assert.match(standaloneStore, /sha256\(bytes\)/);
assert.match(standaloneStore, /public synchronized JSONObject getIndex/);
assert.match(standaloneStore, /public synchronized byte\[\] readDocument/);
assert.match(standaloneStore, /public synchronized JSONObject updateMetadata/);
assert.match(standaloneStore, /public synchronized JSONObject updatePreview/);
assert.match(standaloneStore, /public synchronized JSONObject removeDocument/);
assert.match(standaloneStore, /public synchronized String getExportFileName/);
assert.match(standaloneStore, /public synchronized JSONObject importDocument/);
assert.doesNotMatch(standaloneStore, /getExternalStorageDirectory|Environment\.getExternalStorage|WRITE_EXTERNAL_STORAGE/);

assert.match(palette, /#305B6C/);
assert.match(palette, /#23434F/);
assert.match(palette, /#F4F7F8/);
assert.match(palette, /#E7EEF1/);
assert.doesNotMatch(palette, /#09264D|#0D3B32|#C9A96A|#F7F3EA/,
  "native Android palette must remain distinct from the website palette");

assert.match(cryptoSource, /PBKDF2-HMAC-SHA-256/);
assert.match(cryptoSource, /AES-256-GCM/);
assert.match(cryptoSource, /600000/);
assert.match(standaloneActivity, /KDF_ITERATIONS = 600_000/,
  "standalone AnouarX must use the current shared document KDF iteration count");

const standaloneJavaRoot = new URL("../android/anouarx-standalone/src/main/java/", import.meta.url);
function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = new URL(entry.name + (entry.isDirectory() ? "/" : ""), "file://" + directory + "/");
    return entry.isDirectory() ? collectFiles(path.pathname) : [path.pathname];
  });
}
const standaloneFiles = collectFiles(standaloneJavaRoot.pathname);
for (const file of standaloneFiles) {
  if (!file.endsWith(".java") && !file.endsWith(".kt")) continue;
  const source = readFileSync(file, "utf8");
  assert.doesNotMatch(source, /com\.anwar\.mofakira|android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/,
    "standalone AnouarX must not import Memo or browser runtime code: " + file);
}

assert.ok(!existsSync(new URL("../android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt", import.meta.url)),
  "the former in-Memo AnouarX activity must be removed");

console.log("PASS: AnouarX is a separate native app with its own Keystore-backed library; Memo exchanges only encrypted files through SAF.");
