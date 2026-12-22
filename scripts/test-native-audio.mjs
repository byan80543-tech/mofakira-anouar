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
const roseButton = read('android/app/src/main/java/com/anwar/mofakira/NativeRosePlayButton.kt');
const service = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt');
const catalog = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt');
const nativeHome = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const radioLauncher = read('android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt');
const main = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const legacyActivityPath = new URL('../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt', import.meta.url);

assert.match(gradle, /versionCode = 31/);
assert.match(gradle, /versionName = "0.10.12"/);
assert.match(gradle, /androidx\.media3:media3-exoplayer:1\.11\.1/);
assert.match(gradle, /androidx\.media3:media3-session:1\.11\.1/);
assert.match(rootGradle, /org\.jetbrains\.kotlin\.android.*2\.3\.21/);
assert.match(manifest, /FOREGROUND_SERVICE_MEDIA_PLAYBACK/);
assert.match(manifest, /android:name="\.NativeAudioActivity"[\s\S]*?android:exported="false"/);
assert.match(manifest, /android:name="\.NativeRadioQuickLaunchActivity"/);
assert.match(radioLauncher, /class NativeRadioQuickLaunchActivity : Activity\(\)/);
assert.match(radioLauncher, /NativeMediaCatalog\.quickRadioStation\(\)/);
assert.match(radioLauncher, /player\.setMediaItem\(item\)/);
assert.match(radioLauncher, /player\.prepare\(\)/);
assert.match(radioLauncher, /player\.play\(\)/);
assert.match(radioLauncher, /finish\(\)/);
assert.doesNotMatch(radioLauncher, /setContentView|NativeAudioActivity::class\.java/,
  'the retained native radio quick-launch path starts Media3 directly without a radio screen');
assert.doesNotMatch(manifest, /NativeAudioWebActivity/,
  'the retired audio WebView activity is no longer registered');
assert.equal(
  exists('android/app/src/main/java/com/anwar/mofakira/NativeAudioWebActivity.kt'),
  false,
  'the dedicated audio WebView source file is removed'
);

assert.doesNotMatch(gate, /NativeAudioActivity|NativeAudioWebActivity|القرآن الكريم|الإذاعات/,
  "the religious wall no longer duplicates Quran, radio or lesson destinations");
assert.ok(nativeHome.includes('label = "القرآن الكريم والإذاعات"'));
assert.match(nativeHome, /HomeHeaderAction\([\s\S]*?icon = Icons\.Filled\.Radio,[\s\S]*?label = "القرآن الكريم والإذاعات",[\s\S]*?onClick = onOpenAudio[\s\S]*?\)/);
assert.ok(main.includes("onOpenAudio = { startRadioQuickLaunch() }"),
  "the home radio icon uses the one-tap Quran radio launcher");
assert.match(main, /private fun startRadioQuickLaunch\(\) \{[\s\S]*?Intent\(this, NativeRadioQuickLaunchActivity::class\.java\)/);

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
assert.match(activity, /private fun showSurahPickerDialog\(/);
assert.match(activity, /private fun applyReciterFilter\(/);
assert.match(activity, /private fun renderRadio\(/);
assert.match(activity, /private fun renderLessons\(/);
assert.match(activity, /lessonList\.adapter = object : ArrayAdapter<String>/,
  "lesson lists use native Android row layouts rather than the tulip artwork");
assert.match(activity, /R\.drawable\.ic_play_arrow/,
  "each lesson row uses the packaged native Android play vector");
assert.match(activity, /AnwarNativeViewStyle\.iconButton/,
  "lesson playback uses an accessible Android ImageButton");
assert.doesNotMatch(activity, /style = TulipRowStyle\.LESSON/);
assert.doesNotMatch(nativeHome, /audioExpanded|خيارات القرآن الكريم|HomeServiceItem\("القرآن الكريم"\)/,
  "the single radio icon has no secondary arrow or popup menu");
assert.match(activity, /private fun renderIbtihalat\(/);
assert.match(activity, /private fun playQuran\(/);
assert.match(activity, /private fun playStation\(/);
assert.match(activity, /private fun playLessons\(/);
assert.match(activity, /private fun playDevotional\(/);
assert.match(activity, /seekToPreviousMediaItem/);
assert.match(activity, /seekToNextMediaItem/);
assert.match(activity, /private lateinit var seekBar: SeekBar/);
assert.match(activity, /private lateinit var volumeSeekBar: SeekBar/);
assert.match(activity, /controller\?\.volume = safePercent \/ 100f/);
assert.match(activity, /private fun updateVolumeUi\(\)/);
assert.match(activity, /private fun openExternal\(url: String\)/,
  'native audio keeps the approved source-opening action without a JavaScript bridge');
assert.match(activity, /NativeAudioArtwork\.badge/);
assert.match(activity, /NativeRosePlayButton\(/);

assert.match(artwork, /private const val TULIP_ASSET = "audio\/tulip-cutout\.svg"/);
assert.match(artwork, /BitmapFactory\.decodeByteArray/);
assert.match(roseButton, /SVG\.getFromAsset\(context\.applicationContext\.assets, assetName\)/);
assert.match(roseButton, /renderToPicture\(96, 96\)/);
assert.match(roseButton, /Canvas\(bitmap\)\.drawPicture\(picture\)/);
assert.match(gradle, /com\.caverock:androidsvg-aar:1\.4/);
assert.ok(exists('android/app/src/main/assets/audio/tulip-cutout.svg'),
  'the exact original tulip asset remains bundled for NativeAudioArtwork');
assert.ok(exists('android/app/src/main/assets/audio/royal-rose-closed.svg'));
assert.ok(exists('android/app/src/main/assets/audio/royal-rose-open.svg'));
assert.equal(exists('android/app/src/main/res/drawable-nodpi/anwar_rose_closed.png'), false);
assert.equal(exists('android/app/src/main/res/drawable-nodpi/anwar_rose_open.png'), false);

for (const path of [
  'android/app/src/main/assets/audio/index.html',
  'android/app/src/main/assets/audio/app.css',
  'android/app/src/main/assets/audio/app.js'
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
assert.match(service, /AnwarEncryptedStore\.readPreferencesJson/);
assert.match(service, /AnwarEncryptedStore\.write/);
assert.match(service, /STORAGE_NAMESPACE = "native-media-session-v1"/);
assert.match(service, /setCallback\(object : MediaSession\.Callback/);
assert.match(service, /normalizeQueueSnapshot/);
assert.match(service, /NativeShadowSignal\.VAULT_INTEGRITY_REJECTED/);
assert.doesNotMatch(service, /getSharedPreferences\(PREFS/);
assert.match(service, /setHandleAudioBecomingNoisy\(true\)/);
assert.match(manifest, /android:name="\.playback\.NativeMediaService"[\s\S]*?android:foregroundServiceType="mediaPlayback"/);

assert.match(catalog, /https:\/\/www\.mp3quran\.net\/api\/v3\/reciters\?language=ar/);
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
assert.match(nativeHome, /Icons\.Filled\.Radio/);
assert.match(nativeHome, /القرآن الكريم والإذاعات/);
assert.doesNotMatch(main, /onOpenAudio = \{ openAudio\(NativeAudioActivity\.MODE_QURAN\) \}/,
  'the home radio icon must not open the Quran reciter and surah selection screen');
assert.match(radioLauncher, /NativeMediaCatalog\.quickRadioStation\(\)/);
assert.match(catalog, /fun quickRadioStation\(\): LiveStation/);
assert.match(catalog, /quickRadioStation\(\)[\s\S]*?https:\/\/asmaki\.ma:8000\/radio\.mp3/);
assert.match(radioLauncher, /player\.setMediaItem\(item\)/);
assert.match(radioLauncher, /player\.prepare\(\)/);
assert.match(radioLauncher, /player\.play\(\)/);
assert.match(radioLauncher, /finish\(\)/,
  "the standalone native quick-launch path exits after handing playback to the shared MediaSession");

assert.match(main, /NativeHomeScreen\(/);
assert.ok(main.includes("NativeRadioQuickLaunchActivity::class.java"),
  "the home screen starts radio through its invisible native quick launcher");
assert.match(nativeHome, /onOpenAudio/);
assert.doesNotMatch(nativeHome + main, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.doesNotMatch(manifest, /LegacyWebActivity/);
assert.equal(fs.existsSync(legacyActivityPath), false,
  'the retired generic WebView activity must not remain in the Android app');

console.log('Native Media3 audio is fully native: Quran, radio, lessons, devotional playback, tulip, native rose, seek and volume controls; audio WebView resources are retired.');
