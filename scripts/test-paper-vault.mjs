import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

if(!globalThis.crypto?.subtle){
 Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const moduleSource=fs.readFileSync(new URL('../paper-vault.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../paper-vault.css',import.meta.url),'utf8');
const worker=fs.readFileSync(new URL('../service-worker.js',import.meta.url),'utf8');
const freshness=fs.readFileSync(new URL('./test-asset-version-freshness.mjs',import.meta.url),'utf8');
assert.doesNotThrow(()=>new vm.Script(moduleSource,{filename:'paper-vault.js'}),'paper vault controller parses');
assert.ok(html.includes('id="anwarPaperVaultBtn"'),'the paper vault has one compact editor entry point');
assert.ok(html.includes('id="anwarPaperVaultDialog"'),'the paper vault dialog exists');
assert.ok(html.includes('id="anwarPaperFilePicker"')&&html.includes('accept=".anwarx,application/json"'),'the restore picker accepts the encrypted format');
assert.ok(html.includes('id="anwarPaperPreviewText"')&&html.includes('id="anwarPaperPreviewTitle"'),'the viewer exposes title and text preview nodes');
assert.ok(html.includes('id="anwarPaperInstallBtn"')&&html.includes('تثبيت مفكرة أنوار كتطبيق على الهاتف'),'the paper exposes a phone app installation action');
assert.ok(html.includes('id="anwarPaperOpenWithPattern"')&&html.includes('فتح بالنمط على هذا الهاتف'),'the paper exposes a device-bound pattern shortcut when available');
assert.ok(html.includes('id="anwarPaperOwnerSecret"')&&html.includes('id="ownerDialog"'),'the printed signature opens the existing ownership details');
assert.ok(html.includes('href="./paper-vault.css?v=20261213-3"'),'the versioned standalone stylesheet is linked');
assert.ok(html.includes('src="./paper-vault.js?v=20261213-3"'),'the versioned standalone controller is loaded');
assert.ok(css.includes('white-space:pre-wrap')&&html.includes('ANOUAR OUMLILI'),'paper styling retains readable text and the signature');
assert.ok(css.includes('color:#40586b')&&css.includes('background:#f6f1e5'),'the toolbar entry remains visible against a light toolbar');
assert.ok(worker.includes("'./paper-vault.js?v=20261213-3'")&&worker.includes("'./paper-vault.css?v=20261213-3'"),'the offline shell includes the viewer assets');
assert.ok(worker.includes('anwar-shell-2026-12-13-v609'),'the new paper actions receive a fresh offline shell');
assert.ok(freshness.includes("'paper-vault.js'")&&freshness.includes("'paper-vault.css'"),'asset freshness checks cover both new assets');

for(const risky of [/\bfetch\s*\(/,/XMLHttpRequest/,/WebSocket/,/localStorage/,/indexedDB/i,/navigator\.sendBeacon/]){
 assert.ok(!risky.test(moduleSource),'paper vault does not use network or persistent browser storage: '+risky);
}
assert.ok(moduleSource.includes('cryptoApi.createVault'),'new documents use the existing audited vault crypto API');
assert.ok(moduleSource.includes('root.AnwarVaultCrypto.decryptEnvelope'),'portable documents are decrypted with the existing vault crypto API');
assert.ok(moduleSource.includes('root.AnwarVaultCrypto.validateEnvelope'),'the encrypted envelope is validated before password entry');
assert.ok(moduleSource.includes('file.text()'),'selected files are read locally in the browser');
assert.ok(moduleSource.includes("'.anwarx'"),'the downloaded file uses the Anwar extension');
assert.ok(moduleSource.includes('verified!==plaintext'),'encryption is verified before download');
assert.ok(moduleSource.includes("'beforeinstallprompt'")&&moduleSource.includes("'appinstalled'")&&moduleSource.includes('installAnwarApp'),'PWA install prompts and installed-state handling are wired');
assert.ok(moduleSource.includes("ownerSecret?.addEventListener('click',openOwnershipDialog)'),'the hidden signature opens the ownership dialog');
assert.ok(moduleSource.includes('pendingDeviceEnvelope')&&moduleSource.includes('openEncryptedDocumentWithPattern'),'the file reader supports a device-bound unlock wrapper');
assert.ok(moduleSource.includes('downloadEncryptedDocument(created.envelope,deviceUnlockEnvelope)')&&moduleSource.includes('DEVICE_UNLOCK_FORMAT'),'the saved file retains its optional encrypted pattern wrapper');

await import('../vault-crypto.js');
const cryptoApi=globalThis.AnwarVaultCrypto;
const password='Anouar-paper-test-2026!';
const secretTitle='قصيدة لا تظهر في الغلاف';
const secretText='يا صاحبي هذا نص عربي خاص لا ينبغي أن يظهر في الملف المشفر.';
const payload=JSON.stringify({format:'anwar-paper-content',version:1,title:secretTitle,text:secretText,createdAt:'2026-12-13T12:00:00.000Z'});
const created=await cryptoApi.createVault(password,payload);
const serialized=JSON.stringify({format:'anwar-paper-document',version:1,envelope:created.envelope});
assert.ok(!serialized.includes(secretTitle)&&!serialized.includes(secretText)&&!serialized.includes(password),'the outer .anwarx file exposes no title, text or passphrase');
const masterPassword='Anouar-master-vault-test-2026!';
const deviceWrapped=await cryptoApi.createVault(masterPassword,password);
const serializedWithDevice=JSON.stringify({
 format:'anwar-paper-document',version:1,envelope:created.envelope,
 deviceUnlock:{format:'anwar-paper-device-unlock',version:1,envelope:deviceWrapped.envelope}
});
assert.ok(!serializedWithDevice.includes(secretTitle)&&!serializedWithDevice.includes(secretText)&&!serializedWithDevice.includes(password)&&!serializedWithDevice.includes(masterPassword),'the pattern wrapper exposes no content or either passphrase');
const restoredDocumentPassword=(await cryptoApi.decryptEnvelope(masterPassword,deviceWrapped.envelope)).plaintext;
assert.equal(restoredDocumentPassword,password,'the device-protected wrapper restores the document passphrase');
assert.equal((await cryptoApi.decryptEnvelope(restoredDocumentPassword,created.envelope)).plaintext,payload,'the device shortcut opens the original document payload');
await assert.rejects(()=>cryptoApi.decryptEnvelope('Wrong-master-vault-test-2026!',deviceWrapped.envelope),/كلمة المرور غير صحيحة|تالف/,'the wrong device-vault password cannot unwrap the shortcut');
assert.equal(await cryptoApi.decryptWithKey(created.key,created.envelope),payload,'the authenticated ciphertext round-trips');
assert.equal((await cryptoApi.decryptEnvelope(password,created.envelope)).plaintext,payload,'the document can be reopened with its passphrase');
await assert.rejects(()=>cryptoApi.decryptEnvelope('Wrong-paper-password-2026',created.envelope),/كلمة المرور غير صحيحة|تالف/,'wrong passphrases are rejected');
const altered={...created.envelope,ciphertext:(created.envelope.ciphertext[0]==='A'?'B':'A')+created.envelope.ciphertext.slice(1)};
await assert.rejects(()=>cryptoApi.decryptEnvelope(password,altered),/غير صالحة|تالف/,'tampered files are rejected');
console.log('Anwar Paper Vault format, privacy boundaries, offline assets and encrypted round-trip tests passed.');
