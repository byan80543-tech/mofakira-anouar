import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(path, 'utf8');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const scheduler = read('android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmScheduler.kt');
const receiver = read('android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmReceiver.kt');
const boot = read('android/app/src/main/java/com/anwar/mofakira/alarm/BootReceiver.kt');
const calendar = read('android/app/src/main/java/com/anwar/mofakira/alarm/PrayerCalendarRepository.kt');
const worker = read('android/app/src/main/java/com/anwar/mofakira/alarm/PrayerRefreshWorker.kt');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt');
const playback = read('android/app/src/main/java/com/anwar/mofakira/playback/AdhanPlaybackService.kt');

// Location privacy boundary: the native prayer path must use the selected city, not device location.
assert.doesNotMatch(
  manifest,
  /ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|ACCESS_BACKGROUND_LOCATION/,
  'the Android app does not request Android location permissions'
);
assert.match(calendar, /LocalPrayerCalculator\.calculateDay\(/, 'calendar uses the bundled native calculator');
assert.doesNotMatch(
  calendar,
  /https?:\/\/|HttpURLConnection|OkHttpClient|LocationManager|FusedLocationProvider/,
  'calendar generation has no network or location provider'
);

// One system alarm at a time, advanced by the receiver after each prayer.
assert.match(scheduler, /AlarmManager\.RTC_WAKEUP/, 'scheduled alarm wakes the device for the event');
assert.match(scheduler, /setAlarmClock\(/, 'exact alarm path uses Android AlarmClock when permitted');
assert.match(scheduler, /setAndAllowWhileIdle\(/, 'an inexact fallback exists when exact access is unavailable');
assert.match(receiver, /PrayerAlarmScheduler\.scheduleNext\(context\)/, 'receiver advances to the next saved event');
assert.match(receiver, /startForegroundService\(context, serviceIntent\)/, 'playback is handed to the native foreground service');
assert.match(boot, /ACTION_BOOT_COMPLETED/, 'schedule restoration handles device boot');
assert.match(boot, /ACTION_TIME_CHANGED/, 'schedule restoration handles system clock changes');
assert.match(boot, /ACTION_TIMEZONE_CHANGED/, 'schedule restoration handles timezone changes');

// Explicit battery findings: these are real existing activities, not hidden assumptions.
assert.match(worker, /PeriodicWorkRequestBuilder<PrayerRefreshWorker>\(24, TimeUnit\.HOURS\)/,
  'current calendar maintenance runs as a 24-hour periodic WorkManager job');
assert.match(activity, /handler\.postDelayed\(this, 1_000L\)/,
  'native screen countdown currently updates once per second while the screen is active');
assert.match(activity, /handler\.removeCallbacks\(countdownTicker\)/,
  'native countdown callback is removed when the activity pauses');
assert.match(playback, /setWakeMode\(applicationContext, PowerManager\.PARTIAL_WAKE_LOCK\)/,
  'partial wake lock is tied to the actual media playback path');

console.log('ANOUAR SOLAR ENGINE: Android location, alarm, boot, periodic maintenance and foreground countdown boundaries verified.');
