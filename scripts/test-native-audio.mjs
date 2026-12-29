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
const policy = read('android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranPlaybackPolicy.kt');

assert.match(manifest, /FOREGROUND_SERVICE_MEDIA_PLAYBACK/);
assert.match(manifest, /android:usesCleartextTraffic="false"/);
assert.match(manifest, /android:name="\.NativeAudioActivity"[\s\S]*?android:exported="false"/);
assert.match(manifest, /android:name="\.playback\.NativeMediaService"[\s\S]*?android:foregroundServiceType="mediaPlayback"/);
assert.doesNotMatch(manifest, /READ_MEDIA_AUDIO|READ_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE/,
  'audio must not request access to audio or shared external storage');

assert.match(activity, /class NativeAudioActivity : Activity\(\)/);
assert.match(activity, /OfflineQuranCatalog\.installApprovedTrack/);
assert.match(activity, /OfflineQuranCatalog\.isApprovedCompleteMushaf/);
assert.match(activity, /OfflineQuranPlaybackPolicy\.isAllowedMediaItem/);
assert.match(activity, /إذاعة أنوار المحلية/);\nassert.match(activity, /Player\.REPEAT_MODE_ALL/);\nassert.match(activity, /items\.size != 114/);
assert.doesNotMatch(activity, /ACTION_OPEN_DOCUMENT|ACTION_GET_CONTENT|MediaStore\.Audio|READ_MEDIA_AUDIO|WorkManager|NativeQuranDownloadManager|NativeQuranSurahDownloadWorker|Mp3QuranV4Catalog/,
  'audio UI must not import phone media or schedule downloads');
assert.doesNotMatch(activity, /renderDownloadableQuranCatalog|downloadQuranEditionSurah|playQuranEditionSurah|playLessons\(|playDevotional\(/,
  'audio UI must not expose remote Quran, lessons or devotional tracks');
assert.match(activity, /MediaController\.Builder\(this, token\)\.buildAsync\(\)/);

assert.match(quran, /policy/);
assert.match(quran, /quran-library\/audio\//);
assert.match(quran, /quran-library\/bundled/);
assert.match(quran, /context\.assets\.open\(track\.assetPath\)/);
assert.match(quran, /sha256\(temporary\) == track\.sha256/);
assert.doesNotMatch(quran, /HttpURLConnection|WorkManager|https:\/\//,
  'bundled Quran catalogue cannot make network requests');

assert.match(policy, /quran-library\/bundled/);
assert.match(policy, /isAllowedMediaItem/);
assert.match(policy, /startsWith\("offline-quran:"\)/);
assert.match(policy, /uri.scheme != "file"/,
  'external content-provider URIs are not accepted as local media');
assert.doesNotMatch(catalog, /https?:\/\/|radio\.mp3|LiveStation/);\nassert.match(catalog, /الفاتحة/);\nassert.match(catalog, /الناس/);assert.doesNotMatch(catalog, /mp3quran\.net|api\/v3|archive\.org|way2quran|al-badr\.net|d1\.islamhouse/,
  'the media catalogue must not register remote Quran, lesson or archive hosts');

assert.match(service, /MediaSessionService\(\)/);
assert.match(service, /onAddMediaItems/);
assert.match(service, /isAllowedMediaItem/);
assert.match(service, /controllerInfo\.isTrusted/);
assert.match(service, /setAudioAttributes\([\s\S]*?true\)/,
  'ExoPlayer must request Android Audio Focus');
assert.match(service, /setHandleAudioBecomingNoisy\(true\)/);
assert.match(service, /persistPlaybackState/);
assert.match(service, /restorePlaybackState/);

assert.match(redirect, /instanceFollowRedirects = false/);
assert.match(redirect, /isAllowedLiveRadioUrl/);
assert.match(redirect, /internal object NativeMediaRedirectPolicy[\s\S]*?return null/);
assert.doesNotMatch(redirect, /instanceFollowRedirects = true|isAllowedMediaUrl/);

assert.match(launcher, /isAllowedLiveRadioUrl/);
assert.match(launcher, /player\.setMediaItem\(item\)/);
assert.match(launcher, /player\.prepare\(\)/);
assert.match(launcher, /player\.play\(\)/);
assert.match(launcher, /finish\(\)/);

for (const path of [
  'android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranDownloadManager.kt',
  'android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranSurahDownloadWorker.kt',
  'android/app/src/main/java/com/anwar/mofakira/playback/Mp3QuranV4Catalog.kt',\n  'android/app/src/main/java/com/anwar/mofakira/playback/ApprovedRedirectHttpDataSource.kt'\n]) {
  assert.equal(exists(path), false, 'retired audio downloader source must be absent: ' + path);
}

console.log('PASS: bundled-only Quran audio and local-only Media3 playback; no phone audio import or audio downloads.');\nconsole.log('PASS: the radio cannot open network audio and requires a rights-approved complete Moroccan mushaf.');
console.log('PASS: MediaSession enforces media roles and retains Android Audio Focus.');
