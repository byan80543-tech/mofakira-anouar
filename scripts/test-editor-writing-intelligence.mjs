import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const htmlSource=readFileSync('index.html','utf8');
const clickGuardSource=readFileSync('click-guard.js','utf8');
const editorCss=htmlSource.match(/<style id="anwar-contextual-tools-ui-v1">([\s\S]*?)<\/style>/)?.[1];
const suiteCss=htmlSource.match(/<style id="anwar-contextual-suite-ui-v1">([\s\S]*?)<\/style>/)?.[1];
const dockCss=htmlSource.match(/<style id="anwar-docked-writing-tools-v1">([\s\S]*?)<\/style>/)?.[1];
assert.ok(editorCss&&suiteCss&&dockCss,'the contextual writing suite has its dedicated and docked styles');

const fixture=[
'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>',
'[hidden]{display:none!important}#rib{display:flex}#app.anwar-contextual-suite-ready.anwar-contextual-tools-visible #rib{display:none!important}#fm,#paperStylePanel{display:none!important}',
editorCss,suiteCss,dockCss,
'</style></head><body><div id="app" class="ed">',
'<div id="rib"><div class="rib-tabs"></div>',
'<button id="vs" type="button">إدراج بيت</button>',
'<button data-c="bold" type="button">B</button><button data-c="italic" type="button">I</button><button data-c="underline" type="button">U</button>',
'<button data-c="insertUnorderedList" type="button">•</button><button data-c="insertOrderedList" type="button">1.</button>',
'<button data-c="justifyRight" type="button">يمين</button><button data-c="justifyCenter" type="button">وسط</button><button data-c="justifyFull" type="button">ضبط</button>',
'<button id="fb" type="button">خط</button><select id="sz"><option>14</option><option>16</option><option>18</option><option selected>20</option><option>24</option><option>28</option></select>',
'<input id="fc" type="color" value="#202020"><input id="hc" type="color" value="#fff2a8">',
'<button id="speakRead" type="button">قراءة</button><button id="prn" type="button">طباعة</button><button id="pdf" type="button">PDF</button><button id="word" type="button">Word</button><button id="createBook" type="button">تصدير مجموعة</button>',
'<select id="ty"><option value="poem">قصيدة</option><option value="text" selected>نص</option><option value="idea">فكرة</option></select>',
'<select id="bookScope"><option value="current">الحالي</option><option value="all" selected>الكل</option></select><select id="bookFormat"><option value="pdf">PDF</option><option value="docx" selected>DOCX</option></select><input id="bookTitle" value="مختارات من مفكرة أنوار">',
'<button id="addBookFile" type="button">استيراد</button><button id="fo" type="button">تركيز</button><button id="ip" type="button">إلهام</button>',
'<button id="pn" type="button">تثبيت</button><button id="cy" type="button">نسخ</button><button id="bkp" type="button">نسخة</button><button id="restoreRescueBtn" type="button">استعادة</button>',
'<button id="rescueReminderBtn" type="button">تذكير</button><button id="hist" type="button">السجل</button><button id="dl" type="button">حذف</button><button id="paperStyleBtn" type="button">شكل الورقة</button>',
'</div><div id="fm"><div id="fl"></div></div><div id="paperStylePanel" hidden>',
'<button data-paper="plain" type="button">بيضاء</button><button data-paper="ruled" type="button">مخططة</button><button data-paper="poetry" type="button">شعر</button><button data-paper="framed" type="button">مؤطرة</button>',
'</div><section id="area"><div id="pg" contenteditable="true"></div></section></div></body></html>'
].join('');

const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.setContent(fixture,{waitUntil:'domcontentloaded'});
 assert.notEqual(await page.locator('#rib').evaluate(el=>getComputedStyle(el).display),'none',
  'the original writing ribbon remains available before the contextual toolbar module mounts');
 await page.addScriptTag({content:clickGuardSource});
 assert.notEqual(await page.locator('#rib').evaluate(el=>getComputedStyle(el).display),'none',
  'the original ribbon remains visible while the contextual toolbar module has not initialized');
 await page.evaluate(()=>{
  window.sourceActions=[];
  document.querySelectorAll('#rib button').forEach(button=>button.addEventListener('click',()=>sourceActions.push(button.id||button.dataset.c||'button')));
  document.querySelector('#fb').addEventListener('click',()=>{
   const host=document.querySelector('#fl');host.replaceChildren();
   ['Cairo','Alexandria','IBM Plex Sans Arabic','Tajawal','Noto Naskh Arabic','Aref Ruqaa'].forEach(name=>{
    const option=document.createElement('button');option.dataset.f=name;option.textContent=name;
    option.addEventListener('click',()=>{
     document.querySelector('#pg').style.fontFamily="'"+name+"', Amiri, serif";
     sourceActions.push('font:'+name);
    });host.append(option);
   });
  });
  document.querySelector('#fc').addEventListener('input',()=>sourceActions.push('text-color'));
  document.querySelector('#hc').addEventListener('input',()=>sourceActions.push('highlight-color'));
  document.querySelector('#sz').addEventListener('change',()=>sourceActions.push('font-size'));
  document.querySelector('#ty').addEventListener('change',()=>sourceActions.push('type:'+document.querySelector('#ty').value));
  document.querySelectorAll('#paperStylePanel [data-paper]').forEach(button=>button.addEventListener('click',()=>sourceActions.push('paper:'+button.dataset.paper)));
  document.querySelectorAll('#rib [data-c]').forEach(button=>button.addEventListener('click',()=>document.execCommand(button.dataset.c,false,null)));
 });
 await page.addScriptTag({path:'editor-contextual-tools.js'});
 await page.addScriptTag({path:'editor-writing-intelligence.js'});
 const toolbar=page.locator('#anwarContextualTools');
 // The installer intentionally schedules its DOM mount on the next animation
 // frame; wait for the actual toolbar node before asserting the handoff.
 await page.waitForSelector('#anwarContextualTools[hidden]',{state:'attached'});
 assert.equal(await page.locator('#app').evaluate(el=>el.classList.contains('anwar-contextual-suite-ready')),true,
  'the application receives the ready marker only after the toolbar finishes initialization');
 assert.equal(await page.locator('#rib').evaluate(el=>getComputedStyle(el).display),'none',
  'the original ribbon is hidden only after the contextual toolbar has mounted successfully');
 await page.evaluate(()=>{
  document.getElementById('sz').value='28';
  document.getElementById('fc').value='#173d5c';
  document.getElementById('hc').value='#dceef5';
  document.getElementById('pg').style.fontFamily="'Alexandria', Amiri, serif";
  document.getElementById('pn').textContent='⭐ تثبيت';
  document.getElementById('pg').classList.add('paper-poetry');
 });
 await page.locator('#pg').focus();
 assert.equal(await toolbar.isVisible(),false,'the docked tools stay hidden while a new editor is empty');
 await page.locator('#pg').fill('م');
 await page.waitForFunction(()=>!document.querySelector('#anwarContextualTools')?.hidden);
 assert.equal(await toolbar.isVisible(),true,'the docked tools appear immediately after the first typed character');
 assert.equal(await toolbar.evaluate(el=>el.nextElementSibling?.id),'pg','the toolbar is inserted directly before the editor in normal document flow');
 assert.equal(await toolbar.evaluate(el=>getComputedStyle(el).position),'sticky','the toolbar is docked in the editor flow rather than floating beside the caret');
 assert.equal(await toolbar.locator('[data-tool="font-size"]').inputValue(),'28',
  'the inline font size reflects the active note');
 assert.equal(await toolbar.locator('[data-tool="text-color"]').inputValue(),'#173d5c',
  'the text color swatch reflects the active note');
 assert.equal(await toolbar.locator('[data-tool="highlight-color"]').inputValue(),'#dceef5',
  'the highlight swatch reflects the active note');
 assert.equal(await toolbar.locator('[data-tool="paper-poetry"]').getAttribute('aria-pressed'),'true',
  'the active paper style is indicated');
 assert.equal(await toolbar.locator('[data-tool="pin-note"]').textContent(),'★',
  'the pin control reflects the active note state');
 await page.locator('#pg').evaluate(el=>el.classList.remove('paper-poetry'));
 await page.locator('#pg').fill('ملاحظة أولية قصيرة');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='حر');
 assert.equal(await toolbar.isVisible(),true,'toolbar appears during typing');
 await page.waitForTimeout(2800);
 assert.equal(await toolbar.isVisible(),true,'the tools remain available after a pause so the writer can finish and export');
 assert.equal(await page.locator('#rib').evaluate(el=>getComputedStyle(el).display),'none','the fixed legacy ribbon stays removed while contextual tools are visible');
 assert.ok(await toolbar.locator('[data-tool]').count()>=30,'the contextual strip contains the complete writing-tool set');
 assert.ok(await toolbar.evaluate(el=>el.scrollWidth>el.clientWidth),'all tools remain reachable through horizontal touch scrolling');
 for(const tool of ['export-pdf','export-word','print','rescue-backup'])assert.equal(await toolbar.locator('[data-tool="'+tool+'"]').isVisible(),false,tool+' stays hidden during writing');
 // Exercise the real global click guard against repeated interactions inside
 // the docked editor toolbar. Twenty rapid trusted taps must all be delivered.
 const finishWriting=toolbar.locator('[data-tool="finish-writing"]');
 for(let i=0;i<20;i++)await finishWriting.click();
 assert.equal(await finishWriting.getAttribute('data-finished'),'false',
  'rapid writing-toolbar interactions are not swallowed by the global click guard');
 assert.equal(await page.locator('#anwar-click-guard-notice').evaluate(el=>el.style.opacity),'0',
  'rapid writing-toolbar interactions do not trigger the global click cooldown');


 await toolbar.locator('[data-tool="insert-verse"]').click();
 await toolbar.locator('[data-tool="font-next"]').click();
 assert.ok((await page.locator('#pg').evaluate(el=>el.style.fontFamily)).includes('IBM Plex Sans Arabic'),
  'font cycling advances from the active Alexandria font instead of restarting at Cairo');
 await toolbar.locator('[data-tool="font-next"]').click();
 assert.ok((await page.locator('#pg').evaluate(el=>el.style.fontFamily)).includes('Tajawal'),
  'repeated font cycling advances from the font just applied');
 await toolbar.locator('[data-tool="font-size"]').selectOption('24');
 await toolbar.locator('[data-tool="text-color"]').evaluate(el=>{el.value='#173d5c';el.dispatchEvent(new Event('change',{bubbles:true}))});
 await toolbar.locator('[data-tool="highlight-color"]').evaluate(el=>{el.value='#dceef5';el.dispatchEvent(new Event('change',{bubbles:true}))});
 await toolbar.locator('[data-tool="paper-poetry"]').click();
 await toolbar.locator('[data-tool="justifyFull"]').click();
 await toolbar.locator('[data-tool="read-aloud"]').click();
 await toolbar.locator('[data-tool="copy-text"]').click();
 assert.equal(await page.locator('#sz').inputValue(),'24','font size selection reaches the existing control');
 assert.equal(await page.locator('#fc').inputValue(),'#173d5c','custom text color reaches the existing control');
 assert.equal(await page.locator('#hc').inputValue(),'#dceef5','custom highlight color reaches the existing control');
 for(const tool of ['pin-note','inspiration','import-file','restore-rescue','rescue-reminder','history'])await toolbar.locator('[data-tool="'+tool+'"]').click();
 const actions=await page.evaluate(()=>window.sourceActions);
 for(const action of ['vs','fb','font:IBM Plex Sans Arabic','font:Tajawal','font-size','text-color','highlight-color','paper:poetry','justifyFull','speakRead','cy','pn','ip','addBookFile','restoreRescueBtn','rescueReminderBtn','hist'])assert.ok(actions.includes(action),'contextual tool invokes original action: '+action);

 await page.locator('#pg').fill('فكرة: أريد بناء مساحة كتابة عربية تساعد الكاتب على تنظيم أفكاره دون فرض قوالب أو إرباك تجربة الكتابة اليومية.');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='فكرة');
 await toolbar.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>document.querySelector('#ty')?.value==='idea');

 await page.locator('#pg').fill('هذا نص متصل يشرح الفكرة بوضوح ويعرض خلفيتها وأسبابها ونتائجها المحتملة. ثم ينتقل إلى تفاصيل أخرى مترابطة تساعد الكاتب على شرح الموضوع بصورة منظمة ومفهومة للقارئ.');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='نص');
 await toolbar.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>window.sourceActions.includes('justifyFull'));

 await page.locator('#pg').fill('- البند الأول\n- البند الثاني\n- البند الثالث');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='قائمة');
 await toolbar.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>window.sourceActions.includes('insertUnorderedList'));

 await page.locator('#pg').fill('على شرفة الليل أرقب نجمة\nوفي كفي بقايا حكاية\nيمر النسيم كأنه وعد');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='شعر');
 await toolbar.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>window.sourceActions.includes('paper:poetry'));

 await page.locator('#pg').fill('اختبار التنسيق');
 await page.evaluate(()=>{
  const editor=document.getElementById('pg'),text=editor.firstChild;
  const range=document.createRange();range.selectNodeContents(text);
  const selection=document.getSelection();selection.removeAllRanges();selection.addRange(range);
 });
 await page.waitForFunction(()=>!document.querySelector('#anwarContextualTools')?.hidden);
 await toolbar.locator('.is-bold').click();
 await page.waitForFunction(()=>Boolean(document.querySelector('#pg strong,#pg b')));
 assert.equal((await page.locator('#pg').innerText()).trim(),'اختبار التنسيق');

 await toolbar.locator('[data-tool="finish-writing"]').click();
 for(const tool of ['rescue-backup','print','export-pdf','export-word','export-book','export-scope','export-format','export-title'])assert.equal(await toolbar.locator('[data-tool="'+tool+'"]').isVisible(),true,tool+' appears after finishing');
 await toolbar.locator('[data-tool="rescue-backup"]').click();
 assert.ok((await page.evaluate(()=>window.sourceActions)).includes('bkp'),'encrypted rescue backup is available only after finishing');
 await toolbar.locator('[data-tool="export-pdf"]').click();
 assert.ok((await page.evaluate(()=>window.sourceActions)).includes('pdf'),'PDF action routes to the existing export function');
 await toolbar.locator('[data-tool="export-word"]').click();
 assert.ok((await page.evaluate(()=>window.sourceActions)).includes('word'),'Word action routes to the existing export function');
 await toolbar.locator('[data-tool="print"]').click();
 await toolbar.locator('[data-tool="export-scope"]').selectOption('current');
 await toolbar.locator('[data-tool="export-format"]').selectOption('pdf');
 await toolbar.locator('[data-tool="export-title"]').fill('اختبار التصدير');
 assert.equal(await page.locator('#bookScope').inputValue(),'current');
 assert.equal(await page.locator('#bookFormat').inputValue(),'pdf');
 assert.equal(await page.locator('#bookTitle').inputValue(),'اختبار التصدير');
 await toolbar.locator('[data-tool="export-book"]').click();
 assert.ok((await page.evaluate(()=>window.sourceActions)).includes('createBook'),'batch export routes to the existing book exporter');

 await page.locator('#pg').fill('عودة إلى الكتابة');
 assert.equal(await toolbar.locator('[data-tool="export-pdf"]').isVisible(),false,'export actions hide again when writing resumes');

 const visual=await toolbar.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth}});
 assert.ok(visual.width>0&&visual.height>0,'the unified strip is visibly rendered');
 assert.ok(visual.left>=0&&visual.right<=390,'the strip stays inside the phone viewport');
 assert.ok(visual.top>=0&&visual.bottom<=844,'the strip stays inside the phone viewport');
 const dockStyle=await toolbar.evaluate(el=>getComputedStyle(el).position);
 assert.equal(dockStyle,'sticky','the writing strip remains a sticky in-flow row');
 const style=await toolbar.locator('[data-tool="insert-verse"]').evaluate(el=>{const css=getComputedStyle(el);return {border:css.borderWidth,shadow:css.boxShadow}});
 assert.equal(style.border,'0px','tool buttons have no visible frames');
 assert.equal(style.shadow,'none','tool buttons have no popup-card shadows');
 await page.locator('#pg').fill('');
 await page.waitForFunction(()=>document.querySelector('#anwarContextualTools')?.hidden===true);
 assert.equal(await toolbar.isVisible(),false,'the docked toolbar hides again when the editor becomes empty');
 console.log('PASS: docked first-character toolbar exposes writing tools, preserves original actions, hides exports until finish, and hides again when the editor is cleared.');
}finally{await browser.close()}
