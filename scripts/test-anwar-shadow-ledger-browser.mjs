import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { chromium } from 'playwright';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const cspMatch = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/);
assert.ok(cspMatch, 'The runtime egress test must use the real document CSP.');

let blockedOriginRequests = 0;
const blockedServer = http.createServer((request, response) => {
  blockedOriginRequests++;
  response.writeHead(204);
  response.end();
});

const appServer = http.createServer((request, response) => {
  if (request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(
      '<!doctype html><html><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="' + cspMatch[1] + '">' +
      '</head><body>' +
      '<script src="/anwar-behavior-sentinel.js"></script>' +
      '<script src="/anwar-shadow-ledger-web.js"></script>' +
      '</body></html>'
    );
    return;
  }
  if (request.url === '/anwar-behavior-sentinel.js') {
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    response.end(read('anwar-behavior-sentinel.js'));
    return;
  }
  if (request.url === '/anwar-shadow-ledger-web.js') {
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    response.end(read('anwar-shadow-ledger-web.js'));
    return;
  }
  response.writeHead(404);
  response.end();
});

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '0.0.0.0', () => {
      server.removeListener('error', reject);
      resolve(server.address().port);
    });
  });
}

function close(server) {
  return new Promise(resolve => server.close(() => resolve()));
}

const [blockedPort, appPort] = await Promise.all([listen(blockedServer), listen(appServer)]);
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:' + appPort + '/');
  await page.waitForFunction(() => !!window.AnwarBehaviorSentinel && !!window.AnwarWebShadowLedger);

  const initial = await page.evaluate(() => window.AnwarWebShadowLedger.inspect());
  assert.equal(initial.status, 'EMPTY', 'A fresh origin starts with an empty local ledger.');

  const signalResult = await page.evaluate(async () => {
    const sources = ['beforeinput', 'paste', 'drop', 'input', 'submit', 'blur'];
    for (let index = 0; index < sources.length; index++) {
      window.dispatchEvent(new CustomEvent('anwar-shield-detection', {
        detail: {
          status: 'blocked',
          id: 'fixture-rule-' + index,
          source: sources[index],
          value: 'PRIVATE ARABIC NOTE MUST NEVER BE STORED'
        }
      }));
    }
    await window.AnwarWebShadowLedger.flush();
    const status = await window.AnwarWebShadowLedger.inspect();
    const invalid = await window.AnwarWebShadowLedger.record(
      'PRIVATE ARABIC NOTE MUST NEVER BE STORED',
      'WEB_INPUT_GUARD',
      'BLOCKED'
    );
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('anwar-shadow-ledger-v1', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const data = await new Promise((resolve, reject) => {
      const transaction = database.transaction(['state', 'events'], 'readonly');
      const states = transaction.objectStore('state').get('ledger');
      const events = transaction.objectStore('events').getAll();
      transaction.oncomplete = () => resolve({ state: states.result, events: events.result });
      transaction.onerror = () => reject(transaction.error);
    });
    let keyExportRejected = false;
    try {
      await crypto.subtle.exportKey('raw', data.state.key);
    } catch (error) {
      keyExportRejected = true;
    }
    const serialized = JSON.stringify(data.events);
    database.close();
    return {
      status,
      invalid,
      entries: data.events.length,
      keyExtractable: data.state.key.extractable,
      keyExportRejected,
      privateContentStored: serialized.includes('PRIVATE ARABIC NOTE')
    };
  });

  assert.equal(signalResult.status.status, 'HEALTHY');
  assert.equal(signalResult.status.entries, 1, 'A burst produces one summarized metadata event, not raw input events.');
  assert.equal(signalResult.entries, 1);
  assert.equal(signalResult.invalid.status, 'INVALID_EVENT', 'The public API accepts only fixed event enums.');
  assert.equal(signalResult.keyExtractable, false, 'The IndexedDB key must be non-extractable.');
  assert.equal(signalResult.keyExportRejected, true, 'The browser must refuse raw-key export.');
  assert.equal(signalResult.privateContentStored, false, 'No note text or detector payload may enter the journal.');

  const secondPage = await context.newPage();
  await secondPage.goto('http://127.0.0.1:' + appPort + '/');
  const concurrent = await Promise.all([
    page.evaluate(() => window.AnwarWebShadowLedger.record('INPUT_REVIEW', 'WEB_INPUT_GUARD', 'REVIEW')),
    secondPage.evaluate(() => window.AnwarWebShadowLedger.record('INTEGRITY_REJECTED', 'WEB_EDITOR_SANITIZER', 'REJECTED'))
  ]);
  assert.ok(concurrent.every(item => item.status === 'HEALTHY'), 'Concurrent tabs must serialize append operations without losing events.');
  const concurrentState = await page.evaluate(() => window.AnwarWebShadowLedger.inspect());
  assert.equal(concurrentState.status, 'HEALTHY');
  assert.equal(concurrentState.entries, 3);

  const tamperState = await page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('anwar-shadow-ledger-v1', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('events', 'readwrite');
      const store = transaction.objectStore('events');
      const request = store.get(1);
      request.onsuccess = () => {
        const record = request.result;
        record.mac = 'AAAA';
        store.put(record);
      };
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
    return window.AnwarWebShadowLedger.inspect();
  });
  assert.equal(tamperState.status, 'CORRUPT', 'A modified record must invalidate the chain.');

  const keyLossState = await page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('anwar-shadow-ledger-v1', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('state', 'readwrite');
      const store = transaction.objectStore('state');
      const request = store.get('ledger');
      request.onsuccess = () => {
        const state = request.result;
        state.key = null;
        store.put(state);
      };
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
    return window.AnwarWebShadowLedger.inspect();
  });
  assert.equal(keyLossState.status, 'KEY_MISSING', 'A missing key must not be regenerated over an existing journal.');

  const egressResult = await page.evaluate(async blockedUrl => {
    const violations = [];
    document.addEventListener('securitypolicyviolation', event => {
      violations.push({
        directive: event.violatedDirective,
        blockedURI: event.blockedURI
      });
    });
    let fetchRejected = false;
    try {
      await fetch(blockedUrl, { method: 'POST', body: 'ANWAR_EGRESS_CANARY' });
    } catch (error) {
      fetchRejected = true;
    }
    const xhrResult = await new Promise(resolve => {
      const request = new XMLHttpRequest();
      request.onerror = () => resolve('error');
      request.onload = () => resolve('loaded');
      request.open('POST', blockedUrl);
      request.send('ANWAR_EGRESS_CANARY');
    });
    let beaconAccepted = false;
    try {
      beaconAccepted = navigator.sendBeacon(blockedUrl, 'ANWAR_EGRESS_CANARY');
    } catch (error) {}
    const image = new Image();
    image.src = blockedUrl + '?pixel=ANWAR_EGRESS_CANARY';
    await new Promise(resolve => {
      image.onload = resolve;
      image.onerror = resolve;
      setTimeout(resolve, 300);
    });
    await new Promise(resolve => setTimeout(resolve, 50));
    return { violations, fetchRejected, xhrResult, beaconAccepted };
  }, 'http://127.0.0.1:' + blockedPort + '/collect');

  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(blockedOriginRequests, 0,
    'The production CSP must stop unapproved fetch/XHR/beacon/image destinations before they receive the canary.');
  assert.ok(egressResult.violations.some(item => item.directive === 'connect-src'),
    'The browser must report a connect-src policy violation for blocked network APIs.');
  assert.ok(egressResult.violations.some(item => item.directive === 'img-src'),
    'The browser must report an img-src policy violation for the blocked tracking pixel.');
  await secondPage.close();
  await context.close();

  console.log(JSON.stringify({
    kind: 'anwar-web-shadow-ledger-and-egress-runtime',
    status: 'PASS',
    webCrypto: 'non-extractable HMAC-SHA-256',
    persistence: 'same-origin IndexedDB, enum-only metadata',
    signalIntegration: 'one summary record per threshold signal',
    concurrency: 'two-tab optimistic transaction retry',
    integrity: 'tamper and missing-key detection',
    egress: 'production document CSP blocked disallowed loopback canary',
    networkUsedByLedger: false,
    privateContentStored: false,
    rollbackResistance: false
  }));
} finally {
  await browser.close();
  await Promise.all([close(appServer), close(blockedServer)]);
}
