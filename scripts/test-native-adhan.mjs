import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const read = (path) => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const religiousGate = read("android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt");
const nativePrayer = read("android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt");
const nativePrayerUi = read("android/app/src/main/java/com/anwar/mofakira/NativePrayerScreen.kt");
const scheduler = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmScheduler.kt");
const receiver = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmReceiver.kt");
const service = read("android/app/src/main/java/com/anwar/mofakira/playback/AdhanPlaybackService.kt");
const audioFocusPolicy = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeAdhanAudioFocusPolicy.kt");
const calendar = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerCalendarRepository.kt");
const prayer = read("prayer-times.js");
const prayerSettings = read("android/app/src/main/java/com/anwar/mofakira/PrayerSettings.kt");
const voiceCatalog = read("android/app/src/main/java/com/anwar/mofakira/playback/VoiceCatalog.kt");
const appGradle = read("android/app/build.gradle.kts");
const companionReadme = read("android/README.md");
const refreshWorker = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerRefreshWorker.kt");
const localCalculator = read("android/app/src/main/java/com/anwar/mofakira/alarm/LocalPrayerCalculator.kt");

assert.match(manifest, /SCHEDULE_EXACT_ALARM/);
assert.match(manifest, /FOREGROUND_SERVICE_MEDIA_PLAYBACK/);
assert.match(manifest, /android:foregroundServiceType="mediaPlayback"/);
assert.match(manifest, /RECEIVE_BOOT_COMPLETED/);
assert.match(manifest, /android:name="\.NativeAppGateActivity"[\s\S]*?android:exported="true"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
assert.match(manifest, /android:name="\.MainActivity"[\s\S]*?android:exported="false"/);
assert.equal((manifest.match(/android.intent.category.LAUNCHER/g) || []).length, 1);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(main + home + notebook + religiousGate + nativePrayer, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/,
  "native app screens must not expose the retired full-web destination");
assert.match(main, /class MainActivity : ComponentActivity\(\)/);
assert.match(main, /NativeHomeScreen\(/);
assert.match(main, /onOpenPrayer = \{ open\(NativePrayerActivity::class\.java\) \}/);
assert.match(home, /HomeServiceItem\("مواقيت الصلاة والأذان"\)/,
  "the single main services menu routes to native prayer settings");
assert.match(main, /onOpenPrayer = \{ open\(NativePrayerActivity::class\.java\) \}/);
assert.match(religiousGate, /NativePrayerActivity::class\.java/);
assert.match(nativePrayer, /class NativePrayerActivity : ComponentActivity\(\)/);
assert.match(nativePrayer, /PrayerCalendarRepository\.refreshAndSchedule\(this\)/);
assert.match(nativePrayer, /setContent\s*\{/);
assert.match(nativePrayerUi, /NativePrayerScreen/);
assert.match(nativePrayerUi, /CenterAlignedTopAppBar/);
assert.match(nativePrayerUi, /CardDefaults\.cardColors/);
assert.match(nativePrayerUi, /NextPrayerHero/);
assert.match(nativePrayerUi, /GMT · UTC/);
assert.match(nativePrayerUi, /DropdownMenu/);
assert.match(nativePrayer, /PrayerSettings\.updateNative\(/);
assert.match(nativePrayer, /Settings\.ACTION_REQUEST_SCHEDULE_EXACT_ALARM/);
assert.doesNotMatch(nativePrayer, /POST_NOTIFICATIONS|requestNotificationAccess|hasNotificationAccess|onRequestPermissionsResult/,
  "the exact background adhan must not be gated by the optional notification permission");
assert.match(nativePrayer, /if \(hasExactAlarmAccess\(\)\)/);
assert.match(nativePrayer, /waitingForExactAlarmSettings = true/);
assert.match(nativePrayer, /يفتح Android صفحة إذن المنبّهات الدقيقة/);
assert.match(nativePrayerUi, /دون إرسال الموقع/);
assert.doesNotMatch(nativePrayer, /AlertDialog|Toast/,
  "adhan activation must not add intermediate permission prompts or toast noise");
assert.match(nativePrayer, /requestExactAlarmAccess\(\)/);
assert.match(nativePrayer, /AdhanPlaybackService\.EXTRA_TEST_MODE/);
assert.match(nativePrayer, /Intent\(this, ReligiousGateActivity::class\.java\)/);

assert.match(scheduler, /setAlarmClock/);
assert.match(scheduler, /AlarmClockInfo/);
assert.match(scheduler, /canScheduleExactAlarms\(\)/);
assert.doesNotMatch(scheduler, /setAndAllowWhileIdle/);
assert.match(scheduler, /Precise background adhan is waiting for Android Alarms and reminders access/);
assert.match(nativePrayer, /الأذان محفوظ، لكن تشغيله الدقيق ينتظر إذن/);
assert.match(receiver, /PrayerAlarmScheduler\.scheduleNext\(context\)/);
assert.match(receiver, /startForegroundService/);
assert.match(service, /ServiceCompat\.startForeground/);
assert.match(service, /MediaPlayer/);
assert.ok(service.includes("playbackVolume = config.volume.coerceIn(0f, 1f)"));
assert.match(service, /if \(!requestAudioFocus\(\)\)/,
  "the local adhan must not play when Android denies audio focus");
assert.match(service, /setOnAudioFocusChangeListener\(focusChangeListener/);
assert.match(service, /active\.pause\(\)/,
  "transient audio-focus loss must pause the adhan");
assert.match(service, /active\.start\(\)/,
  "playback may resume only after audio focus is gained again");
assert.match(service, /DUCK_VOLUME_MULTIPLIER = 0\.2f/);
assert.match(service, /abandonAudioFocus\(focusChangeListener\)/,
  "legacy audio focus must be abandoned with the same listener used to request it");
assert.match(audioFocusPolicy, /AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK/);
assert.match(audioFocusPolicy, /AUDIOFOCUS_LOSS_TRANSIENT/);
assert.match(audioFocusPolicy, /AUDIOFOCUS_LOSS/);
assert.match(audioFocusPolicy, /AUDIOFOCUS_REQUEST_GRANTED/);
assert.match(service, /VoiceCache\.cachedFile\(this, config\.voiceKey\)/);
assert.match(calendar, /LocalPrayerCalculator\.calculateDay/);
assert.match(calendar, /PrayerSettings\.saveEvents\(context, events\.toString\(\), config\)/);
assert.doesNotMatch(calendar, /HttpURLConnection|api\.aladhan\.com|calendarByCity|URL\(/);
assert.match(localCalculator, /"UTC"/);
assert.doesNotMatch(localCalculator, /Africa\/Casablanca/, "Morocco uses fixed GMT after the official change");
assert.match(localCalculator, /"El Jadida"/);
assert.match(localCalculator, /"Agadir"/);
assert.match(localCalculator, /"Meknes"/);
assert.match(localCalculator, /"الحسيمة"/);
assert.match(localCalculator, /fun supportedCities\(\)/);
assert.match(localCalculator, /fun supportedCities\(country: String\)/);
assert.match(localCalculator, /fun isSupportedCity\(/);
assert.match(localCalculator, /tuneSunrise = -5\.0, tuneDhuhr = 5\.0, tuneMaghrib = 5\.0/);

assert.match(prayer, /privatePrefs\.subscribe\(applyVaultPrayerPreferences\)/);
assert.match(prayer, /function applyVaultPrayerPreferences\(snapshot\)/);
assert.doesNotMatch(prayer, /localStorage|sessionStorage/);
assert.match(prayer, /enabledInput\.addEventListener/);
assert.match(prayer, /لا يضمن استمرار الصوت بعد إغلاق الصفحة/);
assert.match(prayer, /const VOICES=\[\s*\{key:'calm',[^}]*assets\/adhan\/beautiful-adhan\.ogg[^}]*local:true\}\s*\]/);
assert.doesNotMatch(prayer, /key:'aqsa'|key:'haram_makki'|key:'morocco_kamal'|key:'madina'/);
assert.match(voiceCatalog, /assetPath = "www\/assets\/adhan\/beautiful-adhan\.ogg"/);

assert.match(appGradle, /syncNativeAdhanAssets/);
assert.match(appGradle, /assets\/adhan\/beautiful-adhan\.ogg/);
assert.match(appGradle, /into\("www\/assets\/adhan"\)/);
assert.match(appGradle, /assets\.srcDir\(nativeAdhanAssets\)/);
assert.match(appGradle, /dependsOn\(syncNativeAdhanAssets\)/,
  "the full recorded adhan must be staged before the APK is assembled");
assert.match(nativePrayerUi, /صوت محلي كامل · يعمل دون إنترنت/);
assert.match(service, /media\.setDataSource\(bundledFile\.absolutePath\)/);
assert.match(service, /prepared\.start\(\)/);
assert.match(service, /setSound\(null, null\)/,
  "the notification channel must stay silent; the recording itself is played by MediaPlayer");
assert.doesNotMatch(voiceCatalog, /https?:\/\/|HttpURLConnection|URL\(/);
assert.match(voiceCatalog, /EXPECTED_SHA1 = "a1fa4fd942401922c5c3301816384aae86956522"/);
const localAdhanBytes = fs.readFileSync(new URL("../assets/adhan/beautiful-adhan.ogg", import.meta.url));
assert.equal(localAdhanBytes.length, 1_229_032);
assert.equal(createHash("sha1").update(localAdhanBytes).digest("hex"),
  "a1fa4fd942401922c5c3301816384aae86956522");
assert.match(voiceCatalog, /context\.assets\.open\(voice\.assetPath\)/);
assert.match(voiceCatalog, /total != EXPECTED_BYTES/);
assert.match(refreshWorker, /ExistingPeriodicWorkPolicy\.UPDATE/);
assert.doesNotMatch(refreshWorker, /NetworkType|Constraints|CONNECTED/);
assert.equal((prayerSettings.match(/voiceKey = "calm"/g) || []).length, 3);
assert.match(prayerSettings, /fun updateNative\(/);
assert.match(prayerSettings, /fun hasCurrentSchedule\(/);
assert.match(prayerSettings, /SCHEDULE_RULE_VERSION/);
assert.match(scheduler, /PrayerSettings\.hasCurrentSchedule\(context, config\)/);
assert.match(calendar, /if \(config\.enabled && VoiceCatalog\.supports\(config\.voiceKey\)\)/);
assert.match(calendar, /PrayerAlarmScheduler\.cancel\(context\)/);
assert.match(companionReadme, /Chrome.*PWA/);
assert.match(companionReadme, /المنبهات والتذكيرات/);

console.log("PASS: native prayer calculator, offline voice, encrypted settings, system alarm scheduling and native-only navigation.");
