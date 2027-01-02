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
const stateCipher = read('android/app/src/main/java/com/anwar/mofakira/NativeTasbihStateCipher.kt');
const stateCipherTests = read('android/app/src/androidTest/java/com/anwar/mofakira/NativeTasbihStateCipherInstrumentedTest.kt');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const nativeHome = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const religiousGate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const gradle = read('android/app/build.gradle.kts');
const legacyActivityPath = path.join(root, 'android', 'app', 'src', 'main', 'java', 'com', 'anwar', 'mofakira', 'LegacyWebActivity.kt');
const oldController = read('tasbih-controller.js');
const webIndex = read('index.html');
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
assert.match(activity, /private fun addCount\(amount: Int, persist: Boolean = true\)/);
assert.match(activity, /private fun resetCount\(\)/);
assert.match(activity, /MAX_COUNT = 1_000_000_000/);
assert.match(activity, /NativeTasbihStateCipher\.encrypt\(plain\)/,
  'new Tasbih saves use the context-bound AES-GCM V2 cipher');
assert.match(activity, /NativeTasbihStateCipher\.decrypt\(encoded\)/,
  'Tasbih reads remain behind the version-aware encrypted-state codec');
assert.match(stateCipher, /MAGIC_V2/);
assert.match(stateCipher, /cipher\.updateAAD\(aad\)/,
  'Tasbih V2 authenticates the preference file and key as associated data');
assert.match(stateCipher, /VERSION_V2 = 2/);
assert.match(stateCipher, /StrongBoxUnavailableException/);
assert.match(stateCipherTests, /legacyV1RemainsReadableAndV2BindsThePreferencesContext/);
assert.match(stateCipherTests, /different_preferences/);
assert.match(stateCipherTests, /ANWTASB2/);

assert.match(activity, /background = AnwarAndroidPalette\.Background/);
assert.match(activity, /surface = AnwarAndroidPalette\.Surface/);
assert.match(activity, /text = AnwarAndroidPalette\.OnSurface/);
assert.match(activity, /accent = AnwarAndroidPalette\.Primary/);
assert.match(activity, /accentSoft = AnwarAndroidPalette\.PrimaryContainer/);
assert.match(activity, /border = AnwarAndroidPalette\.Outline/);
assert.doesNotMatch(activity, /ThemeSpec\(\s*"(?:emerald|dark|pink|night|heritage|glass)"|private val themes = listOf/);
assert.doesNotMatch(activity, /themePanel|themeToggle|themeExpanded|chooseTheme\(/,
  'tasbih has no palette chooser or web-style color switch');

for (const category of ['"التسبيح"', '"الصباح"', '"المساء"', '"اليومية"', '"أذكاري"']) {
  assert.ok(activity.includes(category), 'native filter includes ' + category);
}
assert.match(activity, /activeDhikrFilter/);
assert.match(activity, /managementPanel\.visibility = if \(activeDhikrFilter == "custom"/);
assert.match(activity, /NativeDhikrText\.duplicateKey/);
const listRenderer = activity.slice(
  activity.indexOf('private fun renderDhikrList()'),
  activity.indexOf('private fun addDhikrSection(')
);
assert.match(listRenderer, /officialDhikrs\.filter/);
assert.doesNotMatch(listRenderer, /builtInDhikrs/,
  'unstandardized legacy phrases are not mixed into the visible official catalog');
assert.match(activity, /managementPanel\.visibility = if \(activeDhikrFilter == "custom"/);
assert.match(activity, /MAX_CUSTOM_DHIKRS = 30/);
assert.match(activity, /MAX_CUSTOM_LENGTH = 200/);
assert.match(activity, /private fun removeSelectedDhikr\(\)/);
assert.match(activity, /private fun restoreRemovedDhikrs\(\)/);
assert.match(activity, /private fun renderDhikrList\(\)/);

assert.match(activity, /الباقيات الصالحات/);
assert.doesNotMatch(activity, /private val builtInDhikrs/);
assert.match(activity, /selectedKey.startsWith\("builtin:"\)/,
  'legacy selections are migrated without keeping a second uncurated phrase catalog');
assert.match(activity, /اختيار الذكر/);
assert.match(activity, /filterScroll/);
assert.match(activity, /palette\.background/);
assert.match(activity, /palette\.accent/);
assert.doesNotMatch(activity, /drawTulip|flowerPaint|leafPaint|Color\.rgb\(255, 237, 239\)/,
  'the analog clock uses the selected Android theme without floral decoration');
assert.match(activity, /counterFrame\.addView\(clockFace/);
assert.match(activity, /counterColumn\.addView\(counterCenter/,
  'the independent count pill remains below the analog dial');
assert.match(activity, /filterButtons/);
assert.match(activity, /listPanel\.addView\(managementPanel, marginTop\(8\)\)/);
assert.match(activity, /ذكر مطلق · لم يرد عدد محدد/);
assert.match(activity, /mainRow\.addView\(listPanel/);
assert.match(activity, /listToggle = actionButton\("اختيار الذكر/);
assert.match(activity, /listPanel\.visibility = if \(listExpanded\) View\.VISIBLE else View\.GONE/);
assert.match(activity, /listExpanded = false/);
assert.match(activity, /private fun loadOfficialCatalog\(\): List<DhikrItem>/);
assert.match(activity, /\.put\("theme", "anwar"\)/);
assert.match(activity, /counterGlyphButton\(true, "زيادة العداد"\)/);
assert.match(activity, /counterGlyphButton\(false, "إنقاص العداد"\)/);
assert.match(activity, /private inner class CounterGlyphView/);
assert.doesNotMatch(activity, /actionButton\("＋"|actionButton\("−"/,
  'counter controls use original vector-drawn Android glyphs rather than text signs');
assert.match(activity, /palette\.muted/);
// The native Tasbih uses a user-started local timer rather than audio capture.
assert.doesNotMatch(activity, /SpeechRecognizer|RecognizerIntent|RecognitionListener|RECORD_AUDIO|Manifest\.permission|PackageManager|permissionRequestCode|voiceRequested|voiceButton|voiceStatus|startVoice|stopVoice|countPhraseMatches|normalizeSpeech|ميكروفون|🎙|العد الصوتي/);
assert.match(activity, /private var autoCountRunning = false/);
assert.match(activity, /private var autoSpeedKey = "normal"/);
assert.match(activity, /private fun toggleAutoCount\(\)/);
assert.match(activity, /private fun scheduleAutoCountTick\(\)/);
assert.match(activity, /private fun stopAutoCount\(message: String\?\)/);
assert.match(activity, /private fun selectAutoSpeed\(nextSpeed: String\)/);
assert.match(activity, /"slow" -> 1_800L/);
assert.match(activity, /"normal" -> 1_100L/);
assert.match(activity, /"fast" -> 650L/);
assert.match(activity, /mainHandler\.postDelayed\(tick, autoIntervalMillis\(\)\)/);
assert.match(activity, /if \(!autoCountRunning \|\| isFinishing \|\| isDestroyed\) return/);
assert.match(activity, /stopAutoCount\("توقف العد التلقائي عند مغادرة شاشة السبحة/);
assert.match(activity, /\.put\("autoSpeed", autoSpeedKey\)/,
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
assert.match(activity, /private fun addCount\(amount: Int, persist: Boolean = true\)/,
  "manual counting remains available and is persisted immediately");
assert.doesNotMatch(activity, /http:\/\//,
  "native Tasbih has no plain-HTTP dependency");
assert.doesNotMatch(manifest, /android\.permission\.RECORD_AUDIO|android\.hardware\.microphone|android\.speech\.RecognitionService/);
assert.match(manifest, /android:name="\.NativeTasbihActivity"[\s\S]*?android:exported="false"/);
assert.doesNotMatch(religiousGate, /LegacyWebActivity/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.equal(fs.existsSync(legacyActivityPath), false, 'the generic legacy WebView destination is retired');

assert.match(gradle, /val officialGoldenVersionCode = \d+/);
assert.match(gradle, /versionCode = officialGoldenVersionCode/);
assert.match(gradle, /versionName = "[0-9]+\.[0-9]+\.[0-9]+"/);

assert.doesNotMatch(oldController, /themeToggle|themePicker|themeButtons|themeIds|allowedThemes|chooseTheme/);
assert.match(oldController, /const theme='anwar'/);
assert.match(oldController, /if\(initial\.designVersion!==DESIGN_VERSION\|\|initial\.theme!=='anwar'\)persist\(\)/);
assert.doesNotMatch(webIndex, /id="tasbihThemeToggle"|id="tasbihThemePicker"|id="anwar-tasbih-six-themes-v1"/);
assert.match(webIndex, /id="anwar-tasbih-android-palette-v1"/);
for (const color of ['#F4F7F8', '#FFFFFF', '#1F2B31', '#64747D', '#305B6C', '#DAE9ED', '#D2DEE2', '#23434F']) {
  assert.ok(webIndex.includes(color), 'web tasbih uses shared Android palette color ' + color);
}
assert.match(webIndex, /#rd #tasbihPanel \.anwar-tasbih-inline-head\{\s*grid-template-columns:minmax\(0,1fr\) 48px/);
assert.ok(oldController.includes("preferences.set('tasbih'"),
  'the existing encrypted web preference adapter remains in place');
assert.ok(oldBehaviorTests.includes('royal tasbih ring renders exactly 33 beads'));
assert.ok(oldBehaviorTests.includes('recognition prefers the visitor’s Moroccan Arabic locale'));
assert.ok(oldOpenTests.includes('encrypted counter preferences and saved state remain active'));

assert.match(religiousGate, /private fun tasbihShortcut\(\)/,
  'the Tasbih has its own shortcut in the religious gate.');
assert.match(religiousGate, /R\.drawable\.ic_service_tasbih/,
  'the Tasbih shortcut uses the native Android vector icon.');
assert.match(religiousGate, /NativeTasbihActivity::class\.java/,
  'the shortcut opens the native Tasbih screen directly.');
assert.doesNotMatch(religiousGate, /مكتبة أنوار الأصلية|NativeLibraryActivity::class\.java/,
  'the phone-file library is not exposed from the religious gate.');
assert.doesNotMatch(religiousGate, /\p{Extended_Pictographic}/u,
  'native religious service tiles must use Android vector resources, not emoji');
for (const icon of ['adhan', 'quran', 'radio', 'lessons', 'adhkar', 'tasbih']) {
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/res/drawable', 'ic_service_' + icon + '.xml')),
    'native religious services include a vector drawable for ' + icon);
}
assert.match(religiousGate, /NativeTasbihActivity::class\.java/);
assert.doesNotMatch(nativeHome, /مساحة كتابتك الخاصة/,
  'the duplicated subtitle below the app name is removed');
assert.doesNotMatch(nativeHome, /Text\(\s*"مفكرة أنوار"/,
  'the app name remains under the launcher icon, not inside the writing home');
assert.match(nativeHome, /HomeDrawerRow\("الدعم", mainText, HomeGlyph\.SUPPORT\)/);
assert.match(nativeHome, /HomeDrawerRow\("الملكية الفكرية", mainText, HomeGlyph\.OWNERSHIP\)/);
assert.match(nativeHome, /supportDialogOpen/);
assert.match(nativeHome, /ownershipDialogOpen/);
assert.match(nativeHome, /wa\.me|WhatsApp|رقم الهاتف وWhatsApp غير مضبوطين بعد/);
console.log(
  'Native tasbih checks passed: ' + catalog.length +
  ' official adhkar entries, nine tasbih-specific entries, a native 60-mark clock with 12 numerals, one Android palette, ' +
  'custom/remove/restore, Android Keystore encryption, user-started automatic counting with three speeds, ' +
  'legacy access and version wiring.'
);
