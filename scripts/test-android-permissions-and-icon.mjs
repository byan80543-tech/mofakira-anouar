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
const foreground = read("android/app/src/main/res/drawable/ic_launcher_foreground.xml");
const colors = read("android/app/src/main/res/values/colors.xml");
const retiredIconArtworkPath = new URL("../android/app/src/main/res/drawable-nodpi/ic_launcher_artwork.webp", import.meta.url);
const selectedArtworkParts = Array.from({ length: 8 }, (_, index) => read("android/launcher-assets/ic_launcher_user_selected.webp.base64.part" + String(index).padStart(2, "0"))).join("");
const selectedArtworkBytes = Buffer.from(selectedArtworkParts, "base64");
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
assert.doesNotMatch(adaptiveIcon, /<monochrome/, "the exact supplied image remains the adaptive launcher artwork");
assert.match(adaptiveIcon, /<background android:drawable="@drawable\/ic_launcher_user_selected"\s*\/>/,
  "the selected user artwork is the actual adaptive icon background");
assert.match(fallbackIcon, /<bitmap[\s\S]*?android:src="@drawable\/ic_launcher_user_selected"/,
  "legacy launchers use the same selected artwork");
assert.match(foreground, /android:fillColor="#00000000"/,
  "the adaptive foreground remains transparent and does not cover the selected image");
assert.doesNotMatch(foreground + fallbackIcon, /#0A5148|#E3B85F|#E7BC65|#58A99A/,
  "the previous teal vector illustration is no longer layered over the launcher");
assert.doesNotMatch(foreground + fallbackIcon, /feather|quill|ريشة|قلم/i,
  "the selected launcher identity contains no feather or pen motif");
assert.match(colors, /#0B1428/, "the fallback color matches the selected navy artwork");
assert.match(colors, /#D7B05D/);
assert.ok(!fs.existsSync(retiredIconArtworkPath), "the superseded pen-led launcher artwork is removed");
assert.equal(selectedArtworkBytes.length, 46028, "the selected artwork source has the exact approved byte length");
assert.equal(createHash("sha256").update(selectedArtworkBytes).digest("hex"), "1b29a68d68297b0761a58d9a036e08aa5c5c035dfa86c26ee4e296cdc8e6d418", "the selected artwork source matches the approved transparent NB / NOTEBOOK / Anouar image");
assert.equal(selectedArtworkBytes.toString("ascii", 0, 4), "RIFF");
assert.equal(selectedArtworkBytes.toString("ascii", 8, 12), "WEBP");
const versionCode = Number(androidGradle.match(/versionCode = (\d+)/)?.[1] ?? 0);
const versionName = androidGradle.match(/versionName = "([^"]+)"/)?.[1] ?? "";
assert.ok(Number.isSafeInteger(versionCode) && versionCode > 0,
  "the native production package declares a positive integer versionCode");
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
console.log("PASS: Android launcher art, legacy screen retirement and microphone-free native writing/Tasbih.");
