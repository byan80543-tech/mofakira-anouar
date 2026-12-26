import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const activity = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt", import.meta.url),
  "utf8"
);
const mediaCatalog = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt", import.meta.url),
  "utf8"
);
const downloadManager = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranDownloadManager.kt", import.meta.url),
  "utf8"
);
const downloadWorker = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranSurahDownloadWorker.kt", import.meta.url),
  "utf8"
);
const v4Catalog = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/playback/Mp3QuranV4Catalog.kt", import.meta.url),
  "utf8"
);

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1, "The native Quran section must exist.");
assert.notEqual(radioStart, -1, "The radio section must remain separate.");
const downloadableStart = activity.indexOf("private fun renderDownloadableQuranCatalog()", quranStart);
assert.notEqual(downloadableStart, -1, "The native Quran download section must exist.");
const quranScreen = activity.slice(quranStart, downloadableStart);

assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes("المحفوظ محلياً داخل التطبيق"));
assert.ok(quranScreen.includes("addAudioCardGrid"));
assert.ok(quranScreen.includes("المحفوظ محلياً داخل التطبيق"));

const libraryStart = activity.indexOf("private fun renderOfflineQuranLibrary()");
assert.notEqual(libraryStart, -1, "The bundled offline Quran catalogue must render.");
const library = activity.slice(libraryStart, downloadableStart);
const downloadable = activity.slice(downloadableStart, radioStart);
assert.ok(library.includes("OfflineQuranCatalog.load(this)"));
assert.ok(library.includes("addAudioCardGrid"),
  "Reciters and surahs are rendered in native Android card grids.");
assert.ok(activity.includes('Typeface.create("sans-serif-medium"'),
  "Quran names use the native Android system font.");
assert.ok(library.includes("RecordingRightsStatus.APPROVED"),
  "Only rights-approved recordings can expose playback.");
assert.ok(library.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(library.includes("NativeMediaCatalog.surahNames.getOrNull"));

assert.doesNotMatch(quranScreen, /ابحث عن قارئ|ListView|Spinner|طريقة التشغيل|تلاوة متتابعة|سورة واحدة|surahPicker|showSurahPickerDialog/,
  "The local Moroccan archive section must stay free of the retired web-era picker.");
assert.ok(downloadable.includes("NativeQuranDownloadManager.enqueueSurahDownload"));
assert.ok(downloadable.includes("WorkManager.getInstance(applicationContext)"));
assert.ok(downloadable.includes("getWorkInfosForUniqueWorkLiveData"));
assert.ok(downloadable.includes("Mp3QuranV4Catalog.resolveSurah"));
assert.ok(downloadable.includes("NativeQuranDownloadManager.findDownloaded"));
assert.ok(downloadable.includes('setItems(arrayOf("استماع", "حفظ دون إنترنت", "تشغيل المحفوظ"))'));
assert.ok(downloadable.includes("addAudioCardGrid"));
assert.ok(downloadable.includes("showQuranEditionSurahActions"));
assert.ok(downloadManager.includes("enqueueUniqueWork"));
assert.ok(downloadManager.includes("ExistingWorkPolicy.KEEP"));
assert.ok(downloadManager.includes("NetworkType.CONNECTED"));
assert.ok(downloadManager.includes("filesDir"));
assert.ok(downloadWorker.includes("CoroutineWorker"));
assert.ok(downloadWorker.includes(".part"));
assert.ok(downloadWorker.includes("expectedSha256"));
assert.ok(downloadWorker.includes("output.fd.sync()"));
assert.ok(v4Catalog.includes("https://api.mp3quran.net/v4"));
assert.ok(v4Catalog.includes("files"));
assert.ok(v4Catalog.includes("sha256"));
assert.ok(v4Catalog.includes("mp3quran-v4-cache.json"));
assert.ok(mediaCatalog.includes("العيون الكوشي"));
assert.ok(mediaCatalog.includes("ورش عن نافع"));
assert.ok(mediaCatalog.includes("https://server11.mp3quran.net/koshi/"));
assert.ok(mediaCatalog.includes("https://server9.mp3quran.net/omar_warsh/"));
assert.ok(mediaCatalog.includes("رشيد بلعالية"));
assert.ok(mediaCatalog.includes("https://server6.mp3quran.net/bl3/Rewayat-Warsh-A-n-Nafi/"));
assert.doesNotMatch(activity, /showSurahPickerDialog|applyReciterFilter|playQuran\(|NativeMediaCatalog\.loadReciters\(\)|QURAN_PLAY_MODE_/,
  "The retired online Quran picker and streaming path must not remain callable.");
assert.match(activity, /MODE_QURAN -> Unit/,
  "Entering Quran mode must not fetch a remote catalogue.");
assert.doesNotMatch(activity, /android\.webkit\.WebView|JavascriptInterface/,
  "The Quran library must remain native Android code.");

console.log("Native offline Quran screen and retired legacy UI checks passed.");
