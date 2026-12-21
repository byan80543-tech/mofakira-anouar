import fs from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const exists = (path) => fs.existsSync(new URL('../' + path, import.meta.url));
const testPath = new URL(import.meta.url).pathname;
const syntax = spawnSync(process.execPath, ['--check', testPath], { encoding: 'utf8' });
assert.equal(syntax.status, 0, 'audio WebView retirement test must parse: ' + (syntax.stderr || syntax.stdout));

const manifest = read('android/app/src/main/AndroidManifest.xml');
const gate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const nativeHome = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const main = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const nativeAudio = read('android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt');
const nativeArtwork = read('android/app/src/main/java/com/anwar/mofakira/NativeAudioArtwork.kt');
const nativeRose = read('android/app/src/main/java/com/anwar/mofakira/NativeRosePlayButton.kt');
const mediaService = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt');
const radioLauncher = read('android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt');
const mediaCatalog = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt');
const legacyActivityPath = new URL('../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt', import.meta.url);

assert.doesNotMatch(manifest, /NativeAudioWebActivity/,
  'the dedicated audio WebView activity is no longer registered');
assert.doesNotMatch(gate, /NativeAudioWebActivity/,
  'the religious gateway has no route to the retired audio WebView');
assert.doesNotMatch(gate, /NativeAudioActivity|NativeAudioWebActivity|القرآن الكريم|الإذاعات/,
  'the Tasbih wall does not duplicate Quran, radio or audio lesson destinations');
assert.ok(nativeHome.includes('label = "القرآن الكريم والإذاعات"'));
assert.match(nativeHome, /HomeHeaderAction\([\s\S]*?icon = Icons\.Filled\.Radio,[\s\S]*?label = "القرآن الكريم والإذاعات",[\s\S]*?onClick = onOpenAudio[\s\S]*?\)/);
assert.ok(main.includes("onOpenAudio = { startRadioQuickLaunch() }"),
  "one tap on the home radio icon launches radio playback directly");
assert.ok(main.includes("Intent(this, NativeRadioQuickLaunchActivity::class.java)"));
assert.ok(radioLauncher.includes("NativeMediaCatalog.quickRadioStation()"));
assert.ok(radioLauncher.includes("player.setMediaItem(item)"));
assert.ok(radioLauncher.includes("player.prepare()"));
assert.ok(radioLauncher.includes("player.play()"));
assert.ok(radioLauncher.includes("finish()"));
assert.ok(mediaCatalog.includes('LiveStation("إذاعة زين بلادي للقرآن الكريم", "https://asmaki.ma:8000/radio.mp3")'),
  "one-tap radio remains the single Zain Biladi Quran station");
assert.doesNotMatch(main, /onOpenAudio = \\{ openAudio\\(NativeAudioActivity\\.MODE_QURAN\\) \\}/,
  "the radio icon must not open the Quran reciter and surah picker");

assert.equal(
  exists('android/app/src/main/java/com/anwar/mofakira/NativeAudioWebActivity.kt'),
  false,
  'the obsolete audio WebView Activity source has been deleted'
);
for (const path of [
  'android/app/src/main/assets/audio/index.html',
  'android/app/src/main/assets/audio/app.css',
  'android/app/src/main/assets/audio/app.js'
]) {
  assert.equal(exists(path), false, 'obsolete WebView audio asset is deleted: ' + path);
}

assert.ok(exists('android/app/src/main/assets/audio/royal-rose-closed.svg'),
  'the closed rose is a local vector asset rendered by the native Android audio control');
assert.ok(exists('android/app/src/main/assets/audio/royal-rose-open.svg'),
  'the open rose is a local vector asset rendered by the native Android audio control');

assert.doesNotMatch(nativeAudio, /WebView|JavascriptInterface|WebViewClient|android\.webkit/,
  'the native audio Activity contains no browser surface or JavaScript bridge');
assert.match(nativeAudio, /MediaController\.Builder\(this, token\)\.buildAsync\(\)/);
assert.match(nativeAudio, /NativeMediaService::class\.java/);
assert.match(nativeAudio, /volumeSeekBar = SeekBar\(this\)/);
assert.match(nativeAudio, /seekToNextMediaItem/);
assert.match(nativeAudio, /seekToPreviousMediaItem/);
assert.match(nativeAudio, /private fun renderQuran\(/);
assert.match(nativeAudio, /private fun renderRadio\(/);
assert.match(nativeAudio, /private fun renderLessons\(/);
assert.match(nativeAudio, /private fun renderIbtihalat\(/);

assert.match(nativeArtwork, /TULIP_ASSET = "audio\/tulip-cutout\.svg"/,
  'the exact original tulip is retained as the native list artwork');
assert.ok(exists('android/app/src/main/assets/audio/tulip-cutout.svg'));
assert.match(nativeRose, /SVG\.getFromAsset\(context\.applicationContext\.assets, assetName\)/);
assert.match(nativeRose, /renderToPicture\(96, 96\)/);
assert.match(nativeRose, /Canvas\(bitmap\)\.drawPicture\(picture\)/);
assert.ok(exists('android/app/src/main/assets/audio/royal-rose-closed.svg'));
assert.equal(exists('android/app/src/main/res/drawable-nodpi/anwar_rose_closed.png'), false);
assert.ok(exists('android/app/src/main/assets/audio/royal-rose-open.svg'));
assert.equal(exists('android/app/src/main/res/drawable-nodpi/anwar_rose_open.png'), false);

assert.match(mediaService, /class NativeMediaService : MediaSessionService/);
assert.match(mediaService, /persistPlaybackState\(\)/);
assert.match(mediaService, /restorePlaybackState\(exoPlayer\)/);

assert.doesNotMatch(manifest, /LegacyWebActivity/,
  'the full PWA home is no longer registered inside Android');
assert.equal(exists(legacyActivityPath), false,
  'the general legacy WebView activity source has been retired with the new native home');

const audioAssetNames = fs.readdirSync(new URL('../android/app/src/main/assets/audio/', import.meta.url)).sort();
assert.deepEqual(audioAssetNames, ['royal-rose-closed.svg', 'royal-rose-open.svg', 'tulip-cutout.svg'],
  'the audio assets folder retains only the local SVG artwork consumed by native Android');

console.log('Dedicated audio WebView and HTML shell retired; native Media3 audio and original tulip/rose artwork retained. The legacy full-screen WebView route is retired.');
