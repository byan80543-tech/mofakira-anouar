import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const readText = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const readBytes = (path) => readFileSync(new URL(path, import.meta.url));

const activity = readText("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const rose = readText("../android/app/src/main/java/com/anwar/mofakira/NativeRosePlayButton.kt");

function assertWebp(path) {
  const bytes = readBytes(path);
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  assert.equal(bytes.toString("ascii", 12, 16), "VP8X");
  assert.equal(bytes.readUIntLE(24, 3) + 1, 96);
  assert.equal(bytes.readUIntLE(27, 3) + 1, 96);
}
assertWebp("../android/app/src/main/res/drawable-nodpi/anwar_rose_closed.webp");
assertWebp("../android/app/src/main/res/drawable-nodpi/anwar_rose_open.webp");

assert.ok(rose.includes("R.drawable.anwar_rose_closed"));
assert.ok(rose.includes("R.drawable.anwar_rose_open"));
assert.ok(rose.includes("AnimatorSet()"));
assert.ok(rose.includes("playSequentially(bloom, settle, finish)"));
assert.ok(rose.includes("PropertyValuesHolder.ofFloat(View.SCALE_X, 0.34f, 1.12f)"));
assert.ok(rose.includes("duration = 278L"));
assert.ok(rose.includes("duration = 163L"));
assert.ok(rose.includes("duration = 139L"));
assert.ok(rose.includes('contentDescription = "تشغيل: $itemLabel"'));
assert.ok(rose.includes('"إيقاف مؤقت: $itemLabel"'));
assert.doesNotMatch(rose, /android\.webkit\.WebView|JavascriptInterface/);

assert.ok(activity.includes("NativeRosePlayButton"));
assert.ok(activity.includes("playPauseButton.setPlaybackActive(isPlaying)"));
assert.ok(activity.includes("addAudioCardGrid"));
assert.ok(activity.includes('key = { "radio:${it.url}" }'));
assert.ok(activity.includes("playStation(station)"));
assert.ok(activity.includes('currentMediaId == "ibtihal:$trackId"'));
assert.ok(activity.includes("pendingRoseBloomKeys.remove(key)"));
assert.ok(activity.includes("devotionalRoseButtons += track.id to roseButton"));
assert.doesNotMatch(activity, /onRoseClick|TulipRowStyle|tulipArrayAdapter|ListView/);
assert.doesNotMatch(activity, /android\.webkit\.WebView|JavascriptInterface/);

console.log("Native rose play-control, original artwork resources, accessibility and bloom-animation checks passed.");
