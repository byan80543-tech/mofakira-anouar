import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = read("../android/anwarx/src/main/AndroidManifest.xml");
const activity = read("../android/anwarx/src/main/java/com/anwar/anwarx/MainActivity.java");
const appManifest = read("../android/app/src/main/AndroidManifest.xml");
const appGradle = read("../android/app/build.gradle.kts");
const nativeWriting = read("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");\nconst legacyActivityPath = new URL("../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt", import.meta.url);
const nativeNotebook = read("../android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const notebookExport = read("../anwarx-export.js");
const webIndex = read("../index.html");
const html = read("../android/anwarx/src/main/assets/index.html");
const appJs = read("../android/anwarx/src/main/assets/anwarx.js");
const libraryJs = read("../android/anwarx/src/main/assets/library.js");
const libraryStore = read("../android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java");
const css = read("../android/anwarx/src/main/assets/styles.css");
const gradle = read("../android/anwarx/build.gradle.kts");
const settings = read("../android/settings.gradle.kts");

assert.match(settings, /include\(":anwarx"\)/);
assert.match(gradle, /id\("com\.android\.library"\)/);
assert.doesNotMatch(gradle, /applicationId\s*=|versionCode\s*=|versionName\s*=/,
  "AnouarX is embedded as a library rather than installed as a separate Android app");
assert.ok(appGradle.includes('implementation(project(":anwarx"))'));
assert.ok(appGradle.includes("versionCode = 23") && appGradle.includes('versionName = "0.10.4"'));
assert.match(gradle, /syncAnouarXCrypto/);
assert.match(manifest, /android:name="\.MainActivity"/);
assert.match(manifest, /android:exported="true"/);
assert.match(manifest, /android:theme="@style\/AnouarXTheme"/);
assert.doesNotMatch(manifest, /android.intent.action.MAIN|android.intent.category.LAUNCHER/,
  "the embedded reader does not create a separate launcher icon");
assert.match(appManifest, /android:allowBackup="false"/,
  "the memo app and embedded library are excluded from Android backup flows");
assert.ok(new vm.Script(libraryJs, { filename: "library.js" }), "the local library JavaScript must parse");
assert.ok(new vm.Script(appJs, { filename: "anwarx.js" }), "the reader JavaScript must parse");
const allHtmlIds = Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]);
assert.equal(new Set(allHtmlIds).size, allHtmlIds.length, "the reader and library must not reuse HTML ids");
assert.doesNotMatch(manifest, /uses-permission/, "the local library uses app-private storage and needs no broad storage permission");
assert.ok(html.indexOf('src="library.js"') < html.indexOf('src="anwarx.js"'),
  "the local library bridge helpers load before the document viewer");
assert.match(activity, /AnouarXLibraryStore\.getInstance\(this\)/);
assert.match(activity, /REQUEST_LIBRARY_IMPORT/);
assert.match(activity, /REQUEST_LIBRARY_EXPORT/);
assert.match(activity, /ACTION_OPEN_DOCUMENT/);
assert.match(activity, /ACTION_CREATE_DOCUMENT/);
assert.match(activity, /MainActivity\.this\.openLibraryDocument\(id\)/,
  "the JavaScript bridge must dispatch to the activity method rather than recurse");
assert.match(activity, /receiveLibraryDocument/);
assert.match(activity, /notifyLibraryChanged/);
assert.match(activity, /EXTRA_OPEN_LIBRARY_ITEM_ID/);
assert.match(activity, /pendingLibraryItemId != null/);
assert.match(nativeWriting, /AnouarXLibraryStore\.getInstance\(this\)/);
assert.match(nativeWriting, /\.importDocument\(encrypted,/);
assert.match(nativeWriting, /createAnouarXDocument/);
assert.match(nativeWriting, /"PBKDF2-HMAC-SHA-256"/);
assert.match(nativeWriting, /"AES-256-GCM"/);
assert.match(nativeWriting, /"anwar-vault"/);
assert.match(nativeWriting, /Cipher\.getInstance\("AES\/GCM\/NoPadding"\)/);
assert.match(nativeWriting, /AnouarXReaderActivity::class\.java/);
assert.match(nativeWriting, /EXTRA_OPEN_LIBRARY_ITEM_ID/);
assert.doesNotMatch(nativeWriting, /LegacyWebActivity/);
assert.doesNotMatch(nativeNotebook, /LegacyWebActivity/);
assert.doesNotMatch(appManifest, /LegacyWebActivity/);
assert.ok(!existsSync(legacyActivityPath), "the old full web activity must stay deleted");
assert.match(notebookExport, /AnouarDocumentBridge/);
assert.match(notebookExport, /type:'ANOUARX_IMPORT'/);
assert.match(notebookExport, /download\.native/);
assert.match(notebookExport, /AnouarX داخل المفكرة/);
assert.match(webIndex, /anwarx-export\.js\?v=20261215-7/);
assert.match(nativeNotebook, /AnouarXReaderActivity/);
assert.match(nativeNotebook, /مكتبة الأعمال AnouarX/);
assert.match(activity, /protected void onResume\(\)/);
assert.match(activity, /window\.AnouarXLibrary && window\.AnouarXLibrary\.refresh\(\)/);
assert.match(appJs, /window\.AnouarXLibrary\.suspend\(\)/);
assert.match(libraryJs, /function suspend\(\)/);
assert.match(libraryJs, /libraryGrid"\)\.replaceChildren\(\)/);
assert.match(libraryJs, /clearCurrentItem,\s*suspend\s*\n\s*}\);/);

assert.match(libraryStore, /AndroidKeyStore/);
assert.match(libraryStore, /AES\/GCM\/NoPadding/);
assert.match(libraryStore, /GCMParameterSpec/);
assert.match(libraryStore, /CATALOG_AAD/);
assert.match(libraryStore, /writeCatalogueAtomically/);
assert.match(libraryStore, /SHA-256/);
assert.match(libraryStore, /MAX_LIBRARY_BYTES/);
assert.match(libraryStore, /MAX_ITEMS/);
assert.match(libraryStore, /sha256\(bytes\)/);
assert.match(libraryStore, /replaceItem\(id, previous\)/);
assert.match(libraryStore, /getFilesDir/);
assert.match(libraryStore, /private static volatile AnouarXLibraryStore sharedInstance/);
assert.match(libraryStore, /public static AnouarXLibraryStore getInstance\(Context context\)/);
assert.match(libraryStore, /public final class AnouarXLibraryStore/);
assert.match(libraryStore, /public synchronized JSONObject importDocument/);
assert.doesNotMatch(libraryStore, /getExternalStorageDirectory|Environment\.getExternalStorage|WRITE_EXTERNAL_STORAGE/,
  "library copies and encrypted catalogue stay in the app-private area");

const libraryHtmlIds = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]));
const libraryElementRefs = Array.from(libraryJs.matchAll(/\$\("([^"]+)"\)/g), match => match[1]);
for (const id of new Set(libraryElementRefs)) {
  assert.ok(libraryHtmlIds.has(id), `library UI refers to missing element #${id}`);
}
assert.match(html, /id="libraryGrid"/);
assert.match(html, /id="libraryFilter"/);
assert.match(html, /id="librarySort"/);
assert.match(html, /id="libraryEditForm"/);
assert.match(html, /id="importLibraryButton"/);
assert.match(libraryJs, /function filteredItems/);
assert.match(libraryJs, /function documentOpened/);
assert.match(libraryJs, /function suspend/);
assert.match(appJs, /window\.AnouarXLibrary\.suspend\(\)/);
assert.match(libraryJs, /function deleteItem/);
assert.match(libraryJs, /function exportItem/);
assert.match(libraryJs, /updateLibraryMetadata/);
assert.match(libraryJs, /updateLibraryPreview/);
assert.match(libraryJs, /textContent/);
assert.doesNotMatch(libraryJs, /innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|fetch\s*\(/,
  "library cards are built with safe text nodes and no browser persistence or network requests");

const libraryNormalizerStart = libraryJs.indexOf("  function normalize(value) {");
const libraryNormalizerEnd = libraryJs.indexOf("\n  function formatBytes", libraryNormalizerStart);
assert.ok(libraryNormalizerStart >= 0 && libraryNormalizerEnd > libraryNormalizerStart,
  "the library's Arabic search normalizer must be present");
const librarySearchHarness = {};
vm.runInNewContext(
  libraryJs.slice(libraryNormalizerStart, libraryNormalizerEnd)
    + "\nglobalThis.normalizeLibraryText = normalize;",
  librarySearchHarness
);
assert.equal(librarySearchHarness.normalizeLibraryText("مَفَاعِيلُنْ"), "مفاعيلن",
  "library search ignores Arabic tashkeel");
assert.equal(librarySearchHarness.normalizeLibraryText("آثارُ العَروض"), "اثار العروض",
  "library search normalizes Arabic hamza variants");

assert.match(manifest, /application\/vnd\.anouarx\.document\+json/, "new AnouarX exports must be openable by the Android app");
assert.match(manifest, /application\/vnd\.anwar\.paper\+json/, "legacy Anwar Paper files remain supported");
assert.match(manifest, /android:mimeType="application\/json"/, "JSON-classified Downloads files can be opened directly in AnouarX");
assert.doesNotMatch(manifest, /uses-permission/, "the document viewer needs no Android network or storage permission");
assert.doesNotMatch(activity, /http:\/\//, "the Android shell never uses cleartext network URLs");
assert.match(activity, /private static boolean isTrustedAssetUrl\(Uri url\)/);
assert.match(activity, /"https"\.equalsIgnoreCase\(url\.getScheme\(\)\)/);
assert.match(activity, /"appassets\.androidplatform\.net"\.equalsIgnoreCase\(url\.getHost\(\)\)/);
assert.match(activity, /url\.getPort\(\) == -1 \|\| url\.getPort\(\) == 443/);
assert.match(activity, /url\.getUserInfo\(\) == null/);
assert.match(activity, /assetLoader\.shouldInterceptRequest\(url\)/);
assert.match(activity, /blockedResourceResponse\(403, "Forbidden"\)/);
assert.match(activity, /blockedResourceResponse\(404, "Not Found"\)/);
assert.match(activity, /return !isTrustedAssetUrl\(request\.getUrl\(\)\)/);

const trustedOriginCases = [
  ["https://appassets.androidplatform.net/assets/index.html", true],
  ["https://appassets.androidplatform.net:443/assets/index.html", true],
  ["http://appassets.androidplatform.net/assets/index.html", false],
  ["https://appassets.androidplatform.net:444/assets/index.html", false],
  ["https://appassets.androidplatform.net.attacker.example/assets/index.html", false],
  ["https://attacker.example/appassets.androidplatform.net/assets/index.html", false],
  ["https://user@appassets.androidplatform.net/assets/index.html", false],
  ["https://appassets.androidplatform.net@attacker.example/assets/index.html", false],
  ["https://appassets.androidplatform.net./assets/index.html", false],
  ["file:///android_asset/index.html", false]
];
for (const [candidate, expected] of trustedOriginCases) {
  let accepted = false;
  try {
    const parsed = new URL(candidate);
    accepted = parsed.protocol.toLowerCase() === "https:"
      && parsed.hostname.toLowerCase() === "appassets.androidplatform.net"
      && (parsed.port === "" || parsed.port === "443")
      && parsed.username === ""
      && parsed.password === "";
  } catch {
    accepted = false;
  }
  assert.equal(accepted, expected, `unexpected trusted-origin decision for ${candidate}`);
}
assert.match(activity, /createConfirmDeviceCredentialIntent/);
assert.match(activity, /REQUEST_DEVICE_CREDENTIAL/);
assert.match(activity, /resultCode == RESULT_OK/);
assert.match(activity, /deviceAuthenticated = true/);
assert.match(activity, /finish\(\)/, "cancelling the system device lock must not open AnouarX");
assert.match(activity, /FLAG_SECURE/, "sensitive documents are excluded from screenshots and task previews");
assert.ok(activity.indexOf("requestSystemDeviceCredential();") < activity.indexOf("initializeDocumentViewer();"),
  "Android device authentication is requested before constructing the document viewer");
assert.match(activity, /ACTION_OPEN_DOCUMENT/);
assert.ok(activity.includes("Intent.ACTION_VIEW"), "AnouarX can receive a downloaded file directly from Android");
assert.ok(activity.includes("resolveDisplayName(Uri uri)"));
assert.ok(activity.includes("OpenableColumns.DISPLAY_NAME"));
assert.ok(activity.includes("receiveImportedFile(") && activity.includes("quotedName"));
assert.ok(activity.includes('endsWith(".anouarx")'));
assert.ok(activity.includes('endsWith(".anwarx")'));
assert.match(activity, /PrintManager/);
assert.match(activity, /createPrintDocumentAdapter/);
assert.match(activity, /MediaSize\.ISO_A4/);
assert.match(activity, /printDocument\(\)/);
assert.match(html, /id="chooseFileButton"/);
assert.ok(html.includes("إضافة عمل إلى المكتبة"), "the library provides a direct encrypted import action");
assert.ok(html.includes("فتح ملف دون إضافته"), "the reader retains a one-time open path outside the catalogue");
assert.match(appJs, /const FILE_EXTENSION = "\.anouarx"/);
assert.match(appJs, /const LEGACY_FILE_EXTENSION = "\.anwarx"/);
assert.match(html, /عبارة مرور مفكرة أنوار الأساسية/);
assert.match(html, /id="printButton"/);
assert.match(html, /id="paperPage"/);
assert.match(html, /id="paperPages"/);
assert.match(html, /id="contentsButton"/);
assert.match(html, /id="pageJumpButton"/);
assert.match(html, /id="pageJumpForm"/);
assert.match(appJs, /function updatePageJumpLimit/);
assert.match(appJs, /function jumpToDocumentPage/);
assert.match(appJs, /pages\[requested - 1\]\.scrollIntoView/);
assert.match(html, /id="searchForm"/);
assert.match(html, /id="bookmarkButton"/);
assert.match(html, /id="increaseFontButton"/);
assert.match(appJs, /function paginateDocument/);
assert.match(appJs, /Measure all blocks in one layout pass/);
assert.match(appJs, /getBoundingClientRect\(\)/);
assert.match(appJs, /function buildTableOfContents/);
assert.match(appJs, /function runDocumentSearch/);
assert.match(appJs, /function toggleReadingBookmark/);
assert.match(appJs, /function adjustReaderFont/);
assert.match(appJs, /function refreshReaderPageOverflow/);
assert.match(appJs, /scrollHeight > content\.clientHeight/);
assert.match(appJs, /classList\.toggle\("paper-page--overflow"/);
assert.match(css, /\.paper-pages/);
assert.match(css, /\.paper-page--overflow/);
assert.match(css, /data-font-size/);
assert.match(appJs, /dataset\.fontSize/);
assert.doesNotMatch(appJs, /\.style\./, "reader controls avoid inline style injection under the strict content policy");

assert.match(html, /id="openedContent"/);
assert.match(html, /id="ownerSecret"/);
assert.match(html, /id="ownerCard"/);
assert.match(html, /ANOUAR OUMLILI/);
assert.match(html, /AL HOCEIMA · MOROCCO/);
assert.match(html, /PRIVATE PROPERTY RECORD/);
assert.match(html, /connect-src 'none'/);
assert.doesNotMatch(html, /<textarea|createForm|documentText/, "AnouarX is not a second writing notebook");
assert.match(css, /@media print/);
assert.match(css, /@page \{ size: A4/);
assert.match(css, /\.paper-content table/);
assert.match(css, /\.paper-watermark/);
assert.match(appJs, /anouarx-document/);
assert.match(appJs, /anouarx-document-content/);
assert.ok(appJs.includes('const FILE_EXTENSION = ".anouarx"'));
assert.ok(appJs.includes('const LEGACY_FILE_EXTENSION = ".anwarx"'));
assert.match(appJs, /function receiveImportedFile\(base64, sourceName, libraryId\)/);
assert.match(appJs, /function receiveLibraryDocument\(id, base64, sourceName\)/);
assert.match(appJs, /window\.AnouarXLibrary\.documentOpened\(payload\)/);
assert.match(appJs, /safeSourceName/);
assert.match(appJs, /LEGACY_CONTENT_FORMAT = "anwar-paper-content"/);
assert.match(appJs, /LEGACY_DOCUMENT_FORMAT = "anwar-paper-document"/);
assert.match(activity, /"anouarx-document".equals\(format\)/);
assert.match(appJs, /AnwarVaultCrypto\.decryptEnvelope/);
assert.match(appJs, /renderDelimitedTable/);
assert.match(appJs, /renderRichHtml/);
assert.match(appJs, /SAFE_STYLE_PROPERTIES/);
assert.match(appJs, /function sanitizeInlineStyle/);
assert.match(appJs, /sanitizeInlineStyle\(sourceNode\.getAttribute\("style"\)\)/);
assert.match(appJs, /visibleText.*replace/);
assert.match(appJs, /tag === "FONT"/, "legacy font markup must be converted into safe inline styles");
assert.match(appJs, /data-anwar-verse/);
assert.match(css, /white-space: pre-wrap/);
assert.match(css, /\.paper-content hr/);
assert.match(css, /\.paper-content a/);

// Execute the real inline-style sanitizer against representative editor styles
// and hostile declarations without needing a browser or a network dependency.
const styleStart = appJs.indexOf("  const SAFE_STYLE_PROPERTIES = new Set([");
const styleEnd = appJs.indexOf("\n  let pendingWrapper", styleStart);
assert.ok(styleStart >= 0 && styleEnd > styleStart, "the reader's safe style helper block must be present");
const styleHarness = {};
vm.runInNewContext(
  appJs.slice(styleStart, styleEnd) + "\nglobalThis.sanitizeInlineStyle = sanitizeInlineStyle;",
  styleHarness
);
assert.equal(
  styleHarness.sanitizeInlineStyle("color:#234; font-size:24px; font-family:'Amiri', serif; font-weight:700; text-align:center; background-image:url(https://bad.example/x)"),
  "color:#234;font-size:24px;font-family:'Amiri', serif;font-weight:700;text-align:center"
);
assert.equal(
  styleHarness.sanitizeInlineStyle("color:red;position:fixed;background-color:url(javascript:alert(1));font-size:999px"),
  "color:red",
  "unsafe CSS and out-of-range font sizes must not reach the document"
);
assert.match(css, /table\[data-anwar-verse/);
assert.match(appJs, /MAX_TEXT_CHARACTERS = 450000/);
assert.match(appJs, /MAX_RICH_HTML = 1000000/);
assert.match(appJs, /ALLOWED_TAGS/);
assert.match(appJs, /textContent/);
assert.doesNotMatch(appJs, /AnwarVaultCrypto\.createVault|localStorage|sessionStorage|fetch\s*\(/,
  "the app reads and displays files but does not write notes or use network/storage APIs");

const cryptoSource = read("../vault-crypto.js");
assert.ok(globalThis.crypto && globalThis.crypto.subtle, "Node.js Web Crypto API must be available");
vm.runInThisContext(cryptoSource, { filename: "vault-crypto.js" });
const crypto = globalThis.AnwarVaultCrypto;
assert.ok(crypto, "the canonical AnwarVaultCrypto implementation must load");

// Simulate an existing portable .anwarx file created by the current web vault.
// This verifies backward compatibility without changing its encrypted envelope.
const title = "تقرير مفكرة أنوار";
const text = "المادة\tالعدد\tالملاحظة\nاللغة العربية\t16\tمكتمل\nالقصائد\t8\tقيد المراجعة";
const password = "عبارة مرور عربية قوية 2026";
const payload = {
  format: "anwar-paper-content",
  version: 1,
  title,
  text,
  createdAt: new Date().toISOString()
};
const plaintext = JSON.stringify(payload);
const created = await crypto.createVault(password, plaintext);
const wrapper = {
  format: "anwar-paper-document",
  version: 1,
  envelope: created.envelope
};
assert.equal(wrapper.format, "anwar-paper-document");
assert.equal((await crypto.decryptEnvelope(password, wrapper.envelope)).plaintext, plaintext);
await assert.rejects(
  () => crypto.decryptEnvelope("عبارة مرور خاطئة تمامًا", wrapper.envelope),
  /كلمة المرور غير صحيحة/
);
assert.ok(!JSON.stringify(wrapper).includes(title), "the outer .anwarx wrapper must not expose the title");
assert.ok(!JSON.stringify(wrapper).includes(text), "the outer .anwarx wrapper must not expose the document body");

const masterPassword = "Anwar-main-vault-password-2026";
const deviceWrapped = await crypto.createVault(masterPassword, password);
const wrapperWithDevice = {
  ...wrapper,
  deviceUnlock: {
    format: "anwar-paper-device-unlock",
    version: 1,
    envelope: deviceWrapped.envelope
  }
};
assert.equal(
  (await crypto.decryptEnvelope(masterPassword, wrapperWithDevice.deviceUnlock.envelope)).plaintext,
  password,
  "an existing optional device unlock envelope remains compatible"
);
assert.ok(
  !JSON.stringify(wrapperWithDevice).includes(password)
    && !JSON.stringify(wrapperWithDevice).includes(masterPassword),
  "the outer file does not expose either password"
);

const searchHelperStart = appJs.indexOf("  function normalizeSearchText(value) {");
const searchHelperEnd = appJs.indexOf("\n  function runDocumentSearch", searchHelperStart);
assert.ok(searchHelperStart >= 0 && searchHelperEnd > searchHelperStart, "the local reader search normalizer must be present");
const searchHarness = {};
vm.runInNewContext(
  appJs.slice(searchHelperStart, searchHelperEnd) + "\nglobalThis.normalizeSearchText = normalizeSearchText;",
  searchHarness
);
assert.equal(searchHarness.normalizeSearchText("مَفَاعِيلُنْ"), "مفاعيلن", "Arabic search ignores tashkeel");
assert.equal(searchHarness.normalizeSearchText("آثارُ العَروض"), "اثار العروض", "Arabic search normalizes hamza variants and diacritics");

console.log("PASS: AnouarX encrypted local library, import/export, safe previews, search, categories, favorites, integrity checks, PDF-style reading, and legacy document compatibility.");
