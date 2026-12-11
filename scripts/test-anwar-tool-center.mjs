import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const toolCenterSource = fs.readFileSync(new URL('../anwar-tool-center.js', import.meta.url), 'utf8');
const sanitizerSource = fs.readFileSync(new URL('../editor-dom-sanitizer.js', import.meta.url), 'utf8');
const toolCenterCss = fs.readFileSync(new URL('../anwar-tool-center.css', import.meta.url), 'utf8');
const applicationHtml = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function readStyleBlock(id) {
  const match = applicationHtml.match(new RegExp('<style id="' + id + '"[^>]*>([\\s\\S]*?)</style>'));
  assert.ok(match, 'the production editor stylesheet must exist: ' + id);
  return match[1];
}
const editorCanvasCss = [
  readStyleBlock('anwar-notesnook-editor-layout-v1'),
  readStyleBlock('anwar-editor-free-canvas-v1')
].join('\n');
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.setContent(`<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><base href="https://example.test/mofakira-anouar/"><title>اختبار مركز أدوات أنوار</title></head>
<body>
  <div id="app" class="app ed">
    <div class="tb">
      <button type="button" id="vaultLockBtn" aria-label="قفل المفكرة"></button>
      <button id="anwarToolCenterOpen" type="button" class="anwar-tool-center-launch" aria-label="فتح مركز أدوات أنوار" title="مركز الأدوات" aria-haspopup="dialog" aria-controls="anwarToolCenter"><svg class="toolbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 5v4M7 15v4"/></svg></button>
    </div>
    <main>
      <section id="area">
        <div id="rib" class="rib">
          <div class="rib-tabs">
            <details id="anwarMyToolsPanel" class="rib-menu" hidden>
              <summary class="rib-trigger">أدواتي</summary>
              <div class="rib-pop">
                <div class="rib-pop-title">أدواتي</div>
                <div id="anwarMyToolsList" class="anwar-my-tools-list"></div>
              </div>
            </details>
          </div>
        </div>
        <div id="pg" contenteditable="true"><p>مرحبا بالعالم</p></div>
      </section>
    </main>
  </div>
  <section id="anwarToolCenter" hidden aria-hidden="true">
    <button id="anwarToolCenterClose" type="button">إغلاق</button>
    <div id="anwarToolCenterLibrary">
      <input id="anwarToolSearch" type="search">
      <nav id="anwarToolCategories"></nav>
      <p id="anwarToolCatalogCount"></p>
      <div id="anwarToolGrid"></div>
    </div>
    <section id="anwarToolView" hidden></section>
  </section>
</body></html>`);

  await page.evaluate(() => {
    const state = { toolCenter: [] };
    window.AnwarPrivatePreferences = {
      get() { return { toolCenter: [...state.toolCenter] }; },
      set(key, value) { if (key === 'toolCenter') state.toolCenter = [...value]; },
      subscribe() { return () => {}; }
    };
  });
  await page.addStyleTag({ content: toolCenterCss });
  await page.addScriptTag({ content: sanitizerSource });
  await page.addScriptTag({ content: toolCenterSource });

  const initial = await page.evaluate(() => {
    const launcher = document.getElementById('anwarToolCenterOpen');
    const bounds = launcher.getBoundingClientRect();
    return {
      launcherInsideEditor: !!document.querySelector('#area #anwarToolCenterOpen'),
      launcherInTopbar: !!document.querySelector('.tb>#anwarToolCenterOpen'),
      launcherNextToLock: launcher.previousElementSibling?.id === 'vaultLockBtn',
      launcherDisplay: getComputedStyle(launcher).display,
      launcherWidth: Math.round(bounds.width),
      launcherHeight: Math.round(bounds.height),
      launcherHasIconOnly: !!launcher.querySelector('svg') && !launcher.querySelector('span'),
      launcherLabel: launcher.getAttribute('aria-label'),
      catalog: window.AnwarToolCenter.getCatalog(),
      prosodyUrl: window.AnwarToolCenter.getToolPageUrl('prosody-meter')
    };
  });

  assert.equal(initial.launcherInsideEditor, false, 'the editor canvas must remain free of the tool-center launcher');
  assert.equal(initial.launcherInTopbar, true, 'tool center access must live in the top toolbar');
  assert.equal(initial.launcherNextToLock, true, 'the tool-center icon must sit directly beside the vault lock');
  assert.equal(initial.launcherDisplay, 'grid', 'the icon must be visible while editing');
  assert.equal(initial.launcherWidth, 32, 'the mobile shortcut must remain compact');
  assert.equal(initial.launcherHeight, 34, 'the mobile shortcut must match the lock control height');
  assert.equal(initial.launcherHasIconOnly, true, 'the topbar shortcut must use an icon rather than a text label');
  assert.equal(initial.launcherLabel, 'فتح مركز أدوات أنوار', 'the icon must remain accessible by name');

  const canvasPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await canvasPage.setContent(`<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>اختبار مساحة الكتابة</title></head>
<body>
  <div id="app" class="app ed">
    <div class="tb"><button type="button" aria-label="شريط المفكرة">قفل</button></div>
    <main><section id="area"><div id="pg" contenteditable="true" data-ph="ابدأ الكتابة هنا"></div></section></main>
  </div>
</body></html>`);
  await canvasPage.addStyleTag({ content: `
    *{box-sizing:border-box}
    html,body{width:100%;height:100%;margin:0;overflow:hidden}
    .app.ed{position:relative;display:flex;flex-direction:column;height:100dvh;min-height:100dvh}
    .app.ed>.tb{height:58px;min-height:58px;flex:none}
    .app.ed>main{flex:1;min-height:0;overflow:hidden}
    #area{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;width:100%;height:100%;min-height:0;overflow:auto;padding:18px 10px}
    #pg{width:794px;max-width:100%;min-height:1000px;padding:56px 64px;background:#fff}
  ` });
  await canvasPage.addStyleTag({ content: editorCanvasCss });

  const canvas = await canvasPage.evaluate(() => {
    const area = document.getElementById('area');
    const editor = document.getElementById('pg');
    const areaRect = area.getBoundingClientRect();
    const editorRect = editor.getBoundingClientRect();
    const areaStyle = getComputedStyle(area);
    const editorStyle = getComputedStyle(editor);
    return {
      topGap: Math.round(editorRect.top - areaRect.top),
      areaTopPadding: areaStyle.paddingTop,
      editorDisplay: editorStyle.display,
      editorAlignSelf: editorStyle.alignSelf,
      editorTextAlign: editorStyle.textAlign,
      editorWidth: Math.round(editorRect.width),
      areaInnerWidth: Math.round(areaRect.width - parseFloat(areaStyle.paddingLeft) - parseFloat(areaStyle.paddingRight))
    };
  });
  assert.ok(canvas.topGap <= 100, 'the writing canvas must start near the top instead of leaving a large empty band');
  assert.equal(canvas.areaTopPadding, '72px', 'the mobile editor must reserve only the compact header clearance above the page');
  assert.equal(canvas.editorDisplay, 'block', 'the writing surface must use normal text flow, not a centered layout');
  assert.equal(canvas.editorAlignSelf, 'stretch', 'the writing surface must span the full available frame width');
  assert.equal(canvas.editorTextAlign, 'right', 'Arabic writing must begin from the right edge of the page');
  assert.equal(canvas.editorWidth, canvas.areaInnerWidth, 'the writing surface must use the full available width');

  const canvasBox = await canvasPage.locator('#pg').boundingBox();
  await canvasPage.mouse.click(Math.round(canvasBox.x + canvasBox.width - 12), Math.round(canvasBox.y + 9));
  await canvasPage.keyboard.type('اختبار الكتابة من أعلى المساحة');
  assert.ok((await canvasPage.locator('#pg').innerText()).includes('اختبار الكتابة من أعلى المساحة'), 'the upper writing area must accept text at the first line');
  await canvasPage.close();

  const prosodyTool = initial.catalog.find(tool => tool.id === 'prosody-meter');
  assert.ok(prosodyTool, 'the prosody laboratory must be discoverable in the internal tool catalog');
  assert.equal(prosodyTool.mode, 'page', 'the prosody tool must launch its standalone local page');
  assert.equal(initial.prosodyUrl, 'https://example.test/mofakira-anouar/prosody/', 'the prosody link must resolve inside the deployed app subpath');
  assert.ok(initial.catalog.length >= 70, 'the internal catalog must remain broad');
  assert.equal(initial.catalog.some(tool => tool.category === 'external' || tool.mode === 'external'), false, 'no external web-service tools may remain');

  await page.evaluate(() => {
    const editor = document.getElementById('pg');
    const text = editor.querySelector('p').firstChild;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 5);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await page.locator('#anwarToolCenterOpen').click();
  await page.evaluate(() => {
    const add = name => {
      const card = [...document.querySelectorAll('.anwar-tool-card')]
        .find(item => item.querySelector('strong')?.textContent === name);
      if (!card) throw new Error('Tool card not found: ' + name);
      const button = card.querySelector('button');
      if (button.getAttribute('aria-pressed') !== 'true') button.click();
    };
    [
      'تغليظ النص',
      'جدول قابل للتحرير',
      'إضافة صف للجدول',
      'إضافة عمود للجدول',
      'بحث واستبدال داخل المستند'
    ].forEach(add);
  });
  await page.locator('#anwarToolCenterClose').click();
  await page.evaluate(() => { document.getElementById('anwarMyToolsPanel').open = true; });

  const myTools = page.locator('#anwarMyToolsList button');
  const bold = myTools.filter({ hasText: 'تغليظ النص' });
  assert.equal(await bold.count(), 1, 'a chosen tool must appear in the compact personal tools strip');
  assert.equal(await bold.locator('svg').getAttribute('width'), '14', 'selected tool icons must use the compact line-icon size');

  await bold.click();
  await page.waitForFunction(() => {
    const editor = document.getElementById('pg');
    return !!editor.querySelector('b, strong') && editor.textContent.includes('مرحبا بالعالم');
  });

  await page.locator('#anwarToolCenterOpen').click();
  await page.evaluate(() => {
    const card = [...document.querySelectorAll('.anwar-tool-card')]
      .find(item => item.querySelector('strong')?.textContent === 'تغليظ النص');
    const button = card?.querySelector('button');
    if (!button || button.getAttribute('aria-pressed') !== 'true') throw new Error('selected state was not retained');
    button.click();
  });
  assert.equal(await page.locator('#anwarMyToolsList button').filter({ hasText: 'تغليظ النص' }).count(), 0, 'a chosen tool must be removable from the personal strip');
  await page.locator('#anwarToolCenterClose').click();
  await page.evaluate(() => { document.getElementById('anwarMyToolsPanel').open = true; });

  await page.evaluate(() => {
    const paragraph = document.querySelector('#pg p');
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });

  await page.locator('#anwarMyToolsList button').filter({ hasText: 'جدول قابل للتحرير' }).click();
  await page.waitForFunction(() => !document.getElementById('anwarToolCenter').hidden, null, { timeout: 2000 });
  assert.equal(await page.locator('#anwarToolView').isVisible(), true, 'a selected custom tool must open its full tool view when the library is closed');
  const dimensions = page.locator('#anwarToolView .anwar-tool-form input[type="number"]');
  await dimensions.nth(0).fill('2');
  await dimensions.nth(1).fill('3');
  await page.locator('#anwarToolView button').filter({ hasText: 'إدراج الجدول في الورقة' }).click();
  await page.waitForFunction(() => !!document.querySelector('#pg table.anwar-tool-table'));
  assert.equal(await page.locator('#pg table.anwar-tool-table tr').count(), 2, 'table builder must create the requested rows');
  assert.equal(await page.locator('#pg table.anwar-tool-table tr:first-child th').count(), 3, 'table builder must create editable columns');

  await page.evaluate(() => {
    const cell = document.querySelector('#pg table.anwar-tool-table tbody td');
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await page.locator('#anwarMyToolsList button').filter({ hasText: 'إضافة صف للجدول' }).click();
  assert.equal(await page.locator('#pg table.anwar-tool-table tr').count(), 3, 'table tools must add a row to the table under the caret');

  await page.evaluate(() => {
    const cell = document.querySelector('#pg table.anwar-tool-table tbody td');
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await page.locator('#anwarMyToolsList button').filter({ hasText: 'إضافة عمود للجدول' }).click();
  assert.equal(await page.locator('#pg table.anwar-tool-table tr:first-child th').count(), 4, 'table tools must add a column to every row');

  await page.locator('#anwarMyToolsList button').filter({ hasText: 'بحث واستبدال داخل المستند' }).click();
  const fields = page.locator('#anwarToolView .anwar-tool-form input');
  await fields.nth(0).fill('بالعالم');
  await fields.nth(1).fill('بالعالم كله');
  await page.locator('#anwarToolView button').filter({ hasText: 'استبدال جميع المطابقات' }).click();
  await page.waitForFunction(() => document.getElementById('pg').textContent.includes('بالعالم كله'));
  assert.ok((await page.locator('#pg').innerText()).includes('بالعالم كله'), 'search and replace must update text in the editor');

  console.log(JSON.stringify({
    kind: 'anwar-tool-center-interactions',
    status: 'PASS',
    catalogSize: initial.catalog.length,
    launcherInsideEditor: true,
    externalTools: 0,
    compactSelectedIcons: true,
    nativeFormatting: true,
    addRemoveTools: true,
    editableTables: true,
    searchReplace: true,
    prosodyToolLinked: true
  }));
} finally {
  await browser.close();
}
