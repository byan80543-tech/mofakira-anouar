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
assert.match(main, /onOpenReligiousGate = \{ open\(ReligiousGateActivity::class\.java\) \}/,
  'the main home opens the isolated tasbih wall');
assert.match(main, /onOpenPdfLibrary = \{ open\(NativeLibraryActivity::class\.java\) \}/,
  'the primary home opens the native library manager, not a web reader');
assert.match(home, /HomeServiceItem\("مكتبة أنوار الأصلية",/);
assert.doesNotMatch(main, /BuildConfig\.DEBUG/, 'The native Android home is not restricted to debug builds.');
assert.match(main, /NativeHomeScreen/, 'The production app enters the restored native home after authentication.');
assert.doesNotMatch(main, /openSavedWorks|onOpenNotebook/,
  'the main page does not navigate to a second notebook screen');
assert.match(main, /onLockApp = \{ lockApp\(\) \}/,
  'the main home exposes the one-tap app lock action');
assert.match(main, /private fun lockApp\(\)/);
assert.match(main, /NativeInnerLockSession\.lockWritingSpace/);
assert.match(main, /NativeInnerLockSession\.recordUserActivity\(this\)/);
const homeLock = main.slice(main.indexOf("private fun lockApp()"), main.indexOf("private fun unlockWritingSpace"));
assert.match(homeLock, /NativeInnerLockSession\.lockWritingSpace/);
assert.doesNotMatch(homeLock, /NativeNotebookActivity|EXTRA_UNLOCK_TO_HOME|finish\(\)/,
  'the home shield locks the writing space without invoking the outer device gate');
const writingEntry = main.slice(main.indexOf("private fun openWritingWork"));
assert.match(writingEntry, /NativeInnerLockSession\.openGate/);
assert.match(writingEntry, /nextWorkId = id/);
assert.ok(main.includes("onOpenNativeWriting = { openPrimaryWriting(openTools = false) }"));
assert.ok(main.includes("onOpenAnouarX = { openAnouarX() }"));
const anouarXEntry = main.slice(
  main.indexOf("private fun openAnouarX()"),
  main.indexOf("private fun open(")
);
assert.match(anouarXEntry, /open\(NativeAnouarXActivity::class\.java\)/);
assert.doesNotMatch(anouarXEntry, /getLaunchIntentForPackage|SIGNATURE_MATCH|com\.anwar\.anouarx/);
assert.ok(main.includes("onOpenPdfLibrary = { open(NativeLibraryActivity::class.java) }"));
assert.ok(main.includes("Intent(this, NativeWritingActivity::class.java)"),
  'the single native writer opens directly after the app gate has authenticated');
assert.match(home, /HomeHeaderAction/);
assert.ok(home.includes('label = "القرآن الكريم والإذاعات"'));
assert.doesNotMatch(home, /خيارات القرآن الكريم|audioExpanded|HomeServiceItem\("القرآن الكريم"\)/,
  "the radio control is one tap with no small secondary arrow");
assert.ok(home.includes("Icons.Filled.MoreVert"));
assert.match(home, /HomeSearchField/);
assert.match(home, /HomeCategoryChip/);
assert.ok(!home.includes('HomeServiceItem("مركز أدوات أنوار")'));
assert.ok(home.includes('HomeServiceItem("مكتبة أنوار الأصلية",'));
assert.ok(!home.includes('HomeServiceItem("مواقيت الصلاة والأذان")'));
assert.ok(!home.includes('HomeServiceItem("ساعة العقارب العروضية")'));
assert.ok(home.includes('Icons.Filled.Spa'));
assert.match(home, /HomeHeaderAction\([\s\S]*?icon = Icons\.Filled\.Radio,[\s\S]*?label = "القرآن الكريم والإذاعات",[\s\S]*?onClick = onOpenAudio[\s\S]*?\)/);
assert.match(home, /HomeServiceItem\("مكتبة AnouarX", Icons\.Filled\.FolderOpen\)/);
assert.doesNotMatch(home, /HomeServicesLauncher|HomeLandingAction|onOpenNotebook|label = "المفكرة"/);
assert.ok(home.includes('label = "قفل الكتابة"'));
assert.ok(home.includes("Icons.Filled.Lock"));
assert.ok(home.includes("writingSpaceLocked"));
assert.ok(home.includes("CenterAlignedTopAppBar"));
assert.ok(home.includes('text = "مفكرة أنوار"'));
assert.doesNotMatch(home, /🔒|🔐|🔓/,
  'the native header lock uses a drawn Android icon, never a keyboard emoji');
assert.match(gate, /NativeNotebookActivity.EXTRA_UNLOCK_TO_HOME/);
assert.match(gate, /NativeInnerLockSession\.lockForAppBackground\(\)/);
assert.ok(manifest.includes('android:name=".NativeInnerLockActivity"'));
assert.ok(manifest.includes('android:name=".AnwarMofakiraApplication"'));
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
assert.ok(home.includes("Icons.Filled.Radio"));
assert.ok(home.includes("Icons.Filled.FolderOpen"));

assert.match(portal, /جدار السبحة/);
for (const label of ['السبحة','الدروس والمحاضرات','مواقيت الصلاة والأذان','أذكار التحصين']) {
  assert.ok(portal.includes(label), 'Tasbih wall retains the destination: ' + label);
}
assert.doesNotMatch(portal, /NativeAudioActivity|NativeAudioWebActivity|LegacyWebActivity|NativeLibraryActivity|القرآن الكريم|الإذاعات/);
assert.match(portal, /NativeLessonsQuickLaunchActivity::class\.java/);
assert.match(portal, /NativePrayerActivity::class\.java/);
assert.match(portal, /NativeAdhkarActivity::class\.java/);
assert.match(portal, /NativeTasbihActivity::class\.java/);
assert.match(manifest, /android:name="\.NativeLessonsQuickLaunchActivity"/);
assert.match(portal, /AnwarNativeViewStyle\.iconButton\([\s\S]*?R\.drawable\.ic_close[\s\S]*?\) \{ finish\(\) \}/,
  'the service wall uses a native close icon button and returns to the notebook');

assert.match(manifest, /android:name="\.ReligiousGateActivity"/);
assert.match(manifest, /android:name="\.NativeLessonsQuickLaunchActivity"/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(manifest, /NativeAudioWebActivity/,
  'the dedicated audio WebView activity has been retired from the Android manifest');
assert.match(manifest, /android:name="\.NativeAudioActivity"/,
  'the native Media3 audio activity remains registered');
assert.match(gradle, /versionCode = 31/);
assert.match(gradle, /versionName = "0.10.12"/);
assert.match(gradle, /applicationIdSuffix = "\.preview.nativecompose.v4"/,
  'the native preview uses its isolated installation identity');
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/,
  'the production application identity is unchanged');
assert.match(workflow, /node scripts\/test-native-gateway\.mjs/);

console.log('Native notebook landing, original service labels, native navigation and retired audio WebView registration are valid.');
