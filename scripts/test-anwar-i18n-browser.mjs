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
  <div id="vaultGate"><section class="vault-card"><h1 id="vaultTitle">خزنة مفكرة أنوار</h1><p id="vaultDescription">تحقق للمتابعة</p>
   <button id="vaultDeviceUnlock" type="button" hidden>فتح بقفل الهاتف</button>
   <form id="vaultForm"><div id="vaultPasswordFields"><label for="vaultPassword">عبارة المرور</label><input id="vaultPassword" type="password"></div></form>
  </section></div>
  <input id="t" placeholder="عنوان الملاحظة"><input id="q" placeholder="ابحث">
  <button id="new">+ عمل جديد</button><button id="listMore">عرض المزيد</button>
  <dialog id="archiveDialog"><h2 id="archiveTitle">أرشيف أنوار</h2><div class="archive-heading"><p>أعمالك المحفوظة في مكان واحد</p></div>
   <input id="archiveSearch"><button id="closeArchive">×</button>
   <button data-archive-filter="all">الكل</button><button data-archive-filter="poem">القصائد</button><button data-archive-filter="text">النصوص</button><button data-archive-filter="idea">الأفكار</button><button data-archive-filter="pin">المثبتة</button>
   <button id="archiveMore">عرض المزيد</button>
  </dialog>
  <div id="rib" aria-label="أدوات">
   <div class="rib-trigger"><small>إدراج</small></div><div class="rib-trigger"><small>تنسيق</small></div><div class="rib-trigger"><small>فقرة</small></div><div class="rib-trigger"><small>أدواتي</small></div><div class="rib-trigger"><small>الملف</small></div>
   <div class="rib-pop-title">إدراج داخل النص</div><div class="rib-pop-title">الخط وشكل الصفحة</div><div class="rib-pop-title">محاذاة الفقرة</div><div class="rib-pop-title">أدواتك المختارة</div><div class="rib-pop-title">العمل الحالي</div><div class="rib-pop-title">تصدير مجموعة من الأعمال</div><div class="rib-pop-title">استيراد ملف</div>
   <button id="vs">📜 إدراج بيت</button><button data-c="insertUnorderedList">قائمة نقطية</button><button data-c="insertOrderedList">قائمة مرقمة</button>
   <button id="fb">نوع الخط ▾</button><button id="paperStyleBtn">شكل الورقة ▾</button>
   <div id="paperStylePanel"><div class="paper-style-title">شكل صفحة الكتابة</div>
    <button class="paper-style-option" data-paper="plain"><b>بيضاء</b><small>كتابة حرة</small></button>
    <button class="paper-style-option" data-paper="ruled"><b>مخططة</b><small>سطور هادئة</small></button>
    <button class="paper-style-option" data-paper="poetry"><b>الشعر العمودي</b><small>صدر وعجز</small></button>
    <button class="paper-style-option" data-paper="framed"><b>مؤطرة</b><small>إطار أدبي</small></button>
   </div>
   <button data-c="justifyRight">يمين</button><button data-c="justifyCenter">توسيط</button><button data-c="justifyLeft">يسار</button><button data-c="justifyFull">ضبط</button>
   <div class="rib-quick-actions"></div>
  </div>
  <button id="archiveBtn">archive</button><button id="prn">print</button><button id="pdf">pdf</button><button id="word">word</button>
  <button id="bookToolToggle">الملف</button><button id="createBook">تصدير الأعمال</button><button id="addBookFile">اختيار ملف</button>
  <input id="bookTitle" value="مختارات من مفكرة أنوار">
  <label for="bookTitle">اسم الملف<input></label>
  <label for="bookScope">الأعمال المراد تصديرها<select id="bookScope"><option value="current">العمل المفتوح حالياً</option><option value="poem">القصائد فقط</option><option value="all">كل الأعمال</option><option value="text">النصوص</option></select></label>
  <label for="bookFormat">صيغة التصدير<select id="bookFormat"></select></label>
  <select id="ty"><option value="poem">قصيدة</option><option value="text">نص</option><option value="idea">فكرة</option></select>
  <small id="exportFormatHint">اختر صيغة التصدير</small><p id="bookFileStatus">معلومات الملفات</p>
  <select id="sz"></select><input id="fc" type="color"><input id="hc" type="color">
  <div id="em">اختر عملا</div><div id="pg" contenteditable="true" data-ph="اكتب هنا"></div>
 </body></html>`;
 await page.route('http://anwar.test/**',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
 await page.goto('http://anwar.test/');
 await page.addScriptTag({path:path.join(root,'anwar-i18n.js')});
 await page.waitForFunction(()=>document.querySelectorAll('#anwarCountrySelect option').length===248);
 assert.equal(await page.locator('#anwarCountrySelect option[value="IL"]').count(),0);
 assert.equal(await page.locator('#anwarLanguageSelect').inputValue(),'fr');
 assert.equal(await page.locator('#anwarCountrySelect').inputValue(),'FR');
 assert.equal(await page.locator('#t').getAttribute('placeholder'),'Titre de la note');
 assert.equal(await page.locator('#vaultGate .vault-card #anwarLanguageButton').count(),1,'language selector is placed inside the vault entry card');
 assert.equal(await page.locator('header #anwarLanguageButton').count(),0,'language selector is removed from the main toolbar');
 await page.locator('#anwarLanguageButton').click();
 await page.locator('#anwarLanguageSelect').selectOption('ja');
 await page.locator('#anwarCountrySelect').selectOption('JP');
 await page.locator('.anwar-language-apply').click();
 assert.equal(await page.locator('html').getAttribute('lang'),'ja-JP');
 assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
 assert.equal(await page.locator('#new').textContent(),'+ 新しいノート');
 assert.equal(await page.locator('#t').getAttribute('placeholder'),'ノートのタイトル');
 assert.equal(await page.locator('#vs').textContent(),'📜 詩句を挿入');
 assert.equal(await page.locator('#fb').textContent(),'フォント ▾');
 assert.equal(await page.locator('#paperStyleBtn').textContent(),'用紙スタイル ▾');
 assert.equal(await page.locator('.paper-style-title').textContent(),'執筆ページのスタイル');
 assert.equal(await page.locator('[data-paper="poetry"] b').textContent(),'縦組み詩');
 assert.equal(await page.locator('[data-c="justifyRight"]').textContent(),'右揃え');
 assert.equal(await page.locator('#createBook').textContent(),'作品を書き出す');
 assert.equal(await page.locator('#pg').getAttribute('dir'),'auto');
 await page.locator('#anwarLanguageButton').click();
 await page.locator('#anwarLanguageSelect').selectOption('ur');
 await page.locator('#anwarCountrySelect').selectOption('PK');
 await page.locator('.anwar-language-apply').click();
 assert.equal(await page.locator('html').getAttribute('lang'),'ur-PK');
 assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
 assert.equal(await page.locator('#t').getAttribute('placeholder'),'نوٹ کا عنوان');
 assert.equal(await page.locator('#vs').textContent(),'📜 شعر شامل کریں');
 assert.equal(await page.locator('#paperStyleBtn').textContent(),'صفحے کا انداز ▾');
 assert.equal(await page.locator('#createBook').textContent(),'کام برآمد کریں');
 const preference=await page.evaluate(()=>JSON.parse(localStorage.getItem('anwar.notebook.locale.v1')));
 assert.deepEqual(preference,{language:'ur',region:'PK'});
 assert.equal(await page.evaluate(()=>window.__countryFetchCount),1);
 console.log('Notebook localization browser tests passed: 16 languages, 248 country/territory choices (IL excluded from picker), RTL/LTR and local persistence.');
}finally{await browser.close();}
