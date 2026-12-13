import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = read("../android/anwarx/src/main/AndroidManifest.xml");
const activity = read("../android/anwarx/src/main/java/com/anwar/anwarx/MainActivity.java");
const html = read("../android/anwarx/src/main/assets/index.html");
const appJs = read("../android/anwarx/src/main/assets/anwarx.js");
const gradle = read("../android/anwarx/build.gradle.kts");
const settings = read("../android/settings.gradle.kts");

assert.match(settings, /include\(":anwarx"\)/);
assert.match(gradle, /applicationId = "com\.anwar\.anwarx"/);
assert.match(gradle, /syncAnouarXCrypto/);
assert.match(manifest, /android:label="AnouarX"/);
assert.doesNotMatch(manifest, /uses-permission/);
assert.doesNotMatch(activity, /http:\/\/|https?:\/\/(?!appassets\.androidplatform\.net)/);
assert.match(activity, /ACTION_OPEN_DOCUMENT/);
assert.match(activity, /ACTION_CREATE_DOCUMENT/);
assert.match(activity, /MAX_DOCUMENT_BYTES/);
assert.match(html, /vault-crypto\.js/);
assert.match(html, /connect-src 'none'/);
assert.match(appJs, /anwar-paper-document/);
assert.match(appJs, /AnwarVaultCrypto\.createVault/);
assert.match(appJs, /AnwarVaultCrypto\.decryptEnvelope/);
assert.match(appJs, /textContent/);
assert.doesNotMatch(appJs, /localStorage|sessionStorage|fetch\s*\(/);

const cryptoSource = read("../vault-crypto.js");
assert.ok(globalThis.crypto && globalThis.crypto.subtle, "Node.js Web Crypto API must be available");
vm.runInThisContext(cryptoSource, { filename: "vault-crypto.js" });
const crypto = globalThis.AnwarVaultCrypto;
assert.ok(crypto, "the canonical AnwarVaultCrypto implementation must load");

const title = "قصيدة الحمد لله";
const text = "الحمد لله رب العالمين\nيا صاحبي هذا بيانٌ واضحٌ";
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

console.log("PASS: standalone AnouarX module configuration, offline-only bridge and shared .anwarx AES-256-GCM format.");
