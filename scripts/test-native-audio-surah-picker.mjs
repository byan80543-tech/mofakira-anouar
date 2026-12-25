import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const activity = read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const library = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeLocalAudioLibrary.kt");
const catalog = read("android/app/src/main/assets/quran-library/catalog.json");

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1);
assert.notEqual(radioStart, -1);
const quranScreen = activity.slice(quranStart, radioStart);
assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes('category = "quran"'));
assert.ok(quranScreen.includes("إضافة تلاوة من ملفات الجهاز"));
assert.ok(activity.includes("OfflineQuranCatalog.load(this)"));
assert.ok(activity.includes("RecordingRightsStatus.APPROVED"));
assert.ok(activity.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(activity.includes("ACTION_OPEN_DOCUMENT"));
assert.ok(activity.includes("Intent.EXTRA_LOCAL_ONLY"));
assert.ok(activity.includes("Intent.EXTRA_ALLOW_MULTIPLE"));
assert.ok(library.includes("quran-library") === false);
assert.ok(library.includes("audio-library"));
assert.ok(library.includes("isLocalSourceUri"));
assert.ok(library.includes("localContentAuthorities"));
assert.ok(catalog.includes('"abdelrahman-benmoussa"'));
assert.ok(catalog.includes('"priority": 1'));
assert.doesNotMatch(activity, /renderDownloadableQuranCatalog|NativeQuranDownloadManager|Mp3QuranV4Catalog|resolveSurah\(|loadReciters\(/);
assert.doesNotMatch(activity, /https?:\/\//);

console.log("Native Quran selection and playback are local-file only.");
