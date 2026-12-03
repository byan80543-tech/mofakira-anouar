import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const htmlSource=readFileSync('index.html','utf8');
const editorCss=htmlSource.match(/<style id="anwar-contextual-tools-ui-v1">([\s\S]*?)<\/style>/)?.[1];
assert.ok(editorCss,'the compact contextual toolbar has a dedicated style block');

const fixture=`<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
:root{--bd:#d5d9e0;--ac:#2b579a;--ac2:#dbe6f6;--tx:#222;--mu:#6b7280;--sf:#fff}
#rib{display:grid;grid-template-rows:auto auto}
#rib>.rib-tabs{grid-row:1;display:flex;gap:5px}
#rib>#rib-panels{grid-row:2;display:grid;min-width:0}
#rib-panels .rib-pop[hidden]{display:none!important}
.rib-menu{display:block}
[hidden]{display:none!important}
${editorCss}
</style></head><body>
<div id="app" class="ed">
 <div id="rib"><div class="rib-tabs">
  <details id="insertToolPanel" class="rib-menu"><summary aria-label="إدراج">إدراج</summary><div class="rib-pop" hidden></div></details>
  <details id="formatMenu" class="rib-menu"><summary aria-label="التنسيق">تنسيق</summary><div class="rib-pop" hidden></div></details>
  <details id="paragraphMenu" class="rib-menu"><summary aria-label="الفقرة">فقرة</summary><div class="rib-pop" hidden></div></details>
  <details id="bookToolPanel" class="rib-menu"><summary aria-label="الملف">ملف</summary><div class="rib-pop" hidden></div></details>
 </div><div id="rib-panels"></div></div>
 <select id="ty"><option value="poem">شعر</option><option value="idea">فكرة</option><option value="text">نص</option></select>
 <button id="paperStyleBtn" type="button">شكل الورقة</button>
 <div id="paperStylePanel"><button type="button" data-paper="poetry">الشعر العمودي</button></div>
 <section id="area"><div id="pg" contenteditable="true"></div></section>
</div>
</body></html>`;

const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.setContent(fixture,{waitUntil:'domcontentloaded'});
 await page.addScriptTag({path:'editor-contextual-tools.js'});
 await page.addScriptTag({path:'editor-writing-intelligence.js'});

 const toolbar=page.locator('#anwarContextualTools');
 await page.waitForSelector('#anwarContextualTools[hidden]',{state:'attached'});

 await page.locator('#pg').fill('ملاحظة أولية قصيرة');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='حر');
 assert.equal(await page.locator('.anwar-contextual-kind').textContent(),'حر');
 assert.equal(await page.locator('.anwar-contextual-action').isVisible(),false);

 await page.locator('#pg').fill('فكرة: أريد بناء مساحة كتابة عربية تساعد الكاتب على تنظيم أفكاره دون فرض قوالب أو إرباك تجربة الكتابة اليومية.');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='فكرة');
 assert.equal(await page.locator('.anwar-contextual-action').isVisible(),true);
 await page.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>document.querySelector('#bookToolPanel')?.open===true);

 await page.locator('#pg').fill('هذا نص متصل يشرح الفكرة بوضوح ويعرض خلفيتها وأسبابها ونتائجها المحتملة. ثم ينتقل إلى تفاصيل أخرى مترابطة تساعد الكاتب على شرح الموضوع بصورة منظمة ومفهومة للقارئ.');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='نص');
 await page.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>document.querySelector('#paragraphMenu')?.open===true);

 await page.locator('#pg').fill('- البند الأول\n- البند الثاني\n- البند الثالث');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='قائمة');
 await page.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>document.querySelector('#insertToolPanel')?.open===true);

 await page.locator('#pg').fill('على شرفة الليل أرقب نجمة\nوفي كفي بقايا حكاية\nيمر النسيم كأنه وعد');
 await page.waitForFunction(()=>document.querySelector('.anwar-contextual-kind')?.textContent==='شعر');
 await page.locator('.anwar-contextual-action').click();
 await page.waitForFunction(()=>document.querySelector('#formatMenu')?.open===true);

 await page.locator('#pg').fill('اختبار التنسيق');
 await page.evaluate(()=>{
  const editor=document.getElementById('pg');
  const text=editor.firstChild;
  const range=document.createRange();
  range.selectNodeContents(text);
  const selection=document.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
 });
 await page.waitForFunction(()=>!document.querySelector('#anwarContextualTools')?.hidden);
 await toolbar.locator('.is-bold').click();
 await page.waitForFunction(()=>Boolean(document.querySelector('#pg strong,#pg b')));
 assert.equal((await page.locator('#pg').innerText()).trim(),'اختبار التنسيق');

 await page.locator('#anwarContextualTools .anwar-contextual-type').click();
 await page.locator('#anwarContextualTypeMenu [data-type="idea"]').click();
 assert.equal(await page.locator('#ty').inputValue(),'idea');

 const mobileState=await toolbar.evaluate(el=>{
  const rect=el.getBoundingClientRect();
  const viewport=window.visualViewport;
  return {
   hidden:el.hidden,width:rect.width,height:rect.height,left:rect.left,top:rect.top,
   right:rect.right,bottom:rect.bottom,
   viewLeft:viewport?viewport.offsetLeft:0,
   viewTop:viewport?viewport.offsetTop:0,
   viewRight:(viewport?viewport.offsetLeft:0)+(viewport?viewport.width:innerWidth),
   viewBottom:(viewport?viewport.offsetTop:0)+(viewport?viewport.height:innerHeight)
  };
 });
 assert.equal(mobileState.hidden,false);
 assert.ok(mobileState.width>0&&mobileState.height>0,'the compact formatting strip is visibly rendered');
 assert.ok(mobileState.left>=0&&mobileState.right<=390,'the contextual strip stays inside the phone viewport');
 assert.ok(mobileState.top>=0&&mobileState.bottom<=844,'the contextual strip stays inside the phone viewport');

 console.log('PASS: contextual tools follow editor activity, classify writing, open relevant tools, preserve selection and format selected text.');
}finally{
 await browser.close();
}
