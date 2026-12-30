import fs from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const exists = (path) => fs.existsSync(new URL('../' + path, import.meta.url).pathname);
const self = new URL(import.meta.url).pathname;
const syntax = spawnSync(process.execPath, ['--check', self], { encoding: 'utf8' });
assert.equal(syntax.status, 0, 'audio security test must parse');

const manifest = read('android/app/src/main/AndroidManifest.xml');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt');
const launcher = read('android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt');
const service = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt');
const catalog = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt');
const quran = read('android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranCatalog.kt');
const quranAssetCatalog = read('android/app/src/main/assets/quran-library/catalog.json');
const quranAudioReadme = read('android/app/src/main/assets/quran-library/audio/README.txt');
const policy = read('android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranPlaybackPolicy.kt');

assert.match(manifest, /FOREGROUND_SERVICE_MEDIA_PLAYBACK/);
assert.match(manifest, /android:usesCleartextTraffic="false"/);
assert.match(manifest, /NativeAudioActivity/);
assert.match(manifest, /NativeMediaService/);
assert.doesNotMatch(manifest, /READ_MEDIA_AUDIO|READ_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE/,
  'audio must not request access to audio or shared external storage');

assert.match(activity, /class NativeAudioActivity/);
assert.ok(activity.includes('OfflineQuranCatalog.installBundledTrack'));
assert.ok(activity.includes('OfflineQuranCatalog.validBroadcastTracks'));
assert.match(activity, /OfflineQuranPlaybackPolicy\.isAllowedMediaItem/);
assert.match(activity, /إذاعة أنوار المحلية للقرآن الكريم/);
assert.match(activity, /يُتلى آناء الليل وأطراف النهار/);
assert.ok(!activity.includes('https://') && !activity.includes('http://'),
  'the native radio screen must not expose external source URLs');
assert.ok(!quranAssetCatalog.includes('https://') &&
  !quranAssetCatalog.includes('http://') &&
  !quranAssetCatalog.includes('biographySources'),
  'external research links must remain in development documentation, not in the app asset catalogue');
assert.match(activity, /Player\.REPEAT_MODE_ONE/);
assert.doesNotMatch(activity, /Player\.REPEAT_MODE_ALL/);
assert.match(activity, /playAvailableQuranBroadcast/);
const radioStart = activity.indexOf("private fun renderRadio()");
const radioEnd = activity.indexOf("private fun playAvailableQuranBroadcast(", radioStart);
assert.ok(radioStart >= 0 && radioEnd > radioStart, "radio screen must be present");
const radioScreen = activity.slice(radioStart, radioEnd);
assert.match(activity, /screenTitle\.text = "إذاعة أنوار المحلية · سورة البقرة"/);
assert.match(radioScreen, /يُتلى آناء الليل وأطراف النهار/);
assert.match(radioScreen, /تشغيل سورة البقرة/);
assert.ok(!radioScreen.includes('addAudioCardGrid') && !radioScreen.includes('http://') && !radioScreen.includes('https://'),
  "radio is one local station, not a visible list of external sources or source clips");

assert.doesNotMatch(activity, /ACTION_OPEN_DOCUMENT|ACTION_GET_CONTENT|MediaStore\.Audio|READ_MEDIA_AUDIO|WorkManager|NativeQuranDownloadManager|NativeQuranSurahDownloadWorker|Mp3QuranV4Catalog/,
  'audio UI must not import phone media or schedule downloads');
assert.match(activity, /MediaController\.Builder/);

assert.match(quran, /policy/);
assert.ok(quran.includes('quran-library/audio/'));
assert.ok(quran.includes('quran-library/bundled'));
assert.match(quran, /context\.assets\.open/);
assert.ok(quran.includes('sha256(temporary) == copiedSourceHash'));
assert.ok(quran.includes('fun isValidBundledTrack'));
assert.ok(quran.includes('validBroadcastTracks'));
assert.ok(quran.includes('fun discoverTracks'));
assert.ok(quran.includes('copyAssetAndHash'));
assert.ok(quran.includes('sha256(context.assets'));
assert.ok(quran.includes('sha256 = ""'));
assert.ok(quran.includes('assets.list'));
assert.ok(quran.includes('hasSupportedAudioSignature'));
assert.doesNotMatch(quran, /RecordingRightsStatus|rightsStatus|rightsEvidence|license|isApprovedTrack|approvedBroadcastTracks/,
  'local audio admission must not depend on rights status or evidence metadata');
assert.ok(quranAudioReadme.includes('quran-library/audio/<reciter-id>'));
assert.match(quranAudioReadme, /SHA-256/);
assert.match(quran, /MAX_MOROCCAN_RECITERS = 5/);
assert.doesNotMatch(quran, /HttpURLConnection|WorkManager|https/,
  'bundled Quran catalogue cannot make network requests');

assert.ok(policy.includes('quran-library/bundled'));
assert.match(policy, /isAllowedMediaItem/);
assert.ok(policy.includes('startsWith("offline-quran:")'));
assert.ok(policy.includes('uri.scheme != "file"'));
assert.doesNotMatch(policy, /https|radio:/,
  'the media capability policy must not allow network playback');

assert.doesNotMatch(catalog, /https|radio\.mp3|LiveStation/);
assert.ok(catalog.includes('الفاتحة'));
assert.ok(catalog.includes('الناس'));

assert.match(service, /MediaSessionService/);
assert.match(service, /onAddMediaItems/);
assert.match(service, /isAllowedMediaItem/);
assert.match(service, /controllerInfo\.isTrusted/);
assert.match(service, /setAudioAttributes/);
assert.match(service, /setHandleAudioBecomingNoisy\(true\)/);
assert.match(service, /persistPlaybackState/);
assert.match(service, /restorePlaybackState/);
assert.match(service, /LocalOnlyMediaDataSourceFactory/);
assert.match(service, /Network or non-catalogued media source rejected/);

assert.match(launcher, /NativeMediaService/);
assert.match(launcher, /RECITER_ID = "abdelrahman-benmoussa"/);
assert.match(launcher, /BAQARAH_SURAH = 2/);
assert.match(launcher, /player\.setMediaItem\(target\)/);
assert.match(launcher, /player\.play\(\)/);
assert.match(launcher, /Player\.Listener/);
assert.match(launcher, /onIsPlayingChanged\(isPlaying: Boolean\)/);
assert.match(launcher, /onPlayerError\(error: PlaybackException\)/);
assert.match(launcher, /PLAYBACK_START_TIMEOUT_MS/);
assert.ok(
  launcher.indexOf("بدأت إذاعة أنوار") > launcher.indexOf("override fun onIsPlayingChanged"),
  "the one-tap radio announces success only after the player enters the playing state"
);
assert.doesNotMatch(launcher, /NativeAudioActivity::class\.java|https?:\/\//);

for (const path of [
  'android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranDownloadManager.kt',
  'android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranSurahDownloadWorker.kt',
  'android/app/src/main/java/com/anwar/mofakira/playback/Mp3QuranV4Catalog.kt',
  'android/app/src/main/java/com/anwar/mofakira/playback/ApprovedRedirectHttpDataSource.kt'
]) {
  assert.equal(exists(path), false, 'retired audio network source must be absent: ' + path);
}

console.log('PASS: bundled-only Quran audio, automatic asset discovery, container signatures and SHA-256 verification.');
console.log('PASS: one-tap radio is constrained to the local Baqarah recording by the requested reciter.');
console.log('PASS: MediaSession enforces local media and retains Android Audio Focus.');
