import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const index = read('../index.html');
const appCore = read('../app-core.js');
const serviceWorker = read('../service-worker.js');

test('the editor keeps its official bottom toolbar and writing surface', () => {
  assert.match(index, /id=["']rib["']/);
  assert.match(index, /id=["']pg["']/);
});

test('the experimental per-keystroke contextual toolbar is not shipped or loaded', () => {
  for (const [name, source] of [
    ['index.html', index],
    ['app-core.js', appCore],
    ['service-worker.js', serviceWorker]
  ]) {
    assert.doesNotMatch(source, /editor-contextual-tools\.js|AnwarContextualTools|anwarContextualTools|anwar-contextual-tools/, name);
  }
  assert.equal(existsSync(new URL('../editor-contextual-tools.js', import.meta.url)), false,
    'the retired experimental toolbar module must not remain in the shipped source tree');
});
