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
      'Content-Security-Policy': "default-src 'none'; frame-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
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
  await handoffPage.addInitScript(`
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
  await handoffPage.evaluate(({ config, src }) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;border:0;background:#fff';
    frame.addEventListener('load', () => {
      const lab = frame.contentWindow;
      lab.AnouarSolarLab.refresh(config);
    }, { once: true });
    frame.src = src;
    document.body.replaceChildren(frame);
  }, { config: handoffConfig, src: '/solar-engine-lab/' });
  await handoffPage.waitForFunction(() => {
    const frame = document.querySelector('iframe');
    return !!frame?.contentWindow?.AnouarSolarLab?.snapshot();
  });
  const handoffFrame = handoffPage.frames().find((frame) => frame.url().includes('/solar-engine-lab/'));
  assert.ok(handoffFrame, 'the blank solar laboratory opens in its isolated same-origin frame');
  const handoff = await handoffFrame.evaluate(() => ({
    city: window.AnouarSolarLab?.snapshot()?.city,
    handoffReceived: window.__ANOUAR_SOLAR_LAB_HANDOFF_RECEIVED__,
    configRemaining: Object.prototype.hasOwnProperty.call(window, 'ANWAR_SOLAR_LAB_CONFIG'),
    href: window.location.href,
    bodyChildren: document.body.children.length,
    background: getComputedStyle(document.body).backgroundColor,
    timerCalls: [...window.__solarTimerCalls]
  }));
  await handoffFrame.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  const cityAfterResume = await handoffFrame.evaluate(() => window.AnouarSolarLab.snapshot()?.city);
  const frameName = await handoffPage.locator('iframe').getAttribute('name');
  assert.equal(cityAfterResume, 'Rabat', 'lifecycle refresh keeps the selected city after the parent handoff');
  assert.equal(handoff.handoffReceived, true, 'the solar engine reads the parent-injected in-memory handoff');
  assert.equal(handoff.city, 'Rabat', 'real browser consumes the city selected in the parent app');
  assert.equal(handoff.configRemaining, false, 'the child deletes its one-use settings property after reading');
  assert.equal(frameName, null, 'the iframe has no persistent name attribute');
  assert.equal(handoff.bodyChildren, 0, 'the child document renders no visible elements');
  assert.equal(handoff.background, 'rgb(255, 255, 255)', 'the handoff still presents a white surface');
  assert.ok(!handoff.href.includes('Rabat'), 'the city is not placed in the URL or browser history');
  assert.deepEqual(handoff.timerCalls, [], 'the isolated lab starts no timeout or interval');
  await handoffPage.close();

  console.log('ANOUAR SOLAR ENGINE browser smoke test passed: blank page, local-only assets, no timers and one-time settings handoff.');
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
