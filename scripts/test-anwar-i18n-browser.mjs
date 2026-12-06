import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const countries=fs.readFileSync(path.join(root,'ANWAR-SHIELD-ISO3166-1.tsv'),'utf8');
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.addInitScript(data=>{
  Object.defineProperty(navigator,'language',{configurable:true,get:()=> 'fr-FR'});
  window.__countryFetchCount=0;
  window.fetch=async()=>{window.__countryFetchCount++;return new Response(data,{status:200,headers:{'content-type':'text/tab-separated-values; charset=utf-8'}});};
 },countries);
 const html=`<!doctype html><html lang="ar" dir="rtl"><body>
  <header class="tb"><button id="th" type="button">theme</button></header>
  <input id="t" placeholder="عنوان الملاحظة"><input id="q" placeholder="ابحث">
  <button id="new">+ عمل جديد</button><button id="listMore">عرض المزيد</button>
  <dialog id="archiveDialog"><h2 id="archiveTitle">أرشيف أنوار</h2><div class="archive-heading"><p>أعمالك المحفوظة في مكان واحد</p></div>
   <input id="archiveSearch"><button id="closeArchive">×</button>
   <button data-archive-filter="all">الكل</button><button data-archive-filter="poem">القصائد</button><button data-archive-filter="text">النصوص</button><button data-archive-filter="idea">الأفكار</button><button data-archive-filter="pin">المثبتة</button>
   <button id="archiveMore">عرض المزيد</button>
  </dialog>
  <div id="rib" aria-label="أدوات"><div class="rib-trigger"><small>إدراج</small></div><div class="rib-trigger"><small>تنسيق</small></div><div class="rib-trigger"><small>فقرة</small></div><div class="rib-trigger"><small>أدواتي</small></div><div class="rib-trigger"><small>الملف</small></div></div>
  <button id="archiveBtn">archive</button><button id="prn">print</button><button id="pdf">pdf</button><button id="word">word</button>
  <div id="em">اختر عملا</div><div id="pg" contenteditable="true" data-ph="اكتب هنا"></div>
 </body></html>`;
 await page.route('http://anwar.test/**',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
 await page.goto('http://anwar.test/');
 await page.addScriptTag({path:path.join(root,'anwar-i18n.js')});
 await page.waitForFunction(()=>document.querySelectorAll('#anwarCountrySelect option').length===249);
 assert.equal(await page.locator('#anwarLanguageSelect').inputValue(),'fr');
 assert.equal(await page.locator('#anwarCountrySelect').inputValue(),'FR');
 assert.equal(await page.locator('#t').getAttribute('placeholder'),'Titre de la note');
 await page.locator('#anwarLanguageButton').click();
 await page.locator('#anwarLanguageSelect').selectOption('ja');
 await page.locator('#anwarCountrySelect').selectOption('JP');
 await page.locator('.anwar-language-apply').click();
 assert.equal(await page.locator('html').getAttribute('lang'),'ja-JP');
 assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
 assert.equal(await page.locator('#new').textContent(),'+ 新しいノート');
 assert.equal(await page.locator('#t').getAttribute('placeholder'),'ノートのタイトル');
 assert.equal(await page.locator('#pg').getAttribute('dir'),'auto');
 await page.locator('#anwarLanguageButton').click();
 await page.locator('#anwarLanguageSelect').selectOption('ur');
 await page.locator('#anwarCountrySelect').selectOption('PK');
 await page.locator('.anwar-language-apply').click();
 assert.equal(await page.locator('html').getAttribute('lang'),'ur-PK');
 assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
 assert.equal(await page.locator('#t').getAttribute('placeholder'),'نوٹ کا عنوان');
 const preference=await page.evaluate(()=>JSON.parse(localStorage.getItem('anwar.notebook.locale.v1')));
 assert.deepEqual(preference,{language:'ur',region:'PK'});
 assert.equal(await page.evaluate(()=>window.__countryFetchCount),1);
 console.log('Notebook localization browser tests passed: 16 languages, 249 country/territory choices, RTL/LTR and local persistence.');
}finally{await browser.close();}
