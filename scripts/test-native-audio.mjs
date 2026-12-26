import fs from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const exists = (path) => fs.existsSync(new URL('../' + path, import.meta.url));
const testPath = new URL(import.meta.url).pathname;
const syntax = spawnSync(process.execPath, ['--check', testPath], { encoding: 'utf8' });
assert.equal(syntax.status, 0, 'native audio test script must parse: ' + (syntax.stderr || syntax.stdout));

const manifest = read('android/app/src/main/AndroidManifest.xml');
const gradle = read('android/app/build.gradle.kts');
const rootGradle = read('android/build.gradle.kts');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const notebook = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt');
const gate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt');
const artwork = read('android/app/src/main/java/com/anwar/mofakira/NativeAudioArtwork.kt');
const audioPlayButton = read('android/app/src/main/java/com/anwar/mofakira/NativeAudioPlayButton.kt');
const service = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt');
const redirectGuard = read('android/app/src/main/java/com/anwar/mofakira/playback/ApprovedRedirectHttpDataSource.kt');
const catalog = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt');
const quranDownloadManager = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranDownloadManager.kt');
const quranDownloadWorker = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranSurahDownloadWorker.kt');
const quranV4Catalog = read('android/app/src/main/java/com/anwar/mofakira/playback/Mp3QuranV4Catalog.kt');
const nativeHome = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const radioLauncher = read('android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt');
const main = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const legacyActivityPath = new URL('../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt', import.meta.url);

assert.match(gradle, /versionCode = \d+/);
assert.match(gradle, /versionName = "[0-9]+\.[0-9]+\.[0-9]+"/);
assert.match(gradle, /androidx\.media3:media3-exoplayer:1\.11\.1/);
assert.match(gradle, /androidx\.media3:media3-session:1\.11\.1/);
assert.match(rootGradle, /org\.jetbrains\.kotlin\.android.*2\.3\.21/);
assert.match(manifest, /FOREGROUND_SERVICE_MEDIA_PLAYBACK/);
assert.match(manifest, /android:name="\.NativeAudioActivity"[\s\S]*?android:exported="false"/);
assert.match(manifest, /android:name="\.NativeRadioQuickLaunchActivity"/);
assert.match(main, /NativeRadioQuickLaunchActivity::class\.java/);
assert.match(radioLauncher, /class NativeRadioQuickLaunchActivity : Activity\(\)/);
assert.match(radioLauncher, /NativeMediaCatalog\.quickRadioStation\(\)/);
assert.match(radioLauncher, /player\.setMediaItem\(item\)/);
assert.match(radioLauncher, /player\.prepare\(\)/);
assert.match(radioLauncher, /player\.play\(\)/);
assert.match(radioLauncher, /finish\(\)/);
assert.doesNotMatch(radioLauncher, /setContentView|NativeAudioActivity::class\.java/,
  'the home radio button starts the shared native audio service without opening a radio screen');
assert.doesNotMatch(manifest, /NativeAudioWebActivity/,
  'the retired audio WebView activity is no longer registered');
assert.equal(
  exists('android/app/src/main/java/com/anwar/mofakira/NativeAudioWebActivity.kt'),
  false,
  'the dedicated audio WebView source file is removed'
);

assert.match(gate, /NativeAudioActivity::class\.java/);
assert.match(gate, /NativeAudioActivity\.MODE_QURAN/);
assert.match(gate, /NativeAudioActivity\.MODE_RADIO/);
assert.match(gate, /NativeAudioActivity\.MODE_LESSONS/);
assert.doesNotMatch(gate, /NativeAudioWebActivity::class\.java/);

assert.match(activity, /class NativeAudioActivity : Activity\(\)/);
assert.doesNotMatch(activity, /WebView|JavascriptInterface|WebViewClient|android\.webkit/,
  'the native audio activity has no WebView or JavaScript bridge');
assert.match(activity, /MediaController\.Builder\(this, token\)\.buildAsync\(\)/);
assert.match(activity, /NativeMediaService::class\.java/);
assert.match(activity, /MODE_QURAN/);
assert.match(activity, /MODE_RADIO/);
assert.match(activity, /MODE_LESSONS/);
assert.match(activity, /MODE_IBTIHALAT/);
assert.match(activity, /private fun renderQuran\(/);
assert.match(activity, /private fun renderOfflineQuranLibrary\(/);
assert.match(activity, /المحفوظ محلياً داخل التطبيق/);
assert.match(activity, /private fun <T> addAudioCardGrid/);
assert.match(activity, /Typeface\.create\("sans-serif-medium"/);
assert.match(activity, /Typeface\.createFromFile\(fontFile\)/);
assert.match(activity, /fonts\/cairo-variable\.ttf\.b64/);
assert.doesNotMatch(activity, /ListView|Spinner|ArrayAdapter|tulipArrayAdapter/);
const cairoFont = read('android/app/src/main/assets/fonts/cairo-variable.ttf.b64');
const cairoLicense = read('android/app/src/main/assets/fonts/Cairo-OFL.txt');
assert.ok(cairoFont.length > 700000, 'Cairo font data is bundled for offline headings');
assert.match(cairoLicense, /SIL OPEN FONT LICENSE Version 1\.1/);
assert.match(activity, /المحفوظ محلياً داخل التطبيق/);
assert.match(activity, /val playableReciters = reciters\.mapNotNull/);
assert.match(activity, /if \(playableReciters\.isEmpty\(\)\)/);
assert.doesNotMatch(activity, /التسجيلات قيد توثيق حقوق إعادة التوزيع/,
  "empty placeholder reciter cards must not be displayed as playable library entries");
assert.match(activity, /OfflineQuranCatalog\.load\(this\)/);
assert.match(activity, /RecordingRightsStatus\.APPROVED/);
assert.match(activity, /OfflineQuranCatalog\.installApprovedTrack/);
assert.match(activity, /OfflineQuranPlaybackPolicy\.isAllowed/);
assert.match(activity, /MODE_QURAN -> Unit/);
assert.doesNotMatch(activity, /showSurahPickerDialog|applyReciterFilter|playQuran\(|QURAN_PLAY_MODE_/,
  'the retired remote Quran picker and streaming controls must remain removed');
assert.match(activity, /private fun renderRadio\(/);
assert.match(activity, /private fun renderLessons\(/);
assert.match(activity, /private fun renderIbtihalat\(/);
assert.match(activity, /private fun playStation\(/);
assert.match(activity, /private fun playLessons\(/);
assert.match(activity, /private fun playDevotional\(/);
assert.doesNotMatch(activity, /seekToPreviousMediaItem|seekToNextMediaItem|actionButton\\("السابق"|actionButton\\("التالي"|actionButton\\("إيقاف"/);
assert.match(activity, /private lateinit var seekBar: SeekBar/);
assert.match(activity, /private lateinit var volumeSeekBar: SeekBar/);
assert.match(activity, /controller\?\.volume = safePercent \/ 100f/);
assert.match(activity, /private fun updateVolumeUi\(\)/);
assert.doesNotMatch(activity, /openExternal|Intent\.ACTION_VIEW|sourceUrl|فتح فهرس السلسلة الأصلي|فتح صفحة المجموعة الصوتية/,
  "native audio does not expose source-page links that open outside the app");
assert.match(activity, /NativeMediaCatalog\.isAllowedMediaUrl/);
assert.match(catalog, /instanceFollowRedirects = false/);
assert.match(catalog, /connection\.contentLength\.toLong\(\)/);
assert.match(catalog, /total <= MAX_CATALOG_BYTES/);
assert.match(catalog, /fun isAllowedMediaUrl/);
assert.ok(gradle.includes("androidx.work:work-runtime-ktx:2.10.1"));
assert.ok(quranDownloadManager.includes("enqueueUniqueWork"));
assert.ok(quranDownloadManager.includes("ExistingWorkPolicy.KEEP"));
assert.ok(quranDownloadWorker.includes("class NativeQuranSurahDownloadWorker"));
assert.ok(quranDownloadWorker.includes("CoroutineWorker"));
assert.ok(quranDownloadWorker.includes("output.fd.sync()"));
assert.ok(quranDownloadWorker.includes("expectedSha256"));
assert.ok(quranV4Catalog.includes("https://api.mp3quran.net/v4"));
assert.ok(quranV4Catalog.includes("mp3quran-v4-cache.json"));
assert.ok(activity.includes("NativeQuranDownloadManager.enqueueSurahDownload"));
assert.ok(activity.includes("WorkManager.getInstance"));
assert.ok(activity.includes("Mp3QuranV4Catalog.resolveSurah"));
assert.match(service, /onAddMediaItems/);
assert.match(service, /Futures\.immediateFuture/);
assert.match(service, /OfflineQuranPlaybackPolicy\.isAllowed/);

assert.match(service, /ApprovedRedirectHttpDataSource\.Factory\(\)/,
  'the shared playback service constructs the guarded HTTP source');
assert.match(service, /DefaultDataSource\.Factory\(this, guardedHttpFactory\)/,
  'local Android sources still use DefaultDataSource while HTTP(S) uses the guard');
assert.match(service, /setMediaSourceFactory\(mediaSourceFactory\)/,
  'the guarded factory is installed in the actual ExoPlayer instance');
assert.match(redirectGuard, /instanceFollowRedirects = false/,
  'automatic platform redirects are disabled so every hop can be checked');
assert.match(redirectGuard, /NativeMediaRedirectPolicy\.resolveRedirect\(currentUrl, location\)/,
  'every redirect is checked before opening its destination');
assert.match(redirectGuard, /MAX_REDIRECTS = 5/,
  'redirect chains are bounded');
assert.match(redirectGuard, /isCrossHostHop[\s\S]*credentialHeader/,
  'authorization and cookie headers are not forwarded to a different host');
assert.match(redirectGuard, /dataSpec\.position[\s\S]*Range/,
  'seeking and byte-range playback remain supported');
assert.match(redirectGuard, /override fun read\(/);
assert.match(redirectGuard, /override fun close\(/);
assert.match(redirectGuard, /NativeMediaCatalog\.isAllowedMediaUrl\(dataSpec\.uri\.toString\(\)\)/,
  'the initial media URL is checked before the first request');
assert.match(activity, /NativeAudioArtwork\.badge/);
assert.match(activity, /NativeAudioPlayButton\(/);
assert.doesNotMatch(activity, /NativeRosePlayButton|devotionalRoseButtons|pendingRoseBloomKeys/);
assert.match(audioPlayButton, /class NativeAudioPlayButton/);
assert.match(audioPlayButton, /RippleDrawable/);
assert.match(audioPlayButton, /Path\(\)/);

assert.match(artwork, /private const val TULIP_ASSET = "audio\/tulip-cutout\.svg"/);
assert.match(artwork, /BitmapFactory\.decodeByteArray/);
assert.doesNotMatch(audioPlayButton, /anwar_rose|AnimatorSet|ObjectAnimator/);
assert.ok(exists('android/app/src/main/assets/audio/tulip-cutout.svg'),
  'the exact original tulip asset remains bundled for NativeAudioArtwork');
assert.equal(exists('android/app/src/main/java/com/anwar/mofakira/NativeRosePlayButton.kt'), false);
assert.equal(exists('android/app/src/main/res/drawable-nodpi/anwar_rose_closed.webp'), false);
assert.equal(exists('android/app/src/main/res/drawable-nodpi/anwar_rose_open.webp'), false);

for (const path of [
  'android/app/src/main/assets/audio/index.html',
  'android/app/src/main/assets/audio/app.css',
  'android/app/src/main/assets/audio/app.js',
  'android/app/src/main/assets/audio/royal-rose-closed.svg',
  'android/app/src/main/assets/audio/royal-rose-open.svg'
]) {
  assert.equal(exists(path), false, 'obsolete audio WebView asset is removed: ' + path);
}

assert.match(service, /class NativeMediaService : MediaSessionService\(\)/);
assert.match(service, /ExoPlayer\.Builder\(this\)/);
assert.match(service, /MediaSession\.Builder\(this, exoPlayer\)/);
assert.match(service, /persistPlaybackState\(\)/);
assert.match(service, /restorePlaybackState\(exoPlayer\)/);
assert.match(service, /KEY_POSITION/);
assert.match(service, /PERSIST_INTERVAL_MS = 15_000L/);
assert.match(service, /Deliberately do not call prepare\(\) or play\(\)/);
assert.match(service, /setHandleAudioBecomingNoisy\(true\)/);
assert.match(manifest, /android:name="\.playback\.NativeMediaService"[\s\S]*?android:foregroundServiceType="mediaPlayback"/);

assert.match(catalog, /https:\/\/www\.mp3quran\.net\/api\/v3\/radios\?language=ar/);
assert.match(catalog, /https:\/\/asmaki\.ma:8000\/radio\.mp3/);
assert.match(catalog, /https:\/\/archive\.org\/download\/20240309_20240309_1714/);
assert.match(catalog, /يا رب إن عظمت ذنوبي/);
assert.match(catalog, /أغيب وذو اللطائف لا يغيب/);
for (const id of ['tawhid','wasitiyya','dawa','usul','usul2','qawaid','nawqid','kashf','masail','usulIman','usulAqaid','kabair','sharia','maarij','jawhara']) {
  assert.ok(catalog.includes('"' + id + '"'), 'native audio catalog preserves lesson series ' + id);
}

assert.doesNotMatch(notebook, /radioToolbarButton = toolbarIconButton|private fun toggleRadioPlayback/,
  "the saved-works screen does not duplicate the main radio gateway");
assert.match(nativeHome, /HomeGlyph\.RADIO/);
assert.match(nativeHome, /تشغيل الإذاعة مباشرة/);
assert.match(main, /onOpenRadio = \{ open\(NativeRadioQuickLaunchActivity::class\.java\) \}/);
assert.match(radioLauncher, /NativeMediaCatalog\.quickRadioStation\(\)/);
assert.match(catalog, /fun quickRadioStation\(\): LiveStation/);
assert.match(catalog, /quickRadioStation\(\)[\s\S]*?https:\/\/asmaki\.ma:8000\/radio\.mp3/);
assert.match(radioLauncher, /player\.setMediaItem\(item\)/);
assert.match(radioLauncher, /player\.prepare\(\)/);
assert.match(radioLauncher, /player\.play\(\)/);
assert.match(radioLauncher, /finish\(\)/,
  "the main radio shortcut starts native playback directly without opening a separate screen");

assert.match(main, /NativeHomeScreen\(/);
assert.match(main, /NativeAudioActivity::class\.java/);
assert.match(nativeHome, /onOpenAudio/);
assert.doesNotMatch(nativeHome + main, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.doesNotMatch(manifest, /LegacyWebActivity/);
assert.equal(fs.existsSync(legacyActivityPath), false,
  'the retired generic WebView activity must not remain in the Android app');

console.log('Native Media3 audio is fully native: Quran, radio, lessons, devotional playback, tulip, compact Android play/pause, seek and volume controls; rose artwork and audio WebView resources are retired.');
