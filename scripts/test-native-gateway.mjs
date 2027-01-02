import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const main = read('android/app/src/main/java/com/anwar/mofakira/MainActivity.kt');
const home = read('android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt');
const notebook = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt');
const gate = read('android/app/src/main/java/com/anwar/mofakira/NativeAppGateActivity.kt');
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
assert.match(main, /NativeHomeScreen/, 'The production app enters the restored native home after authentication.');
assert.doesNotMatch(main, /openSavedWorks/);
assert.match(main, /onLockApp = \{ lockApp\(\) \}/,
  'the main home exposes the one-tap app lock action');
assert.match(main, /private fun lockApp\(\)/);
assert.match(main, /Intent\(this, NativeNotebookActivity::class\.java\)/);
assert.match(main, /putExtra\(NativeNotebookActivity\.EXTRA_UNLOCK_TO_HOME, true\)/);
assert.match(main, /private fun lockApp\(\)[\s\S]*?finish\(\)/,
  'locking finishes the unlocked home before device authentication returns');
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false, createNewNote = true) }"));
assert.ok(main.includes("onOpenNotebook = { openPrimaryWriting(openTools = false) }"));
assert.ok(main.includes("NativeNotebookActivity.EXTRA_CREATE_NEW_NOTE_AFTER_AUTH, true"));
assert.ok(notebook.includes("rootContent.post { showEditor(null) }"));
assert.ok(!main.includes("NativeAnouarXActivity") && !main.includes("AnouarXExternalBridge"));
assert.ok(main.includes("onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) }"));
assert.ok(main.includes("Intent(this, NativeNotebookActivity::class.java)"),
  'the main writing destination is the encrypted multi-card notebook behind device authentication');
assert.match(main, /NativeNotebookActivity\.EXTRA_OPEN_ADVANCED_CARD_WRITER_AFTER_AUTH,\s*true/,
  'the advanced native editor is opened from a fresh card after the device gate succeeds');
const writingEntry = main.slice(main.indexOf("private fun openPrimaryWriting"), main.length);
assert.doesNotMatch(writingEntry, /EXTRA_OPEN_WRITING_AFTER_AUTH|NativeWritingActivity\.EXTRA_OPEN_TOOL_CENTER/);
assert.match(notebook, /if \(openAdvancedCardWriterAfterAuth\)[\s\S]*?showEditor\(null, openAdvancedWriter = true\)/);
assert.match(home, /HomeHeaderAction/);
assert.ok(home.includes("HomeGlyph.TOOLS"));
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.ok(home.includes('HomeServiceItem("مركز أدوات أنوار")'));
assert.ok(home.includes('HomeServiceItem("مكتبة أنوار الأصلية")'));
assert.ok(home.includes('HomeServiceItem("مواقيت الصلاة والأذان")'));
assert.match(home, /label = "الأرشيف"/);
assert.ok(home.includes("HomeDrawerRow"));
assert.ok(home.includes("HomeGlyph.MENU"));
assert.doesNotMatch(home, /HomeServicesLauncher|HomeLandingAction|label = "المفكرة"/);
assert.ok(home.includes('label = "قفل المفكرة"'));
assert.ok(home.includes("HomeGlyph.LOCK"));
assert.ok(home.includes("Arrangement.SpaceEvenly"));
assert.ok(!home.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(home, /🔒|🔐|🔓/,
  'the native header lock uses a drawn Android icon, never a keyboard emoji');
assert.match(gate, /NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME/);
assert.match(gate, /startActivity/);
assert.ok(notebook.includes("private fun authenticateBeforeOpening()"));
assert.match(notebook, /BiometricManager.Authenticators.DEVICE_CREDENTIAL/);
assert.match(notebook, /unlockToHome/);
assert.ok(notebook.includes("Intent(this, MainActivity::class.java)"));
assert.ok(notebook.includes("ensureAuthBoundKeystoreKey()"));
assert.ok(!notebook.includes('toolbarIconButton("tools"'));
assert.ok(!notebook.includes('toolbarIconButton("radio"'));
assert.ok(!notebook.includes('toolbarIconButton("theme"'));
assert.doesNotMatch(notebook, /private fun showServicesMenu|private fun toggleRadioPlayback|private fun syncRadioToolbarState/);
assert.ok(home.includes("HomeGlyph.RADIO"));
assert.ok(home.includes("HomeGlyph.ARCHIVE"));

assert.match(portal, /الخدمات الدينية/);
for (const label of ['أصوات الأذان','اختيار الصوت والتنبيهات','إذاعة أنوار المحلية','سورة البقرة بصوت عبد الرحمن بنموسى','أذكار التحصين','الأذكار اليومية والرقية','السبحة']) {
  assert.ok(portal.includes(label), 'Religious screen retains the requested local services: ' + label);
}
assert.doesNotMatch(portal, /بوابة الدين/, 'The visible service screen must not be named بوابة الدين.');
assert.doesNotMatch(portal, /القرآن الكريم|الدروس والمحاضرات|الابتهالات|NativeAudioActivity/);
assert.match(portal, /openRadio\(\)/);
assert.match(portal, /NativeRadioQuickLaunchActivity::class\.java/);
assert.match(portal, /NativePrayerActivity::class\.java/);
assert.match(portal, /NativeAdhkarActivity::class\.java/);
assert.match(portal, /NativeTasbihActivity::class\.java/);
assert.doesNotMatch(portal, /LegacyWebActivity/);
assert.doesNotMatch(portal, /مكتبة أنوار الأصلية|NativeLibraryActivity/,
  "the religious-services gateway no longer exposes a phone-file library route");
assert.match(portal, /private fun tasbihShortcut\(\)/,
  "the removed library shortcut is replaced by the dedicated Tasbih card");
assert.match(portal, /NativeTasbihActivity::class\.java/);
assert.match(main, /onOpenPdfLibrary = \{ open\(NativeLibraryActivity::class\.java\) \}/,
  "the normal PDF library remains available from the native home");
assert.match(portal, /setOnClickListener \{ finish\(\) \}/, 'Close returns to the notebook.');

assert.match(manifest, /android:name="\.ReligiousGateActivity"/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(manifest, /NativeAudioWebActivity/,
  'the dedicated audio WebView activity has been retired from the Android manifest');
assert.match(manifest, /android:name="\.NativeAudioActivity"/,
  'the native Media3 audio activity remains registered');
assert.match(manifest, /android:name="\.NativeRadioQuickLaunchActivity"/,
  'the one-tap radio activity is registered');
assert.match(gradle, /val officialGoldenVersionCode = \d+/);
assert.match(gradle, /versionCode = officialGoldenVersionCode/);
assert.match(gradle, /versionName = "[0-9]+\.[0-9]+\.[0-9]+"/);
assert.match(gradle, /applicationIdSuffix = "\.preview.nativecompose.v3"/,
  'the native preview uses its isolated installation identity');
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/,
  'the production application identity is unchanged');
assert.match(workflow, /node scripts\/test-native-gateway\.mjs/);

console.log('Native notebook landing, reduced religious services and one-tap local radio routing are valid.');
