import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const activity = read("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const artwork = read("../android/app/src/main/java/com/anwar/mofakira/NativeAudioArtwork.kt");
const tulip = read("../android/app/src/main/assets/audio/tulip-cutout.svg");

const marker = "data:image/webp;base64,";
const markerIndex = tulip.indexOf(marker);
assert.notEqual(markerIndex, -1, "The original tulip must contain its bundled WebP artwork.");
const webpPayload = tulip.slice(markerIndex + marker.length).split('"')[0];
const webpBytes = Buffer.from(webpPayload, "base64");
assert.equal(webpBytes.toString("ascii", 0, 4), "RIFF");
assert.equal(webpBytes.toString("ascii", 8, 12), "WEBP");

assert.ok(artwork.includes('audio/tulip-cutout.svg'));
assert.ok(artwork.includes('BitmapFactory.decodeByteArray'));
assert.ok(artwork.includes('ImageView(context)'));
const artworkImports = artwork.split("\n").filter((line) => line.startsWith("import ")).join("\n");
const activityImports = activity.split("\n").filter((line) => line.startsWith("import ")).join("\n");
assert.doesNotMatch(artworkImports, /WebView|JavascriptInterface/);
assert.doesNotMatch(activityImports, /WebView|JavascriptInterface/);
assert.doesNotMatch(activity, /renderIbtihalat|renderLessons|NativeAudioArtwork\.badge/,
  "the radio-only screen must not recreate empty devotional or lessons cards");
const radioStart = activity.indexOf("private fun renderRadio()");
const radioEnd = activity.indexOf("private fun playAvailableQuranBroadcast(", radioStart);
assert.ok(radioStart >= 0 && radioEnd > radioStart);
const radioScreen = activity.slice(radioStart, radioEnd);
assert.ok(radioScreen.includes("تشغيل سورة البقرة"));
assert.doesNotMatch(radioScreen, /addAudioCardGrid|renderLessons|renderIbtihalat/,
  "the single-station radio does not render empty lists or card grids");
assert.match(activity, /Player\.REPEAT_MODE_ONE/);
assert.ok(activity.includes("NativeAudioPlayButton("));
assert.doesNotMatch(activity, /WebView|JavascriptInterface/);
assert.ok(artwork.includes("audio/tulip-cutout.svg"));
assert.ok(artwork.includes("BitmapFactory.decodeByteArray"));

console.log("Radio-only UI removes empty devotional cards; retained native tulip asset remains a valid local WebP source.");
