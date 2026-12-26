import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const nativePrayer = read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const tasbih = read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt");
const adaptiveIcon = read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml");
const fallbackIcon = read("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml");
const foreground = read("android/app/src/main/res/drawable/ic_launcher_foreground.xml");
const monochrome = read("android/app/src/main/res/drawable/ic_launcher_monochrome.xml");
const colors = read("android/app/src/main/res/values/colors.xml");
const retiredIconArtworkPath = new URL("../android/app/src/main/res/drawable-nodpi/ic_launcher_artwork.webp", import.meta.url);
// The approved artwork remains the launcher icon, not a duplicate hero inside the home.
assert.ok(!home.includes("painterResource(R.drawable.ic_launcher_artwork)"));
assert.ok(!home.includes("غلاف مفكرة أنوار"));
assert.ok(home.includes(".size(width = 48.dp, height = 48.dp)"),
  "home header icons expose Android-sized 48dp touch targets");
assert.ok(home.includes(".height(48.dp)"),
  "home search and primary action use 48dp touch height");
assert.ok(home.includes(".heightIn(min = 48.dp)"),
  "home category chips expose 48dp touch height");
assert.ok(home.includes("HomeGlyphIcon(glyph, iconTint"),
  "home icons remain path-drawn native Android glyphs");
assert.ok(tasbih.includes("CounterGlyphView"));
assert.ok(tasbih.includes('counterGlyphButton(true, "زيادة العداد")'));
assert.ok(tasbih.includes('counterGlyphButton(false, "إنقاص العداد")'));
assert.ok(tasbih.includes("AnwarAndroidPalette.Background"));
assert.ok(tasbih.includes("AnwarAndroidPalette.Primary"));
assert.ok(!tasbih.includes("SettingsGlyphView"));
assert.ok(!/themePanel|themeToggle|themeExpanded|chooseTheme\(|private val themes = listOf/.test(tasbih),
  "Tasbih uses one Android palette without a theme changer");
assert.ok(tasbih.includes("minimumHeight = dp(48)"), "Tasbih action buttons have a 48dp minimum target");

const workflow = read(".github/workflows/build-anwar-android.yml");
const legacyActivityPath = new URL("../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt", import.meta.url);

assert.match(manifest, /android:icon="@mipmap\/ic_launcher"/);
assert.match(manifest, /android:roundIcon="@mipmap\/ic_launcher"/);
assert.doesNotMatch(manifest, /RECORD_AUDIO|android\.hardware\.microphone|android\.speech\.RecognitionService/,
  "the native Android app no longer declares microphone permission, hardware use or a speech-recognition service query");

assert.match(adaptiveIcon, /<adaptive-icon[\s\S]*?<background[\s\S]*?<foreground[\s\S]*?<monochrome/);
assert.match(adaptiveIcon, /android:drawable="@drawable\/ic_launcher_foreground"/);
assert.match(fallbackIcon, /<vector[\s\S]*?#063B36[\s\S]*?#E3B85F[\s\S]*?#E7BC65/);
assert.match(foreground, /android:fillColor="#E3B85F"/, "the primary privacy shield uses the gold brand color");
assert.match(foreground, /android:fillColor="#E7BC65"/, "the padlock is clearly visible in the foreground");
assert.match(foreground, /android:pathData="M54,20 L76,28/, "the notebook emblem contains the central shield");
assert.match(foreground, /M45,44 L45,39 C45,32/, "the shield contains a padlock shackle");
assert.match(foreground, /#58A99A/, "subtle circuit traces indicate encryption");
assert.doesNotMatch(foreground + monochrome + fallbackIcon, /feather|quill|ريشة|قلم/i,
  "the approved launcher icon contains no feather or pen motif");
assert.match(colors, /#063B36/);
assert.match(colors, /#D7B05D/);
assert.match(monochrome, /<vector[\s\S]*?M54,20 L76,28/);
assert.ok(!fs.existsSync(retiredIconArtworkPath), "the superseded pen-led launcher artwork is removed");

// The retired PWA/Legacy activity no longer owns microphone or permission flows.
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(main + home + nativePrayer + notebook + tasbih, /LegacyWebActivity/);
assert.ok(!fs.existsSync(legacyActivityPath));

// The Android notebook and Tasbih are both microphone-free.
assert.doesNotMatch(notebook + tasbih, /RecognizerIntent|SpeechRecognizer|REQUEST_MICROPHONE|REQUEST_SPEECH|RECORD_AUDIO|startPoetryDictation|launchPoetryDictation|إلقاء صوتي/);

// Native adhan uses Android's exact-alarm special access for timed background delivery.
// Notification permission is optional and must not gate actual MediaPlayer playback.
assert.match(nativePrayer, /requestRequiredAccess\(\)/);
assert.match(nativePrayer, /Settings\.ACTION_REQUEST_SCHEDULE_EXACT_ALARM/);
assert.doesNotMatch(nativePrayer, /Manifest\.permission\.POST_NOTIFICATIONS|requestNotificationAccess|hasNotificationAccess/);

assert.match(workflow, /node scripts\/test-android-permissions-and-icon\.mjs/);
console.log("PASS: Android launcher art, legacy screen retirement and microphone-free native writing/Tasbih.");
