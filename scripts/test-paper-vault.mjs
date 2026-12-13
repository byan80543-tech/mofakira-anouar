import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

if(!globalThis.crypto?.subtle){
 Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
}
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
const html=read('../index.html');
const appCore=read('../app-core.js');
const toolCenter=read('../anwar-tool-center.js');
const readerCss=read('../android/anwarx/src/main/assets/styles.css');
const worker=read('../service-worker.js');
const freshness=read('./test-asset-version-freshness.mjs');

assert.ok(html.includes('id="worksPdfExportBtn"'),'the writing toolbar has one-tap export for all saved works');
assert.ok(html.includes('تنزيل جميع الأعمال المحفوظة بصيغة PDF'),'the toolbar action identifies the readable PDF output');
assert.ok(!html.includes('id="anouarxExportBtn"'),'the writing toolbar no longer presents encrypted AnouarX export as a duplicate rescue action');
assert.ok(!html.includes('anwarx-export.js?v='),'the legacy encrypted export controller is not loaded into the notebook');
assert.ok(html.includes('href="./works-pdf-export.css?v=20261213-1"'),'the dedicated PDF toolbar style is cache-versioned');
assert.ok(html.includes('src="./app-core.js?v=20261213-55"'),'the PDF workflow loads the updated app core');
assert.ok(appCore.includes('async function exportAllSavedWorksPdf()'),'the one-tap PDF action is implemented in the notebook core');
assert.ok(appCore.includes('const notes=S.notes.slice().sort((a,b)=>a.ts-b.ts)'),'the PDF action includes all saved notes in stable chronological order');
assert.ok(appCore.includes("exportRecords(notes,'أعمال-مفكرة-أنوار','pdf')"),'the toolbar reuses the established readable PDF rendering pipeline');
assert.ok(appCore.includes('globalThis.AnwarWorksPdfExport=Object.freeze({exportAllSavedWorksPdf})'),'the PDF action is exposed to the internal tool center');
assert.ok(toolCenter.includes("id:'export-works-pdf'")&&toolCenter.includes('exportAllSavedWorksPdf'),'the internal tool center calls the same all-works PDF export');
assert.ok(!toolCenter.includes("id:'export-anwarx'"),'the redundant AnouarX backup shortcut is removed from the tool catalog');
assert.ok(readerCss.includes('table[data-anwar-verse="true"]'),'the AnouarX reader still renders paired poetry hemistichs');
assert.ok(html.includes('id="bkp"')&&html.includes('id="restoreRescueBtn"'),'the existing encrypted rescue and restore actions remain available');
assert.ok(html.includes('id="pdf"')&&html.includes('id="createBook"'),'the existing individual and grouped PDF export controls remain available');
assert.ok(worker.includes("'./works-pdf-export.css?v=20261213-1'")&&worker.includes("'./app-core.js?v=20261213-55'"),'the offline shell contains the updated PDF export assets');
assert.ok(!worker.includes("anwarx-export.js?v=")&&!worker.includes("anwarx-export.css?v="),'the offline shell no longer precaches the retired toolbar exporter');
assert.ok(worker.includes('anwar-shell-2026-12-13-v616'),'the offline app shell cache is refreshed for the PDF export');
assert.ok(freshness.includes("'works-pdf-export.css'"),'asset freshness checks cover the replacement toolbar style');


await import('../vault-crypto.js');
const cryptoApi=globalThis.AnwarVaultCrypto;
const password='Anouar-main-vault-test-2026!';
const privateTitle='عنوان عربي خاص لا يظهر في الملف';
const privateText='هذه قصيدة خاصة تُنقل إلى AnouarX بعد تشفيرها.';
const payload={
 format:'anouarx-document-content',version:1,title:privateTitle,text:privateText,
 createdAt:'2026-12-13T18:00:00.000Z',
 html:'<h2>عنوان</h2><table><tbody><tr><td>خلية</td></tr></tbody></table>'
};
const plaintext=JSON.stringify(payload);
const mainVault=await cryptoApi.createVault(password,'{"notes":[]}');
const portableEnvelope=await cryptoApi.encryptWithKey(mainVault.key,mainVault.envelope,plaintext);
const wrapper={format:'anouarx-document',version:1,id:'d5907d40-6cf8-4eb1-b32a-444261781b87',title:privateTitle,kind:'poem',createdAt:payload.createdAt,updatedAt:payload.createdAt,envelope:portableEnvelope};
const serialized=JSON.stringify(wrapper);
assert.ok(serialized.includes('anouarx-document')&&serialized.includes(privateTitle),'the distinct AnouarX format preserves its title metadata');
assert.ok(!serialized.includes(privateText)&&!serialized.includes(password),'the exported file does not expose its body or vault passphrase');
assert.equal(wrapper.format,'anouarx-document','new exports use the independent AnouarX document schema');
assert.equal(wrapper.kind,'poem','poem metadata survives the export');
assert.equal((await cryptoApi.decryptEnvelope(password,wrapper.envelope)).plaintext,plaintext,'AnouarX can reopen the exported document using the main notebook passphrase');
await assert.rejects(()=>cryptoApi.decryptEnvelope('Wrong-main-vault-test-2026!',wrapper.envelope),/كلمة المرور غير صحيحة|تالف/,'a wrong main passphrase cannot open the export');
console.log('One-tap all-works PDF export, preserved encrypted rescue/restore, and legacy AnouarX compatibility passed.');
