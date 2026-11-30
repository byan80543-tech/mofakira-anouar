import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root=process.cwd();
const prayer=fs.readFileSync(path.join(root,'prayer-times.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const worker=fs.readFileSync(path.join(root,'service-worker.js'),'utf8');
const design=fs.readFileSync(path.join(root,'prayer-card-design.css'),'utf8');

assert.doesNotThrow(()=>new vm.Script(prayer,{filename:'prayer-times.js'}),'prayer controller syntax');
assert.match(prayer,/const infoDetails=el\('details','anwar-prayer-info'\)/,'privacy explanation has a details disclosure');
assert.doesNotMatch(prayer,/morocco_old|الحاج محمد العمري|youtube\.com|استماع خارجي للأذان/,'the old YouTube-only Moroccan recording is completely removed');
assert.match(prayer,/const VOICES=\[\s*\{key:'calm',label:'أذان هادئ · محلي',url:'\.\/assets\/adhan\/beautiful-adhan\.ogg',[^}]*local:true\}\s*\]/,'the browser player exposes only its bundled local recording');
assert.doesNotMatch(prayer,/key:'aqsa'|key:'haram_makki'|key:'morocco_kamal'|key:'madina'/,'the browser player has no externally hosted adhan choices');
assert.match(prayer,/key:'calm',label:'أذان هادئ · محلي',url:'\.\/assets\/adhan\/beautiful-adhan\.ogg'/,'the default adhan is loaded from a bundled local asset');
assert.match(prayer,/يُشغّل التسجيل من ملف محلي داخل المفكرة/,'privacy disclosure identifies the bundled default audio as local');
assert.match(prayer,/audioPrivacyFact\.state\.textContent='ملف محلي فقط'/,'audio privacy status identifies the browser player as local-only');
assert.doesNotMatch(prayer,/raw\.githubusercontent\.com\/Kiwifu\/adhan-mp3|upload\.wikimedia\.org\/wikipedia\/commons\/7\/7c\/33937/,'the browser adhan controller contains no remote audio host');
assert.doesNotMatch(prayer,/key:'maahur'/,'Persian adhan option is removed');
assert.doesNotMatch(prayer,/مسجد الحسن الثاني/,'modern Hassan II field recording is removed');
assert.match(prayer,/infoDetails\.append\(infoSummary,privacyList,privacyFootnote\)/,'the privacy shield opens a concise transparency disclosure');
assert.doesNotMatch(prayer,/api\.aladhan\.com|fetch\s*\(/,'the web prayer controller makes no external timing request');
assert.match(prayer,/window\.AnwarLocalPrayerEngine/,'the prayer controller calls the offline calculation engine');
assert.match(prayer,/حساب محلي/,'the privacy disclosure identifies local calculation');
assert.match(prayer,/infoSummary\.append\(privacyIcon,el\('span','','الخصوصية'\)\)/,'the adhan card exposes a concise privacy shield label');
assert.match(prayer,/لا نستخدم GPS ولا نطلب إذن الموقع/,'the disclosure accurately states that adhan does not request precise location permission');


assert.match(prayer,/تُحفظ ضمن الخزنة المشفرة، وتُشفّر نسخة الجدولة داخل Android Keystore/,'the disclosure covers encrypted web-vault settings and native Android schedule storage');
assert.doesNotMatch(prayer,/localStorage|sessionStorage/,'the prayer controller does not persist private adhan settings in plaintext browser storage');
assert.match(prayer,/HTTPS يشفّر الاتصال أثناء النقل فقط/,'the disclosure describes transport encryption concisely');
assert.match(prayer,/function updatePrivacyAudioDisclosure\(\)/,'the browser audio privacy disclosure is centralized');
assert.match(prayer,/updatePrivacyAudioDisclosure\(\);/,'changing the adhan voice refreshes the disclosed audio host');
assert.match(prayer,/updateNativePrivacyDisclosure\(\)[\s\S]*?window\.AnwarAdhanBridge[\s\S]*?لا تُرسل المدينة أو المواعيد إلى خدمة خارجية/,'the authenticated TWA discloses its local-only native background prayer path');
assert.match(prayer,/card\.append\(head,nextBox,timesGrid,dateLine,infoDetails,backgroundPermissionWrap,status,details,audio\)/,'status feedback sits immediately after the permission control and outside the collapsed settings panel');
assert.match(prayer,/details\.append\(summary,fields,actions,toggleLabel,volumeWrap\)/,'collapsed settings no longer contain the only permission feedback');
assert.match(prayer,/\.anwar-prayer-status:not\(:empty\)\{display:block;margin:7px 0 0/,'permission feedback is visibly styled beside the control');
assert.match(prayer,/data-anwar-prayer-permission/,'the permission control is protected from global click-burst cancellation');
assert.match(prayer,/showNextPrayerPlaceholder\('بانتظار الحساب المحلي'\)/,'upcoming prayer remains visible during local calculation');
assert.match(prayer,/nextName\.textContent='—'/,'the pending state uses a neutral placeholder instead of inventing a prayer name');
assert.match(prayer,/countdown\.textContent='--:--:--'/,'the pending state uses a neutral countdown placeholder');

assert.match(prayer,/nextBox\.hidden=false/,'countdown appears when a next prayer event is calculated');

assert.match(prayer,/جارٍ حساب مواقيت الصلاة محليًا…/,'initial loading state is clear and visible during local calculation');
assert.match(prayer,/function fallbackDateLabel\(\)/,'local Gregorian and Hijri dates remain available without a successful timings response');
assert.match(prayer,/dateLine\.textContent=fallbackDateLabel\(\)\|\|'التاريخ المحلي'/,'failed timing requests preserve the date row instead of replacing it with an error message');
assert.match(prayer,/dateLine\.dataset\.state='fallback'/,'fallback date has a distinct non-error state');
assert.match(prayer,/dateLine\.dataset\.state='ready'/,'successful timings mark the card ready');
assert.match(prayer,/function cityForDisplay\(value\)/,'city display helper exists');








assert.match(prayer,/showNextPrayerPlaceholder\('تعذّر الحساب؛ تحقق من اسم المدينة أو اختر مدينة مدعومة ثم اضغط تحديث'\)/,'unsupported city has a clear local recovery instruction');
assert.match(prayer,/const COUNTRY_OPTIONS=\[/,'country list replaces calculation-method picker');
assert.match(prayer,/label:'المغرب'/,'Arabic country list includes Morocco');
assert.match(prayer,/label:'الجزائر'/,'Arabic country list includes Algeria');
assert.match(prayer,/label:'تونس'/,'Arabic country list includes Tunisia');
assert.match(prayer,/function detectCountry\(\)/,'country is detected from device settings');
assert.match(prayer,/TIME_ZONE_COUNTRY/,'timezone mapping is available for supported countries');
assert.match(prayer,/function methodForCountry\(country\)/,'calculation method is selected internally by country');

assert.doesNotMatch(prayer,/METHOD_OPTIONS|methodSelect/,'technical calculation-method picker is removed');
assert.match(prayer,/countrySelect\.addEventListener\('change'/,'manual country override remains available');
assert.match(prayer,/const nativeBridgeReady=syncNativeBackground\(\)/,'native background adhan syncs after refreshed prayer data confirms the timezone');
assert.match(prayer,/settings\.school='0'/,'refresh preserves the fixed standard Asr calculation for local and Android sync');
assert.match(prayer,/countrySelect\.addEventListener\('change',[\s\S]*?settings\.timezone=window\.AnwarLocalPrayerEngine&&window\.AnwarLocalPrayerEngine\.getTimezone\(settings\.country,settings\.city\)\|\|'';[\s\S]*?refreshTimes\(false\)/,'country change resolves the selected city timezone locally and recalculates');
assert.match(prayer,/meknes:'مكناس'/,'Meknes is displayed in Arabic');
assert.match(prayer,/locationLabel\.textContent=cityForDisplay\(settings\.city\)\+' · '\+countryForDisplay\(settings\.country\)/,'location heading displays city before country in Arabic');
assert.match(prayer,/fields\.append\(countrySelect,cityInput,voiceSelect\)/,'settings retain only country, city and adhan voice controls');
assert.doesNotMatch(prayer,/schoolSelect|anwarPrayerSchool|قياسي|حنفي/,'Asr school selector and its labels are fully removed from the interface');
assert.match(prayer,/school:'0'/,'standard Asr calculation remains fixed internally');
assert.match(prayer,/countrySelect\.setAttribute\('aria-label','الدولة'\)/,'country remains accessible to screen readers');
assert.match(prayer,/cityInput\.setAttribute\('aria-label','المدينة'\)/,'city remains accessible to screen readers');
assert.doesNotMatch(prayer,/schoolSelect|طريقة حساب العصر/,'Asr method is not exposed as a visible or accessible settings control');
assert.match(prayer,/voiceSelect\.setAttribute\('aria-label','صوت الأذان'\)/,'adhan voice remains accessible to screen readers');
assert.doesNotMatch(prayer,/const apiLink=|const audioLink=|const voiceCredit=/,'source links and recording credits are removed from the settings panel');
assert.doesNotMatch(prayer,/اختيرت الدولة\. حدّد مدينتك|تحقق من المدينة ثم حدّث/,'duplicate location instructions are removed');
assert.match(prayer,/\.anwar-prayer-status:empty\{display:none!important\}/,'empty status line does not create a blank gap');
assert.match(prayer,/backgroundPermissionButton\.setAttribute\('aria-label','تفعيل الأذان بالخلفية'\)/,'background adhan permission control has an accessible Arabic label');
assert.match(prayer,/backgroundPermissionButton\.addEventListener\('click'/,'background adhan permission control is actionable');
assert.match(prayer,/syncNativeBackground\(true\)/,'permission button explicitly retries the native permission flow');
assert.match(prayer,/افتح مفكرة أنوار في تطبيق Android لتفعيل الأذان بالخلفية/,'the background permission notice is concise and names the Android app');
assert.doesNotMatch(prayer,/backgroundPermissionHint|anwar-prayer-permission-hint/,'no extra help paragraph occupies the prayer interface');
assert.doesNotMatch(prayer,/privacyLine|anwar-prayer-note/,'the redundant privacy note is not repeated outside the privacy facts');
assert.doesNotMatch(prayer,/نسخة Chrome وحدها لا تضمن استمرار الأذان بعد إغلاق المفكرة/,'the repeated browser limitation explanation is removed');
assert.match(prayer,/persist\(\);updateHeader\(\)[\s\S]*?refreshTimes\(false\)/,'country selection refreshes the default city automatically');
assert.match(prayer,/\.anwar-prayer-next\{display:grid;grid-template-columns:1fr auto/,'original prominent next-prayer countdown design is preserved');
assert.doesNotMatch(prayer,/el\('strong','','مواقيت الصلاة'\)/,'redundant prayer card title is removed');
assert.match(prayer,/const refreshButton=el\('button','primary','تحديث'\)/,'refresh action uses a concise visible label');
assert.match(prayer,/\.anwar-prayer-time\{display:grid;gap:3px;min-width:0;padding:8px 3px/,'original larger five prayer tiles are preserved');
assert.doesNotMatch(prayer,/\.anwar-prayer-card\{gap:7px;padding:10px 11px\}/,'compact override that shrinks the original design is absent');
assert.match(prayer,/showNextPrayerPlaceholder\(todayData&&tomorrowData\?/,'missing timing data preserves the prayer banner layout');
assert.match(design,/#rd #anwarPrayerCard \.anwar-prayer-next\{/,'the approved prayer banner has a dedicated high-specificity responsive design');
assert.match(design,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/,'the five prayer tiles keep their stable five-column layout');
assert.match(design,/background:linear-gradient\(115deg,#0b3159/,'the approved blue gradient is fixed independently from device theme');
assert.match(design,/#rd #anwarPrayerCard \.anwar-prayer-info summary\{[^}]*color:#252525!important;[^}]*font-size:14px!important;[^}]*font-weight:500!important/,'the privacy accordion title is calm black regular text like the reference');
assert.match(design,/#rd #anwarPrayerCard \.anwar-prayer-settings summary\{color:#284f7b!important;font-weight:750!important\}/,'the prayer settings accordion remains blue and emphasized');
assert.match(design,/min-height:108px;padding:12px 14px!important/,'the blue banner height matches the second reference screenshot');
assert.match(design,/#rd #anwarPrayerCard\{gap:8px!important/,'mobile spacing is tightened to match the reference card proportions');
assert.match(design,/margin:2px 0 0!important/,'the prayer card receives the reference top offset');
assert.match(design,/\.anwar-prayer-next\{min-height:108px;padding:12px 11px!important/,'the blue banner uses the reference height at narrow widths');
assert.match(design,/\.anwar-prayer-time\{min-height:65px;padding:8px 2px!important/,'the five prayer tiles use the reference compact height');
assert.match(design,/anwar-prayer-info summary\{[^}]*font-size:14px!important/,'the privacy heading is raised to the reference text scale');
assert.match(design,/\.anwar-prayer-time\{[^}]*min-height:65px/,'the default prayer tiles retain the reference height');
assert.match(design,/\.anwar-prayer-times\{display:grid!important;grid-template-columns:repeat\(5,minmax\(0,1fr\)\);gap:5px/,'the five prayer tiles use the tighter reference spacing');
assert.match(design,/#rd #anwarPrayerCard\{[^}]*padding:12px 12px 9px!important/,'the prayer card lower spacing is slightly reduced without changing its layout');
assert.match(html,/prayer-card-design\.css\?v=20261124-1/,'the canonical prayer stylesheet is versioned');
assert.match(html,/<small>الأذان<\/small><strong>المواقيت والتنبيهات<\/strong>/,'the current service card opens prayer timings and adhan settings');
assert.match(html,/#rd \.curtain-head #ownerBtn\.radio-owner-pen[\s\S]*?width:34px!important;height:34px!important/,'ownership button matches the close button dimensions');
assert.match(html,/<div class="curtain-head"><button type="button" id="ownerBtn"/,'purple radio header contains only its functional controls');
assert.doesNotMatch(html,/<div class="curtain-head"><b>الخدمات القرآنية والدينية<\/b>/,'duplicate services title is removed from purple radio header');
assert.match(html,/vendor\/praytime\.js\?v=20261126-1/,'HTML loads the offline calculation library');
assert.match(html,/local-prayer-engine\.js\?v=20261126-1/,'HTML loads the local city table');
assert.match(worker,/\.\/vendor\/praytime\.js/,'service worker precaches calculation library');
assert.match(worker,/\.\/local-prayer-engine\.js/,'service worker precaches local city table');
assert.match(worker,/\.\/assets\/adhan\/beautiful-adhan\.ogg/,'service worker precaches the local CC0 adhan audio');
assert.match(html,/prayer-times\.js\?v=20261130-1/,'HTML loads the local-audio prayer controller');
const cacheVersion=worker.match(/const CACHE_NAME='anwar-shell-\d{4}-\d{2}-\d{2}-v(\d+)';/);
assert.ok(cacheVersion&&Number(cacheVersion[1])>=157,'the updated prayer controller has a refreshed offline shell version');
assert.match(worker,/\.\/prayer-card-design\.css/,'service worker precaches the canonical prayer card stylesheet');

console.log('Prayer card compact layout, loading states, Arabic location and header controls tests passed.');
