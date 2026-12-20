import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readRepoFile(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

// Resolve a file's last-change metadata. Some detached pull-request
// checkouts contain a tracked file but omit its path-specific history. In
// that case HEAD's commit time is a conservative upper bound, making the
// freshness check stricter rather than silently treating the file as old.
// Untracked files and checkouts without any commit history still fail.
function lastModifiedValue(relativePath, format, pattern, description) {
  const options = { cwd: root, encoding: 'utf8' };
  const pathValue = execFileSync(
    'git',
    ['log', '-1', `--format=${format}`, '--', relativePath],
    options
  ).trim();

  if (pathValue) {
    assert.match(pathValue, pattern, `Git history returned invalid metadata for ${relativePath}`);
    return { value: pathValue, usedHeadFallback: false };
  }

  // Confirm the file is committed before using the checkout commit as a
  // conservative date bound. Untracked files must never pass this check.
  execFileSync('git', ['ls-files', '--error-unmatch', '--', relativePath], options);
  const headValue = execFileSync(
    'git',
    ['log', '-1', `--format=${format}`, 'HEAD'],
    options
  ).trim();
  assert.match(headValue, pattern, `Git history is required to ${description} ${relativePath}`);
  return { value: headValue, usedHeadFallback: true };
}

function lastModifiedDate(relativePath) {
  return lastModifiedValue(relativePath, '%cs', /^\d{4}-\d{2}-\d{2}$/, 'inspect').value;
}

function lastModifiedTimestamp(relativePath) {
  const metadata = lastModifiedValue(relativePath, '%ct', /^\d+$/, 'timestamp');
  // HEAD is a safe date upper bound, but its timestamp may postdate the
  // service-worker update in this same PR. Keep the date check and omit only
  // the unavailable per-file timestamp comparison.
  return metadata.usedHeadFallback ? null : Number(metadata.value);
}
function dateFromVersion(value) {
  const match = /^(\d{4})(\d{2})(\d{2})/.exec(value);
  assert.ok(match, `Version key must begin with YYYYMMDD: ${value}`);
  return `${match[1]}-${match[2]}-${match[3]}`;
}

const staleReferences = [];
let checkedReferences = 0;

// Do not let an unversioned local script or stylesheet escape the freshness
// checks above. Previously only references that already had ?v= were tested.
const unversionedLocalAssets = [];
const html = readRepoFile('index.html');
for (const match of html.matchAll(/<(script|link)\b[^>]*>/gi)) {
  const tag = match[0];
  const isScript = /^<script\b/i.test(tag);
  const isStylesheet = /^<link\b/i.test(tag) && /\brel\s*=\s*["']stylesheet["']/i.test(tag);
  if (!isScript && !isStylesheet) continue;
  const source = (isScript ? /\bsrc\s*=\s*["']([^"']+)["']/i : /\bhref\s*=\s*["']([^"']+)["']/i).exec(tag);
  if (!source) continue;
  const reference = source[1];
  const rawPath = reference.split(/[?#]/, 1)[0];
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(rawPath)) continue;
  if (!/\.(?:js|css)$/i.test(rawPath)) continue;
  if (!/[?&]v=\d{8}(?:-\d+)?(?:&|$)/.test(reference)) {
    unversionedLocalAssets.push(reference);
  }
}
assert.deepEqual(
  unversionedLocalAssets,
  [],
  'Every local JavaScript and stylesheet reference in index.html must carry a dated ?v= cache key: ' +
    unversionedLocalAssets.join(', ')
);

for (const sourcePath of [
  'index.html', 'app-core.js', 'manifest.webmanifest', 'service-worker.js', 'twa-native-bridge.js',
  'ibtihalat-radio.js', 'prayer-times.js', 'poetry-dictation.js', 'protective-adhkar.js',
  'tasbih-controller.js', 'official-adhkar.js', 'vault-crypto.js', 'vault-storage.js',
  'vault-device-unlock.js', 'toolbar-back-navigation.js', 'api-gateway-config.js',
  'click-guard.js', 'anwar-shield-3d.js', 'anwar-behavior-sentinel.js', 'anwar-shadow-ledger-web.js', 'floating-panels.js', 'floating-panels.css',
  'update-notice-v2.js', 'update-notice-v2.css', 'anwarx-export.js', 'anwarx-export.css'
]) {
  const source = readRepoFile(sourcePath);
  const pattern = /["'`]([^"'`]*\?v=(\d{8})[^"'`]*)["'`]/g;

  for (const match of source.matchAll(pattern)) {
    const reference = match[1];
    const rawPath = reference.split(/[?#]/, 1)[0];

    // External URLs are controlled by their respective providers, not this repository.
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(rawPath)) continue;

    const relativePath = path.normalize(rawPath.replace(/^\.\//, ''));
    if (!relativePath || relativePath === '..' || relativePath.startsWith(`..${path.sep}`)) continue;

    const absolutePath = path.resolve(root, relativePath);
    assert.ok(
      absolutePath === root || absolutePath.startsWith(root + path.sep),
      `Asset path escapes the repository: ${reference}`
    );
    assert.ok(fs.existsSync(absolutePath), `Versioned local asset does not exist: ${reference}`);

    const taggedDate = dateFromVersion(match[2]);
    const modifiedDate = lastModifiedDate(relativePath);
    checkedReferences++;

    if (taggedDate < modifiedDate) {
      staleReferences.push(`${sourcePath}: ${reference} (file changed ${modifiedDate})`);
    }
  }
}

assert.ok(checkedReferences > 0, 'No versioned local asset references were inspected');

const worker = readRepoFile('service-worker.js');
const cacheName = /const CACHE_NAME\s*=\s*['"]anwar-shell-(\d{4}-\d{2}-\d{2})-v(\d+)['"]/.exec(worker);
assert.ok(cacheName, 'Service worker cache name must contain a dated release and version number');
const cacheDate = cacheName[1];
const shellBlock = /const SHELL_ASSETS\s*=\s*\[([\s\S]*?)\];/.exec(worker);
assert.ok(shellBlock, 'Service worker shell asset list must be present');

const staleShellAssets = [];
const workerTimestamp = lastModifiedTimestamp('service-worker.js');
const assetPattern = /['"](\.\/[^'"]+)['"]/g;
for (const match of shellBlock[1].matchAll(assetPattern)) {
  const relativePath = path.normalize(match[1].split(/[?#]/, 1)[0].replace(/^\.\//, ''));
  // A cached directory route (for example ./prosody/) is served by its
  // index document. Do not treat unrelated test-file changes elsewhere in
  // that directory as changes to the cached navigation response.
  const routePath = fs.statSync(path.join(root, relativePath)).isDirectory()
    ? path.join(relativePath, 'index.html')
    : relativePath;
  const modifiedDate = lastModifiedDate(routePath);
  const modifiedTimestamp = lastModifiedTimestamp(routePath);
  if (cacheDate < modifiedDate) {
    staleShellAssets.push(relativePath + ' (changed ' + modifiedDate + '; shell ' + cacheDate + ')');
  }
  if (workerTimestamp < modifiedTimestamp) {
    staleShellAssets.push(relativePath + ' (updated after service-worker.js; rebuild the app-shell cache)');
  }
}

assert.deepEqual(
  staleReferences,
  [],
  `Stale cache-busting references found:\n${staleReferences.join('\n')}`
);
assert.deepEqual(
  staleShellAssets,
  [],
  `Service-worker shell date predates cached assets:\n${staleShellAssets.join('\n')}`
);

console.log(
  `Asset version freshness passed: ${checkedReferences} local versioned references checked; ${shellBlock[1].match(assetPattern)?.length ?? 0} service-worker shell assets checked; cache ${cacheName[0]}.`
);
