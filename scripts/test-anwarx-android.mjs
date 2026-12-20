import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const appManifest = read("../android/app/src/main/AndroidManifest.xml");
const moduleManifest = read("../android/anwarx/src/main/AndroidManifest.xml");
const standaloneManifest = read("../android/anouarx-standalone/src/main/AndroidManifest.xml");
const appGradle = read("../android/app/build.gradle.kts");
const moduleGradle = read("../android/anwarx/build.gradle.kts");
const nativeReader = read("../android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt");
const nativeWriting = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const nativeNotebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const palette = read("../android/app/src/main/java/com/anwar/mofakira/AnwarAndroidPalette.kt");
const libraryStore = read("../android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const recoveryStore = read("../android/anwarx/src/main/java/com/anwar/anwarx/AnouarXRecoveryStore.java");
const cryptoSource = read("../vault-crypto.js");

const oldReaderPath = new URL("../android/anwarx/src/main/java/com/anwar/anwarx/MainActivity.java", import.meta.url);
const oldWebAssets = [
  "../android/anwarx/src/main/assets/index.html",
  "../android/anwarx/src/main/assets/anwarx.js",
  "../android/anwarx/src/main/assets/library.js",
  "../android/anwarx/src/main/assets/styles.css"
];
assert.ok(!existsSync(oldReaderPath), "the previous WebView-based AnouarX Activity must be removed");
for (const path of oldWebAssets) {
  assert.ok(!existsSync(new URL(path, import.meta.url)), "legacy reader web asset remains: " + path);
}

assert.match(appGradle, /implementation\(project\(":anwarx"\)\)/);
assert.ok(appGradle.includes('applicationIdSuffix = ".preview.nativecompose.v4"'));
assert.ok(standaloneManifest.includes('<package android:name="com.anwar.mofakira.preview.nativecompose.v4" />'));
assert.ok(read("../android/anwarx/src/main/java/com/anwar/anwarx/AnouarXRecoveryProvider.java").includes('MEMO_DEBUG_PACKAGE = "com.anwar.mofakira.preview.nativecompose.v4"'));
assert.ok(recoveryStore.includes('"com.anwar.mofakira.preview.nativecompose.v4".equals(sourcePackage)'),
  "the encrypted recovery store must validate v4 snapshots as coming from the signed Memo preview");
assert.ok(recoveryStore.includes('"com.anwar.mofakira.preview.nativecompose.v3".equals(sourcePackage)'),
  "the encrypted recovery store must retain v3 snapshot compatibility");
assert.ok(recoveryStore.includes('"com.anwar.mofakira".equals(sourcePackage)'),
  "the encrypted recovery store must retain the production Memo package");

assert.match(moduleGradle, /id\("com\.android\.library"\)/);
assert.doesNotMatch(moduleGradle, /androidx\.webkit|syncAnouarXCrypto|src\/main\/assets/,
  "the AnouarX storage module must not bundle a browser runtime or web assets");
assert.doesNotMatch(moduleManifest, /<activity|WebView|android\.intent\.action\.MAIN/);
assert.match(appManifest, /android:name="\.NativeAnouarXActivity"/);
assert.match(appManifest, /android:exported="true"/);
assert.match(appManifest, /application\/vnd\.anouarx\.document\+json/);
assert.match(appManifest, /application\/vnd\.anwar\.paper\+json/);
assert.match(appManifest, /android:mimeType="application\/json"/);
assert.match(appManifest, /android:allowBackup="false"/);

const nativeUriPolicy = read("../android/app/src/main/java/com/anwar/mofakira/NativeAnouarXIntentPolicy.kt");
const nativeSecurityTests = read("../android/app/src/androidTest/java/com/anwar/mofakira/NativeSecurityRuntimeInstrumentedTest.kt");
assert.match(nativeReader, /NativeAnouarXIntentPolicy\.isSupportedDocumentUri\(uri\)/,
  "all AnouarX ContentResolver reads must reject file and network URI schemes");
assert.match(nativeUriPolicy, /uri\.scheme\.equals\("content", ignoreCase = true\)/);
assert.match(nativeUriPolicy, /!uri\.authority\.isNullOrBlank\(\)/);
assert.match(nativeSecurityTests, /anouarxExternalDocumentBoundaryAcceptsOnlyGrantedContentUris/);
for (const rejectedScheme of ["file:///sdcard/private.anouarx", "https://example.test/private.anouarx", "content:/missing-authority"]) {
  assert.ok(nativeSecurityTests.includes(rejectedScheme), "Android runtime tests must reject " + rejectedScheme);
}

assert.match(nativeReader, /class NativeAnouarXActivity : Activity\(\)/);
assert.doesNotMatch(nativeReader, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/);
assert.match(nativeReader, /createConfirmDeviceCredentialIntent/);
assert.match(nativeReader, /FLAG_SECURE/);
assert.match(nativeReader, /ACTION_OPEN_DOCUMENT/);
assert.match(nativeReader, /ACTION_CREATE_DOCUMENT/);
assert.match(nativeReader, /store\.importDocument\(/);
assert.match(nativeReader, /store\.readDocument\(/);
assert.match(nativeReader, /store\.updateMetadata\(/);
assert.match(nativeReader, /store\.removeDocument\(/);
assert.match(nativeReader, /PBKDF2-HMAC-SHA-256/);
assert.match(nativeReader, /HmacSHA256/);
assert.match(nativeReader, /AES\/GCM\/NoPadding/);
assert.match(nativeReader, /GCMParameterSpec\(128, iv\)/);
assert.match(nativeReader, /aes\.updateAAD\(aad\)/);
assert.match(nativeReader, /KDF_ITERATIONS = 600_000/);
assert.match(nativeReader, /"anwar-vault"/);
assert.match(nativeReader, /"AES-256-GCM"/);
assert.match(nativeReader, /"anouarx-document"/);
assert.match(nativeReader, /"anwar-paper-document"/);
assert.match(nativeReader, /"anouarx-document-content"/);
assert.match(nativeReader, /"anwar-paper-content"/);
assert.match(nativeReader, /NativePrintAdapter/);
assert.match(nativeReader, /PrintManager/);
assert.match(nativeReader, /HtmlCompat\.fromHtml/);
assert.match(nativeReader, /normalize\(openedText\)/);
assert.match(nativeReader, /bookmark_/);

assert.doesNotMatch(nativeWriting, /AnouarXReaderActivity|com\.anwar\.anwarx\.MainActivity/);
assert.match(nativeWriting, /NativeAnouarXActivity::class\.java/);
assert.match(nativeWriting, /NativeAnouarXActivity\.EXTRA_OPEN_LIBRARY_ITEM_ID/);
assert.doesNotMatch(nativeNotebook, /AnouarXReaderActivity|com\.anwar\.anwarx\.MainActivity/);
assert.match(nativeNotebook, /NativeAnouarXActivity::class\.java/);

assert.match(libraryStore, /AndroidKeyStore/);
assert.match(libraryStore, /AES\/GCM\/NoPadding/);
assert.match(libraryStore, /GCMParameterSpec/);
assert.match(libraryStore, /CATALOG_AAD/);
assert.match(libraryStore, /writeCatalogueAtomically/);
assert.match(libraryStore, /SHA-256/);
assert.match(libraryStore, /MAX_LIBRARY_BYTES/);
assert.match(libraryStore, /MAX_ITEMS/);
assert.match(libraryStore, /sha256\(bytes\)/);
assert.match(libraryStore, /public synchronized JSONObject getIndex/);
assert.match(libraryStore, /public synchronized byte\[\] readDocument/);
assert.match(libraryStore, /public synchronized JSONObject updateMetadata/);
assert.match(libraryStore, /public synchronized JSONObject updatePreview/);
assert.match(libraryStore, /public synchronized JSONObject removeDocument/);
assert.match(libraryStore, /public synchronized String getExportFileName/);
assert.match(libraryStore, /public synchronized JSONObject importDocument/);
assert.doesNotMatch(libraryStore, /getExternalStorageDirectory|Environment\.getExternalStorage|WRITE_EXTERNAL_STORAGE/);

assert.match(palette, /#285A50/);
assert.match(palette, /#1D443C/);
assert.match(palette, /#3F7668/);
assert.match(palette, /#B88935/);
assert.match(palette, /#F4F7F4/);
assert.match(palette, /#E1EEE8/);
assert.match(palette, /#202521/);
assert.match(palette, /#5C6E65/);
assert.match(palette, /#111916/);
assert.match(palette, /#1B2520/);
assert.match(palette, /#273B32/);
assert.match(palette, /#F2F5F1/);
assert.match(palette, /#AFC0B5/);
assert.match(palette, /#465B4F/);
assert.match(palette, /#A8C9B9/);
assert.doesNotMatch(palette, /#09264D|#0D3B32|#C9A96A|#F7F3EA/,
  "native Android palette must remain distinct from the website palette");

assert.match(cryptoSource, /PBKDF2-HMAC-SHA-256/);
assert.match(cryptoSource, /AES-256-GCM/);
assert.match(cryptoSource, /600000/);
assert.match(nativeReader, /KDF_ITERATIONS = 600_000/,
  "the native reader must use the current shared document KDF iteration count");

const moduleJavaRoot = new URL("../android/anwarx/src/main/java/", import.meta.url);
function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = new URL(entry.name + (entry.isDirectory() ? "/" : ""), "file://" + directory + "/");
    return entry.isDirectory() ? collectFiles(path.pathname) : [path.pathname];
  });
}
const moduleFiles = collectFiles(new URL("../android/anwarx/src/main/java/", import.meta.url).pathname);
for (const file of moduleFiles) {
  if (!file.endsWith(".java") && !file.endsWith(".kt")) continue;
  const source = readFileSync(file, "utf8");
  assert.doesNotMatch(source, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/,
    "the AnouarX module must be storage-only: " + file);
}

console.log("PASS: AnouarX is now a native Android reader/library, the storage module has no browser UI, and existing encrypted .anouarx/.anwarx formats remain wired into the shared AndroidKeyStore library.");
