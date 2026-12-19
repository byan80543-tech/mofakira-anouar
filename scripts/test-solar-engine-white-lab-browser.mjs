import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const assets = new Map([
  ['/solar-engine-lab/', ['solar-engine-lab/index.html', 'text/html; charset=utf-8']],
  ['/solar-engine-lab/engine.js', ['solar-engine-lab/engine.js', 'text/javascript; charset=utf-8']],
  ['/vendor/praytime.js', ['vendor/praytime.js', 'text/javascript; charset=utf-8']],
  ['/local-prayer-engine.js', ['local-prayer-engine.js', 'text/javascript; charset=utf-8']]
]);

const server = http.createServer((request, response) => {
  const requestPath = new URL(request.url, 'http://127.0.0.1').pathname;
  if (requestPath === '/parent/') {
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    response.end('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
    return;
  }
  const entry = assets.get(requestPath);
  if (!entry) {
    response.writeHead(404);
    response.end();
    return;
  }
  const [relativePath, contentType] = entry;
  response.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(fs.readFileSync(path.join(root, relativePath)));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
const origin = `http://127.0.0.1:${address.port}`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const requests = [];
  const pageErrors = [];
  page.on('request', (request) => requests.push(request.url()));
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/*', (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.protocol === 'data:' || requestUrl.origin === origin) return route.continue();
    return route.abort();
  });
  await page.addInitScript(() => {
    window.__solarNameAtInit = window.name;
    window.__solarTimerCalls = [];
    const originalInterval = window.setInterval.bind(window);
    const originalTimeout = window.setTimeout.bind(window);
    window.setInterval = (...args) => {
      window.__solarTimerCalls.push('interval');
      return originalInterval(...args);
    };
    window.setTimeout = (...args) => {
      window.__solarTimerCalls.push('timeout');
      return originalTimeout(...args);
    };
  });

  await page.goto(`${origin}/solar-engine-lab/`, { waitUntil: 'load' });
  const first = await page.evaluate(() => ({
    bodyChildren: document.body.children.length,
    background: getComputedStyle(document.body).backgroundColor,
    title: document.title,
    snapshot: window.AnouarSolarLab?.snapshot(),
    error: window.__ANOUAR_SOLAR_LAB_ERROR__ || null,
    timerCalls: [...window.__solarTimerCalls]
  }));
  assert.equal(first.bodyChildren, 0, 'real browser renders no visible page elements');
  assert.equal(first.background, 'rgb(255, 255, 255)', 'real browser renders a white page');
  assert.ok(first.snapshot, 'real browser completed the local calculation');
  assert.equal(first.snapshot.today.meta.source, 'local');
  assert.equal(first.error, null, 'no hidden calculation error');
  assert.deepEqual(first.timerCalls, [], 'page does not start timeout or interval work');

  const reason = await page.evaluate(() => new Promise((resolve) => {
    window.addEventListener('anouar-solar-cycle', (event) => resolve(event.detail.reason), { once: true });
    window.dispatchEvent(new Event('focus'));
  }));
  assert.equal(reason, 'focus', 'real browser resumes calculation on focus');
  const timerCalls = await page.evaluate(() => [...window.__solarTimerCalls]);
  assert.deepEqual(timerCalls, [], 'resume still does not create timers');

  assert.ok(requests.length >= 3, 'local scripts were requested');
  assert.ok(
    requests.every((url) => new URL(url).protocol === 'data:' || new URL(url).origin === origin),
    'no off-origin request occurred'
  );
  assert.deepEqual(pageErrors, [], 'browser reports no uncaught page errors');

  const handoffPage = await browser.newPage();
  const handoffConfig = {
    country: 'Morocco', city: 'Rabat', method: '21', school: '1'
  };
  const handoffName = 'ANOUAR_SOLAR_LAB:' + encodeURIComponent(JSON.stringify(handoffConfig));
  await handoffPage.addInitScript(`
    window.__solarNameAtInit = window.name;
    window.__solarTimerCalls = [];
    const originalInterval = window.setInterval.bind(window);
    const originalTimeout = window.setTimeout.bind(window);
    window.setInterval = (...args) => {
      window.__solarTimerCalls.push('interval');
      return originalInterval(...args);
    };
    window.setTimeout = (...args) => {
      window.__solarTimerCalls.push('timeout');
      return originalTimeout(...args);
    };
  `);
  await handoffPage.route('**/*', (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.protocol === 'data:' || requestUrl.origin === origin) return route.continue();
    return route.abort();
  });
  await handoffPage.goto(`${origin}/parent/`, { waitUntil: 'load' });
  const nameBeforeNavigation = await handoffPage.evaluate((name) => {
    window.name = name;
    return window.name;
  }, handoffName);
  assert.equal(nameBeforeNavigation, handoffName, 'parent page stores the one-time handoff in window.name');
  await Promise.all([
    handoffPage.waitForURL(`${origin}/solar-engine-lab/`, { waitUntil: 'load' }),
    handoffPage.evaluate(() => { window.location.assign('/solar-engine-lab/'); })
  ]);
  const handoff = await handoffPage.evaluate(() => ({
    city: window.AnouarSolarLab?.snapshot()?.city,
    handoffReceived: window.__ANOUAR_SOLAR_LAB_HANDOFF_RECEIVED__,
    nameAtInit: window.__solarNameAtInit,
    name: window.name,
    href: window.location.href,
    bodyChildren: document.body.children.length,
    timerCalls: [...window.__solarTimerCalls]
  }));
  assert.equal(handoff.nameAtInit, handoffName, 'same-origin navigation carries the in-memory handoff into the lab document');
  assert.equal(handoff.handoffReceived, true, 'the solar engine reads the incoming in-memory handoff');
  assert.equal(handoff.city, 'Rabat', 'real browser consumes the city selected in the parent app');
  assert.equal(handoff.name, '', 'real browser clears the one-time in-memory settings handoff');
  assert.equal(handoff.bodyChildren, 0, 'the real settings handoff still opens the empty white page');
  assert.ok(!handoff.href.includes('Rabat'), 'the city is not placed in the URL or browser history');
  assert.deepEqual(handoff.timerCalls, [], 'the real settings handoff page starts no timeout or interval');
  await handoffPage.close();

  console.log('ANOUAR SOLAR ENGINE browser smoke test passed: blank page, local-only assets, no timers and one-time settings handoff.');
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
