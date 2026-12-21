import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

const appManifest = read('android/app/src/main/AndroidManifest.xml');
const standaloneManifest = read('android/anouarx-standalone/src/main/AndroidManifest.xml');
const mediaService = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt');
const recoveryProvider = read('android/anwarx/src/main/java/com/anwar/anwarx/AnouarXRecoveryProvider.java');
const nativeAnouarX = read('android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt');
const uriPolicy = read('android/app/src/main/java/com/anwar/mofakira/NativeAnouarXIntentPolicy.kt');

function parseAttributes(source) {
  const attributes = {};
  for (const match of source.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) {
    attributes[match[1]] = match[2];
  }
  return attributes;
}

function applicationBody(xml, label) {
  const start = xml.indexOf('<application');
  const openingEnd = xml.indexOf('>', start);
  const end = xml.lastIndexOf('</application>');
  assert.ok(start >= 0 && openingEnd > start && end > openingEnd, label + ': application block must exist.');
  return xml.slice(openingEnd + 1, end);
}

function parseComponents(xml) {
  const components = [];
  const openTags = /<(activity|service|receiver|provider)\b([^>]*)>/g;
  for (const match of xml.matchAll(openTags)) {
    const type = match[1];
    const rawAttributes = match[2];
    const attributes = parseAttributes(rawAttributes);
    const afterOpen = match.index + match[0].length;
    const selfClosing = /\/\s*$/.test(rawAttributes);
    let body = '';
    if (!selfClosing) {
      const closeTag = '</' + type + '>';
      const closeAt = xml.indexOf(closeTag, afterOpen);
      assert.notEqual(closeAt, -1, 'Unclosed Android component: ' + type + ' ' + attributes['android:name']);
      body = xml.slice(afterOpen, closeAt);
    }
    components.push({ type, attributes, body });
  }
  return components;
}

function parseUsesPermissions(xml) {
  return Array.from(xml.matchAll(/<uses-permission\b([^>]*)\/?\s*>/g),
    match => parseAttributes(match[1])['android:name']).filter(Boolean).sort();
}
function parseExported(components) {
  return components.map(component => {
    const name = component.attributes['android:name'];
    const exported = component.attributes['android:exported'];
    assert.ok(name, 'Every component must have an explicit android:name.');
    assert.ok(exported === 'true' || exported === 'false',
      name + ' must declare android:exported explicitly as true or false.');
    return {
      key: component.type + ':' + name,
      exported,
      permission: component.attributes['android:permission'] || '',
      authority: component.attributes['android:authorities'] || '',
      body: component.body
    };
  });
}
function compareComponentContract(actual, expected, label) {
  const byKey = new Map(actual.map(item => [item.key, item]));
  assert.equal(byKey.size, expected.length, label + ': the component inventory changed; review every addition/removal.');
  for (const contract of expected) {
    const found = byKey.get(contract.key);
    assert.ok(found, label + ': missing component ' + contract.key);
    assert.equal(found.exported, contract.exported, label + ': exported state changed for ' + contract.key);
    assert.equal(found.permission, contract.permission || '', label + ': permission guard changed for ' + contract.key);
  }
  for (const item of actual) {
    assert.ok(expected.some(contract => contract.key === item.key),
      label + ': unreviewed component found: ' + item.key);
  }
}

const expectedPermissions = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.INTERNET',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.RECORD_AUDIO',
  'android.permission.REQUEST_INSTALL_PACKAGES',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.WAKE_LOCK',
  'com.anwar.anouarx.permission.RECOVERY'
].sort();
assert.deepEqual(parseUsesPermissions(appManifest), expectedPermissions,
  'Android runtime permissions must remain an explicit, reviewed allowlist.');

const appRoot = appManifest.match(/<application\b([^>]*)>/);
assert.ok(appRoot, 'The Memo application element must exist.');
const appAttributes = parseAttributes(appRoot[1]);
assert.equal(appAttributes['android:allowBackup'], 'false');
assert.equal(appAttributes['android:usesCleartextTraffic'], 'false');
assert.doesNotMatch(appManifest, /android\.permission\.(?:WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE|ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|QUERY_ALL_PACKAGES)/,
  'Broad storage, location, and package-enumeration permissions are not allowed.');
assert.match(appManifest, /<uses-feature[^>]*android:name="android\.hardware\.microphone"[^>]*android:required="false"/,
  'The microphone must remain an optional device feature.');

const appComponents = parseExported(parseComponents(applicationBody(appManifest, 'Memo')));
compareComponentContract(appComponents, [
  { key: 'activity:.MainActivity', exported: 'false' },
  { key: 'activity:.NativeProjectInfoActivity', exported: 'false' },
  { key: 'activity:.NativeInnerLockActivity', exported: 'false' },
  { key: 'activity:.NativeAppGateActivity', exported: 'true' },
  { key: 'activity:.ReligiousGateActivity', exported: 'false' },
  { key: 'activity:.NativeAudioActivity', exported: 'false' },
  { key: 'activity:.NativeRadioQuickLaunchActivity', exported: 'false' },
  { key: 'activity:.NativeLessonsQuickLaunchActivity', exported: 'false' },
  { key: 'activity:.NativePrayerActivity', exported: 'false' },
  { key: 'activity:.NativeTasbihActivity', exported: 'false' },
  { key: 'activity:.NativeNotebookActivity', exported: 'false' },
  { key: 'activity:.NativePrivateVaultActivity', exported: 'false' },
  { key: 'activity:.NativePdfLibraryActivity', exported: 'false' },
  { key: 'activity:.NativeLibraryActivity', exported: 'false' },
  { key: 'activity:.NativeWritingActivity', exported: 'false' },
  { key: 'activity:.AnouarXRecoveryActivity', exported: 'true', permission: 'com.anwar.anouarx.permission.RECOVERY' },
  { key: 'activity:.NativeAnouarXActivity', exported: 'true' },
  { key: 'activity:.NativeProsodyClockActivity', exported: 'false' },
  { key: 'activity:.NativeAdhkarActivity', exported: 'false' },
  { key: 'receiver:.alarm.PrayerAlarmReceiver', exported: 'false' },
  { key: 'receiver:.alarm.BootReceiver', exported: 'false' },
  { key: 'service:.playback.NativeMediaService', exported: 'true' },
  { key: 'service:.playback.AdhanPlaybackService', exported: 'false' },
  { key: 'provider:androidx.core.content.FileProvider', exported: 'false' }
], 'Memo Android manifest');

const launcher = appComponents.find(item => item.key === 'activity:.NativeAppGateActivity');
assert.match(launcher.body, /android\.intent\.action\.MAIN/);
assert.match(launcher.body, /android\.intent\.category\.LAUNCHER/);
assert.doesNotMatch(launcher.body, /android\.intent\.category\.BROWSABLE/,
  'Only the explicit document receiver may accept external browsable intents.');

const recoveryActivity = appComponents.find(item => item.key === 'activity:.AnouarXRecoveryActivity');
assert.equal(recoveryActivity.permission, 'com.anwar.anouarx.permission.RECOVERY',
  'The Memo-side recovery endpoint must remain signature-permission guarded.');

const incomingDocument = appComponents.find(item => item.key === 'activity:.NativeAnouarXActivity');
assert.match(incomingDocument.body, /android\.intent\.action\.VIEW/);
assert.match(incomingDocument.body, /android\.intent\.category\.BROWSABLE/);
const documentMimeTypes = Array.from(incomingDocument.body.matchAll(/android:mimeType="([^"]+)"/g), match => match[1]).sort();
assert.deepEqual(documentMimeTypes, [
  'application/json',
  'application/vnd.anouarx.document+json',
  'application/vnd.anwar.paper+json'
].sort(), 'The external AnouarX document entrypoint must keep its MIME allowlist narrow.');
assert.ok((incomingDocument.body.match(/android:scheme="content"/g) || []).length === 3,
  'The document entrypoint must accept content-provider URIs only.');

const media = appComponents.find(item => item.key === 'service:.playback.NativeMediaService');
assert.match(media.body, /androidx\.media3\.session\.MediaSessionService/);
assert.match(media.body, /android\.media\.browse\.MediaBrowserService/);
assert.match(mediaService, /override fun onGetSession\(controllerInfo: MediaSession\.ControllerInfo\)[\s\S]*?if \(controllerInfo\.isTrusted\) mediaSession else null/,
  'The exported Media3 service must refuse untrusted controllers.');

const fileProvider = appComponents.find(item => item.key === 'provider:androidx.core.content.FileProvider');
assert.equal(fileProvider.authority, '${applicationId}.updates');
assert.match(appManifest, /android:grantUriPermissions="true"/);

const uriReaderStart = nativeAnouarX.indexOf('private fun readBounded(uri: Uri)');
const uriReader = nativeAnouarX.slice(uriReaderStart, nativeAnouarX.indexOf('\n    private fun ', uriReaderStart + 1));
assert.match(uriReader, /NativeAnouarXIntentPolicy\.isSupportedDocumentUri\(uri\)/,
  'The exported document receiver must validate a URI before ContentResolver access.');
assert.match(uriPolicy, /uri\.scheme\.equals\("content", ignoreCase = true\)/);
assert.match(uriPolicy, /!uri\.authority\.isNullOrBlank\(\)/);
assert.match(uriReader, /contentResolver\.openInputStream\(uri\)/);

const standaloneRoot = standaloneManifest.match(/<application\b([^>]*)>/);
assert.ok(standaloneRoot, 'The standalone AnouarX application element must exist.');
const standaloneAttributes = parseAttributes(standaloneRoot[1]);
assert.equal(standaloneAttributes['android:allowBackup'], 'false');
assert.equal(standaloneAttributes['android:usesCleartextTraffic'], 'false');
assert.match(standaloneManifest, /<permission[\s\S]*?android:name="com\.anwar\.anouarx\.permission\.RECOVERY"[\s\S]*?android:protectionLevel="signature"/,
  'The recovery permission must be defined with signature-level protection.');

const standaloneComponents = parseExported(parseComponents(applicationBody(standaloneManifest, 'Standalone AnouarX')));
compareComponentContract(standaloneComponents, [
  { key: 'activity:com.anwar.anwarx.MainActivity', exported: 'true' },
  { key: 'provider:com.anwar.anwarx.AnouarXRecoveryProvider', exported: 'true', permission: 'com.anwar.anouarx.permission.RECOVERY' }
], 'Standalone AnouarX manifest');

const standaloneRecovery = standaloneComponents.find(item => item.key === 'provider:com.anwar.anwarx.AnouarXRecoveryProvider');
assert.equal(standaloneRecovery.authority, '${applicationId}.recovery');
assert.match(standaloneManifest, /<package android:name="com\.anwar\.mofakira"\s*\/>/);
assert.match(standaloneManifest, /<package android:name="com\.anwar\.mofakira\.preview\.nativecompose\.v3"\s*\/>/);
assert.match(standaloneManifest, /<package android:name="com\.anwar\.mofakira\.preview\.nativecompose\.v4"\s*\/>/);

const providerCall = recoveryProvider.slice(recoveryProvider.indexOf('public Bundle call('), recoveryProvider.indexOf('@Override\n    public ParcelFileDescriptor openFile'));
const providerOpen = recoveryProvider.slice(recoveryProvider.indexOf('public ParcelFileDescriptor openFile('), recoveryProvider.indexOf('private void verifyMemoCaller'));
assert.match(providerCall, /\{\s*verifyMemoCaller\(\);/,
  'The recovery IPC call path must authenticate the caller before reading metadata.');
assert.match(providerOpen, /\{\s*verifyMemoCaller\(\);/,
  'The recovery file-descriptor path must authenticate the caller before exposing bytes.');
for (const token of [
  'Binder.getCallingUid()',
  'manager.getPackagesForUid(callingUid)',
  'manager.getApplicationInfo(candidate, 0).uid',
  'manager.checkSignatures(getContext().getPackageName(), candidate)',
  'PackageManager.SIGNATURE_MATCH',
  'MEMO_RELEASE_PACKAGE',
  'MEMO_DEBUG_PACKAGE_V3',
  'MEMO_DEBUG_PACKAGE'
]) assert.ok(recoveryProvider.includes(token), 'Recovery caller identity contract missing ' + token + '.');

console.log(JSON.stringify({
  kind: 'anwar-android-component-boundary',
  status: 'PASS',
  memoComponents: appComponents.length,
  standaloneComponents: standaloneComponents.length,
  reviewedRuntimePermissions: expectedPermissions.length,
  exportedMemoComponents: appComponents.filter(item => item.exported === 'true').map(item => item.key),
  exportedStandaloneComponents: standaloneComponents.filter(item => item.exported === 'true').map(item => item.key),
  limitation: 'Static manifest/source contract. The Android 15 instrumentation run remains the runtime evidence for IPC and storage behavior.'
}));
