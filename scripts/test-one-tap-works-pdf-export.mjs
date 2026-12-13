import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const core = read('../app-core.js');
const tools = read('../anwar-tool-center.js');
const worker = read('../service-worker.js');

assert.match(html, /id="worksPdfExportBtn"/);
assert.match(html, /تنزيل جميع الأعمال المحفوظة بصيغة PDF/);
assert.doesNotMatch(html, /id="anouarxExportBtn"/);
assert.doesNotMatch(html, /anwarx-export\.js\?v=/);
assert.match(html, /id="bkp"/);
assert.match(html, /id="restoreRescueBtn"/);
assert.match(core, /async function exportAllSavedWorksPdf\(\)/);
assert.match(core, /if\(cur\)flushPendingEdit\(false\)/);
assert.match(core, /const notes=S\.notes\.slice\(\)\.sort\(\(a,b\)=>a\.ts-b\.ts\)/);
assert.match(core, /exportRecords\(notes,'أعمال-مفكرة-أنوار','pdf'\)/);
assert.match(core, /globalThis\.AnwarWorksPdfExport=Object\.freeze\(\{exportAllSavedWorksPdf\}\)/);
assert.match(tools, /id:'export-works-pdf'/);
assert.match(tools, /const exporter=root\.AnwarWorksPdfExport/);
assert.doesNotMatch(tools, /id:'export-anwarx'/);
assert.match(worker, /anwar-shell-2026-12-13-v616/);
assert.match(worker, /works-pdf-export\.css\?v=20261213-1/);
assert.doesNotMatch(worker, /anwarx-export\.js\?v=/);
assert.match(html, /href="\.\/works-pdf-export\.css\?v=20261213-1"/);
assert.match(html, /src="\.\/app-core\.js\?v=20261213-55"/);
assert.match(html, /anwar-tool-center\.js\?v=20261213-2/);

console.log('One-tap PDF export for all saved notebook works passed.');
