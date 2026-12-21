import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const nativeHome = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const religiousGate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt');
const gradle = read('android/app/build.gradle.kts');
const generator = read('scripts/generate-native-adhkar-catalog.mjs');
const canonicalSource = read('official-adhkar.js');
const legacyActivityPath = new URL('../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt', import.meta.url);
const migration = read('android/NATIVE_APP_MIGRATION.md');
const readme = read('android/README.md');

assert.match(manifest, /android:name="\.NativeAdhkarActivity"[\s\S]*?android:exported="false"/,
  'the native personal adhkar screen is registered as an internal activity');
assert.match(religiousGate, /"أذكار التحصين"[\s\S]*?NativeAdhkarActivity::class\.java/,
  'the religious gateway opens the native personal adhkar screen');
assert.match(activity, /class NativeAdhkarActivity : Activity\(\)/);
assert.match(activity, /data class OfficialDhikr/);
assert.match(activity, /assets\.open\("official-adhkar\.json"\)/,
  'the official catalog is bundled locally and never fetched from a server');
assert.match(activity, /private fun loadOfficialCatalog\(\)/);
assert.match(activity, /private fun renderOfficialEntries\(\)/);
assert.match(activity, /فهرس محلي/,
  "the official remembrance catalog is presented in the native Android card layout");
assert.match(activity, /AnwarNativeViewStyle\.applyCard\(this, backgroundColor, stroke \?: border, 16\)/);
assert.match(activity, /AnwarAndroidPalette\.PrimaryContainer/);
assert.match(activity, /entryHeader/);
assert.match(activity, /التكرار الوارد:/);
assert.match(activity, /ذكر محفوظ/);
assert.match(activity, /"محلي"/);
assert.match(activity, /AnwarAndroidPalette\.Surface/);
assert.match(activity, /setLineSpacing\(dp\(6\)\.toFloat\(\), 1\.03f\)/);
for (const period of ['PERIOD_MORNING', 'PERIOD_EVENING', 'PERIOD_DAILY', 'PERIOD_TASBIH']) {
  assert.ok(activity.includes(period), 'native official catalog supports ' + period);
}
for (const label of ['أذكار الصباح', 'أذكار المساء', 'أذكار يومية', 'أذكار التسبيح']) {
  assert.ok(activity.includes(label), 'native official catalog exposes ' + label);
}
assert.ok(activity.includes('item.count') && activity.includes('item.occasion') && activity.includes('item.source'),
  'the stated repetitions, occasions and source notes remain visible');
assert.match(generator, /official-adhkar\.js/);
assert.match(generator, /official-adhkar\.json/);
assert.match(canonicalSource, /ANWAR_OFFICIAL_ADHKAR/);
assert.match(gradle, /generateNativeAdhkarCatalog/);
assert.match(gradle, /dependsOn\(generateNativeAdhkarCatalog\)/);
assert.doesNotMatch(activity, /WebView|WEB_MESSAGE_LISTENER|http:\/\/|https?:\/\//,
  'the native personal notes screen has no web or remote service dependency');
assert.match(activity, /PREFS_NAME = "anwar_personal_adhkar"/);
assert.match(activity, /KEY_ENTRIES = "entries_v1"/);
assert.match(activity, /AnwarEncryptedStore\.readOrMigrate/);
assert.match(activity, /AnwarEncryptedStore\.write/);
assert.match(activity, /JSONArray\(raw\)/);
assert.doesNotMatch(activity, /SharedPreferences|putString\(KEY_ENTRIES/,
  'personal adhkar are migrated to and written only through the encrypted store');
assert.match(activity, /MAX_TEXT_LENGTH = 3000/);
assert.match(activity, /MAX_ENTRIES = 100/);
assert.match(activity, /InputFilter\.LengthFilter\(MAX_TEXT_LENGTH\)/);
assert.match(activity, /setTextIsSelectable\(true\)/);
assert.match(activity, /text = value/,
  'saved adhkar are rendered through Android text views rather than parsed markup');
assert.doesNotMatch(activity, /innerHTML|loadDataWithBaseURL/,
  'personal adhkar are never interpreted as HTML or loaded into a WebView');
assert.match(activity, /fun showEditor\(existing: Entry\?\)/);
assert.match(activity, /fun showManager\(\)/);
assert.match(activity, /fun confirmDelete\(entry: Entry\)/);
assert.match(activity, /entries\[index\] = existing\.copy\(text = value/);
assert.match(activity, /entries\.removeAll \{ it\.id == entry\.id \}/);
assert.match(activity, /UUID\.randomUUID\(\)/);
assert.match(activity, /managerContent\?\.let \{ populateManager\(it\) \}/,
  'the separate manager refreshes when an entry changes');
assert.doesNotMatch(home + nativeHome + religiousGate, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/,
  'the retired web home is not used by the native adhkar flow');
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.equal(fs.existsSync(legacyActivityPath), false,
  'the general PWA WebView activity is retired; personal adhkar remain in the encrypted native screen');
assert.match(gradle, /versionCode = 30/);
assert.ok(gradle.includes('versionName = "0.10.11"'));
assert.match(migration, /أذكار التحصين الشخصية/);
assert.match(migration, /لا يوجد حتى الآن استيراد تلقائي/);
assert.match(readme, /NativeAdhkarActivity/);
assert.match(readme, /لا يوجد استيراد تلقائي من Chrome\/PWA/);

console.log('Native personal adhkar screen, bounded local storage, editor/manager, native-only navigation and version tests passed.');
