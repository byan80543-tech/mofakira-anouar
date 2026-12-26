import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const activity = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt", import.meta.url),
  "utf8"
);

const quranStart = activity.indexOf("private fun renderQuran()");
const radioStart = activity.indexOf("private fun renderRadio()", quranStart);
assert.notEqual(quranStart, -1);
assert.notEqual(radioStart, -1);
const quranScreen = activity.slice(quranStart, radioStart);

assert.ok(quranScreen.includes("renderOfflineQuranLibrary()"));
assert.ok(quranScreen.includes("المحفوظ محلياً داخل التطبيق"));
assert.ok(quranScreen.includes("addAudioCardGrid"));
assert.ok(activity.includes("showQuranEditionSurahActions"));
assert.ok(activity.includes('setItems(arrayOf("استماع", "حفظ دون إنترنت", "تشغيل المحفوظ"))'));
assert.ok(activity.includes("OfflineQuranCatalog.installApprovedTrack"),
  "Approved bundled audio is installed into app-private local storage.");
assert.ok(activity.includes("startPlaylist(player, listOf(item), 0"),
  "A verified local Quran recording is played through the native Media3 service.");
assert.ok(activity.includes("OfflineQuranPlaybackPolicy.isAllowed"),
  "The Media3 queue is restricted to approved HTTPS sources and the private Quran library.");
assert.ok(activity.includes("MODE_QURAN -> Unit"),
  "Quran mode does not load an online reciter catalogue.");

assert.doesNotMatch(activity, /QURAN_PLAY_MODE_CONTINUOUS|QURAN_PLAY_MODE_SINGLE|setQuranPlaybackMode|playQuran\(/,
  "The retired online continuous/single-surah playback controls and URL queue builder must be removed.");
assert.doesNotMatch(activity, /NativeMediaCatalog\.loadReciters\(\)/,
  "Quran playback must not depend on downloading a reciter catalogue.");
assert.doesNotMatch(activity, /android\.webkit\.WebView|JavascriptInterface/);

console.log("Native offline-only Quran playback checks passed.");
