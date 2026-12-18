import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const main = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const home = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const notebook = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt');
const portal = read('android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const gradle = read('android/app/build.gradle.kts');
const workflow = read('.github/workflows/build-anwar-android.yml');

assert.match(main, /NativeHomeScreen/, 'The production launcher opens the native Android home.');
assert.doesNotMatch(main, /LegacyWebActivity|onOpenFullExperience/,
  'the Android launcher exposes only native destinations');
assert.match(main, /onOpenProsodyClock = \{ open\(NativeProsodyClockActivity::class\.java\) \}/,
  'the native prosody clock remains independently reachable from the home menu');
assert.match(main, /onOpenPdfLibrary = \{ open\(NativeLibraryActivity::class\.java\) \}/,
  'the primary home opens the native library manager, not a web reader');
assert.match(home, /HomeServiceItem\("مكتبة أنوار الأصلية"\)/);
assert.doesNotMatch(main, /BuildConfig\.DEBUG/, 'The native Android home is not restricted to debug builds.');
assert.match(main, /onOpenNotebook = \{ openSavedWorks\(\) \}/);
assert.match(main, /onOpenNativeWriting = \{ openPrimaryWriting\(openTools = false\) \}/);
assert.match(main, /onOpenArchive = \{ open\(NativeAnouarXActivity::class\.java\) \}/);
assert.match(main, /onOpenPdfLibrary = \{ open\(NativeLibraryActivity::class\.java\) \}/);
assert.match(home, /HomeServicesLauncher/, 'the main home owns the only services gateway');
assert.match(home, /Text\("خدمات أنوار"/);
for (const label of [
  "مركز أدوات أنوار",
  "القرآن الكريم",
  "الإذاعات المباشرة",
  "الدروس والمحاضرات",
  "مواقيت الصلاة والأذان",
  "السبحة",
  "أذكار التحصين",
  "مكتبة أنوار الأصلية",
  "ساعة العقارب العروضية"
]) assert.ok(home.includes(label), "Main home is missing service: " + label);
assert.match(home, /onOpenRadio\(\)/, "the radio service opens the direct radio route");
assert.match(home, /HomeHeaderAction\(HomeGlyph\.RADIO/);
assert.match(home, /HomeHeaderAction\(HomeGlyph\.ARCHIVE/);
assert.match(notebook, /else "أعمالي"/, "saved works have a distinct identity from the main app");
assert.match(notebook, /toolbarIconButton\("archive", "إدارة الأعمال والنسخ"/);
assert.doesNotMatch(notebook, /toolbarIconButton\("tools"|toolbarIconButton\("radio"|toolbarIconButton\("theme"/);
assert.doesNotMatch(notebook, /private fun showServicesMenu|private fun toggleRadioPlayback|private fun syncRadioToolbarState/);
assert.doesNotMatch(notebook, /الخدمات والأدوات|تشغيل إذاعة القرآن|تبديل الوضع الليلي والنهاري/);
assert.match(notebook, /إدارة الأعمال والنسخ/, "the saved works page exposes a clearly named management menu");
assert.match(notebook, /AnwarUiPreferences\.NIGHT_MODE/, "saved works share the main theme setting");
assert.match(notebook, /AnwarAndroidPalette\.Background/);
assert.match(notebook, /AnwarAndroidPalette\.PrimaryDark/);
assert.doesNotMatch(notebook, /تغيير ألوان المفكرة/);
assert.match(notebook, /لا شيء هنا بعد/);
assert.match(notebook, /"all" to "الكل"/);
assert.match(notebook, /weightSum = 5f/);
assert.match(notebook, /NativeNotebookToolbarGlyphView/);
assert.match(notebook, /gravity = Gravity\.TOP or Gravity\.START/);
assert.match(notebook, /textAlignment = View\.TEXT_ALIGNMENT_VIEW_START/);
assert.match(notebook, /private fun normalizeRichHtml/);
assert.match(notebook, /richHtmlFromEditor\(bodyInput\.text\)/);

assert.match(portal, /الخدمات القرآنية والدينية/);
for (const label of ['أصوات الأذان','اختيار الصوت والتنبيهات','القرآن الكريم','السور والقراء والتلاوات','الإذاعات','محطات البث المباشر','الدروس والمحاضرات','السلاسل والدروس الصوتية','أذكار التحصين','الأذكار اليومية والرقية','السبحة']) {
  assert.ok(portal.includes(label), 'Second screen retains original label: ' + label);
}
assert.doesNotMatch(portal, /بوابة الدين/, 'The visible service screen must not be named بوابة الدين.');
assert.match(portal, /NativeAudioActivity\.MODE_LESSONS/);
assert.doesNotMatch(portal, /NativeAudioWebActivity::class\.java/,
  "the religious gateway must not route Quran, radio or lessons through WebView");
assert.match(portal, /NativeAudioActivity::class\.java/);
assert.match(portal, /NativePrayerActivity::class\.java/);
assert.match(portal, /NativeAdhkarActivity::class\.java/);
assert.match(portal, /NativeTasbihActivity::class\.java/);
assert.doesNotMatch(portal, /LegacyWebActivity/);
assert.match(portal, /مكتبة أنوار الأصلية/);
assert.match(portal, /NativeLibraryActivity::class\.java/);
assert.match(portal, /setOnClickListener \{ finish\(\) \}/, 'Close returns to the notebook.');

assert.match(manifest, /android:name="\.ReligiousGateActivity"/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(manifest, /NativeAudioWebActivity/,
  'the dedicated audio WebView activity has been retired from the Android manifest');
assert.match(manifest, /android:name="\.NativeAudioActivity"/,
  'the native Media3 audio activity remains registered');
assert.match(gradle, /versionCode = 24/);
assert.match(gradle, /versionName = "0.10.5"/);
assert.match(gradle, /applicationIdSuffix = "\.preview.nativecompose.v3"/,
  'the native preview uses its isolated installation identity');
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/,
  'the production application identity is unchanged');
assert.match(workflow, /node scripts\/test-native-gateway\.mjs/);

console.log('Native notebook landing, original service labels, native navigation and retired audio WebView registration are valid.');
