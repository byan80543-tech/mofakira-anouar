import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL(path, import.meta.url));

const activity = read("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const mediaCatalog = read("../android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt");
const quranCatalog = read("../android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranCatalog.kt");
const policy = read("../android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranPlaybackPolicy.kt");
const service = read("../android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt");

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1, "The native Quran section must exist.");
assert.notEqual(radioStart, -1, "The local radio section must remain separate.");
const quranScreen = activity.slice(quranStart, radioStart);
assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes("OfflineQuranCatalog.load(this)"));
assert.ok(quranScreen.includes("RecordingRightsStatus.APPROVED"));
assert.ok(quranScreen.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(quranScreen.includes("addAudioCardGrid"));

assert.ok(activity.includes("OfflineQuranCatalog.approvedBroadcastTracks"));
assert.ok(activity.includes("Player.REPEAT_MODE_ALL"));
assert.ok(activity.includes("playAvailableQuranBroadcast"));
assert.ok(activity.includes("إذاعة أنوار المحلية"));
assert.doesNotMatch(activity, /renderDownloadableQuranCatalog|showQuranEditionSurahActions|downloadQuranEditionSurah|playQuranEditionSurah|NativeQuranDownloadManager|NativeQuranSurahDownloadWorker|Mp3QuranV4Catalog|WorkManager/,
  "No Quran stream or download pipeline remains.");

assert.doesNotMatch(mediaCatalog, /https|radio\.mp3|LiveStation/);
assert.ok(mediaCatalog.includes("الفاتحة"));
assert.ok(mediaCatalog.includes("الناس"));
assert.match(quranCatalog, /MAX_MOROCCAN_RECITERS = 5/);
assert.match(quranCatalog, /tracks\.size != 114/);
assert.match(quranCatalog, /countryCode\.uppercase\(\) != "MA"/);
assert.match(quranCatalog, /rightsEvidence/);
assert.ok(policy.includes("quran-library/bundled"));
assert.ok(policy.includes('startsWith("offline-quran:")'));
assert.doesNotMatch(policy, /https|radio:/);
assert.match(service, /LocalOnlyMediaDataSourceFactory/);
assert.match(service, /Network or non-catalogued media source rejected/);

for (const retired of [
  "../android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranDownloadManager.kt",
  "../android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranSurahDownloadWorker.kt",
  "../android/app/src/main/java/com/anwar/mofakira/playback/Mp3QuranV4Catalog.kt",
  "../android/app/src/main/java/com/anwar/mofakira/playback/ApprovedRedirectHttpDataSource.kt"
]) assert.equal(exists(retired), false, "Retired network audio source must be absent: " + retired);

assert.doesNotMatch(activity, /android\.webkit\.WebView|JavascriptInterface/);
console.log("Native Quran audio and radio are local-only; radio requires a individually approved Moroccan surahs, including mixed-reciter queues.");
