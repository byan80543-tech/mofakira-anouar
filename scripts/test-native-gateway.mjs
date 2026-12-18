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
assert.match(main, /onOpenRadio = \{ open\(NativeRadioQuickLaunchActivity::class\.java\) \}/,
  'the radio shortcut starts native playback without opening the radio browser');
assert.match(home, /HomeGlyph\.TOOLS/, 'the unified services gateway uses an Android-drawn tools icon');
assert.match(home, /HomeServiceItem\("مركز أدوات أنوار"\)/);
assert.match(home, /HomeHeaderAction\([\s\S]*?HomeGlyph\.RADIO/);
assert.match(home, /HomeHeaderAction\([\s\S]*?HomeGlyph\.ARCHIVE/);
assert.match(home, /HomeGlyph\.SUN/);
assert.match(home, /HomeGlyph\.PEN/);
assert.match(home, /HomeGlyph\.LOCK/);
assert.match(home, /RoundedCornerShape\(14\.dp\)/, 'the memo name is presented as a compact native identity chip');
assert.match(home, /size\(width = 32\.dp, height = 32\.dp\)/, 'top gateways use compact circular Android controls');
assert.doesNotMatch(home, /اكتب اليوم لتبدأ سلسلتك|ic_update_native|AndroidView/,
  'the decorative banner and web-style update control are absent from the home toolbar');
assert.match(home, /Spacer\(Modifier\.height\(2\.dp\)\)/, 'the search field is raised closer to the toolbar');

assert.doesNotMatch(main, /BuildConfig\.DEBUG/, 'The native Android home is not restricted to debug builds.');
assert.match(notebook, /الخدمات والأدوات/, 'The unified Native service button has the updated label.');
assert.match(notebook, /toolbarIconButton\("tools", "الخدمات والأدوات"/);
assert.match(notebook, /private fun showServicesMenu\(anchor: View\)/);
assert.match(notebook, /PopupMenu\(this, anchor\)/);
assert.match(notebook, /menu\.menu\.add\("القرآن الكريم"\)/);
assert.match(notebook, /menu\.menu\.add\("الدروس والمحاضرات"\)/);
assert.match(notebook, /openNativeAudio\(NativeAudioActivity\.MODE_QURAN\)/);
assert.match(notebook, /openNativeAudio\(NativeAudioActivity\.MODE_LESSONS\)/);
assert.match(notebook, /NativeNotebookToolbarGlyphView/);
assert.doesNotMatch(notebook, /val serviceRow = LinearLayout\(this\)|streakLabel|اكتب اليوم لتبدأ سلسلتك/,
  'the separate services row and decorative writing streak are removed');
assert.match(notebook, /NativePrayerActivity::class\.java/, 'The notebook provides a direct entry to native prayer settings.');
assert.match(notebook, /أرشيف أنوار/, 'The archive control remains available.');
assert.match(notebook, /تشغيل إذاعة القرآن/, 'The radio toolbar control remains available.');
assert.match(notebook, /تبديل الوضع الليلي والنهاري/, 'The theme control remains available.');
assert.match(notebook, /AnwarAndroidPalette\.Background/, 'the notebook uses the shared Android surface palette');
assert.match(notebook, /AnwarAndroidPalette\.PrimaryDark/, 'the notebook uses the shared Android primary color');
assert.doesNotMatch(notebook, /تغيير ألوان المفكرة/, 'the competing per-screen palette control is removed');
assert.match(notebook, /لا شيء هنا بعد/, 'The empty state matches the original copy.');
assert.match(notebook, /"all" to "الكل"/, 'The all filter remains present.');
assert.match(notebook, /weightSum = 5f/, 'All five filters fit in one row.');
assert.match(notebook, /radioToolbarButton = toolbarIconButton\("radio"/);
assert.match(notebook, /private fun toggleRadioPlayback\(\)/);
assert.match(notebook, /NativeNotebookToolbarGlyphView\(this@NativeNotebookActivity, glyph, Color.WHITE\)/);
assert.match(notebook, /private fun toggleRadioPlayback/);
assert.match(notebook, /private fun normalizeRichHtml/);
assert.match(notebook, /richHtmlFromEditor\(bodyInput\.text\)/);
assert.match(notebook, /gravity = Gravity\.TOP or Gravity\.START/);
assert.match(notebook, /textAlignment = View\.TEXT_ALIGNMENT_VIEW_START/,
  'the secure notebook editor also starts Arabic text from the right');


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
