import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const read = (path) => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const nativePrayer = read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const tasbih = read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt");
const adaptiveIcon = read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml");
const fallbackIcon = read("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml");
const colors = read("android/app/src/main/res/values/colors.xml");
const retiredIconArtworkPath = new URL("../android/app/src/main/res/drawable-nodpi/ic_launcher_artwork.webp", import.meta.url);
const selectedArtworkBytes = fs.readFileSync(new URL("../android/launcher-assets/ic_launcher_user_selected.webp", import.meta.url));
const androidGradle = read("android/app/build.gradle.kts");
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

assert.match(adaptiveIcon, /<adaptive-icon[\s\S]*?<background[\s\S]*?<foreground/);
assert.doesNotMatch(adaptiveIcon, /<monochrome/, "the approved full notebook artwork remains the adaptive launcher identity");
assert.match(adaptiveIcon, /<background android:drawable="@color\/anwar_icon_background"\s*\/>/,
  "the adaptive icon uses the stable deep-navy background layer");
assert.match(adaptiveIcon, /<foreground android:drawable="@drawable\/ic_launcher_adaptive_foreground"\s*\/>/,
  "the adaptive foreground uses the shared safe-area composition");
assert.match(fallbackIcon, /<bitmap[\s\S]*?android:src="@drawable\/ic_launcher_user_selected"/,
  "legacy launchers use the full selected artwork");
assert.match(colors, /<color name="anwar_icon_background">#0B1428<\/color>/);
assert.match(colors, /#D7B05D/);
assert.ok(!fs.existsSync(retiredIconArtworkPath), "the superseded pen-led launcher artwork is removed");
assert.equal(selectedArtworkBytes.length, 1742, "the full safe-area artwork byte length is exact");
assert.equal(selectedArtworkBytes.toString("ascii", 0, 4), "RIFF");
assert.equal(selectedArtworkBytes.toString("ascii", 8, 12), "WEBP");
assert.equal(createHash("sha256").update(selectedArtworkBytes).digest("hex"), "5d71f189d032035b9ac197e2f3c3767caab37ff5e72cf251e1888e576a8c1c2b",
  "the complete notebook artwork fits the adaptive safe area and matches the reviewed asset");
const versionCode = Number(androidGradle.match(/val officialGoldenVersionCode = (\d+)/)?.[1] ?? 0);
const versionCodeAssignment = androidGradle.match(/versionCode = officialGoldenVersionCode/);
const versionName = androidGradle.match(/versionName = "([^"]+)"/)?.[1] ?? "";
assert.ok(Number.isSafeInteger(versionCode) && versionCode > 0 && versionCodeAssignment,
  "the native production package uses one positive official Golden versionCode source");
assert.match(versionName, /^\d+\.\d+\.\d+$/,
  "the native production package declares a semantic versionName");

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
console.log("PASS: full Golden launcher artwork, adaptive safe-area/legacy layers, legacy screen retirement and microphone-free native writing/Tasbih.");
