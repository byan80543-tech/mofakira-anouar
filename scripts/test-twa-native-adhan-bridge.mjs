import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const bridge = read('twa-native-bridge.js');
const exporter = read('anwarx-export.js');
const prayer = read('prayer-times.js');
const anouarXReader = read('android/anwarx/src/main/java/com/anwar/anwarx/MainActivity.java');
const anouarXLibrary = read('android/anwarx/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java');
const anouarXHtml = read('android/anwarx/src/main/assets/index.html');
const html = read('index.html');
const worker = read('service-worker.js');
const twaManifest = JSON.parse(read('twa/twa-manifest.json'));
const assetLinks = JSON.parse(read('.well-known/assetlinks.json'));
const launcher = read('twa/native-overlay/LauncherActivity.java');
const store = read('twa/native-overlay/AdhanSettingsStore.java');
const scheduler = read('twa/native-overlay/AdhanAlarmScheduler.java');
const receiver = read('twa/native-overlay/AdhanAlarmReceiver.java');
const playback = read('twa/native-overlay/AdhanPlaybackService.java');
const permission = read('twa/native-overlay/AdhanPermissionActivity.java');
const overlay = read('twa/apply-native-overlay.py');
const buildPages = read('scripts/build-cloudflare-pages.sh');
const releaseWorkflow = read('.github/workflows/twa-release.yml');

assert.doesNotThrow(() => new vm.Script(bridge, { filename: 'twa-native-bridge.js' }));
assert.doesNotThrow(() => new vm.Script(exporter, { filename: 'anwarx-export.js' }));
assert.doesNotThrow(() => new vm.Script(prayer, { filename: 'prayer-times.js' }));
assert.ok(releaseWorkflow.includes('  workflow_dispatch:'),
  'an explicit manual dispatch remains available for a controlled TWA release');
assert.ok(releaseWorkflow.includes('  workflow_run:'),
  'TWA production signing still follows the verified Pages deployment');
assert.ok(!releaseWorkflow.includes('  push:\n    branches: [main]'),
  'workflow-only edits cannot automatically start a signing job before credential rotation');
assert.ok(!releaseWorkflow.includes("github.event_name == 'push'"),
  'the release job does not authorize an automatic push-triggered signing path');
const maskStore = releaseWorkflow.indexOf('print(f"::add-mask::{store_password}")');
const maskKey = releaseWorkflow.indexOf('print(f"::add-mask::{key_password}")');
const appendStore = releaseWorkflow.indexOf('append_secret("ANWAR_TWA_STORE_PASSWORD_NORMALIZED", store_password)');
const appendKey = releaseWorkflow.indexOf('append_secret("ANWAR_TWA_KEY_PASSWORD_NORMALIZED", key_password)');
assert.ok(maskStore >= 0 && maskKey > maskStore && appendStore > maskKey && appendKey > appendStore,
  'both normalized signing passwords are masked before being exported to later build steps');
const diffStart = releaseWorkflow.indexOf('if git diff --quiet');
const releaseDiffDetector = releaseWorkflow.slice(diffStart, releaseWorkflow.indexOf('env:', diffStart));
assert.ok(!releaseDiffDetector.includes("'.github/workflows/twa-release.yml'"),
  'the Pages workflow_run does not duplicate the direct release-workflow push build');
const bridgeListeners = {};
const bridgeEvents = [];
const fakeWindow = {
  __anwarTwaNativeBridgeInstalled: false,
  addEventListener(name, callback) { bridgeListeners[name] = callback; },
  dispatchEvent(event) { bridgeEvents.push(event); }
};
class FakeCustomEvent {
  constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
}
vm.runInNewContext(bridge, { window: fakeWindow, CustomEvent: FakeCustomEvent });
const nativePortMessages = [];
const fakePort = {
  onmessage: null,
  started: false,
  start() { this.started = true; },
  postMessage(value) { nativePortMessages.push(value); }
};
const initData = JSON.stringify({ type: 'ANWAR_NATIVE_BRIDGE_INIT', version: 1 });
bridgeListeners.message({ origin: 'android-app://com.anwar.mofakira.twa', data: initData, ports: [fakePort] });
assert.equal(fakeWindow.AnwarAdhanBridge, undefined,
  'a forged android-app URI cannot initialize the native bridge');
bridgeListeners.message({ origin: 'https://evil.example', data: initData, ports: [fakePort] });
assert.equal(fakeWindow.AnwarAdhanBridge, undefined,
  'an unrelated website cannot initialize the native bridge');
bridgeListeners.message({ origin: 'https://mofakira-anouar.pages.dev', data: initData, ports: [fakePort] });
assert.equal(fakeWindow.AnwarAdhanBridge.ready, true,
  'the verified Pages source origin initializes the TWA bridge');
assert.equal(fakePort.started, true, 'the transferred MessagePort is started');
assert.equal(JSON.parse(nativePortMessages[0]).type, 'ANWAR_WEB_BRIDGE_READY',
  'the web page acknowledges the native bridge through its MessagePort');
assert.equal(fakeWindow.AnwarAdhanBridge.postMessage({ type: 'TEST' }), true,
  'the page can send a bounded message through the verified port');
assert.equal(JSON.parse(nativePortMessages[1]).type, 'TEST');

const encryptedDocumentSample = 'A'.repeat(125_000);
assert.equal(fakeWindow.AnwarAdhanBridge.postMessage({
  type: 'ANOUARX_IMPORT',
  version: 1,
  requestId: 'test-request-1',
  fileName: 'AnouarX-test.anouarx',
  document: encryptedDocumentSample
}), true, 'large encrypted AnouarX documents are accepted for ordered chunk transport');
const transferMessages = nativePortMessages.slice(2).map(value => JSON.parse(value));
assert.equal(transferMessages[0].type, 'ANOUARX_IMPORT_BEGIN');
assert.equal(transferMessages[0].totalLength, encryptedDocumentSample.length);
assert.equal(transferMessages[0].totalChunks, 3);
assert.deepEqual(transferMessages.slice(1, 4).map(item => item.type),
  ['ANOUARX_IMPORT_CHUNK', 'ANOUARX_IMPORT_CHUNK', 'ANOUARX_IMPORT_CHUNK']);
assert.deepEqual(transferMessages.slice(1, 4).map(item => item.index), [0, 1, 2]);
assert.equal(transferMessages.slice(1, 4).map(item => item.data).join(''), encryptedDocumentSample);
assert.equal(transferMessages[4].type, 'ANOUARX_IMPORT_END');
assert.equal(transferMessages[4].requestId, 'test-request-1');
assert.equal(transferMessages.slice(2).some(item => JSON.stringify(item).length > 150000), false,
  'no individual native TWA message exceeds the IPC payload limit');

fakePort.onmessage({ data: JSON.stringify({
  type: 'ANOUARX_IMPORT_RESULT',
  requestId: 'test-request-1',
  state: 'success',
  message: 'وصل',
  itemId: '12345678-1234-1234-1234-123456789abc'
}) });
const anouarXResultEvent = bridgeEvents.find(event => event.type === 'anouarx-library-import-result');
assert.ok(anouarXResultEvent, 'native TWA import results reach the AnouarX exporter');
assert.equal(anouarXResultEvent.detail.itemId, '12345678-1234-1234-1234-123456789abc');

fakePort.onmessage({ data: JSON.stringify({ type: 'ANWAR_ADHAN_STATUS', message: 'تم', state: 'success' }) });
assert.ok(bridgeEvents.some(event => event.type === 'anwar-native-adhan-status'),
  'native status updates are dispatched from the established MessagePort');

assert.ok(bridge.includes("const TRUSTED_TWA_SOURCE_ORIGIN = 'https://mofakira-anouar.pages.dev';"),
  'the page expects the HTTPS source origin declared by Digital Asset Links');
assert.ok(!bridge.includes('android-app://com.anwar.mofakira.twa'),
  'the page does not mistake an android-app URI for the TWA postMessage source origin');
assert.ok(bridge.includes('if (event.origin !== TRUSTED_TWA_SOURCE_ORIGIN) return;'),
  'untrusted window messages are rejected before a MessagePort is accepted');
assert.match(bridge, /event\.ports\s*&&\s*event\.ports\[0\]/,
  'the bridge accepts the browser-provided transferable MessagePort');
assert.match(bridge, /nativePort\.postMessage\(payload\)/,
  'the web-to-Android channel sends the bounded native payload');
assert.match(bridge, /MAX_ANOUARX_DOCUMENT_CHARS/);
assert.match(bridge, /ANOUARX_CHUNK_CHARS = 60000/);
assert.match(bridge, /ANOUARX_IMPORT_BEGIN/);
assert.match(bridge, /ANOUARX_IMPORT_CHUNK/);
assert.match(bridge, /ANOUARX_IMPORT_END/);
assert.match(bridge, /anouarx-library-import-result/);
assert.match(exporter, /AnwarAdhanBridge/);
assert.match(exporter, /anouarx-library-import-result/);
assert.match(exporter, /anouarx:\/\/open\//);
assert.match(exporter, /type:'ANOUARX_IMPORT'/);
assert.match(anouarXReader, /libraryItemIdFromUri/);
assert.match(anouarXReader, /"anouarx"\.equalsIgnoreCase\(uri\.getScheme\(\)\)/);
assert.match(anouarXReader, /EXTRA_OPEN_LIBRARY_ITEM_ID/);
assert.match(anouarXLibrary, /AndroidKeyStore/);
assert.match(anouarXLibrary, /AES\/GCM\/NoPadding/);
assert.ok(anouarXHtml.includes('src="library.js"'));
assert.ok(anouarXHtml.includes('src="anwarx.js"'));
assert.match(bridge, /MAX_ANOUARX_DOCUMENT_CHARS/);
assert.match(bridge, /ANOUARX_CHUNK_CHARS = 60000/);
assert.match(bridge, /ANOUARX_IMPORT_BEGIN/);
assert.match(bridge, /ANOUARX_IMPORT_CHUNK/);
assert.match(bridge, /ANOUARX_IMPORT_END/);
assert.match(bridge, /anouarx-library-import-result/);

assert.doesNotMatch(bridge, /addJavascriptInterface|window\.Android/,
  'the TWA bridge does not depend on an unsafe WebView JavaScript interface');

const bridgeScript = html.search(/<script[^>]+src=["'][^"']*twa-native-bridge\.js\?v=\d{8}-\d+["'][^>]*>/);
const prayerScript = html.search(/<script[^>]+src=["'][^"']*prayer-times\.js\?v=\d{8}-\d+["'][^>]*>/);
assert.ok(bridgeScript >= 0 && prayerScript > bridgeScript,
  'native bridge loads before the prayer controller');
assert.match(prayer, /type:'ANWAR_ADHAN_SETTINGS'/,
  'the prayer controller sends a typed native settings envelope');
assert.match(prayer, /settings\.enabled&&!nativeAdhanReady\(\)/,
  'the TWA page never runs the JavaScript auto-adhan timer after the native bridge is ready');
assert.match(prayer, /type:'ANWAR_ADHAN_TEST'/,
  'the explicit test button requests playback from the Android service');
assert.match(launcher, /ANWAR_ADHAN_TEST/,
  'the native launcher routes test playback to the Android service');
assert.match(playback, /EXTRA_TEST/,
  'an explicit user test can play without enabling automatic prayer alarms');
assert.match(prayer, /events:buildNativeScheduleEvents\(\)/,
  'the Android process receives a complete locally calculated prayer schedule');
assert.match(prayer, /for\(let offset=0;offset<180;offset\+\+\)/,
  'the local schedule contains six months of events');
assert.match(prayer, /Notification\.requestPermission\(\)/,
  'notification permission is requested only from the explicit user action');
assert.match(prayer, /anwar-native-bridge-ready/,
  'encrypted settings are synchronized after the native channel is established');
assert.match(prayer, /افتح مفكرة أنوار في تطبيق Android لتفعيل الأذان بالخلفية/,
  'normal Chrome/PWA retains an honest explanation when no Android bridge exists');

assert.equal(twaManifest.packageId, 'com.anwar.mofakira.twa');
assert.equal(twaManifest.host, 'mofakira-anouar.pages.dev');
assert.equal(twaManifest.startUrl, '/mofakira-anouar/');
assert.equal(twaManifest.enableNotifications, true,
  'TWA notification delegation is explicitly enabled for the user-mediated prompt');
assert.equal(twaManifest.appVersionCode, 3);
assert.equal(twaManifest.appVersion, '1.0.2');

const target = assetLinks.filter(item =>
  item.target?.namespace === 'android_app' &&
  item.target?.package_name === twaManifest.packageId
);
assert.equal(target.length, 1, 'one TWA association is declared');
assert.ok(target[0].relation.includes('delegate_permission/common.handle_all_urls'));
assert.ok(target[0].relation.includes('delegate_permission/common.use_as_origin'),
  'the same production-signed package is authorized as the native postMessage origin');
assert.equal(target[0].target.sha256_cert_fingerprints[0],
  'DA:39:FD:DF:01:92:50:07:C0:25:89:A8:13:CE:38:59:89:10:FA:2F:D3:5F:C0:0C:07:A9:3D:18:74:F0:E8:8C',
  'the existing production signing identity is preserved');

assert.match(launcher, /requestPostMessageChannel\(\s*SITE_ORIGIN,\s*SITE_ORIGIN/,
  'the native app requests the channel for the original verified site');
assert.ok(launcher.includes('session.validateRelationship('),
  'the launcher explicitly validates the TWA source origin');
assert.match(launcher, /originValidated/,
  'the native bridge is gated on successful origin validation');
assert.match(launcher, /onRelationshipValidationResult/,
  'the launcher observes Digital Asset Links origin validation');
assert.match(launcher, /ACTIVE_SESSION = session/,
  'the active CustomTabsSession is retained for native responses');
assert.match(launcher, /ANWAR_ADHAN_SETTINGS/,
  'the native launcher accepts only the typed adhan command');
assert.match(launcher, /ANOUARX_IMPORT_BEGIN/);
assert.match(launcher, /ANOUARX_IMPORT_CHUNK/);
assert.match(launcher, /ANOUARX_IMPORT_END/);
assert.match(launcher, /new AnouarXLibraryStore\(this\)/);
assert.match(launcher, /MAX_ANOUARX_TRANSFER_CHUNKS = 220/);
assert.match(launcher, /ANOUARX_IMPORT_BEGIN/);
assert.match(launcher, /ANOUARX_IMPORT_CHUNK/);
assert.match(launcher, /ANOUARX_IMPORT_END/);
assert.match(launcher, /new AnouarXLibraryStore\(this\)/);
assert.match(launcher, /MAX_ANOUARX_TRANSFER_CHUNKS = 220/);
assert.match(launcher, /application/vnd\.anouarx/);

assert.match(store, /AndroidKeyStore/);
assert.match(store, /AES\/GCM\/NoPadding/,
  'native prayer settings are encrypted with authenticated AES-GCM');
assert.match(store, /MAX_EVENTS = 900/);
assert.match(store, /181L \* 24L \* 60L \* 60L \* 1000L/,
  'native storage rejects events outside the bounded six-month horizon');
assert.match(scheduler, /canScheduleExactAlarms\(\)/);
assert.match(scheduler, /setAlarmClock\(/,
  'the next prayer uses an exact alarm-clock alarm when access is granted');
assert.match(scheduler, /return "permission-required"/,
  'background playback is withheld until exact-alarm special access is granted');
assert.doesNotMatch(scheduler, /setAndAllowWhileIdle\(/,
  'the app does not promise background media playback from an inexact alarm');
assert.match(receiver, /eventExists\(/);
assert.match(receiver, /last_fired/,
  'the receiver validates scheduled events and suppresses duplicate firing');
assert.match(receiver, /startForegroundService|startService/,
  'the alarm receiver starts native playback after the prayer time arrives');
assert.match(playback, /startForeground\(/,
  'native adhan playback runs as an Android foreground media service');
assert.match(playback, /verifiedLocalAdhanFile\(\)/);
assert.match(playback, /a1fa4fd942401922c5c3301816384aae86956522/,
  'the native service verifies the bundled local audio before playback');
assert.match(playback, /FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK|ServiceInfo\.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK/);
assert.match(permission, /static boolean requestFromTwa/);
assert.match(permission, /finishWithoutExactPermission/);
assert.doesNotMatch(permission, /finishWithApproximateStatus/);
assert.match(permission, /catch \(SecurityException error\)/);
assert.match(permission, /ACTION_REQUEST_SCHEDULE_EXACT_ALARM/);
assert.match(permission, /ACTION_APPLICATION_DETAILS_SETTINGS/,
  'unsupported OEM settings screens fall back to this app-specific settings page');
assert.doesNotMatch(permission, /AlertDialog/,
  'the user is not forced through an extra in-app confirmation dialog');
assert.match(permission, /canScheduleExactAlarms\(\)/);
assert.match(overlay, /android\.support\.customtabs\.action\.CustomTabsService/);
assert.match(overlay, /androidx\.browser\.customtabs\.PostMessageService/);
assert.match(overlay, /\.DelegationService/);
assert.match(overlay, /TRUSTED_WEB_ACTIVITY_SERVICE/);
assert.match(overlay, /NotificationPermissionRequestActivity/);
assert.match(overlay, /TWA notification delegation intent filter is missing/);
assert.match(overlay, /androidx\.browser:browser:1\.8\.0/);
assert.match(overlay, /androidx\.webkit:webkit:1\.13\.0/);
assert.match(overlay, /AnouarXLibraryStore\.java/);
assert.match(overlay, /com\.anwar\.anwarx\.MainActivity/);
assert.match(overlay, /anouarx:\/\/open/);
assert.match(overlay, /androidx\.webkit:webkit:1\.13\.0/);
assert.match(overlay, /android/anwarx\/src\/main\/java\/com\/anwar\/anwarx/);
assert.match(overlay, /AnouarXLibraryStore\.java/);
assert.match(overlay, /com\.anwar\.anwarx\.MainActivity/);
assert.match(overlay, /anouarx:\/\/open/);

assert.match(overlay, /1_229_032/);
assert.match(buildPages, /common\.use_as_origin/,
  'the sanitized Pages build requires the native messaging relationship');

const shellRevision = worker.match(/anwar-shell-[0-9]{4}-[0-9]{2}-[0-9]{2}-v([0-9]+)/);
assert.ok(shellRevision && Number(shellRevision[1]) >= 269, 'TWA bridge update ships in the refreshed offline app shell');
assert.match(worker, /\.\/twa-native-bridge\.js/);
console.log('TWA native adhan bridge tests passed: origin authentication, local six-month schedule, encrypted settings, exact alarms and verified local foreground playback.');
