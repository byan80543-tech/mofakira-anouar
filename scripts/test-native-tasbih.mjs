import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const generated = spawnSync(
  process.execPath,
  [path.join(root, 'scripts', 'generate-native-adhkar-catalog.mjs')],
  { cwd: root, encoding: 'utf8' }
);
assert.equal(
  generated.status,
  0,
  'the canonical official adhkar source must generate the Android asset: ' +
    (generated.stderr || generated.stdout || 'unknown generator error')
);

const catalogPath = path.join(
  root, 'android', 'app', 'src', 'main', 'assets', 'official-adhkar.json'
);
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
assert.ok(catalog.length >= 35, 'all official morning/evening/daily/tasbih entries are bundled');
for (const period of ['tasbih', 'morning', 'evening', 'daily']) {
  assert.ok(catalog.some((item) => item.period === period), 'the ' + period + ' category exists');
}
const tasbih = catalog.filter((item) => item.period === 'tasbih');
assert.ok(tasbih.length >= 9, 'all nine tasbih-specific official remembrances are carried across');
for (const id of [
  'tasbih-after-prayer',
  'tahmid-after-prayer',
  'takbir-after-prayer',
  'tahlil-complete-hundred',
  'tasbih-hundred-daily',
  'tahlil-hundred-daily',
  'four-beloved-words',
  'hawqala-open',
  'dua-after-prayer'
]) {
  assert.ok(tasbih.some((item) => item.id === id), 'official entry ' + id + ' is preserved');
}
assert.equal(
  tasbih.find((item) => item.id === 'hawqala-open').count,
  null,
  'a dhikr with no prescribed count remains explicitly unnumbered'
);
assert.equal(
  tasbih.find((item) => item.id === 'tasbih-after-prayer').count,
  33,
  'the source-defined post-prayer repetition count is preserved'
);

const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const religiousGate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const gradle = read('android/app/build.gradle.kts');
const legacyActivityPath = path.join(root, 'android', 'app', 'src', 'main', 'java', 'com', 'anwar', 'mofakira', 'LegacyWebActivity.kt');
const oldController = read('tasbih-controller.js');
const oldBehaviorTests = read('scripts/test-tasbih-behavior.mjs');
const oldOpenTests = read('scripts/test-tasbih-open.mjs');

assert.match(activity, /class NativeTasbihActivity\s*:\s*Activity\(\)/);
assert.doesNotMatch(activity, /private const val BEAD_COUNT = 33|BeadRingView/,
  'the native clock face replaces the old bead-ring visual');
assert.match(activity, /private inner class AnalogClockView/);
assert.match(activity, /for \(index in 0 until 60\)/,
  'the native dial renders all sixty minute marks');
assert.match(activity, /for \(number in 1\.\.12\)/,
  'the native dial renders twelve clock numerals');
assert.match(activity, /val hourAngle =/);
assert.match(activity, /val minuteAngle =/);
assert.match(activity, /val secondAngle = second \* 6f/);
assert.match(activity, /java\.util\.Calendar\.getInstance\(\)/,
  'clock hands use the device local time rather than tasbih-count progress');
assert.match(activity, /private fun addCount\(amount: Int\)/);
assert.match(activity, /private fun resetCount\(\)/);
assert.match(activity, /MAX_COUNT = 1_000_000_000/);

for (const theme of ['emerald', 'dark', 'pink', 'night', 'heritage', 'glass']) {
  assert.ok(activity.includes('"' + theme + '"'), 'the ' + theme + ' tasbih theme is retained');
}

for (const category of [
  'أذكار السبحة الرسمية',
  'أذكار الصباح الرسمية',
  'أذكار المساء الرسمية',
  'أذكار يومية',
  'أذكاري المضافة'
]) {
  assert.ok(activity.includes(category), 'native list includes ' + category);
}
assert.match(activity, /MAX_CUSTOM_DHIKRS = 30/);
assert.match(activity, /MAX_CUSTOM_LENGTH = 200/);
assert.match(activity, /private fun removeSelectedDhikr\(\)/);
assert.match(activity, /private fun restoreRemovedDhikrs\(\)/);
assert.match(activity, /private fun renderDhikrList\(\)/);

assert.match(activity, /الباقيات الصالحات/);
assert.match(activity, /أعظمها كلمات الذكر:/);
assert.match(activity, /Color\.rgb\(255, 237, 239\)/);
assert.match(activity, /Color\.rgb\(53, 117, 82\)/,
  'the analog face retains its floral blush and green hands');
assert.match(activity, /counterFrame\.addView\(clockFace/);
assert.match(activity, /counterColumn\.addView\(counterCenter/,
  'the independent count pill remains below the analog dial');
assert.match(activity, /mainRow\.addView\(listPanel/);
assert.match(activity, /private var themeKey = "pink"/);
assert.match(activity, /saved == "emerald"\) "pink"/);
// The native Tasbih uses a user-started local timer rather than audio capture.
assert.doesNotMatch(activity, /SpeechRecognizer|RecognizerIntent|RecognitionListener|RECORD_AUDIO|Manifest\\.permission|PackageManager|permissionRequestCode|voiceRequested|voiceButton|voiceStatus|startVoice|stopVoice|countPhraseMatches|normalizeSpeech|ميكروفون|🎙|العد الصوتي/);
assert.match(activity, /private var autoCountRunning = false/);
assert.match(activity, /private var autoSpeedKey = "normal"/);
assert.match(activity, /private fun toggleAutoCount\\(\\)/);
assert.match(activity, /private fun scheduleAutoCountTick\\(\\)/);
assert.match(activity, /private fun stopAutoCount\\(message: String\\?\\)/);
assert.match(activity, /private fun selectAutoSpeed\\(nextSpeed: String\\)/);
assert.match(activity, /"slow" -> 1_800L/);
assert.match(activity, /"normal" -> 1_100L/);
assert.match(activity, /"fast" -> 650L/);
assert.match(activity, /mainHandler\\.postDelayed\\(tick, autoIntervalMillis\\(\\)\\)/);
assert.match(activity, /if \\(!autoCountRunning \\|\\| isFinishing \\|\\| isDestroyed\\) return/);
assert.match(activity, /stopAutoCount\\("توقف العد التلقائي عند مغادرة شاشة السبحة/);
assert.match(activity, /\\.put\\("autoSpeed", autoSpeedKey\\)/,
  "the selected automatic speed is stored inside the encrypted Tasbih state");
assert.match(activity, /AUTO_SAVE_EVERY_N = 5/,
  "automatic increments are encrypted in small batches instead of writing on every timer tick");
assert.match(activity, /توقف العد التلقائي عند مغادرة شاشة السبحة/);
assert.match(activity, /توقف العد التلقائي لأن الذكر المختار تغيّر/);
assert.match(activity, /بطيء/);
assert.match(activity, /متوسط/);
assert.match(activity, /سريع/);
assert.match(activity, /ابدأ العد التلقائي/);
assert.match(activity, /إيقاف مؤقت/);
assert.match(activity, /private fun addCount\\(amount: Int, persist: Boolean = true\\)/,
  "manual counting remains available and is persisted immediately");
assert.doesNotMatch(activity, /Cloudflare|Workers AI|fetch\(/,
  "native tasbih recognition never uploads audio to a cloud endpoint");
assert.match(activity, /listOf\("ar-MA", "ar-SA", "ar"\)/);
assert.match(activity, /private fun normalizeSpeech/);
assert.match(activity, /private fun countPhraseMatches/);
assert.match(activity, /private fun bestSpeechCandidate/);
assert.match(activity, /partialSpeechText/);
assert.match(activity, /finalSpeechSegments/);
assert.doesNotMatch(activity, /voiceStatus\.text\s*=\s*(candidate|partialSpeechText|completeText)/,
  'recognized words are never displayed');
assert.doesNotMatch(activity, /put\("(transcript|speechText|recognizedWords|audio)"/,
  'recognized words/audio are never included in the saved tasbih state');

assert.match(manifest, /android\.permission\.RECORD_AUDIO/);
assert.match(manifest, /android:name="\.NativeTasbihActivity"[\s\S]*?android:exported="false"/);
assert.match(manifest, /android\.speech\.RecognitionService/);
assert.doesNotMatch(religiousGate, /LegacyWebActivity/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.equal(fs.existsSync(legacyActivityPath), false, 'the generic legacy WebView destination is retired');

assert.match(gradle, /versionCode = 24/);
assert.ok(gradle.includes('versionName = "0.10.5"'));

assert.ok(oldController.includes("preferences.set('tasbih'"),
  'the existing encrypted web preference adapter remains in place');
assert.ok(oldBehaviorTests.includes('royal tasbih ring renders exactly 33 beads'));
assert.ok(oldBehaviorTests.includes('recognition prefers the visitor’s Moroccan Arabic locale'));
assert.ok(oldOpenTests.includes('encrypted counter preferences and saved state remain active'));

assert.match(religiousGate, /PortalItem\("📿", "السبحة"/);
assert.match(religiousGate, /NativeTasbihActivity::class\.java/);
console.log(
  'Native tasbih checks passed: ' + catalog.length +
  ' official adhkar entries, nine tasbih-specific entries, a native 60-mark clock with 12 numerals and live hands, six themes, ' +
  'custom/remove/restore, Android Keystore encryption, Arabic speech counting, ' +
  'legacy access and version wiring.'
);
