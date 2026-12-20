import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const fixtures = JSON.parse(read('security/fixtures/anwar-self-challenge.json'));
const shieldSource = read('anwar-shield-3d.js');
const sentinelSource = read('anwar-behavior-sentinel.js');
const editorSanitizer = read('editor-dom-sanitizer.js');
const htmlSafetyTests = read('scripts/test-html-safety.mjs');
const browserSanitizerTests = read('scripts/test-editor-dom-sanitizer.mjs');
const indexHtml = read('index.html');
const responseHeaders = read('_headers');
const nativeReader = read('android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt');
const nativeUriPolicy = read('android/app/src/main/java/com/anwar/mofakira/NativeAnouarXIntentPolicy.kt');
const libraryStore = read('android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java');
const runnerSource = read('scripts/test-anwar-self-challenge-room.mjs');

function createShield() {
  const document = {
    addEventListener() {},
    body: { appendChild() {} },
    getElementById() { return null; },
    createElement() { return { setAttribute() {}, style: {} }; }
  };
  const sandbox = {
    document,
    CustomEvent: class {
      constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
    },
    dispatchEvent() {},
    decodeURIComponent,
    setTimeout() { return 1; },
    clearTimeout() {},
    WeakMap,
    Object,
    String,
    Array,
    RegExp
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(shieldSource, sandbox, { filename: 'anwar-shield-3d.js', timeout: 3000 });
  assert.equal(sandbox.AnwarShield3D.version, '0.12.3');
  return sandbox.AnwarShield3D;
}

function directives(policy) {
  return new Map(policy.split(';').map(part => {
    const tokens = part.trim().split(/\s+/);
    return [tokens.shift(), tokens];
  }));
}

assert.equal(fixtures.schemaVersion, 1);
assert.equal(fixtures.execution, 'offline-inert-fixtures');
assert.equal(fixtures.usesRealUserData, false);
assert.equal(fixtures.allowsNetwork, false);
assert.equal(fixtures.executesFixtureContent, false);
assert.ok(fixtures.cases.length >= 12, 'The challenge room must cover a useful range of fixture groups.');
assert.ok(fixtures.fileCases.length >= 4, 'The challenge room must include file and integrity boundaries.');
assert.equal(new Set(fixtures.cases.map(item => item.id)).size, fixtures.cases.length,
  'Challenge fixture IDs must be unique.');

const shield = createShield();
const results = [];
for (const fixture of fixtures.cases) {
  assert.ok(['clean', 'review', 'blocked'].includes(fixture.expected), fixture.id + ': invalid expected classification');
  const result = shield.inspect(fixture.value, fixture.options || {});
  assert.equal(result.status, fixture.expected, fixture.id + ': unexpected classification');
  results.push({ id: fixture.id, group: fixture.group, status: result.status });
}

// Local behavior telemetry is bounded metadata only; the challenge runner never
// starts a network request and never persists user text or fixture payloads.
for (const token of ['MAX_EVENTS = 128', 'MAX_SIGNALS = 16', "mode: 'observe-only'", 'capturedText: false']) {
  assert.ok(sentinelSource.includes(token), 'Behavior sentinel contract is missing ' + token);
}
assert.doesNotMatch(sentinelSource, /\b(?:localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon)\b/);
assert.doesNotMatch(runnerSource, /\b(?:fetch\s*\(|new\s+XMLHttpRequest|sendBeacon\s*\()/,
  'The self-challenge runner must stay offline.');

// Imported rich content remains constrained by the editor allowlist, and the
// existing browser tests must continue proving synchronous HTML-sink handling.
const allowedTagsStart = editorSanitizer.indexOf('const ALLOWED_TAGS');
const allowedTagsEnd = editorSanitizer.indexOf('const SAFE_STYLES', allowedTagsStart);
assert.ok(allowedTagsStart >= 0 && allowedTagsEnd > allowedTagsStart);
const allowedTags = editorSanitizer.slice(allowedTagsStart, allowedTagsEnd);
for (const forbidden of ["'IMG'", "'SVG'", "'IFRAME'", "'OBJECT'", "'EMBED'", "'SCRIPT'"]) {
  assert.ok(!allowedTags.includes(forbidden), 'Active markup must not be allowed: ' + forbidden);
}
assert.ok(htmlSafetyTests.includes('insertImportedText(plain(source),name)'));
assert.ok(browserSanitizerTests.includes('immediatelyAfterInnerHTML'));
assert.ok(browserSanitizerTests.includes('no canary may execute'));

// The response/document image policy is deliberately closed to remote hosts.
const cspMeta = indexHtml.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/);
const cspHeader = responseHeaders.match(/Content-Security-Policy:\s*([^\n]+)/);
assert.ok(cspMeta && cspHeader, 'Document and response CSPs must exist.');
const expectedImages = ["'self'", 'data:', 'blob:'];
assert.deepEqual(directives(cspMeta[1]).get('img-src'), expectedImages);
assert.deepEqual(directives(cspHeader[1]).get('img-src'), expectedImages);
assert.doesNotMatch(indexHtml, /https:\/\/upload\.wikimedia\.org/);
assert.doesNotMatch(responseHeaders, /https:\/\/upload\.wikimedia\.org/);

// AnouarX imports must validate URI scheme before ContentResolver and enforce
// bounded reads, accepted encrypted formats and authenticated storage integrity.
const readStart = nativeReader.indexOf('private fun readBounded(uri: Uri)');
assert.ok(readStart >= 0);
const readMethod = nativeReader.slice(readStart, readStart + 800);
assert.ok(readMethod.indexOf('NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)') >= 0);
assert.ok(readMethod.indexOf('NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)') <
  readMethod.indexOf('contentResolver.openInputStream(uri)'));
assert.ok(nativeUriPolicy.includes('uri.scheme.equals("content", ignoreCase = true)'));
assert.ok(nativeUriPolicy.includes('!uri.authority.isNullOrBlank()'));
for (const token of [
  'MAX_DOCUMENT_BYTES = 12 * 1024 * 1024',
  'MessageDigest.getInstance("SHA-256")',
  'if (expected.isEmpty() || !expected.equals(sha256(bytes)))',
  'validateId(id)',
  'context.getFilesDir()'
]) assert.ok(libraryStore.includes(token), 'AnouarX file boundary is missing ' + token);

// The declared file challenges are tied to concrete guard clauses in both
// the exported Android reader and the isolated encrypted local library.
const validateWrapperStart = nativeReader.indexOf('private fun validateWrapper(wrapper: JSONObject)');
assert.ok(validateWrapperStart >= 0);
const validateWrapper = nativeReader.slice(validateWrapperStart, validateWrapperStart + 1_200);
assert.ok(validateWrapper.includes('format == "anouarx-document" || format == "anwar-paper-document"'));
assert.ok(validateWrapper.includes('wrapper.optInt("version", -1) == 1'));
assert.ok(validateWrapper.includes('validateEnvelope(wrapper.getJSONObject("envelope"))'));
const boundedRead = nativeReader.slice(readStart, readStart + 800);
assert.ok(boundedRead.includes('MAX_DOCUMENT_BYTES =') === false,
  'The read method must refer to a fixed class-level limit rather than redefining it per call.');
assert.ok(
  nativeReader.includes('if (total > MAX_DOCUMENT_BYTES)') &&
    nativeReader.indexOf('if (total > MAX_DOCUMENT_BYTES)') < nativeReader.indexOf('output.write(buffer, 0, count)'),
  'Android URI reads must reject over-limit bytes before writing them to the import buffer.'
);
assert.ok(libraryStore.includes('bytes.length > MAX_DOCUMENT_BYTES'),
  'AnouarX storage must reject over-size imports before parsing JSON.');
assert.ok(libraryStore.includes('return new File(libraryDirectory, safe + ".document")'),
  'Imported filenames must never become filesystem paths.');
const idValidatorStart = libraryStore.indexOf('private static String validateId(String id)');
assert.ok(idValidatorStart >= 0);
const idValidator = libraryStore.slice(idValidatorStart, idValidatorStart + 330);
assert.ok(idValidator.includes('[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}'),
  'Only canonical UUIDs may identify stored document paths.');

// File fixture declarations are inert expectations, not executable payloads.
for (const fixture of fixtures.fileCases) {
  assert.ok(fixture.id && fixture.expected && fixture.group, 'Malformed file fixture declaration.');
}
assert.equal(fixtures.fileCases.find(item => item.id === 'anouarx-oversize-input').maximumBytes, 12 * 1024 * 1024);
assert.match(read('android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java'),
  /if \(expected\.isEmpty\(\) \|\| !expected\.equals\(sha256\(bytes\)\)\)/,
  'A stored file whose SHA-256 digest changed must be rejected before opening.');

console.log(JSON.stringify({
  kind: 'anwar-self-challenge-room',
  status: 'PASS',
  mode: fixtures.execution,
  networkAllowed: false,
  realUserData: false,
  fixtureCount: fixtures.cases.length,
  fileFixtureCount: fixtures.fileCases.length,
  results,
  limitation: 'Offline unit and source-contract fixtures only; no fixture is executed as code and no live penetration test is claimed.'
}));
