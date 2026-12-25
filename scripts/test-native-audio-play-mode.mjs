import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const activity = read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const policy = read("android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranPlaybackPolicy.kt");
const service = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt");
const localArchive = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranLocalArchive.kt");

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1);
assert.notEqual(radioStart, -1);
const quranScreen = activity.slice(quranStart, radioStart);
assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes('category = "quran"'));
assert.ok(quranScreen.includes("renderLocalAudioCollection"));
assert.ok(activity.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(activity.includes("NativeQuranLocalArchive.load"));
assert.ok(activity.includes("local-quran:"));
assert.ok(localArchive.includes("quran-library/downloads"));
assert.ok(localArchive.includes("sha256"));
assert.ok(activity.includes("RecordingRightsStatus.APPROVED"));
assert.ok(activity.includes("NativeLocalAudioLibrary.importTrack"));
assert.ok(activity.includes("Intent.EXTRA_LOCAL_ONLY"));
assert.ok(activity.includes("Intent.EXTRA_ALLOW_MULTIPLE"));
assert.ok(activity.includes("data?.clipData"));
assert.doesNotMatch(activity, /renderDownloadableQuranCatalog|Mp3QuranV4Catalog|NativeQuranDownloadManager|loadReciters\(|resolveSurah\(/);
assert.match(policy, /uri\.scheme != "file"/);
assert.match(service, /FileDataSource\.Factory\(\)/);
assert.doesNotMatch(service, /DefaultDataSource|HttpDataSource|ApprovedRedirectHttpDataSource/);

console.log("Native Quran playback is restricted to verified local recordings.");
