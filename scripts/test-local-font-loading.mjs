import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const core=fs.readFileSync(new URL('../app-core.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const worker=fs.readFileSync(new URL('../service-worker.js',import.meta.url),'utf8');
const writingIntelligence=fs.readFileSync(new URL('../editor-writing-intelligence.js',import.meta.url),'utf8');
const contextualTools=fs.readFileSync(new URL('../editor-contextual-tools.js',import.meta.url),'utf8');

// A normal page visit must not schedule a background request to Google Fonts.
assert.ok(!core.includes('function scheduleBaseFonts'), 'startup font scheduler is removed');
assert.ok(!core.includes('scheduleBaseFonts();'), 'startup font scheduler is never invoked');
assert.equal((core.match(/loadFontStylesheets\(false\)/g)||[]).length,1,
  'the base font bundle has exactly one call site');

const openNoteStart=core.indexOf('function openNote(n){');
const openNoteEnd=core.indexOf('\nfunction newNote(){',openNoteStart);
assert.ok(openNoteStart>=0&&openNoteEnd>openNoteStart,'openNote function is present');
const openNote=core.slice(openNoteStart,openNoteEnd);
const editorBranch=openNote.indexOf('if(on){');
const baseFontCall=openNote.indexOf('loadFontStylesheets(false)');
const closedBranchMatch=openNote.slice(editorBranch).match(/\n\s*else\s*\{/);
const closedBranch=closedBranchMatch?editorBranch+closedBranchMatch.index:-1;
assert.ok(editorBranch>=0&&baseFontCall>editorBranch&&baseFontCall<closedBranch,
  'base fonts are requested only when a note is opened in the editor');

// Keep the full font catalogue available after an explicit font-picker action.
assert.ok(core.includes("loadFontStylesheets(true).catch(error=>{console.warn(error);toast('بعض الخطوط تحتاج إلى اتصال بالإنترنت'"),
  'extended font catalogue remains user-triggered from the writing toolbar');
assert.ok(core.includes('loadFontStylesheets(true).then(()=>{if(dialog.open)renderAdhkarFontOptions(search.value)}'),
  'the adhkar font catalogue remains user-triggered');
assert.ok(core.includes("https://fonts.googleapis.com/css2?family="),
  'selectable Arabic fonts remain available from the approved provider');

// The explicit print/PDF paths remain intact; this change does not silently
// remove export capabilities or broaden the Content Security Policy.
assert.ok(core.includes("f.replace(/ /g,'+')}&display=swap"),
  'the print action may still request the selected font only when the visitor prints');
assert.ok(core.includes('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'),
  'PDF rendering library remains on its explicit export path with its integrity value');

// The preload and script must resolve to the same current app bundle.
const preload=html.match(/<link rel="preload" href="([^"]*app-core[.]js[?]v=20\d{6}-(\d+))" as="script">/);
const script=html.match(/<script src="([^"]*app-core[.]js[?]v=20\d{6}-(\d+))" defer><\/script>/);
assert.ok(preload&&script&&preload[1]===script[1]&&Number(script[2])>=35,
  'preload and script use the same current app bundle revision');
assert.ok(!html.includes('app-core.js?v=20261129-87')&&!html.includes('app-core.js?v=20261129-86'),
  'no stale app-core asset reference remains');
const shellRevision = worker.match(/const CACHE_NAME='anwar-shell-[0-9]{4}-[0-9]{2}-[0-9]{2}-v([0-9]+)';/);
assert.ok(shellRevision && Number(shellRevision[1]) >= 304,
  'service worker shell cache revision includes the current offline security update');

// The writing-context engine is a local, deterministic helper. It must not
// read or write browser storage, nor open a network channel.
assert.ok(html.includes('<script src="./editor-writing-intelligence.js?v=20261203-4" defer></script>'),
  'the writing-context engine is loaded as a deferred local asset');
assert.ok(worker.includes("'./editor-writing-intelligence.js?v=20261203-4'"),
  'the writing-context engine is included in the offline app shell');
assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB)\b/.test(writingIntelligence),
  'writing-context analysis does not access network or browser storage APIs');

const sandbox={};
vm.runInNewContext(writingIntelligence,sandbox,{timeout:1000});
const classify=sandbox.AnwarWritingIntelligence?.classifyWritingContext;
const resolve=sandbox.AnwarWritingIntelligence?.resolveWritingContext;
assert.equal(typeof classify,'function','the deterministic writing-context classifier is exposed');
assert.equal(typeof resolve,'function','the free-writing context resolver is exposed');

const poem='على شرفة الليل أرقب نجمة\nوفي كفّي بقايا حكاية\nيمرّ النسيم كأنه وعد\nويوقظ في القلب ألف أغنية';
assert.equal(classify(poem)?.kind,'poem','short poetic lines are recognized conservatively');

const list='- مراجعة المسودة\n- تدقيق العنوان\n- تجهيز النسخة النهائية';
assert.equal(classify(list)?.kind,'list','explicit bullet lists are recognized');

const idea='فكرة: مساحة كتابة تتكيف مع نوع النص وتكشف أدواته عند الحاجة';
assert.equal(classify(idea)?.kind,'idea','explicit idea notes are recognized');

const prose='هذا نص طويل يشرح الفكرة في سياق متصل ويعرض أسبابها ونتائجها.\n\nثم ينتقل إلى فقرة أخرى تتناول التفاصيل العملية، وتشرح كيف يمكن تطوير التجربة تدريجيًا مع الحفاظ على سهولة الكتابة ووضوح الواجهة.';
assert.equal(classify(prose)?.kind,'prose','long multi-paragraph prose is recognized');
const singleParagraph='يبدأ الكاتب هنا بمقدمة واضحة تعرض الفكرة وتشرح خلفيتها وأسبابها، ثم تنتقل الجمل إلى بيان التفاصيل والنتائج المتوقعة بصورة مترابطة دون فواصل أسطر داخل الفقرة الواحدة.';
assert.equal(classify(singleParagraph)?.kind,'prose',
  'single-block prose is recognized without visual line breaks');
assert.equal(resolve('ملاحظة أولية قصيرة')?.kind,'free',
  'ordinary short writing keeps the free-writing context visible');
assert.equal(resolve(''),null,'empty writing does not show the contextual prompt');
assert.ok(html.includes('<style id="anwar-contextual-tools-ui-v1">'),
  'the compact contextual toolbar has a dedicated editor style');
assert.ok(html.includes('<style id="anwar-contextual-suite-ui-v1">'),
  'the unified frameless contextual writing suite has a dedicated style');
assert.ok(html.includes('#app.anwar-contextual-suite-ready.anwar-contextual-tools-visible #rib,'),
  'the original bottom ribbon remains in the DOM but is hidden while the contextual suite is active');
assert.ok(html.includes('overflow-x:auto;overflow-y:hidden;white-space:nowrap;'),
  'the unified toolbar keeps every tool reachable through horizontal touch scrolling');
assert.ok(html.includes('border:0!important;border-radius:0!important;'),
  'contextual tools use frameless controls rather than popup cards');
assert.ok(html.includes('<script src="./editor-contextual-tools.js?v=20261204-1" defer></script>'),
  'the docked first-character toolbar is loaded as a local deferred asset');
assert.ok(worker.includes("'./editor-contextual-tools.js?v=20261204-1'"),
  'the contextual toolbar is included in the offline app shell');
assert.ok(html.indexOf('editor-contextual-tools.js')<html.indexOf('editor-writing-intelligence.js'),
  'the contextual toolbar API loads before the writing-context engine');
assert.ok(html.includes('<div class="rib" id="rib"'),
  'the original bottom writing ribbon remains present during the trial');
assert.ok(html.includes('#rib-panels #anwarWritingContextNotice{display:none!important}'),
  'the former full-width context notice is hidden to avoid duplicate clutter');
assert.ok(writingIntelligence.includes('root.AnwarContextualTools.setWritingContext'),
  'writing-context suggestions are handed to the contextual toolbar');
for(const tool of ['insert-verse','read-aloud','copy-text','pin-note','inspiration','focus-mode','import-file','rescue-backup','restore-rescue','rescue-reminder','history','delete-note','print','export-pdf','export-word','export-book']){
 assert.ok(contextualTools.includes("'"+tool+"'"),'contextual suite exposes '+tool);
}
assert.ok(contextualTools.includes("toolbar.querySelectorAll('[data-export-tool]').forEach(item=>item.hidden=!finished)"),
  'print and download actions remain hidden until the writer finishes');
assert.ok(contextualTools.includes("app.classList.add('anwar-contextual-suite-ready')"),
  'the original ribbon is hidden only after the contextual suite mounts');
const readyMarker=contextualTools.indexOf("app.classList.add('anwar-contextual-suite-ready')");
const completedRender=contextualTools.lastIndexOf('renderContext();');
assert.ok(readyMarker>completedRender,
  'the editor is marked ready only after the contextual toolbar handlers are wired and its first state is rendered');
assert.ok(!/\\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB)\\b/.test(contextualTools),
  'the unified contextual suite does not access network or browser storage APIs');
assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB)\b/.test(contextualTools),
  'the contextual toolbar does not access network or browser storage APIs');

assert.ok(html.includes('<style id="anwar-docked-writing-tools-v1">') && html.includes('position:sticky!important'),
  'the contextual tools use a docked sticky row in normal editor layout');
assert.ok(!html.includes('position:absolute;z-index:145') && !html.includes('#area{position:relative}'),
  'the previous caret-floating toolbar positioning rules are removed');
assert.ok(contextualTools.includes('area.insertBefore(toolbar,editor)') &&
  contextualTools.includes('editor.textContent.length===0') &&
  !contextualTools.includes('computeToolbarPosition') &&
  !contextualTools.includes('caretRectangle') &&
  !contextualTools.includes('positionToolbar'),
  'the strip is inserted before the editor and has no caret-following positioning logic');

assert.equal(classify('ملاحظة قصيرة\nوسطر ثانٍ فقط'),null,
  'short ordinary notes are not assigned an automatic writing mode');
assert.equal(classify(''),null,'empty editor content produces no suggestion');

console.log('Deferred third-party font loading privacy tests passed.');
console.log('Local writing-context intelligence tests passed.');
