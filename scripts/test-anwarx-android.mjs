import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = read("../android/anwarx/src/main/AndroidManifest.xml");
const activity = read("../android/anwarx/src/main/java/com/anwar/anwarx/MainActivity.java");
const html = read("../android/anwarx/src/main/assets/index.html");
const appJs = read("../android/anwarx/src/main/assets/anwarx.js");
const css = read("../android/anwarx/src/main/assets/styles.css");
const gradle = read("../android/anwarx/build.gradle.kts");
const settings = read("../android/settings.gradle.kts");

assert.match(settings, /include\(":anwarx"\)/);
assert.ok(gradle.includes('applicationId = "com.anwar.anwarx"'));
assert.ok(gradle.includes("versionCode = 4") && gradle.includes('versionName = "1.0.3"'));
assert.match(gradle, /syncAnouarXCrypto/);
assert.match(manifest, /android:label="AnouarX"/);
assert.match(manifest, /application\/vnd\.anouarx\.document\+json/, "new AnouarX exports must be openable by the Android app");
assert.match(manifest, /application\/vnd\.anwar\.paper\+json/, "legacy Anwar Paper files remain supported");
assert.match(manifest, /android:mimeType="application\/json"/, "JSON-classified Downloads files can be opened directly in AnouarX");
assert.doesNotMatch(manifest, /uses-permission/, "the document viewer needs no Android network or storage permission");
assert.ok(!activity.includes("http://"), "the Android shell never uses cleartext network URLs");
assert.ok(activity.includes("https://appassets.androidplatform.net"), "the WebView uses only its local asset origin");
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
assert.ok(html.includes("اضغط عليه من «التنزيلات»"), "the viewer explains that a downloaded AnouarX file opens directly from Downloads");
assert.ok(html.includes(".anouarx"));
assert.ok(html.includes(".anwarx"), "the viewer continues to explain support for old files");
assert.match(html, /عبارة مرور مفكرة أنوار الأساسية/);
assert.match(html, /id="printButton"/);
assert.match(html, /id="paperPage"/);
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
assert.ok(appJs.includes("function receiveImportedFile(base64, sourceName)"));
assert.match(appJs, /safeSourceName/);
assert.match(appJs, /LEGACY_CONTENT_FORMAT = "anwar-paper-content"/);
assert.match(appJs, /LEGACY_DOCUMENT_FORMAT = "anwar-paper-document"/);
assert.match(activity, /"anouarx-document".equals\(format\)/);
assert.match(appJs, /AnwarVaultCrypto\.decryptEnvelope/);
assert.match(appJs, /renderDelimitedTable/);
assert.match(appJs, /renderRichHtml/);
assert.match(appJs, /data-anwar-verse/);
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

console.log("PASS: AnouarX direct file opening, .anouarx downloads, legacy .anwarx compatibility, local decryption, PDF-style viewer and print.");
