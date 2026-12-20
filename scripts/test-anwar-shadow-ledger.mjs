import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const ledger = read('android/anwarx/src/main/java/com/anwar/anwarx/AnwarShadowLedger.java');
const webLedger = read('anwar-shadow-ledger-web.js');
const browserTest = read('scripts/test-anwar-shadow-ledger-browser.mjs');
const indexHtml = read('index.html');
const serviceWorker = read('service-worker.js');
const instrumentation = read('android/app/src/androidTest/java/com/anwar/mofakira/NativeSecurityRuntimeInstrumentedTest.kt');
const shieldDoc = read('ANWAR-SOVEREIGN-SHIELD.md');
const ledgerDoc = read('ANWAR-SHADOW-LEDGER.md');
const storageModule = read('android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java');
const nativeLedgerBridge = read('android/app/src/main/java/com/anwar/mofakira/NativeSecurityLedger.kt');
const nativeAnouarX = read('android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt');
const nativeWritingLibrary = read('android/app/src/main/java/com/anwar/mofakira/NativeWritingLibraryStore.kt');

function requireText(source, value, reason) {
  assert.ok(source.includes(value), reason || ('Missing shadow-ledger contract: ' + value));
}

// The API accepts enumerated codes only; no caller-controlled text or identifiers
// are persisted as an event field.
requireText(ledger, 'public Verification record(Event event, Component component, Outcome outcome)',
  'The record API must accept only enumerated event/component/outcome values.');
requireText(ledger, 'public enum Event');
requireText(ledger, 'public enum Component');
requireText(ledger, 'public enum Outcome');
requireText(ledger, 'getFilesDir()');
requireText(ledger, 'KeyProperties.KEY_ALGORITHM_HMAC_SHA256');
requireText(ledger, 'KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY');
requireText(ledger, '.setKeySize(256)');
requireText(ledger, '.setDigests(KeyProperties.DIGEST_SHA256)');
requireText(ledger, 'MessageDigest.isEqual(recordedMac, calculatedMac)',
  'MAC validation must use a constant-time digest comparison.');
requireText(ledger, 'MessageDigest.isEqual(recordedPreviousMac, previousMac)',
  'The hash chain must bind each record to the previous authenticated record.');
requireText(ledger, 'ANWAR_SHADOW_LEDGER_HMAC_SHA256_V1',
  'The HMAC must be separated by a fixed domain label.');
requireText(ledger, 'MAX_ENTRIES = 4096');
requireText(ledger, 'MAX_JOURNAL_BYTES');
requireText(ledger, 'channel.force(true)');
requireText(ledger, 'Status.KEY_MISSING');
requireText(ledger, 'Status.JOURNAL_MISSING');
requireText(ledger, 'Status.CORRUPT');
requireText(ledger, 'existing records were preserved');
requireText(ledger, 'journal was preserved');
requireText(ledger, 'capacity; no records were overwritten');

assert.doesNotMatch(ledger, /\b(?:fetch\s*\(|new\s+URL\s*\(|HttpURLConnection|OkHttpClient|sendBeacon\s*\()/,
  'The shadow ledger must not use network APIs.');
assert.doesNotMatch(ledger, /android\.util\.Log|System\.out|System\.err/,
  'The ledger must not emit event metadata into application logs.');
assert.doesNotMatch(ledger, /String\s+(?:note|title|fileName|password|ipAddress|rawText)\b/i,
  'The event model must not add note text or identifying fields.');
// The ledger implementation remains isolated behind a narrow app-side bridge.
// Product flows may record only enumerated outcomes; they must never handle raw
// journal records or pass user text, paths, filenames, or identifiers into it.
requireText(nativeLedgerBridge, 'AnwarShadowLedger(context.applicationContext, NAMESPACE)');
requireText(nativeLedgerBridge, 'verification.isHealthy()');
requireText(nativeLedgerBridge, 'fun recordIncident(');
requireText(nativeLedgerBridge, 'fun recordCoalesced(');
requireText(nativeLedgerBridge, 'SAVE_COALESCE_MS');
requireText(nativeLedgerBridge, 'INCIDENT_COALESCE_MS');
requireText(nativeAnouarX, 'NativeSecurityLedger.assertHealthy(this)');
requireText(nativeAnouarX, 'NativeSecurityLedger.recordIncident(');
requireText(nativeAnouarX, 'Event.ANOUARX_IMPORT_VERIFIED');
requireText(nativeWritingLibrary, 'NativeSecurityLedger.assertHealthy(context)');
requireText(nativeWritingLibrary, 'NativeSecurityLedger.recordVerifiedSave(');
requireText(ledger, 'WRITING_SAVE_VERIFIED(7)');
requireText(ledger, 'RECOVERY_EXPORT_VERIFIED(8)');
requireText(ledger, 'RECOVERY_RESTORE_VERIFIED(9)');
requireText(ledger, 'ANOUARX_IMPORT_VERIFIED(11)');
requireText(ledger, 'NETWORK_EGRESS_REJECTED(13)');
requireText(ledger, 'NATIVE_NETWORK_EGRESS(9)');
assert.doesNotMatch(nativeLedgerBridge, /String\s+(?:note|title|fileName|password|uri|path|rawText)\b/i,
  'The app-side bridge must never accept user content or paths.');

// Runtime tests prove integrity failure never resets the original evidence.
for (const token of [
  'shadowLedgerUsesNonExportableHmacAndRejectsTamperedRecords',
  'shadowLedgerDetectsTruncatedTailAndMissingJournalWithoutReinitializing',
  'assertNull("The HMAC key must not be exportable.", hmacKey.encoded)',
  'AnwarShadowLedger.Status.CORRUPT',
  'AnwarShadowLedger.Status.JOURNAL_MISSING',
  'corrupt journal must not be overwritten',
  'missing journal with its Keystore key must not be recreated'
]) requireText(instrumentation, token, 'Missing Android instrumentation proof: ' + token);

requireText(shieldDoc, 'نموذج Android محلي معزول');
requireText(ledgerDoc, 'لا يكشف استعادة نسخة قديمة كاملة وصحيحة');
requireText(ledgerDoc, 'تحفظ الحدث محلياً في IndexedDB على أصل المفكرة نفسه');
requireText(ledgerDoc, 'عبر WebCrypto مع');
requireText(webLedger, "const DB_NAME = 'anwar-shadow-ledger-v1'");
requireText(webLedger, "root.crypto.subtle.generateKey");
requireText(webLedger, "false,\n      ['sign', 'verify']");
requireText(webLedger, "root.crypto.subtle.verify");
requireText(webLedger, "const MAX_ENTRIES = 4096");
requireText(webLedger, "root.addEventListener('anwar-behavior-signal', onSignal, true)");
requireText(webLedger, "detail.kind === 'repeated-exploit-probing'");
requireText(webLedger, "detail.kind === 'multi-surface-risk-probing'");
assert.doesNotMatch(webLedger, /(?:fetch\s*\(|new\s+XMLHttpRequest|sendBeacon\s*\(|WebSocket)/, 'Web shadow ledger must never use network APIs.');
assert.doesNotMatch(webLedger, /localStorage|sessionStorage|noteText|password|ipAddress|deviceId/, 'Web shadow ledger must not persist user content or identifiers.');
requireText(indexHtml, 'anwar-shadow-ledger-web.js?v=20261220-1');
requireText(serviceWorker, 'anwar-shadow-ledger-web.js?v=20261220-1');
requireText(browserTest, 'Concurrent tabs must serialize append operations');
requireText(browserTest, 'A modified record must invalidate the chain.');
requireText(browserTest, 'The production CSP must stop unapproved');
requireText(shieldDoc, 'نموذج Android محلي معزول');
requireText(storageModule, 'AndroidKeyStore');

console.log(JSON.stringify({
  kind: 'anwar-shadow-ledger-contract',
  status: 'PASS',
  keyStore: 'AndroidKeyStore HMAC-SHA-256',
  privacy: 'enum-only metadata; no note text, title, filename, password or IP',
  network: false,
  wiredIntoUserFlows: true,
  maximumEntries: 4096,
  rollbackDetection: false,
  limitation: 'The local MAC chain detects changed/reordered/truncated records, but does not detect replay of a complete older valid journal without an independent trusted monotonic anchor.'
}));
