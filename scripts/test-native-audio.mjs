import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const activity = read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const localLibrary = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeLocalAudioLibrary.kt");
const localQuranArchive = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeQuranLocalArchive.kt");
const mediaService = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt");
const policy = read("android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranPlaybackPolicy.kt");
const catalog = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const gate = read("android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const quran = read("android/app/src/main/java/com/anwar/mofakira/playback/OfflineQuranCatalog.kt");

assert.match(activity, /class NativeAudioActivity : Activity\(\)/);
assert.match(activity, /Button\(this\)/, "visible audio actions use native Android Button widgets");
assert.match(activity, /NativeLocalAudioLibrary\.list\(applicationContext, category\)/);
assert.match(activity, /NativeLocalAudioLibrary\.importTrack/);
assert.match(activity, /NativeQuranLocalArchive\.load/);
assert.match(activity, /local-quran:/);
assert.match(activity, /Intent\(Intent\.ACTION_OPEN_DOCUMENT\)/);
assert.match(activity, /Intent\.EXTRA_LOCAL_ONLY/);
assert.match(activity, /Intent\.EXTRA_ALLOW_MULTIPLE/);
assert.match(activity, /REQUEST_LOCAL_AUDIO/);
assert.match(activity, /private fun renderQuran\(/);
assert.match(activity, /private fun renderRadio\(/);
assert.match(activity, /private fun renderLessons\(/);
assert.match(activity, /private fun renderIbtihalat\(/);
assert.match(activity, /category = "quran"/);
assert.match(activity, /category = "zain-biladi"/);
assert.match(activity, /category = "tawhid"/);
assert.match(activity, /دروس التوحيد والمحاضرات/);
assert.match(activity, /اسم الشارح/);
assert.match(activity, /إذاعة زين بلادي/);
assert.doesNotMatch(activity, /renderDownloadableQuranCatalog|Mp3QuranV4Catalog|NativeQuranDownloadManager|loadStations\(|Intent\.ACTION_VIEW|WebView|JavascriptInterface/,
  "audio sections expose no remote catalogue, web button or online download flow");
assert.doesNotMatch(activity, /https?:\/\//, "audio Activity contains no external media URL");

assert.match(localLibrary, /File\(context\.filesDir, "audio-library"\)/);
assert.match(localLibrary, /Os\.rename/);
assert.match(localLibrary, /MessageDigest\.getInstance\("SHA-256"\)/);
assert.match(localLibrary, /isLocalSourceUri/);
assert.match(localLibrary, /localContentAuthorities/);
assert.match(localLibrary, /MAX_AUDIO_BYTES/);
assert.match(localQuranArchive, /quran-library\/downloads/);
assert.match(localQuranArchive, /sha256/);
assert.doesNotMatch(localQuranArchive, /HttpURLConnection|https?:\/\//,
  "legacy Quran recordings are read from verified local files only");
assert.doesNotMatch(localLibrary, /HttpURLConnection|https?:\/\//,
  "local audio import never accesses the network");

assert.match(policy, /uri\.scheme != "file"/);
assert.match(policy, /"quran-library"/);
assert.match(policy, /"audio-library"/);
assert.doesNotMatch(policy, /https|http|content:\/\//i,
  "the shared playback boundary accepts app-private file URIs only");
assert.match(mediaService, /FileDataSource\.Factory\(\)/);
assert.doesNotMatch(mediaService, /ApprovedRedirectHttpDataSource|DefaultDataSource|HttpDataSource/,
  "the Media3 service is backed by a local file source, not an HTTP source");

assert.match(quran, /RecordingRightsStatus\.APPROVED/);
assert.match(quran, /sha256/);
assert.match(catalog, /الفاتحة,البقرة/);
assert.doesNotMatch(catalog, /HttpURLConnection|https?:\/\/|loadStations|loadReciters/,
  "the native Quran label catalogue contains no online catalogue clients");

assert.match(main, /onOpenRadio = \{ openAudio\(NativeAudioActivity\.MODE_RADIO\) \}/);
assert.doesNotMatch(main, /NativeRadioQuickLaunchActivity/);
assert.match(home, /إذاعة زين بلادي/);
assert.match(gate, /إذاعة زين بلادي/);
assert.match(gate, /دروس التوحيد والمحاضرات/);
assert.doesNotMatch(manifest, /NativeRadioQuickLaunchActivity/);
assert.match(manifest, /android:name="\.NativeAudioActivity"/);
assert.doesNotMatch(activity + gate + main, /NativeAudioWebActivity|Intent\.ACTION_VIEW/);

console.log("Native audio is local-only: native buttons, private audio import, Quran, Tawhid lessons and Zain Biladi local recordings.");
