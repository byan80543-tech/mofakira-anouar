import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const activity = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt", import.meta.url),
  "utf8"
);
const policy = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranPlaybackPolicy.kt", import.meta.url),
  "utf8"
);

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1);
assert.notEqual(radioStart, -1);
const quranScreen = activity.slice(quranStart, radioStart);

assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes("OfflineQuranCatalog.load(this)"));
assert.ok(quranScreen.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(quranScreen.includes("RecordingRightsStatus.APPROVED"));
assert.ok(activity.includes("startPlaylist(player, listOf(item), 0"));
assert.ok(activity.includes("OfflineQuranPlaybackPolicy.isAllowedMediaItem"));
assert.ok(activity.includes("MODE_QURAN -> Unit"));\nassert.ok(activity.includes("OfflineQuranCatalog.isApprovedCompleteMushaf"));\nassert.ok(activity.includes("Player.REPEAT_MODE_ALL"));\nassert.ok(activity.includes("items.size != 114"));\nassert.ok(activity.includes("إذاعة أنوار المحلية"));
assert.ok(policy.includes("quran-library/bundled"));
assert.ok(policy.includes("startsWith(\"offline-quran:\")"));
assert.ok(policy.includes("startsWith(\"radio:\")"));

assert.doesNotMatch(activity, /showQuranEditionSurahActions|حفظ دون إنترنت|renderDownloadableQuranCatalog|NativeQuranDownloadManager|Mp3QuranV4Catalog|WorkManager/);
assert.doesNotMatch(activity, /QURAN_PLAY_MODE_CONTINUOUS|QURAN_PLAY_MODE_SINGLE|setQuranPlaybackMode|playQuran\(/);
assert.doesNotMatch(activity, /NativeMediaCatalog\.loadReciters\(\)/);
assert.doesNotMatch(activity, /android\.webkit\.WebView|JavascriptInterface/);

assert.doesNotMatch(policy, /https|radio:/);\nconsole.log("Native Quran playback and the full-mushaf radio accept only verified local recordings.");
