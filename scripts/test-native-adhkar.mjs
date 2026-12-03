import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const home = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const religiousGate = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt');
const gradle = read('android/app/build.gradle.kts');
const legacy = read('android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt');
const migration = read('android/NATIVE_APP_MIGRATION.md');
const readme = read('android/README.md');
const generator = read('scripts/generate-native-adhkar-catalog.mjs');
const validation = read('.github/workflows/android-validation.yml');
const release = read('.github/workflows/android-release.yml');

assert.match(manifest, /android:name="\.NativeAdhkarActivity"[\s\S]*?android:exported="false"/,
  'the native personal adhkar screen is registered as an internal activity');
assert.match(religiousGate, /"أذكار التحصين"[\s\S]*?NativeAdhkarActivity::class\.java/,
  'the religious gateway opens the native personal adhkar screen');
assert.match(activity, /class NativeAdhkarActivity : Activity\(\)/);
assert.doesNotMatch(activity, /WebView|WEB_MESSAGE_LISTENER|http:\/\/|https:\/\//,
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
assert.match(activity, /LegacyWebActivity::class\.java/,
  'the previous web notebook remains reachable for older notes and its font catalogue');
assert.match(legacy, /WEB_MESSAGE_LISTENER/,
  'the existing web compatibility activity is retained');
assert.ok(activity.includes('assets.open("official-adhkar.json")'),
  'the native screen reads the bundled official catalog without a network request');
for (const period of ['PERIOD_MORNING', 'PERIOD_EVENING', 'PERIOD_DAILY', 'PERIOD_TASBIH']) {
  assert.ok(activity.includes(period), 'native catalog supports ' + period);
}
for (const label of ['أذكار الصباح', 'أذكار المساء', 'أذكار يومية', 'أذكار التسبيح']) {
  assert.ok(activity.includes(label), 'native catalog exposes ' + label);
}
assert.ok(activity.includes('item.source') && activity.includes('item.occasion') && activity.includes('item.count'),
  'native catalog preserves source, occasion and stated repetition count');
assert.ok(generator.includes('official-adhkar.js'));
assert.ok(generator.includes("android', 'app', 'src', 'main', 'assets', 'official-adhkar.json"));
assert.ok(gradle.includes('generateNativeAdhkarCatalog'));
assert.ok(gradle.includes('dependsOn(syncAnwarWebAssets, generateNativeAdhkarCatalog)'));
assert.ok(validation.includes('node scripts/test-native-adhkar.mjs'));
assert.ok(validation.includes('node scripts/generate-native-adhkar-catalog.mjs'));
assert.ok(release.includes('actions/setup-node'));
assert.match(gradle, /versionCode = 19/);
assert.ok(gradle.includes('versionName = "0.10.0"'));
assert.match(migration, /أذكار التحصين الشخصية/);
assert.match(migration, /لا يوجد حتى الآن استيراد تلقائي/);
assert.match(readme, /NativeAdhkarActivity/);
assert.match(readme, /لا تنتقل تلقائيًا/);

console.log('Native personal adhkar screen, bounded local storage, editor/manager, legacy access and version tests passed.');
