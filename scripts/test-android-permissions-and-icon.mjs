import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const nativePrayer = read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const tasbih = read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt");
const tasbih = read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt");
const adaptiveIcon = read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml");
const fallbackIcon = read("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml");
const monochrome = read("android/app/src/main/res/drawable/ic_launcher_monochrome.xml");
const colors = read("android/app/src/main/res/values/colors.xml");
const iconArtworkPath = new URL("../android/app/src/main/res/drawable-nodpi/ic_launcher_artwork.webp", import.meta.url);

const workflow = read(".github/workflows/build-anwar-android.yml");
const legacyActivityPath = new URL("../android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt", import.meta.url);

assert.match(manifest, /android:icon="@mipmap\/ic_launcher"/);
assert.match(manifest, /android:roundIcon="@mipmap\/ic_launcher"/);
assert.doesNotMatch(manifest, /RECORD_AUDIO|android\.hardware\.microphone|android\.speech\.RecognitionService/,
  "the native Android app no longer declares microphone permission, hardware use or a speech-recognition service query");

assert.match(adaptiveIcon, /<adaptive-icon[\s\S]*?<background[\s\S]*?<foreground[\s\S]*?<monochrome/);
assert.match(adaptiveIcon, /android:drawable="@drawable\/ic_launcher_artwork"/);
assert.match(fallbackIcon, /<bitmap[\s\S]*?@drawable\/ic_launcher_artwork/);
assert.match(colors, /#06152B/);
const iconArtworkBytes = fs.readFileSync(iconArtworkPath);
assert.ok(iconArtworkBytes.length > 4000);
assert.equal(iconArtworkBytes.toString("ascii", 0, 4), "RIFF");
assert.equal(iconArtworkBytes.toString("ascii", 8, 12), "WEBP");
assert.match(monochrome, /<vector/);

// The retired PWA/Legacy activity no longer owns microphone or permission flows.
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(main + home + nativePrayer + notebook + tasbih, /LegacyWebActivity/);
assert.ok(!fs.existsSync(legacyActivityPath));

// Notebook dictation remains on-demand; Tasbih has no microphone or speech recognizer.
assert.match(notebook, /private fun startPoetryDictation\\(editor: EditText\\)[\\s\\S]*?requestPermissions\\([\\s\\S]*REQUEST_MICROPHONE/);
assert.match(notebook, /Manifest\\.permission\\.RECORD_AUDIO/);
assert.doesNotMatch(tasbih, /SpeechRecognizer|RecognizerIntent|RecognitionListener|RECORD_AUDIO|Manifest\\.permission|permissionRequestCode|voiceRequested|voiceButton|voiceStatus|startVoice|stopVoice|countPhraseMatches|normalizeSpeech|ميكروفون|🎙|العد الصوتي/);

// Native adhan uses Android's exact-alarm special access for timed background delivery.
// Notification permission is optional and must not gate actual MediaPlayer playback.
assert.match(nativePrayer, /requestRequiredAccess\(\)/);
assert.match(nativePrayer, /Settings\.ACTION_REQUEST_SCHEDULE_EXACT_ALARM/);
assert.doesNotMatch(nativePrayer, /Manifest\.permission\.POST_NOTIFICATIONS|requestNotificationAccess|hasNotificationAccess/);

assert.match(workflow, /node scripts\/test-android-permissions-and-icon\.mjs/);
console.log("PASS: Android launcher art, legacy screen retirement and microphone-free native writing/Tasbih.");
