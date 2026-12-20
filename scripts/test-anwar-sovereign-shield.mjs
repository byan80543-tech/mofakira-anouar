import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const shield = read('anwar-shield-3d.js');
const sentinel = read('anwar-behavior-sentinel.js');
const sanitizer = read('editor-dom-sanitizer.js');
const headers = read('_headers');
const security = read('SECURITY.md');
const htmlSafetyTest = read('scripts/test-html-safety.mjs');
const sanitizerTest = read('scripts/test-editor-dom-sanitizer.mjs');
const cspTest = read('scripts/test-csp.mjs');
const nativeUriPolicy = read('android/app/src/main/java/com/anwar/mofakira/NativeAnouarXIntentPolicy.kt');
const nativeSecurityTests = read('android/app/src/androidTest/java/com/anwar/mofakira/NativeSecurityRuntimeInstrumentedTest.kt');
const nativeManifest = read('android/app/src/main/AndroidManifest.xml');
const nativeReader = read('android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt');
const libraryStore = read('android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java');
const anouarxTest = read('scripts/test-anwarx-android.mjs');
const roadmap = read('SECURITY-PRIVACY-PARITY-ROADMAP.md');

function has(source, value, message) {
  assert.ok(source.includes(value), message || ('Missing required contract: ' + value));
}
function directiveMap(policy) {
  return new Map(policy.split(';').map(part => {
    const tokens = part.trim().split(/\s+/);
    return [tokens.shift(), tokens];
  }));
}

// The project-wide record must be linked to the actual browser runtime.
has(html, 'anwar-shield-3d.js?v=', 'The app shell must load Anwar Shield 3D.');
has(html, 'anwar-behavior-sentinel.js?v=', 'The app shell must load the metadata-only behavior sentinel.');
has(html, 'editor-dom-sanitizer.js?v=', 'The app shell must load the editor DOM sanitizer.');
has(shield, "const VERSION='0.12.3'", 'The tested Shield runtime version must remain explicit.');
for (const eventName of ["'beforeinput'", "'paste'", "'drop'", "'input'", "'change'", "'submit'"]) {
  has(shield, eventName, 'Shield input coverage must include ' + eventName);
}
assert.doesNotMatch(shield, /\bfetch\s*\(|new\s+XMLHttpRequest|sendBeacon\s*\(/,
  'The input shield must not make network requests.');

// Behavioral correlation is intentionally local, bounded and content-free.
for (const token of ['MAX_EVENTS = 128', 'MAX_SIGNALS = 16', "mode: 'observe-only'", 'capturedText: false']) {
  has(sentinel, token, 'The behavior sentinel contract must retain ' + token);
}
assert.doesNotMatch(sentinel, /\b(?:localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon)\b/,
  'The behavior sentinel must not persist data or use the network.');

// Imported or pasted rich markup is constrained by a small active-content allowlist.
const allowedTagsStart = sanitizer.indexOf('const ALLOWED_TAGS');
const allowedTagsEnd = sanitizer.indexOf('const SAFE_STYLES', allowedTagsStart);
assert.ok(allowedTagsStart >= 0 && allowedTagsEnd > allowedTagsStart, 'The editor tag allowlist must exist.');
const allowedTags = sanitizer.slice(allowedTagsStart, allowedTagsEnd);
for (const forbiddenTag of ["'IMG'", "'SVG'", "'IFRAME'", "'OBJECT'", "'EMBED'", "'SCRIPT'"]) {
  assert.ok(!allowedTags.includes(forbiddenTag), 'The editor allowlist must not activate ' + forbiddenTag + '.');
}
has(sanitizerTest, 'no canary may execute', 'A browser sanitizer canary test must remain present.');
has(sanitizerTest, 'immediatelyAfterInnerHTML', 'The sanitizer test must check synchronous HTML sink handling.');
has(htmlSafetyTest, 'insertImportedText(plain(source),name)', 'Web HTML/text import must stay on the plain-text path.');
has(htmlSafetyTest, "assert.ok(!importedText.includes('innerHTML'))", 'Plain-text import must not add imported markup to the editor.');

// The deployed and document CSPs both have a narrow image and connection policy.
const metaMatch = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/);
const headerMatch = headers.match(/Content-Security-Policy:\s*([^\n]+)/);
assert.ok(metaMatch, 'The HTML shell must declare a document CSP.');
assert.ok(headerMatch, 'The deployment headers must declare a response CSP.');
const metaCsp = directiveMap(metaMatch[1]);
const headerCsp = directiveMap(headerMatch[1]);
const expectedImageSources = ["'self'", 'data:', 'blob:'];
assert.doesNotMatch(html, /https:\/\/upload\.wikimedia\.org/,
  'The app shell must not hotlink third-party images before explicit consent.');
assert.deepEqual(metaCsp.get('img-src'), expectedImageSources,
  'Images must remain restricted to the inventoried source set; do not add broad remote image access.');
assert.deepEqual(headerCsp.get('img-src'), expectedImageSources,
  'The response CSP image source set must match the document policy.');
for (const [name, policy] of [['document', metaCsp], ['response', headerCsp]]) {
  const connections = policy.get('connect-src');
  assert.ok(Array.isArray(connections) && connections.length > 0, name + ' connect-src must exist.');
  assert.ok(!connections.includes('*') && !connections.includes('https:'),
    name + ' connect-src must not grant unrestricted external access.');
}
has(cspTest, 'Cloudflare response connect-src must match the page policy',
  'A CSP parity regression test must remain part of the project.');

has(nativeUriPolicy, 'uri.scheme.equals("content", ignoreCase = true)', 'The exported AnouarX document boundary must accept only content URIs.');
has(nativeUriPolicy, '!uri.authority.isNullOrBlank()', 'Content URIs without an authority must be rejected.');
has(nativeReader, 'NativeAnouarXIntentPolicy.isSupportedDocumentUri(uri)', 'Every AnouarX file read must pass through the URI policy.');
has(nativeSecurityTests, 'anouarxExternalDocumentBoundaryAcceptsOnlyGrantedContentUris', 'Android instrumentation must test the external URI boundary.');

// Android's local reader/storage boundary: internal files, bounded data and authenticated integrity.
has(nativeManifest, 'android:allowBackup="false"', 'Android backup must remain disabled.');
has(nativeManifest, 'android:usesCleartextTraffic="false"', 'Android cleartext traffic must remain disabled.');
has(nativeManifest, 'android:name=".NativeAnouarXActivity"', 'The native AnouarX activity must remain registered.');
has(nativeManifest, 'android:permission="com.anwar.anouarx.permission.RECOVERY"',
  'The recovery activity must retain its explicit permission guard.');
has(nativeManifest, 'android:name=".playback.NativeMediaService"', 'The media service must remain visible to the permission review.');
has(nativeManifest, 'android:exported="true"', 'Exported Android components must remain visible to review.');

for (const token of [
  'ACTION_OPEN_DOCUMENT',
  'private fun readBounded(uri: Uri)',
  'MAX_DOCUMENT_BYTES = 12 * 1024 * 1024',
  'validateWrapper',
  'validateEnvelope',
  'HtmlCompat.fromHtml'
]) has(nativeReader, token, 'The Android file boundary must retain ' + token);
assert.doesNotMatch(nativeReader, /android\.webkit|WebView|JavascriptInterface|evaluateJavascript|loadUrl\(/,
  'The native AnouarX reader must not reintroduce a WebView execution surface.');

for (const token of [
  'context.getFilesDir()',
  'MAX_DOCUMENT_BYTES = 12 * 1024 * 1024',
  'MAX_ITEMS = 300',
  'MAX_LIBRARY_BYTES = 256L * 1024L * 1024L',
  'AndroidKeyStore',
  'AES/GCM/NoPadding',
  'validateId',
  'MessageDigest.getInstance("SHA-256")',
  'writeDocumentAtomically'
]) has(libraryStore, token, 'The AnouarX storage boundary must retain ' + token);
has(nativeReader, 'store.importDocument(', 'The native reader must hand validated encrypted files to the isolated local library.');
has(anouarxTest, 'assert.match(nativeReader,', 'The AnouarX regression suite must continue asserting native reader contracts.');
has(anouarxTest, 'assert.match(libraryStore,', 'The AnouarX regression suite must continue asserting encrypted local storage contracts.');
has(anouarxTest, 'assert.doesNotMatch(nativeReader,',
  'The AnouarX regression test must keep rejecting WebView reintroduction.');

// The roadmap must distinguish current PBKDF2 from proposed Argon2id migration.
has(roadmap, 'PBKDF2-HMAC-SHA-256 (600,000)');
has(roadmap, 'Argon2id **مقترح للمرحلة التالية وليس ميزة مدمجة**');
has(security, 'لا تمر نصوص الأعمال الخاصة أو محتوى الخزنة عبر العامل',
  'The published security statement about private content and the public API gateway must stay explicit.');
has(security, 'بيانات الاتصال التقنية',
  'The privacy policy must disclose technical metadata exposed to external service providers.');

console.log(JSON.stringify({
  kind: 'anwar-sovereign-shield-architecture-contract',
  status: 'PASS',
  checks: [
    'web shield loaded and local-only',
    'bounded metadata-only behavior sentinel',
    'active DOM markup allowlist and browser canary test',
    'document/response CSP image and connection boundaries',
    'Android native reader and internal AnouarX storage boundary',
    'PBKDF2/Argon2id status and external-service privacy disclosures'
  ],
  limitation: 'Static architecture contract only; it is not a runtime penetration test or proof that all seven gates are complete.'
}));
