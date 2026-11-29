import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const screen = read('ANDROID-TASBIH/app/src/main/java/com/anouar/mofakira/tasbih/TasbihScreen.kt');
const manifest = read('ANDROID-TASBIH/app/src/main/AndroidManifest.xml');
const gradle = read('ANDROID-TASBIH/app/build.gradle.kts');
const buildWorkflow = read('.github/workflows/android-tasbih-build.yml');
const appCore = read('app-core.js');
const html = read('index.html');

assert.match(screen, /TasbihBottomNavigationBar\(/, 'the approved five-action footer is part of the native screen');
for (const label of ['القرآن', 'إذاعة', 'التسبيح بالصوت', 'مفكرتي']) {
  assert.ok(screen.includes(label), 'footer contains ' + label);
}
for (const icon of ['Icons.Default.MenuBook', 'Icons.Default.Radio', 'Icons.Default.Add', 'Icons.Default.Mic', 'Icons.Default.EditNote']) {
  assert.ok(screen.includes(icon), 'footer contains icon ' + icon);
}
assert.match(screen, /onNotebook\s*=\s*\{/);
assert.match(screen, /showNoteEditor\s*=\s*true/);
assert.match(screen, /contentDescription\s*=\s*"فتح المفكرة"/);
assert.match(screen, /Text\("السبحة"/);
assert.match(screen, /TasbihClock\(/);
assert.match(screen, /for \(index in 0 until 33\)/, 'the analog dial retains the 33-bead ring');
assert.doesNotMatch(screen, /Text\(\s*"مدة الجلسة:/, 'the old timer instruction is not shown on the main screen');
assert.doesNotMatch(screen, /Text\(\s*"العدد الوارد:/, 'the old metadata sentence is not shown on the main screen');
assert.doesNotMatch(screen, /Text\(\s*voiceMessage/, 'the voice status paragraph is removed from the footer');

assert.match(screen, /SpeechRecognizer\.createOnDeviceSpeechRecognizer\(context\)/, 'voice only creates the on-device recognizer');
assert.match(screen, /checkRecognitionSupport\(/, 'Android 13+ checks the installed model capability before starting');
assert.match(screen, /installedOnDeviceLanguages/, 'installed offline language models are preferred');
assert.match(screen, /supportedOnDeviceLanguages/, 'supported-but-missing offline models can be prepared');
assert.match(screen, /triggerModelDownload\(/, 'the system may prepare a missing Arabic model');
assert.match(screen, /EXTRA_PREFER_OFFLINE/);
assert.doesNotMatch(screen, /SpeechRecognizer\.createSpeechRecognizer\(context\)/, 'there is no online recognizer fallback');

assert.match(screen, /anwarService/);
assert.match(screen, /appendQueryParameter\("anwarService", service\)/);
assert.match(screen, /https:\/\/mofakira-anouar\.pages\.dev\/mofakira-anouar\//);
assert.doesNotMatch(manifest, /android\.permission\.INTERNET/, 'standalone tasbih remains without app internet permission');
assert.match(manifest, /android\.permission\.RECORD_AUDIO/);

assert.match(appCore, /new URLSearchParams\(window\.location\.search\)\.get\('anwarService'\)/);
assert.match(appCore, /requestedService==='quran'\|\|requestedService==='radio'/);
assert.match(appCore, /button\.dataset\.anwarService===requestedService/);
assert.match(appCore, /requestedButton\.click\(\)/);
assert.match(appCore, /cleanUrl\.searchParams\.delete\('anwarService'\)/);
assert.match(html, /id="anwarQuranPage"/);
assert.match(html, /id="anwarRadioPage"/);

assert.match(gradle, /versionCode = 2/);
assert.match(gradle, /versionName = "1\.3"/);
assert.match(buildWorkflow, /versionCode='2' versionName='1\.3'/);
assert.ok((buildWorkflow.match(/tasbihatak-v1\.3-api34-debug/g) || []).length >= 2,
  'APK upload and emulator download use the same 1.3 artifact name');

console.log('PASS Tasbihatak 1.3 reference layout, five-action toolbar, Quran/radio deep links, no-cloud voice path and package version.');
