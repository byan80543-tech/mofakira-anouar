import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const activity = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt", import.meta.url),
  "utf8"
);

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1, "The native Quran section must exist.");
assert.notEqual(radioStart, -1, "The radio section must remain separate.");
const quranScreen = activity.slice(quranStart, radioStart);

assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes("مكتبة التلاوات المحلية"));
assert.ok(quranScreen.includes("قراء المغرب"));

const libraryStart = activity.indexOf("private fun renderOfflineQuranLibrary()");
assert.notEqual(libraryStart, -1, "The bundled offline Quran catalogue must render.");
const library = activity.slice(libraryStart, radioStart);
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
  "The retired web-era Quran search, lists, selection bars and playback controls must stay out of the Quran screen.");
assert.doesNotMatch(activity, /showSurahPickerDialog|applyReciterFilter|playQuran\(|NativeMediaCatalog\.loadReciters\(\)|QURAN_PLAY_MODE_/,
  "The retired online Quran picker and streaming path must not remain callable.");
assert.match(activity, /MODE_QURAN -> Unit/,
  "Entering Quran mode must not fetch a remote catalogue.");
assert.doesNotMatch(activity, /android\.webkit\.WebView|JavascriptInterface/,
  "The Quran library must remain native Android code.");

console.log("Native offline Quran screen and retired legacy UI checks passed.");
