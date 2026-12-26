import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const readText = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL(path, import.meta.url));

const activity = readText("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const control = readText("../android/app/src/main/java/com/anwar/mofakira/NativeAudioPlayButton.kt");
const service = readText("../android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt");
const panelStart = activity.indexOf("private fun buildPlayerPanel()");
const panelEnd = activity.indexOf("private fun switchMode(", panelStart);
assert.notEqual(panelStart, -1);
assert.notEqual(panelEnd, -1);
const playerPanel = activity.slice(panelStart, panelEnd);

assert.ok(playerPanel.includes("NativeAudioPlayButton("));
assert.ok(playerPanel.includes("togglePlayback()"));
assert.doesNotMatch(playerPanel, /السابق|التالي|إيقاف/);
assert.doesNotMatch(playerPanel, /seekToPreviousMediaItem|seekToNextMediaItem|clearMediaItems/);
assert.ok(activity.includes("private lateinit var seekBar: SeekBar"));
assert.ok(activity.includes("private lateinit var volumeSeekBar: SeekBar"));
assert.ok(activity.includes("controller?.volume = safePercent / 100f"));
assert.ok(activity.includes("player.seekTo("));
assert.doesNotMatch(activity, /devotionalPlayButtons|currentMediaId == "ibtihal:/,
  "Removed external devotional URLs must not leave per-track play controls.");
assert.ok(activity.includes("OfflineQuranCatalog.installApprovedTrack"));
assert.ok(service.includes("setAudioAttributes("));
assert.ok(service.includes("setHandleAudioBecomingNoisy(true)"));

assert.ok(control.includes("class NativeAudioPlayButton"));
assert.ok(control.includes("FrameLayout(context)"));
assert.ok(control.includes("RippleDrawable("));
assert.ok(control.includes("GradientDrawable.OVAL"));
assert.ok(control.includes("AnwarAndroidPalette.Primary"));
assert.ok(control.includes("AnwarAndroidPalette.PrimaryDark"));
assert.ok(control.includes("Path().apply"));
assert.ok(control.includes("canvas.drawPath(path, paint)"));
assert.ok(control.includes("تشغيل: $itemLabel"));
assert.ok(control.includes("إيقاف مؤقت: $itemLabel"));
assert.doesNotMatch(control, /AnimatorSet|ObjectAnimator|ImageView|R\\.drawable\\.anwar_rose/);

assert.equal(exists("../android/app/src/main/java/com/anwar/mofakira/NativeRosePlayButton.kt"), false);
assert.equal(exists("../android/app/src/main/res/drawable-nodpi/anwar_rose_closed.webp"), false);
assert.equal(exists("../android/app/src/main/res/drawable-nodpi/anwar_rose_open.webp"), false);

console.log("Native Android player, seek and volume controls remain; audio focus is delegated to Android.");
