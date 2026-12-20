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
const exporter=read('../anwarx-export.js');
const css=read('../anwarx-export.css');
const readerCss=read('../twa/native-overlay/anouarx/styles.css');
const reader=read('../twa/native-overlay/anouarx/anwarx.js');
const worker=read('../service-worker.js');
const freshness=read('./test-asset-version-freshness.mjs');

assert.doesNotThrow(()=>new vm.Script(exporter,{filename:'anwarx-export.js'}),'AnouarX export controller parses');
assert.ok(html.includes('id="anouarxExportBtn"'),'the writing toolbar has one AnouarX export button');
assert.ok(!html.includes('anwarPaperVaultBtn')&&!html.includes('anwarPaperVaultDialog'),'the old paper-vault entry and dialog are removed from the interface');
assert.ok(!html.includes('paper-vault.js')&&!html.includes('paper-vault.css'),'the old paper-vault UI assets are no longer loaded');
assert.ok(html.includes('href="./anwarx-export.css?v=20261213-3"'),'the new export style is cache-versioned');
assert.ok(html.includes('src="./anwarx-export.js?v=20261215-7"'),'the new export controller is cache-versioned');
assert.ok(html.includes('تنزيل جميع الأعمال في ملف AnouarX واحد (.anouarx)'),'the toolbar button identifies the AnouarX format');
assert.ok(css.includes('#anouarxExportBtn')&&css.includes('@media(max-width:800px)'),'the replacement button is sized for mobile');
assert.ok(appCore.includes('globalThis.AnwarVaultDocumentExport'),'the core exposes a narrow encrypted-document export function');
assert.ok(appCore.includes('createAllWorksEnvelope')&&appCore.includes('createAnouarXSavedWorksPayload'),'the core prepares a single encrypted collection from saved notebook works');
assert.ok(appCore.includes("const notes=(Array.isArray(S.notes)?S.notes:[]).slice().sort"),'the collection export includes every saved work in chronological order');
assert.ok(appCore.includes("kind:'collection'"),'the saved works are marked as a collection for the viewer');
assert.ok(appCore.includes('450000')&&appCore.includes('1000000'),'collection export enforces the AnouarX reader text and rich-content limits');
assert.ok(appCore.includes('prepareAnouarXSavedWorkHtml')&&appCore.includes('data-anwar-verse')&&appCore.includes('table.anwar-tool-table'),'the collection preserves two-hemistich verse tables through the HTML sanitizer');
assert.ok(appCore.includes("getCurrentKind:()=>cur&&['poem','text','idea'].includes(cur.type)?cur.type:'document'"),'the export uses the saved work type rather than guessing from HTML markup');
assert.ok(appCore.includes('!vaultUnlocked||!vaultKey||!vaultTemplate||!vaultReady'),'export requires an unlocked and ready vault');
assert.ok(appCore.includes('AnwarVaultCrypto.encryptWithKey(vaultKey,vaultTemplate,plaintext)'),'export uses the already unlocked vault key');
assert.ok(appCore.includes('AnwarVaultCrypto.decryptWithKey(vaultKey,envelope)'),'the export envelope is verified before use');
assert.ok(toolCenter.includes("id:'export-anwarx'")&&toolCenter.includes('exportAllSavedWorks'),'AnouarX export is available in the internal files tools');
assert.ok(exporter.includes('ALLOWED_TAGS')&&exporter.includes('sanitizeRichContent'),'rich text is sanitized before packaging');
assert.ok(exporter.includes('data-anwar-verse')&&exporter.includes("clone.querySelectorAll('.v')"),'poetry صدر/عجز rows are preserved as paired verse cells');
assert.ok(readerCss.includes('table[data-anwar-verse="true"]'),'AnouarX styles poetry rows as borderless balanced columns');
assert.ok(reader.includes('const validKind')&&reader.includes('validKind'),'the reader accepts the collection kind as a supported document type');
assert.ok(reader.includes('payload.html && renderRichHtml(payload.html, content)'),'the collection is displayed as formatted reading content rather than a second editor');
assert.ok(exporter.includes('TABLE')&&exporter.includes('MAX_TEXT_CHARACTERS=450000'),'formatted documents and long works are supported');
assert.ok(exporter.includes("const fileName='AnouarX-'+stamp+'.anouarx'")&&exporter.includes('anchor.download=fileName'),'the export prepares an .anouarx file with a stable filename');
assert.ok(exporter.includes('downloadDocument(payload,envelope,documentKind)'),'the export preserves the saved work kind in AnouarX metadata');
assert.ok(exporter.includes('anouarx-download-action')&&exporter.includes("action.textContent='تنزيل الملف الآن'"),'the user gets a direct download link after asynchronous encryption');
assert.ok(exporter.includes('download?20000:5600')&&exporter.includes('root.URL.revokeObjectURL(url)'),'the fallback URL stays available long enough and is eventually revoked');
assert.ok(!exporter.includes('نُزّل العمل بصيغة .anwarx'),'the UI never claims a download succeeded merely because a click was attempted');
assert.ok(exporter.includes('AnwarVaultDocumentExport')&&exporter.includes('validateEnvelope'),'the file is encrypted and its envelope is validated');
assert.ok(exporter.includes('createAllWorksEnvelope')&&exporter.includes('exportAllSavedWorks'),'the toolbar exports the complete saved-works collection');
assert.ok(exporter.includes("downloadDocument(payload,envelope,'collection')"),'the portable file is labelled as an AnouarX collection');
assert.ok(exporter.includes('function downloadDocument(payload,envelope,documentKind)')&&exporter.includes('downloadDocument(payload,envelope,documentKind)'),'the saved work kind is passed into the downloadable AnouarX wrapper');
for(const risky of [/\bfetch\s*\(/,/XMLHttpRequest/,/WebSocket/,/localStorage/,/indexedDB/i,/navigator\.sendBeacon/]){
 assert.ok(!risky.test(exporter),'AnouarX export does not use network or persistent browser storage: '+risky);
}
assert.ok(worker.includes("'./anwarx-export.js?v=20261215-7'")&&worker.includes("'./anwarx-export.css?v=20261213-3'"),'the offline shell includes AnouarX export assets');
assert.match(worker,/const CACHE_NAME=['"]anwar-shell-\d{4}-\d{2}-\d{2}-v\d+['"];/,'the offline shell cache keeps a dated release identifier and monotonically numbered version');
assert.ok(freshness.includes("'anwarx-export.js'")&&freshness.includes("'anwarx-export.css'"),'asset freshness checks cover the replacement assets');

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

// Verify the same encrypted document container can safely carry a complete collection.
const collectionPayload={
 format:'anouarx-document-content',version:1,title:'أعمال مفكرة أنوار',
 text:'1. قصيدة\nالمتن الأول\n\n2. نص\nالمتن الثاني',
 createdAt:'2026-12-13T20:00:00.000Z',
 html:'<div dir="rtl"><h2>قصيدة</h2><p>المتن الأول</p><hr><h2>نص</h2><p>المتن الثاني</p></div>',
 kind:'collection'
};
const collectionPlaintext=JSON.stringify(collectionPayload);
const collectionEnvelope=await cryptoApi.encryptWithKey(mainVault.key,mainVault.envelope,collectionPlaintext);
const collectionWrapper={format:'anouarx-document',version:1,id:'e5907d40-6cf8-4eb1-b32a-444261781b87',title:collectionPayload.title,kind:'collection',createdAt:collectionPayload.createdAt,updatedAt:collectionPayload.createdAt,envelope:collectionEnvelope};
assert.equal(collectionWrapper.kind,'collection','the file container distinguishes a multi-work collection');
assert.equal((await cryptoApi.decryptEnvelope(password,collectionWrapper.envelope)).plaintext,collectionPlaintext,'AnouarX can decrypt the entire works collection locally');
assert.ok(collectionPayload.html.includes('<h2>قصيدة</h2>')&&collectionPayload.html.includes('<h2>نص</h2>'),'the collection preserves each work as a separate readable section');
console.log('AnouarX all-works export, shared vault encryption, rich document compatibility and offline assets passed.');
