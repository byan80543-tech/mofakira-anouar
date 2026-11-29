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
assert.match(screen, /context\\.assets\\.open\\(assetPath\\)/,
  'audio is read from the installed APK assets');
assert.match(screen, /cachedAudio\\.outputStream\\(\\)/,
  'audio is copied to app-private cache to support compressed APK assets');
assert.match(screen, /player\\.setDataSource\\(cachedAudio\\.absolutePath\\)/);

