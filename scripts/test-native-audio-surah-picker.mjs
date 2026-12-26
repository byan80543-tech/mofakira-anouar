import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL(path, import.meta.url));

const activity = read("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const mediaCatalog = read("../android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt");
const quranCatalog = read("../android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranCatalog.kt");
const policy = read("../android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranPlaybackPolicy.kt");
const service = read("../android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt");
const redirect = read("../android/app/src/main/java/com/anwar/mofakira/playback/ApprovedRedirectHttpDataSource.kt");

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1, "The native Quran section must exist.");
assert.notEqual(radioStart, -1, "The radio section must remain separate.");
const quranScreen = activity.slice(quranStart, radioStart);
assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes("OfflineQuranCatalog.load(this)"));
assert.ok(quranScreen.includes("RecordingRightsStatus.APPROVED"));
assert.ok(quranScreen.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(quranScreen.includes("addAudioCardGrid"));
assert.doesNotMatch(quranScreen, /ستظهر التلاوات هنا|المحفوظ محلياً داخل التطبيق/,
  "The Quran screen must stay minimal and show no instructional filler.");

assert.doesNotMatch(activity, /renderDownloadableQuranCatalog|showQuranEditionSurahActions|downloadQuranEditionSurah|playQuranEditionSurah|NativeQuranDownloadManager|NativeQuranSurahDownloadWorker|Mp3QuranV4Catalog|WorkManager/,
  "No Quran stream or download pipeline remains.");
assert.doesNotMatch(mediaCatalog, /mp3quran\.net|api\/v3|archive\.org|way2quran|al-badr\.net|d1\.islamhouse/,
  "The audio media catalogue carries no third-party Quran, lesson or devotional endpoints.");
assert.match(mediaCatalog, /isAllowedLiveRadioUrl/);
assert.match(policy, /quran-library\/bundled/);
assert.match(policy, /startsWith\("offline-quran:"\)/);
assert.match(service, /isAllowedMediaItem/);
assert.match(redirect, /isAllowedLiveRadioUrl/);
assert.match(redirect, /internal object NativeMediaRedirectPolicy[\s\S]*?return null/);
assert.match(activity, /MODE_QURAN -> renderQuran\(\)/);
assert.match(activity, /MODE_QURAN -> Unit/);
for (const retired of [
  "../android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranDownloadManager.kt",
  "../android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranSurahDownloadWorker.kt",
  "../android/app/src/main/java/com/anwar/mofakira/playback/Mp3QuranV4Catalog.kt"
]) assert.equal(exists(retired), false, "Retired downloader must be absent: " + retired);

assert.doesNotMatch(activity, /android\.webkit\.WebView|JavascriptInterface/);
console.log("Native Quran audio is bundled-only; phone imports, external catalogues and audio downloads are retired.");
