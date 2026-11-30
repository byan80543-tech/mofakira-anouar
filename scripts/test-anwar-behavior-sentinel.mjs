import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../anwar-behavior-sentinel.js', import.meta.url), 'utf8');

function createHarness() {
  let now = 1_000_000;
  const listeners = new Map();
  const dispatched = [];
  class CustomEvent {
    constructor(type, options = {}) {
      this.type = type;
      this.detail = options.detail;
    }
  }
  const sandbox = {
    Date: { now: () => now },
    CustomEvent,
    addEventListener(type, callback, capture) {
      assert.equal(capture, true);
      listeners.set(type, callback);
    },
    dispatchEvent(event) {
      dispatched.push(event);
      return true;
    }
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox, { filename: 'anwar-behavior-sentinel.js', timeout: 3000 });
  return {
    api: sandbox.AnwarBehaviorSentinel,
    dispatched,
    send(detail) {
      listeners.get('anwar-shield-detection')({ detail });
    },
    advance(milliseconds) {
      now += milliseconds;
    }
  };
}

test('installs idempotently and listens only to shield detection metadata', () => {
  const harness = createHarness();
  assert.equal(harness.api.version, '0.1.0');
  assert.equal(typeof harness.api.getSignals, 'function');
  assert.equal(harness.api.getBufferedEventCount(), 0);
  assert.equal(harness.dispatched.length, 0);
});

test('ignores clean, malformed and untrusted event shapes', () => {
  const harness = createHarness();
  for (const detail of [
    null,
    'blocked',
    { status: 'clean', id: 'xss', source: 'input' },
    { status: 'blocked', id: '../xss', source: 'input' },
    { status: 'blocked', id: 'xss', source: 'input\nforged' },
    { status: 'unknown', id: 'xss', source: 'input' }
  ]) harness.send(detail);
  assert.equal(harness.api.getBufferedEventCount(), 0);
  assert.equal(harness.api.getSignals().length, 0);
});

test('does not flag a repeated single-rule typing sequence', () => {
  const harness = createHarness();
  for (let index = 0; index < 30; index++) {
    harness.send({ status: 'blocked', id: 'xss', source: 'beforeinput', value: 'PRIVATE NOTE MUST NOT BE CAPTURED' });
    harness.advance(50);
  }
  assert.equal(harness.api.getSignals().length, 0);
});

test('detects cross-surface exploit probing without capturing content or blocking the user', () => {
  const harness = createHarness();
  const events = [
    ['xss-dangerous-element', 'beforeinput'],
    ['sql-tautology', 'paste'],
    ['command-chain', 'drop'],
    ['path-traversal', 'input'],
    ['prototype-pollution', 'submit'],
    ['xml-external-entity', 'beforeinput']
  ];
  for (const [id, source] of events) {
    harness.send({ status: 'blocked', id, source, text: 'PRIVATE NOTE MUST NOT BE CAPTURED' });
    harness.advance(100);
  }
  const signals = harness.api.getSignals();
  assert.equal(signals.length, 1);
  assert.equal(signals[0].kind, 'repeated-exploit-probing');
  assert.equal(signals[0].attempts, 6);
  assert.equal(signals[0].ruleFamilies, 6);
  assert.equal(signals[0].inputSources, 6);
  assert.equal(signals[0].mode, 'observe-only');
  assert.equal(signals[0].capturedText, false);
  assert.equal(JSON.stringify(signals).includes('PRIVATE NOTE'), false);
  assert.equal(harness.dispatched[0].type, 'anwar-behavior-signal');
});

test('detects broad review-only reconnaissance as a separate, non-blocking signal', () => {
  const harness = createHarness();
  const sources = ['input', 'paste', 'drop', 'submit'];
  for (let index = 0; index < 10; index++) {
    harness.send({
      status: 'review',
      id: 'review-indicator-' + (index + 1),
      source: sources[index % sources.length]
    });
    harness.advance(100);
  }
  const signals = harness.api.getSignals();
  assert.equal(signals.length, 1);
  assert.equal(signals[0].kind, 'multi-surface-risk-probing');
  assert.equal(signals[0].attempts, 10);
  assert.equal(signals[0].ruleFamilies, 10);
  assert.equal(signals[0].mode, 'observe-only');
});

test('expires old observations and applies a bounded per-signal cooldown', () => {
  const harness = createHarness();
  const burst = () => {
    for (const [id, source] of [
      ['xss-a', 'input'], ['sql-b', 'paste'], ['cmd-c', 'drop'],
      ['path-d', 'submit'], ['xml-e', 'beforeinput'], ['proto-f', 'blur']
    ]) {
      harness.send({ status: 'blocked', id, source });
      harness.advance(100);
    }
  };
  burst();
  assert.equal(harness.api.getSignals().length, 1);
  burst();
  assert.equal(harness.api.getSignals().length, 1, 'a second burst inside the cooldown does not flood signals');
  harness.advance(60_001);
  burst();
  assert.equal(harness.api.getSignals().length, 2, 'the detector resumes after cooldown');

  harness.advance(20_001);
  assert.equal(harness.api.getBufferedEventCount(), 0, 'expired event metadata is pruned');
});

test('bounds its in-memory buffers and performs no storage or network operations', () => {
  const harness = createHarness();
  for (let index = 0; index < 200; index++) {
    harness.send({ status: 'review', id: 'family-' + (index % 7), source: 'input' });
    harness.advance(1);
  }
  assert.ok(harness.api.getBufferedEventCount() <= 128);
  assert.ok(harness.api.getSignals().length <= 16);
  assert.equal(/\b(?:localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon)\b/.test(source), false);
});
