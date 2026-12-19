import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PrayTime } = require('../vendor/praytime.js');
const prayerEngine = require('../local-prayer-engine.js');
const html = fs.readFileSync('solar-engine-lab/index.html', 'utf8');
const appHtml = fs.readFileSync('index.html', 'utf8');
const source = fs.readFileSync('solar-engine-lab/engine.js', 'utf8');
const localEngineSource = fs.readFileSync('local-prayer-engine.js', 'utf8');
const appCoreSource = fs.readFileSync('app-core.js', 'utf8');
const prayerControllerSource = fs.readFileSync('prayer-times.js', 'utf8');
const readme = fs.readFileSync('solar-engine-lab/README.md', 'utf8');

function localDateText(instant, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(instant));
  const part = (type) => parts.find((item) => item.type === type)?.value || '';
  return part('day') + '-' + part('month') + '-' + part('year');
}

function nextDateText(value) {
  const [day, month, year] = value.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return [
    String(next.getUTCDate()).padStart(2, '0'),
    String(next.getUTCMonth() + 1).padStart(2, '0'),
    String(next.getUTCFullYear())
  ].join('-');
}

function bootLab({ now, config }) {
  const fixedNow = Date.parse(now);
  const windowListeners = new Map();
  const documentListeners = new Map();
  const dispatched = [];
  const forbiddenCalls = { timer: 0, network: 0 };
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return fixedNow; }
  }
  class TestCustomEvent {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
  }
  const add = (map, type, listener) => {
    const list = map.get(type) || [];
    list.push(listener);
    map.set(type, list);
  };
  const context = {
    Date: FixedDate,
    Intl,
    PrayTime,
    AnwarLocalPrayerEngine: prayerEngine,
    frameElement: config === undefined ? null : {},
    CustomEvent: TestCustomEvent,
    addEventListener: (type, listener) => add(windowListeners, type, listener),
    dispatchEvent: (event) => { dispatched.push(event); return true; },
    document: {
      visibilityState: 'visible',
      addEventListener: (type, listener) => add(documentListeners, type, listener)
    },
    setInterval: () => { forbiddenCalls.timer++; throw new Error('interval forbidden'); },
    setTimeout: () => { forbiddenCalls.timer++; throw new Error('timeout forbidden'); },
    fetch: () => { forbiddenCalls.network++; throw new Error('network forbidden'); }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'solar-engine-lab/engine.js' });
  if (config !== undefined) context.AnouarSolarLab.refresh(config);
  return {
    context, windowListeners, documentListeners, dispatched, forbiddenCalls,
    fireWindow(type) { for (const fn of windowListeners.get(type) || []) fn(); },
    fireDocument(type) { for (const fn of documentListeners.get(type) || []) fn(); }
  };
}

// Pass 1 — presentation and isolation contract.
assert.match(html, /<body>\s*<\/body>/, 'laboratory page body is visually empty');
assert.match(html, /background:#fff/, 'laboratory surface is white');
assert.match(html, /\.\.\/vendor\/praytime\.js/, 'bundled PrayTime is loaded');
assert.match(html, /\.\.\/local-prayer-engine\.js/, 'local city calculator is loaded');
assert.doesNotMatch(html, /<button|<input|<select|<textarea|<nav|<main/i, 'no visible controls or content');
assert.doesNotMatch(html, /https?:|<iframe|<form/i, 'no remote resources, embedded frames, or forms');
assert.match(html, /connect-src 'none'/, 'CSP blocks script-initiated network connections');
assert.match(html, /script-src 'self'/, 'only same-origin scripts are allowed');
assert.match(appHtml, /frame-src 'self'/, 'the parent app CSP permits only its own isolated lab frame');
assert.match(html, /href="data:,"/, 'the browser does not need a remote favicon');

// Pass 2 — real execution with deterministic time and the real local calculator.
const nearMidnight = '2026-12-31T23:30:00.000Z';
const defaultLab = bootLab({ now: nearMidnight });
assert.equal(defaultLab.context.AnouarSolarLab.snapshot().city, 'Meknes');
assert.equal(defaultLab.context.AnouarSolarLab.snapshot().today.meta.method, 'Morocco');
const meknes = bootLab({
  now: nearMidnight,
  config: { country: 'Morocco', city: 'Meknes', method: '21', school: '0' }
});
const snapshot = meknes.context.AnouarSolarLab.snapshot();
assert.ok(snapshot, 'initial calculation succeeds');

const handoffConfig = {
  country: 'Morocco', city: 'Rabat', method: '21', school: '1'
};
const handoff = bootLab({
  now: nearMidnight,
  config: handoffConfig
});
assert.equal(handoff.context.AnouarSolarLab.snapshot().city, 'Rabat');
handoff.fireWindow('pageshow');
handoff.fireWindow('focus');
assert.equal(
  handoff.context.AnouarSolarLab.snapshot().city,
  'Rabat',
  'lifecycle refreshes retain the explicitly selected city instead of reverting to the default'
);
assert.equal(
  Object.prototype.hasOwnProperty.call(handoff.context, 'ANWAR_SOLAR_LAB_CONFIG'),
  false,
  'settings are passed as a call argument and are not retained on the child window'
);
const standardRabat = bootLab({
  now: nearMidnight,
  config: { country: 'Morocco', city: 'Rabat', method: '21', school: '0' }
});
assert.notEqual(
  handoff.context.AnouarSolarLab.snapshot().today.timings.Asr,
  standardRabat.context.AnouarSolarLab.snapshot().today.timings.Asr,
  'the one-time handoff preserves the selected Asr school'
);
const malformedHandoff = bootLab({
  now: nearMidnight,
  config: []
});
assert.equal(malformedHandoff.context.AnouarSolarLab.snapshot(), null);
assert.equal(
  Object.prototype.hasOwnProperty.call(malformedHandoff.context, 'ANWAR_SOLAR_LAB_CONFIG'),
  false,
  'malformed settings are not retained on the child window'
);
assert.match(malformedHandoff.context.__ANOUAR_SOLAR_LAB_ERROR__, /صيغة إعدادات المختبر غير صالحة/);
const oversizedHandoff = bootLab({
  now: nearMidnight,
  config: { country: 'Morocco', city: 'x'.repeat(3000), method: '21' }
});
assert.equal(oversizedHandoff.context.AnouarSolarLab.snapshot(), null);
assert.match(oversizedHandoff.context.__ANOUAR_SOLAR_LAB_ERROR__, /غير مدرجة/);
assert.equal(snapshot.timeZone, 'Africa/Casablanca');
assert.equal(snapshot.city, 'Meknes');
assert.equal(snapshot.today.date.gregorian.date, localDateText(Date.parse(nearMidnight), 'Africa/Casablanca'));
assert.equal(snapshot.tomorrow.date.gregorian.date, nextDateText(snapshot.today.date.gregorian.date));
for (const key of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
  assert.match(snapshot.today.timings[key], /^\d{2}:\d{2}$/, key + ' has a valid local time');
  assert.match(snapshot.tomorrow.timings[key], /^\d{2}:\d{2}$/, 'tomorrow ' + key + ' has a valid local time');
}
assert.equal(snapshot.today.meta.source, 'local');
assert.equal(meknes.dispatched.length, 1, 'one initial calculation event is dispatched');

// Pass 3 — city configuration and time-zone boundary correctness.
const rabat = bootLab({
  now: nearMidnight,
  config: { country: 'المغرب', city: 'الرباط', method: '21', school: '0' }
});
assert.equal(rabat.context.AnouarSolarLab.snapshot().city, 'الرباط');
assert.equal(rabat.context.AnouarSolarLab.snapshot().today.meta.city, 'Rabat');

const riyadh = bootLab({
  now: nearMidnight,
  config: { country: 'Saudi Arabia', city: 'Riyadh', method: '4', school: '0' }
});
const riyadhSnapshot = riyadh.context.AnouarSolarLab.snapshot();
assert.equal(riyadhSnapshot.timeZone, 'Asia/Riyadh');
assert.equal(riyadhSnapshot.today.date.gregorian.date, localDateText(Date.parse(nearMidnight), 'Asia/Riyadh'));
assert.notEqual(
  snapshot.today.date.gregorian.date,
  riyadhSnapshot.today.date.gregorian.date,
  'Casablanca and Riyadh resolve their own local calendar date across midnight'
);
assert.equal(riyadhSnapshot.tomorrow.date.gregorian.date, nextDateText(riyadhSnapshot.today.date.gregorian.date));

const londonBeforeDst = prayerEngine.calculateDay({
  country: 'United Kingdom', city: 'London', method: 'auto', school: '0',
  dateText: '27-03-2027'
});
const londonAfterDst = prayerEngine.calculateDay({
  country: 'United Kingdom', city: 'London', method: 'auto', school: '0',
  dateText: '28-03-2027'
});
const minuteOfDay = (value) => {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
};
const dstShift = minuteOfDay(londonAfterDst.timings.Dhuhr) - minuteOfDay(londonBeforeDst.timings.Dhuhr);
assert.ok(dstShift >= 50 && dstShift <= 70, 'IANA daylight-saving transition is reflected in local prayer times');

const arabicMoroccoDefault = bootLab({
  now: nearMidnight,
  config: { country: 'المغرب', city: 'مكناس' }
});
assert.equal(
  arabicMoroccoDefault.context.AnouarSolarLab.snapshot().today.meta.method,
  'Morocco',
  'country defaults preserve the Morocco calculation method when omitted'
);
const incompleteForeignConfig = bootLab({
  now: nearMidnight,
  config: { country: 'Saudi Arabia' }
});
assert.equal(incompleteForeignConfig.context.AnouarSolarLab.snapshot(), null);
assert.match(
  incompleteForeignConfig.context.__ANOUAR_SOLAR_LAB_ERROR__,
  /اسم المدينة غير مكتمل/,
  'the lab refuses to guess another country city'
);
const unsupportedMethod = bootLab({
  now: nearMidnight,
  config: { country: 'Indonesia', city: 'Jakarta', method: '20', school: '0' }
});
assert.equal(unsupportedMethod.context.AnouarSolarLab.snapshot(), null);
assert.match(
  unsupportedMethod.context.__ANOUAR_SOLAR_LAB_ERROR__,
  /طريقة الحساب غير مدعومة/,
  'unsupported calculation methods are rejected instead of silently replaced'
);

// Pass 4 — lifecycle events recalculate only on resume/visibility, never on a timer.
meknes.fireWindow('pageshow');
meknes.fireWindow('focus');
assert.equal(meknes.dispatched.length, 3, 'pageshow and focus trigger a fresh calculation');
meknes.context.document.visibilityState = 'hidden';
meknes.fireDocument('visibilitychange');
assert.equal(meknes.dispatched.length, 3, 'hidden state does not trigger recalculation');
meknes.context.document.visibilityState = 'visible';
meknes.fireDocument('visibilitychange');
assert.equal(meknes.dispatched.length, 4, 'visible state triggers a fresh calculation');
meknes.context.AnouarSolarLab.refresh();
assert.equal(meknes.dispatched.length, 5, 'explicit diagnostic refresh works');
assert.deepEqual(meknes.forbiddenCalls, { timer: 0, network: 0 }, 'no timers or network calls occur');

// A failed recalculation must not leave yesterday's/previous city's snapshot available.
assert.equal(meknes.context.AnouarSolarLab.refresh({
  country: 'Morocco', city: 'مدينة غير مدرجة', method: '21', school: '0'
}), null);
assert.equal(meknes.context.AnouarSolarLab.snapshot(), null);
assert.match(meknes.context.__ANOUAR_SOLAR_LAB_ERROR__, /غير مدرجة/);
assert.ok(meknes.context.AnouarSolarLab.refresh({
  country: 'Morocco', city: 'Meknes', method: '21', school: '0'
}));
assert.equal(meknes.context.__ANOUAR_SOLAR_LAB_ERROR__, undefined, 'successful recovery clears stale errors');

const listenerCount = [...meknes.windowListeners.values()].reduce((sum, list) => sum + list.length, 0);
vm.runInContext(source, meknes.context, { filename: 'solar-engine-lab/engine.js' });
assert.equal(
  [...meknes.windowListeners.values()].reduce((sum, list) => sum + list.length, 0),
  listenerCount,
  'loading the engine twice does not duplicate listeners'
);

// Pass 5 — unsupported cities fail closed; no external fallback is attempted.
const unsupported = bootLab({
  now: nearMidnight,
  config: { country: 'Morocco', city: 'مدينة غير مدرجة', method: '21', school: '0' }
});
assert.equal(unsupported.context.AnouarSolarLab.snapshot(), null);
assert.match(unsupported.context.__ANOUAR_SOLAR_LAB_ERROR__, /غير مدرجة/);
assert.deepEqual(unsupported.forbiddenCalls, { timer: 0, network: 0 });

const methodBlock = localEngineSource.match(/const M=(\{[\s\S]*?\});/);
const allowedBlock = source.match(/const ALLOWED_METHODS = new Set\(\[([\s\S]*?)\]\);/);
assert.ok(methodBlock && allowedBlock, 'the lab and local engine expose inspectable method catalogs');
const engineMethodKeys = [...methodBlock[1].matchAll(/'(\d+)':/g)].map((match) => match[1]).sort();
const labMethodKeys = [...allowedBlock[1].matchAll(/'([^']+)'/g)]
  .map((match) => match[1]).filter((method) => method !== 'auto').sort();
assert.deepEqual(labMethodKeys, engineMethodKeys, 'lab method allowlist exactly matches the local calculator');
assert.ok(labMethodKeys.includes('21'), 'Morocco local method is supported');
assert.ok(!labMethodKeys.includes('20'), 'unsupported Indonesia method is not guessed as MWL');

assert.match(source, /getTimezone\(/, 'timezone is resolved from the bundled city catalog');
assert.match(source, /calculateDay\(/, 'prayer times are calculated locally');
assert.doesNotMatch(source, /navigator\.geolocation|XMLHttpRequest|WebSocket|sendBeacon/, 'no location or alternate network API');
assert.doesNotMatch(source, /setInterval|setTimeout|requestAnimationFrame|wakeLock/, 'no polling, timer loop, or wake lock');
assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|caches\./, 'no persistent storage access');
const finishVaultOpen = appCoreSource.match(/function finishVaultOpen\(\)\{([\s\S]*?)\n\}/);
assert.ok(finishVaultOpen, 'the encrypted vault open path is present');
assert.ok(
  finishVaultOpen[1].indexOf('AnwarPrivatePreferences.load(S.preferences)') <
  finishVaultOpen[1].indexOf("dispatchEvent(new Event('anwar-vault-ready'))"),
  'the vault-ready event fires only after encrypted preferences are restored'
);
assert.ok(
  finishVaultOpen[1].indexOf('vaultReady=true') <
  finishVaultOpen[1].indexOf("dispatchEvent(new Event('anwar-vault-ready'))"),
  'the handoff cannot start before the vault is ready'
);
const launcher = prayerControllerSource.match(/function launchSolarEngineLabFromUnlockedSettings\(\)\{([\s\S]*?)\n \}/);
assert.ok(launcher, 'the hidden launcher exists in the prayer controller');
assert.match(launcher[1], /country:settings\.country/);
assert.match(launcher[1], /city:settings\.city/);
assert.match(launcher[1], /method:settings\.method/);
assert.match(launcher[1], /school:settings\.school/);
assert.match(launcher[1], /frame\.setAttribute\('sandbox','allow-scripts allow-same-origin'\)/);
assert.match(launcher[1], /lab\.AnouarSolarLab\.refresh\(config\)/);
assert.match(launcher[1], /frame\.src='\.\/solar-engine-lab\/'/);
assert.match(launcher[1], /document\.body\.replaceChildren\(frame\)/);
assert.match(source, /const embedded = !!root\.frameElement/);
assert.match(source, /if \(!embedded\) refresh\('initial'\)/);
assert.match(launcher[1], /searchParams\.delete\('anouar-solar-lab'\)/);
assert.match(launcher[1], /window\.history\.replaceState/);
assert.match(prayerControllerSource, /anouar-solar-lab/);
assert.match(prayerControllerSource, /anwar-vault-ready/);
assert.doesNotMatch(launcher[1], /localStorage|sessionStorage|indexedDB|fetch\s*\(|navigator\.geolocation/,
  'the one-time settings handoff uses memory only');
const preferenceApply = prayerControllerSource.match(/function applyVaultPrayerPreferences\(snapshot\)\{([\s\S]*?)\n \}/);
assert.ok(preferenceApply, 'the encrypted prayer preference restore hook is present');
assert.match(preferenceApply[1], /if\(!requestSolarLab\)[\s\S]*audio\.load\(\)/,
  'the lab launch does not load the adhan media source');
assert.match(prayerControllerSource, /if\(!requestSolarLab\)audio\.src=initialVoice\.url/,
  'the lab launch does not assign the adhan media URL');
assert.match(preferenceApply[1], /if\(!requestSolarLab\)[\s\S]*syncNativeBackground\(\)/,
  'the lab launch does not reschedule native alarms as a side effect');
assert.match(prayerControllerSource, /if\(!requestSolarLab\)\{[\s\S]*window\.setInterval\(tick,1000\)/,
  'the main prayer countdown interval is not started during the white-lab handoff');

assert.match(readme, /ليست مشغّل أذان خلفيًا/, 'background limitations are documented');

console.log('ANOUAR SOLAR ENGINE: runtime, encrypted-settings handoff, city, timezone rollover, lifecycle, no-network and no-polling checks passed.');
