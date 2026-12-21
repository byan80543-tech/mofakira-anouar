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
const androidPalette = read('android/app/src/main/java/com/anwar/mofakira/AnwarAndroidPalette.kt');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const religiousGate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const lessonsQuickLaunch = read('android/app/src/main/java/com/anwar/mofakira/NativeLessonsQuickLaunchActivity.kt');
const gradle = read('android/app/build.gradle.kts');
const mediaCatalog = read('android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt');
const legacyActivityPath = path.join(root, 'android', 'app', 'src', 'main', 'java', 'com', 'anwar', 'mofakira', 'LegacyWebActivity.kt');
const oldController = read('tasbih-controller.js');
const oldBehaviorTests = read('scripts/test-tasbih-behavior.mjs');
const oldOpenTests = read('scripts/test-tasbih-open.mjs');

assert.match(activity, /class NativeTasbihActivity\s*:\s*Activity\(\)/);
assert.match(activity, /private const val TASBIH_BEAD_COUNT = 33/);
assert.match(activity, /for \(index in 0 until TASBIH_BEAD_COUNT\)/);
assert.match(activity, /private fun drawAqeeqBeads/);
assert.match(activity, /RadialGradient/);
assert.match(activity, /val activeCount = when/);
assert.doesNotMatch(activity, /BeadRingView/);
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
assert.match(activity, /rounded\(palette\.surface, 24, palette\.border, 1\)/);
assert.match(activity, /palette\.surface/);
assert.match(activity, /palette\.accent/);
assert.doesNotMatch(activity, /drawTulip|flowerPaint|leafPaint|Color\.rgb\(255, 237, 239\)/,
  'the clock no longer carries the tulip/blush web decoration');
assert.match(activity, /counterFrame\.addView\(clockFace/);
assert.match(activity, /counterColumn\.addView\(counterCenter/,
  'the independent count pill remains below the analog dial');
assert.match(activity, /private fun showDhikrSheet\(\)/);
assert.match(activity, /listPanel\.parent as\? ViewGroup\)\?\.removeView\(listPanel\)/,
  'the Android sheet detaches its root before reopening in a fresh dialog');
assert.match(activity, /Dialog\(this\)/);
assert.match(activity, /setWindowAnimations\(R\.style\.AnwarDhikrSheetAnimation\)/);
assert.match(activity, /listPanel\.addView\(listScroll/);
assert.doesNotMatch(activity, /mainRow\.addView\(listPanel/);
assert.doesNotMatch(activity, /Color\.rgb\(249, 220, 226\)|Color\.rgb\(235, 225, 239\)/,
  'the legacy mixed pastel cards have been replaced by the native palette');
assert.doesNotMatch(activity, /🎙|⚙|✿/,
  'tasbih controls use native vector icons rather than keyboard glyphs');
assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/res/drawable/ic_microphone.xml')));
assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/res/drawable/ic_dhikr_list.xml')));
assert.match(activity, /private var themeKey = "emerald"/);
assert.match(androidPalette, /Color\.rgb\(40, 90, 80\)/, 'Android native primary uses pine green #285A50');
assert.match(androidPalette, /Color\.rgb\(244, 247, 244\)/, 'Android native surfaces use the soft green-white background');
assert.match(androidPalette, /Color\.rgb\(184, 137, 53\)/, 'Android native tertiary uses the restrained gold accent');
assert.doesNotMatch(activity, /saved == "emerald"\) "pink"/);
assert.match(activity, /private fun showDhikrSheet\(\)/);
assert.match(activity, /R\.drawable\.ic_dhikr_list/);
assert.match(activity, /R\.drawable\.ic_settings/);
assert.match(activity, /R\.drawable\.ic_check_circle/);
assert.doesNotMatch(activity, /يتطلب إذن الميكروفون وخدمة التعرف الصوتي/);
assert.doesNotMatch(activity, /انطق الذكر المختار كاملاً\. لا تُعرض الكلمات المسموعة/);
assert.doesNotMatch(activity, /listPanel\.visibility = View\.GONE/);

assert.match(activity, /AndroidKeyStore/);
assert.match(activity, /AES\/GCM\/NoPadding/);
assert.match(activity, /KeyGenParameterSpec/);
assert.match(activity, /setRandomizedEncryptionRequired\(true\)/);
assert.match(activity, /verified\.contentEquals\(plain\)/);
assert.match(activity, /لم نكتب فوقه|لم نحذف السجل السابق/);
assert.match(activity, /getSharedPreferences\(PREFS_NAME, MODE_PRIVATE\)/);
assert.doesNotMatch(activity, /http:\/\/|https:\/\//,
  'the native tasbih does not use the old web screen as its interface');

assert.match(activity, /SpeechRecognizer/);
assert.match(activity, /Build\.VERSION\.SDK_INT < Build\.VERSION_CODES\.S/,
  "voice counting fails closed below Android 12 rather than using a general recognizer");
assert.match(activity, /SpeechRecognizer\.isOnDeviceRecognitionAvailable\(this\)/,
  "the app checks that an on-device speech service is actually present");
assert.match(activity, /SpeechRecognizer\.createOnDeviceSpeechRecognizer\(this\)/,
  "the tasbih uses Android's dedicated on-device recognizer");
assert.doesNotMatch(activity, /SpeechRecognizer\.createSpeechRecognizer\(this\)/,
  "the app never falls back to the general recognizer that may use remote processing");
assert.match(activity, /RecognizerIntent\.EXTRA_PREFER_OFFLINE/,
  "the recognition request also prefers offline processing");
assert.match(activity, /لم يتم الرجوع إلى خدمة خارجية/,
  "the user is told that unavailable local recognition does not trigger a remote fallback");
const recognitionErrorHandler = activity.slice(
  activity.indexOf("override fun onError(error: Int)"),
  activity.indexOf("override fun onResults(results: Bundle?)")
);
assert.doesNotMatch(recognitionErrorHandler, /ERROR_NETWORK(?:_TIMEOUT)?\s*\|\|/,
  "network errors are not automatically retried as if remote recognition were acceptable");
assert.match(recognitionErrorHandler, /ERROR_NETWORK[\s\S]*?stopVoice\(message\)/,
  "network errors stop the local voice session and keep manual counting available");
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

assert.match(gradle, /versionCode = 30/);
assert.ok(gradle.includes('versionName = "0.10.11"'));

assert.ok(oldController.includes("preferences.set('tasbih'"),
  'the existing encrypted web preference adapter remains in place');
assert.ok(oldBehaviorTests.includes('royal tasbih ring renders exactly 33 beads'));
assert.ok(oldBehaviorTests.includes('recognition prefers the visitor’s Moroccan Arabic locale'));
assert.ok(oldOpenTests.includes('encrypted counter preferences and saved state remain active'));

assert.match(religiousGate, /text\("جدار السبحة"/);
assert.match(religiousGate, /PortalItem\(R\.drawable\.ic_portal_tasbih, "السبحة"/);
assert.match(religiousGate, /R\.drawable\.ic_portal_audio[\s\S]*?"الدروس والمحاضرات"/);
assert.match(religiousGate, /PortalItem\(R\.drawable\.ic_portal_mosque, "مواقيت الصلاة والأذان"/);
assert.match(religiousGate, /PortalItem\(R\.drawable\.ic_portal_adhkar, "أذكار التحصين"/);
assert.doesNotMatch(religiousGate, /📿|🎧|🕌|🤲/,
  'the religious gateway replaces keyboard emojis with native VectorDrawables');
assert.match(religiousGate, /NativeTasbihActivity::class\.java/);
assert.match(religiousGate, /NativeLessonsQuickLaunchActivity::class\.java/);
assert.match(religiousGate, /NativePrayerActivity::class\.java/);
assert.match(religiousGate, /NativeAdhkarActivity::class\.java/);
assert.doesNotMatch(religiousGate, /NativeAudioActivity|NativeLibraryActivity|القرآن الكريم|الإذاعات/);

assert.match(lessonsQuickLaunch, /class NativeLessonsQuickLaunchActivity : Activity\(\)/);
assert.match(lessonsQuickLaunch, /NativeMediaCatalog\.lessonSeries\.firstOrNull\(\)/);
assert.match(lessonsQuickLaunch, /EXTRA_LESSON_SERIES_ID/);
assert.match(lessonsQuickLaunch, /it\.id == requestedSeriesId/);
assert.match(religiousGate, /PopupMenu\(this, anchor\)/);
assert.match(religiousGate, /menuAction = ::showLessonSeriesMenu/);
assert.match(religiousGate, /private fun lessonMenuButton/);
assert.match(religiousGate, /android\.R\.drawable\.arrow_down_float/,
  "the lesson dropdown uses Android's own system arrow resource");
assert.match(religiousGate, /marginStart = dp\(4\)/,
  "the native arrow sits immediately beside the lessons icon");
assert.doesNotMatch(religiousGate, /iconRow\.addView\(View\(this\)/,
  "the lesson arrow is no longer pushed to the opposite edge of the tile");
assert.match(religiousGate, /NativeMediaCatalog\.lessonSeries\.forEach/);
assert.match(lessonsQuickLaunch, /\.map \{ index ->/);
assert.match(lessonsQuickLaunch, /setMediaItems\(items, 0, 0L\)/,
  'one tap loads the complete lesson series in sequential order');
assert.match(lessonsQuickLaunch, /player\.prepare\(\)/);
assert.match(lessonsQuickLaunch, /player\.play\(\)/);
assert.match(lessonsQuickLaunch, /lesson:\\?\$\{series\.id\}:/);
assert.match(lessonsQuickLaunch, /finish\(\)/,
  'the invisible launcher closes after handing playback to the shared media session');
assert.doesNotMatch(lessonsQuickLaunch, /setContentView|WebView|NativeAudioActivity/);
assert.match(lessonsQuickLaunch, /uri\.scheme\.equals\("https"/);
assert.ok(mediaCatalog.includes('LessonSeries("tawhid"'),
  'the one-tap sequence starts from the established first lesson series');
assert.match(manifest, /android:name="\.NativeLessonsQuickLaunchActivity"[\s\S]*?android:theme="@android:style\/Theme\.Translucent\.NoTitleBar"/);
console.log(
  'Native tasbih checks passed: ' + catalog.length +
  ' official adhkar entries, nine tasbih-specific entries, a native 60-mark clock with 12 numerals, 33 aqeeq beads and live hands, six themes, ' +
  'custom/remove/restore, Android Keystore encryption, Arabic speech counting, ' +
  'legacy access and version wiring.'
);
