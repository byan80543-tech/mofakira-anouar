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

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1, "The native Quran section must exist.");
assert.notEqual(radioStart, -1, "The radio section must remain separate.");
const downloadableStart = activity.indexOf("private fun renderDownloadableQuranCatalog()", quranStart);
assert.notEqual(downloadableStart, -1, "The native Quran download section must exist.");
const quranScreen = activity.slice(quranStart, downloadableStart);

assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes("مكتبة التلاوات المحلية"));
assert.ok(quranScreen.includes("المحفوظ محلياً داخل التطبيق"));

const libraryStart = activity.indexOf("private fun renderOfflineQuranLibrary()");
assert.notEqual(libraryStart, -1, "The bundled offline Quran catalogue must render.");
const library = activity.slice(libraryStart, downloadableStart);
const downloadable = activity.slice(downloadableStart, radioStart);
assert.ok(library.includes("OfflineQuranCatalog.load(this)"));
assert.ok(library.includes("LinearLayout(this)"),
  "Reciters are rendered with native Android layouts.");
assert.ok(library.includes("rounded(Color.WHITE"),
  "Reciter entries use the native app surface treatment.");
assert.ok(library.includes("RecordingRightsStatus.APPROVED"),
  "Only rights-approved recordings can expose playback.");
assert.ok(library.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(library.includes("NativeMediaCatalog.surahNames.getOrNull"));

assert.doesNotMatch(quranScreen, /ابحث عن قارئ|ListView|Spinner|طريقة التشغيل|تلاوة متتابعة|سورة واحدة|surahPicker|showSurahPickerDialog/,
  "The local Moroccan archive section must stay free of the retired web-era picker.");
assert.ok(downloadable.includes("NativeQuranDownloadManager.download"));
assert.ok(downloadable.includes("NativeQuranDownloadManager.findDownloaded"));
assert.ok(downloadable.includes("حفظ السورة على الجهاز"));
assert.ok(downloadable.includes("تشغيل النسخة المحفوظة"));
assert.ok(downloadable.includes("استماع الآن عبر الإنترنت"));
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
