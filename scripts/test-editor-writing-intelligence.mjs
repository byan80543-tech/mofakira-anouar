import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const enginePath = 'editor-writing-intelligence.js';
const htmlSource = readFileSync('index.html','utf8');
const css = htmlSource.match(/<style id="anwar-writing-context-ui-v1">([\s\S]*?)<\/style>/)?.[1];
assert.ok(css,'the visible contextual strip has a dedicated style block');

const fixture = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
:root{--bd:#d5d9e0;--ac:#2b579a;--ac2:#dbe6f6;--tx:#222;--mu:#6b7280;--sf:#fff}
#rib{display:grid;grid-template-rows:auto auto}
#rib>.rib-tabs{grid-row:1;display:flex;gap:5px}
#rib>#rib-panels{grid-row:2;display:grid;min-width:0}
#rib-panels .rib-pop[hidden]{display:none!important}
.rib-menu{display:block}
[hidden]{display:none!important}
${css}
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
 <div id="pg" contenteditable="true"></div>
</div>
</body></html>`;

const browser = await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.setContent(fixture,{waitUntil:'domcontentloaded'});
 await page.addScriptTag({path:enginePath});
 const notice=page.locator('#anwarWritingContextNotice');
 await page.waitForSelector('#anwarWritingContextNotice[hidden]',{state:'attached'});

 await page.locator('#pg').fill('ملاحظة أولية قصيرة');
 await page.waitForFunction(()=>!document.querySelector('#anwarWritingContextNotice')?.hidden);
 assert.equal(await page.locator('.anwar-writing-context-heading').textContent(),'كتابة حرة');
 assert.equal(await page.locator('#anwarWritingContextAction').isVisible(),false);

 await page.locator('#pg').fill('فكرة: أريد بناء مساحة كتابة عربية تساعد الكاتب على تنظيم أفكاره دون فرض قوالب أو إرباك تجربة الكتابة اليومية.');
 await page.waitForFunction(()=>document.querySelector('.anwar-writing-context-heading')?.textContent==='فكرة أولية');
 await page.locator('#anwarWritingContextAction').click();
 await page.waitForFunction(()=>document.querySelector('#bookToolPanel')?.open===true);

 await page.locator('#pg').fill('هذا نص متصل يشرح الفكرة بوضوح ويعرض خلفيتها وأسبابها ونتائجها المحتملة. ثم ينتقل إلى تفاصيل أخرى مترابطة تساعد الكاتب على شرح الموضوع بصورة منظمة ومفهومة للقارئ.');
 await page.waitForFunction(()=>document.querySelector('.anwar-writing-context-heading')?.textContent==='نص متصل');
 await page.locator('#anwarWritingContextAction').click();
 await page.waitForFunction(()=>document.querySelector('#paragraphMenu')?.open===true);

 await page.locator('#pg').fill('- البند الأول\n- البند الثاني\n- البند الثالث');
 await page.waitForFunction(()=>document.querySelector('.anwar-writing-context-heading')?.textContent==='قائمة');
 await page.locator('#anwarWritingContextAction').click();
 await page.waitForFunction(()=>document.querySelector('#insertToolPanel')?.open===true);

 await page.locator('#pg').fill('على شرفة الليل أرقب نجمة\nوفي كفي بقايا حكاية\nيمر النسيم كأنه وعد');
 await page.waitForFunction(()=>document.querySelector('.anwar-writing-context-heading')?.textContent==='كتابة شعرية');
 await page.locator('#anwarWritingContextAction').click();
 await page.waitForFunction(()=>document.querySelector('#formatMenu')?.open===true);

 const mobileState=await notice.evaluate(el=>{
  const rect=el.getBoundingClientRect();
  const style=getComputedStyle(el);
  return {display:style.display,width:rect.width,height:rect.height,hidden:el.hidden};
 });
 assert.equal(mobileState.hidden,false);
 assert.notEqual(mobileState.display,'none');
 assert.ok(mobileState.width>0&&mobileState.height>0,'the contextual suggestion is visibly rendered on a phone-sized viewport');

 console.log('PASS: the writing context is visible, updates from real editor input, and opens the matching existing writing tools.');
}finally{
 await browser.close();
}
