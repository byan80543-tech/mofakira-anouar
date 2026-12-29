import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL(path, import.meta.url));

const activity = read("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const radioLauncher = read("../android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt");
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
assert.ok(quranScreen.includes("OfflineQuranCatalog.installBundledTrack"));
assert.ok(quranScreen.includes("OfflineQuranCatalog.isValidBundledTrack"));
assert.ok(quranScreen.includes("addAudioCardGrid"));

assert.ok(activity.includes("OfflineQuranCatalog.validBroadcastTracks"));
assert.ok(activity.includes("Player.REPEAT_MODE_ONE"));
assert.doesNotMatch(activity, /Player\.REPEAT_MODE_ALL/);
assert.ok(activity.includes('it.reciter.id == "abdelrahman-benmoussa" && it.track.surahNumber == 2'));
assert.ok(radioLauncher.includes('const val RECITER_ID = "abdelrahman-benmoussa"'));
assert.ok(radioLauncher.includes("const val BAQARAH_SURAH = 2"));
assert.ok(radioLauncher.includes("player.setMediaItem(target)"));
assert.ok(radioLauncher.includes("player.play()"));
assert.doesNotMatch(radioLauncher, /NativeAudioActivity::class\.java/);
assert.ok(activity.includes("playAvailableQuranBroadcast"));
assert.ok(activity.includes("إذاعة أنوار المحلية"));
assert.doesNotMatch(activity, /RecordingRightsStatus|rightsStatus|rightsEvidence|isApprovedTrack|approvedBroadcastTracks/,
  "Rights-review metadata must not gate local audio playback.");
assert.doesNotMatch(activity, /renderDownloadableQuranCatalog|showQuranEditionSurahActions|downloadQuranEditionSurah|playQuranEditionSurah|NativeQuranDownloadManager|NativeQuranSurahDownloadWorker|Mp3QuranV4Catalog|WorkManager/,
  "No Quran stream or download pipeline remains.");

assert.doesNotMatch(mediaCatalog, /https|radio\.mp3|LiveStation/);
assert.ok(mediaCatalog.includes("الفاتحة"));
assert.ok(mediaCatalog.includes("الناس"));
assert.match(quranCatalog, /MAX_MOROCCAN_RECITERS = 5/);
assert.ok(quranCatalog.includes("assets.list"));
assert.ok(quranCatalog.includes("hasSupportedAudioSignature"));
assert.ok(quranCatalog.includes("sha256(temporary) == copiedSourceHash"));
assert.doesNotMatch(quranCatalog, /RecordingRightsStatus|rightsStatus|rightsEvidence|license|isApprovedTrack|approvedBroadcastTracks/);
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
console.log("Native radio uses one hash-verified local Baqarah recording by the requested reciter; no network audio fallback.");
