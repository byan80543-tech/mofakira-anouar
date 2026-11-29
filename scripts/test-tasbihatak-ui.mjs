import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const screen = read('ANDROID-TASBIH/app/src/main/java/com/anouar/mofakira/tasbih/TasbihScreen.kt');
const manifest = read('ANDROID-TASBIH/app/src/main/AndroidManifest.xml');
const gradle = read('ANDROID-TASBIH/app/build.gradle.kts');
const buildWorkflow = read('.github/workflows/android-tasbih-build.yml');

assert.match(screen, /TasbihBottomNavigationBar\(/);
for (const label of ['القرآن', 'إذاعة', 'التسبيح بالصوت', 'الأذان']) {
  assert.ok(screen.includes(label), 'footer includes ' + label);
}
for (const icon of ['Icons.Default.MenuBook', 'Icons.Default.Radio', 'Icons.Default.Add', 'Icons.Default.Mic', 'Icons.Default.VolumeUp']) {
  assert.ok(screen.includes(icon), 'footer includes ' + icon);
}
assert.equal((screen.match(/Icons\.Default\.Radio/g) || []).length, 1,
  'only one radio icon remains; there is no duplicate radio shortcut');
assert.doesNotMatch(screen, /Icons\.Default\.EditNote|مفكرتي/,
  'the duplicate notebook icon and label are removed');
assert.match(screen, /contentDescription = "فتح المفكرة"/,
  'the green plus is the only notebook shortcut');
assert.match(screen, /onNotebook:\s*\(\)\s*->\s*Unit/);
assert.match(screen, /clickable\(onClick = onNotebook\)/,
  'the plus opens the local notebook editor');
assert.match(screen, /showNoteEditor = true/);
assert.doesNotMatch(screen, /openAnwarService|mofakira-anouar\.pages\.dev|Intent\(Intent\.ACTION_VIEW/,
  'the Quran, radio and adhan shortcuts never open a web page or another activity');

assert.match(screen, /private val localQuranTracks = listOf/);
for (const asset of ['quran/al-ikhlas.mp3', 'quran/al-fil.mp3', 'quran/al-adiyat.mp3', 'adhan/beautiful-adhan.ogg']) {
  assert.ok(screen.includes(asset), 'screen references bundled audio ' + asset);
}
assert.match(screen, /context\.assets\.open\(assetPath\)/,
  'audio is read from the installed APK assets');
assert.match(screen, /cachedAudio\.outputStream\(\)/,
  'audio is copied to app-private cache to support compressed APK assets');
assert.match(screen, /player\.setDataSource\(cachedAudio\.absolutePath\)/);
assert.match(screen, /player\.prepareAsync\(\)/);
assert.match(screen, /mode == "radio"/);
assert.match(screen, /playLocalAudio\(nextTrack\.assetPath, nextTrack\.title, "radio", nextIndex\)/,
  'the radio continuously advances through its bundled Quran playlist');
assert.match(screen, /fun toggleQuranPlayback\(\)/,
  'the Quran icon directly starts the local Quran track');
assert.match(screen, /onQuran = \{ toggleQuranPlayback\(\) \}/);
assert.doesNotMatch(screen, /showQuranPicker|تلاوات قرآنية محلية/,
  'Quran playback does not open a selection page or dialog');
assert.match(screen, /fun toggleAdhanPlayback\(\)/);
assert.match(screen, /playLocalAudio\(LOCAL_ADHAN_ASSET, "الأذان", "adhan"\)/);
assert.match(screen, /fun toggleAudioPause\(\)/);
assert.match(screen, /audioTitle\.isNotBlank\(\)/,
  'the inline player controls are shown while audio is loaded');
assert.match(screen, /DisposableEffect\(context\)[\s\S]*?currentPlayer\?\.release\(\)/,
  'the local player is released with the screen lifecycle');

assert.match(screen, /SpeechRecognizer\.createSpeechRecognizer\(context\)/,
  'Arabic speech uses the configured Android speech provider');
assert.match(screen, /beginArabicRecognition\(service, "ar"\)/,
  'recognition starts with the generic Arabic language tag');
for (const locale of ['ar-SA', 'ar-MA', 'ar-EG']) {
  assert.ok(screen.includes('"' + locale + '"'), 'Arabic fallback locale exists: ' + locale);
}
assert.match(screen, /EXTRA_PREFER_OFFLINE, false/);
assert.match(manifest, /android\.permission\.RECORD_AUDIO/);
assert.doesNotMatch(manifest, /android\.permission\.INTERNET/,
  'standalone Tasbihatak does not receive a general internet permission');

assert.match(screen, /Text\("السبحة"/);
assert.match(screen, /TasbihClock\(/);
assert.match(screen, /for \(index in 0 until 33\)/, 'the analog clock retains its 33-bead ring');
assert.match(gradle, /versionCode = 3/);
assert.match(gradle, /versionName = "1\.4"/);
assert.match(buildWorkflow, /versionCode='3' versionName='1\.4'/);
assert.ok((buildWorkflow.match(/tasbihatak-v1\.4-api34-debug/g) || []).length >= 2,
  'APK upload and emulator download both use the v1.4 artifact name');

for (const [file, bytes, sha] of [
  ['al-ikhlas.mp3', '622806', 'db0fe8de509822f65de92d9af52a3a97aac46bda'],
  ['al-fil.mp3', '1440492', '2f4026c9f53d1f557f71f508fa5f2c8ee8074f2d'],
  ['al-adiyat.mp3', '2384645', '58c93ac44cfcc4380198747def181b63204be019']
]) {
  assert.ok(buildWorkflow.includes(bytes), 'build verifies byte length for ' + file);
  assert.ok(buildWorkflow.includes(sha), 'build verifies SHA-1 for ' + file);
}
assert.ok(buildWorkflow.includes('assets/adhan/beautiful-adhan.ogg'));
assert.ok(buildWorkflow.includes('a1fa4fd942401922c5c3301816384aae86956522'),
  'the verified CC0 adhan is copied into the standalone APK');

console.log('PASS Tasbihatak 1.4: five internal actions, plus-only notebook, direct Quran playback, local Quran radio and adhan, Arabic speech fallback and audio integrity.');
