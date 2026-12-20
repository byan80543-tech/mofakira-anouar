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
const scheduler = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmScheduler.kt");
const receiver = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmReceiver.kt");
const messenger = read("android/app/src/main/java/com/anwar/mofakira/alarm/AdhanEventMessenger.kt");
const bootReceiver = read("android/app/src/main/java/com/anwar/mofakira/alarm/BootReceiver.kt");
const service = read("android/app/src/main/java/com/anwar/mofakira/playback/AdhanPlaybackService.kt");
const calendar = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerCalendarRepository.kt");
const prayer = read("prayer-times.js");
const prayerSettings = read("android/app/src/main/java/com/anwar/mofakira/PrayerSettings.kt");
const voiceCatalog = read("android/app/src/main/java/com/anwar/mofakira/playback/VoiceCatalog.kt");
const companionReadme = read("android/README.md");
const refreshWorker = read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerRefreshWorker.kt");
const localCalculator = read("android/app/src/main/java/com/anwar/mofakira/alarm/LocalPrayerCalculator.kt");

assert.match(manifest, /SCHEDULE_EXACT_ALARM/);
assert.match(manifest, /FOREGROUND_SERVICE_MEDIA_PLAYBACK/);
assert.match(manifest, /android:foregroundServiceType="mediaPlayback"/);
assert.match(manifest, /RECEIVE_BOOT_COMPLETED/);
assert.doesNotMatch(manifest, /android\.permission\.ACCESS_(?:COARSE|FINE|BACKGROUND)_LOCATION/,
  "the adhan must not request foreground or background location access");
assert.match(manifest, /android:name="\.NativeAppGateActivity"[\s\S]*?android:exported="true"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
assert.match(manifest, /android:name="\.MainActivity"[\s\S]*?android:exported="false"/);
assert.equal((manifest.match(/android.intent.category.LAUNCHER/g) || []).length, 1);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.doesNotMatch(main + home + notebook + religiousGate + nativePrayer, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/,
  "native app screens must not expose the retired full-web destination");
assert.match(main, /class MainActivity : ComponentActivity\(\)/);
assert.match(main, /NativeHomeScreen\(/);
assert.match(main, /onOpenReligiousGate = \{ open\(ReligiousGateActivity::class\.java\) \}/,
  "the main home opens the isolated religious wall");
assert.doesNotMatch(home, /HomeServiceItem\("مواقيت الصلاة والأذان"\)/,
  "prayer is no longer a duplicate top-level home menu item");
assert.match(home, /HomeGlyph\.TASBIH/);
assert.match(religiousGate, /PortalItem\(R\.drawable\.ic_portal_mosque, "مواقيت الصلاة والأذان"/);
assert.doesNotMatch(religiousGate, /📿|🎧|🕌|🤲/,
  "the religious service wall uses Android vector assets rather than keyboard emoji");
assert.match(religiousGate, /NativePrayerActivity::class\.java/);
assert.match(religiousGate, /NativePrayerActivity::class\.java/);
assert.match(nativePrayer, /class NativePrayerActivity : Activity\(\)/);
assert.match(nativePrayer, /PrayerCalendarRepository\.refreshAndSchedule\(this\)/);
assert.match(nativePrayer, /PrayerSettings\.updateNative\(/);
assert.match(nativePrayer, /Settings\.ACTION_REQUEST_SCHEDULE_EXACT_ALARM/);
assert.match(nativePrayer, /Manifest\.permission\.POST_NOTIFICATIONS/);
assert.match(nativePrayer, /requestNotificationAccess\(\)/);
assert.match(nativePrayer, /requestExactAlarmAccess\(\)/);
assert.match(nativePrayer, /AdhanPlaybackService\.EXTRA_TEST_MODE/);
assert.match(nativePrayer, /تفعيل الأذان خارج التطبيق/);
assert.match(nativePrayer, /Intent\(this, ReligiousGateActivity::class\.java\)/);

assert.match(scheduler, /setExactAndAllowWhileIdle/);
assert.doesNotMatch(scheduler, /AlarmClockInfo|setAlarmClock/, "prayer timing must not advertise an alarm-clock UI");
assert.doesNotMatch(scheduler, /setAndAllowWhileIdle/, "background playback must not rely on an inexact alarm fallback");
assert.match(scheduler, /Exact alarm access unavailable; background adhan is not scheduled/);
assert.match(scheduler, /if \(!exactAllowed\)/);
assert.match(scheduler, /canScheduleExactAlarms\(\)/);
assert.match(receiver, /AdhanEventMessenger\.scheduleNext\(context\)/);
assert.match(receiver, /AdhanEventMessenger\.isCurrentEvent\(context, eventId, prayerKey, timestamp\)/);
assert.ok(receiver.indexOf("AdhanEventMessenger.isCurrentEvent") < receiver.indexOf("startForegroundService"), "reject stale events before starting audio");
assert.doesNotMatch(bootReceiver, /startForegroundService|AdhanPlaybackService/, "boot receiver must only restore schedules, not start media playback");
assert.match(bootReceiver, /AdhanEventMessenger\.scheduleNext\(context\)/);
assert.match(messenger, /fun publishCalendar\(/);
assert.match(messenger, /fun createEventId\(/);
assert.match(messenger, /MessageDigest\.getInstance\("SHA-256"\)/);
assert.match(scheduler, /AdhanEventMessenger\.createEventId\(/);
assert.match(messenger, /PrayerSettings\.saveEvents\(context, payload\.toString\(\)\)/);
assert.match(messenger, /PrayerAlarmScheduler\.scheduleNext\(context\)/);
assert.match(messenger, /fun isCurrentEvent\(/);
for (const field of ["city", "country", "method", "school", "timeZone"]) {
  assert.ok(messenger.includes(`.put("${field}", config.${field})`),
    `each prayer event must be bound to the selected ${field}`);
}
assert.match(messenger, /item\.optString\("city"\) == config\.city/);
assert.match(messenger, /item\.optString\("country"\) == config\.country/);
assert.match(messenger, /item\.optString\("method"\) == config\.method/);
assert.match(messenger, /item\.optString\("school"\) == config\.school/);
assert.match(messenger, /item\.optString\("timeZone"\) == config\.timeZone/);
assert.match(scheduler, /belongsToCurrentSettings/);
assert.match(scheduler, /item\.optString\("city"\) == config\.city/);
assert.doesNotMatch(messenger, /latitude|longitude|LocationManager|FusedLocationProviderClient|https?:\/\//i,
  "the event messenger may carry prayer events only, never location data or network requests");
assert.match(receiver, /startForegroundService/);
assert.match(service, /ServiceCompat\.startForeground/);
assert.match(service, /MediaPlayer/);
assert.match(service, /addAction\(R\.drawable\.ic_stat_adhan, "إيقاف الأذان", stopPending\)/);
assert.match(service, /ACTION_STOP/);
assert.match(service, /setOnCompletionListener/);
assert.ok(service.includes("media.setVolume(config.volume, config.volume)"));
assert.match(service, /VoiceCache\.cachedFile\(this, config\.voiceKey\)/);
assert.match(calendar, /LocalPrayerCalculator\.calculateDay/);
assert.match(calendar, /AdhanEventMessenger\.publishCalendar\(context, events\)/);
assert.doesNotMatch(calendar, /PrayerAlarmScheduler\./,
  "the calendar calculator must publish through the messenger boundary");
assert.match(calendar, /AdhanEventMessenger\.cancel\(context\)/);
assert.ok(calendar.includes('PrayerSettings.saveEvents(context, "[]")'), "an unsupported or missing city must clear the encrypted prayer calendar");
assert.doesNotMatch(calendar, /HttpURLConnection|api\.aladhan\.com|calendarByCity|URL\(/);
assert.match(localCalculator, /Africa\/Casablanca/);
assert.match(localCalculator, /"Meknes"/, "Meknes remains a supported city, not a forced default");
assert.match(localCalculator, /"الحسيمة"/);
assert.match(localCalculator, /fun supportedCities\(\)/);
assert.match(localCalculator, /tuneSunrise = -5\.0, tuneDhuhr = 5\.0, tuneMaghrib = 5\.0/);

assert.match(prayer, /privatePrefs\.subscribe\(applyVaultPrayerPreferences\)/);
assert.match(prayer, /function applyVaultPrayerPreferences\(snapshot\)/);
assert.doesNotMatch(prayer, /localStorage|sessionStorage/);
assert.match(prayer, /enabledInput\.addEventListener/);
assert.match(prayer, /لا يضمن استمرار الصوت بعد إغلاق الصفحة/);
assert.match(prayer, /const VOICES=\[\s*\{key:'calm',[^}]*assets\/adhan\/beautiful-adhan\.ogg[^}]*local:true\}\s*\]/);
assert.doesNotMatch(prayer, /key:'aqsa'|key:'haram_makki'|key:'morocco_kamal'|key:'madina'/);
assert.match(voiceCatalog, /assetPath = "www\/assets\/adhan\/beautiful-adhan\.ogg"/);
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
assert.match(prayerSettings, /KEY_CITY_SELECTION_CONFIRMED/);
assert.match(prayerSettings, /p\.optString\(KEY_CITY, ""\)/);
assert.match(prayerSettings, /saved\.equals\("Meknes", ignoreCase = true\)/);
assert.match(prayerSettings, /AnwarEncryptedStore\.write\(context, STORE_NAMESPACE/);
assert.match(nativePrayer, /NativePrayerCountry\("Morocco", "المغرب", "", "21"/);
assert.match(nativePrayer, /PrayerSettings\.read\(this\)\.city\.isBlank\(\)/);
assert.match(nativePrayer, /belongsToCurrentSettings/);
assert.match(nativePrayer, /if \(!belongsToCurrentSettings\) continue/);
assert.match(nativePrayer, /item\.optString\("city"\) == config\.city/);
assert.match(scheduler, /config\.city\.isBlank\(\)/);
const adhanSourceBoundary = [nativePrayer, scheduler, receiver, service, calendar, messenger, prayerSettings, localCalculator].join("\n");
assert.doesNotMatch(adhanSourceBoundary, /\b(?:LocationManager|FusedLocationProviderClient|requestLocationUpdates|requestSingleUpdate|LocationServices)\b/,
  "the native adhan path must never read or monitor the device location");
assert.match(messenger, /if \(config\.enabled && VoiceCatalog\.supports\(config\.voiceKey\)\)/);
assert.match(messenger, /PrayerAlarmScheduler\.cancel\(context\)/);
assert.match(companionReadme, /Chrome.*PWA/);
assert.match(companionReadme, /المنبهات والتذكيرات/);

console.log("PASS: native prayer calculator, offline voice, encrypted settings, system alarm scheduling and native-only navigation.");
