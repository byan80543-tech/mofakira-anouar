import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('solar-engine-lab/index.html', 'utf8');
const engine = fs.readFileSync('solar-engine-lab/engine.js', 'utf8');
const readme = fs.readFileSync('solar-engine-lab/README.md', 'utf8');

assert.match(html, /<body>\s*<\/body>/, 'laboratory page body is visually empty');
assert.match(html, /background:#fff/, 'laboratory surface is white');
assert.match(html, /\.\.\/vendor\/praytime\.js/, 'bundled PrayTime is used');
assert.match(html, /\.\.\/local-prayer-engine\.js/, 'local city calculation engine is used');
assert.doesNotMatch(html, /<button|<input|<select|<textarea|<nav|<main/i, 'no visible controls or page content');

assert.match(engine, /getTimezone\(/, 'city timezone comes from the local city catalog');
assert.match(engine, /calculateDay\(/, 'prayer times are calculated locally');
assert.match(engine, /pageshow|visibilitychange|focus/, 'resume is event-driven');
assert.doesNotMatch(engine, /navigator\.geolocation|fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/, 'no location or network access');
assert.doesNotMatch(engine, /setInterval|setTimeout|requestAnimationFrame|wakeLock/, 'no polling, timer loop, or wake lock');
assert.doesNotMatch(engine, /localStorage|sessionStorage|indexedDB|caches\./, 'no persistent storage writes');

assert.match(readme, /ليست مشغّل أذان خلفيًا/, 'background limitations are documented');
console.log('ANOUAR SOLAR ENGINE white-lab checks passed.');
