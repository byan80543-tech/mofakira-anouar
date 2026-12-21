import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const readText = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const activity = readText("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const rose = readText("../android/app/src/main/java/com/anwar/mofakira/NativeRosePlayButton.kt");
const gradle = readText("../android/app/build.gradle.kts");
const closedSvg = readText("../android/app/src/main/assets/audio/royal-rose-closed.svg");
const openSvg = readText("../android/app/src/main/assets/audio/royal-rose-open.svg");

// Keep the complete, original rose gradients and integrated play emblem as
// packaged local assets. They are rendered to cached native Android bitmaps;
// no WebView, network request, or damaged raster resource is involved.
assert.match(closedSvg, /^<svg\\b/);
assert.match(openSvg, /^<svg\\b/);
assert.match(closedSvg, /radialGradient id="bud"/);
assert.match(closedSvg, /linearGradient id="playGold"/);
assert.match(closedSvg, /linearGradient id="playGreen"/);
assert.match(closedSvg, /<path d="M22\\.2 19\\.7L28\\.4 23\\.5 22\\.2 27\\.3Z"/);
assert.match(openSvg, /radialGradient id="core"/);
assert.match(openSvg, /linearGradient id="outer"/);
assert.match(openSvg, /linearGradient id="petal"/);
assert.match(openSvg, /Concentric inner petals and a clear rose spiral/);

assert.ok(gradle.includes('implementation("com.caverock:androidsvg-aar:1.4")'));
assert.ok(rose.includes("SVG.getFromAsset(context.applicationContext.assets, assetName)"));
assert.ok(rose.includes(".renderToPicture(96, 96)"));
assert.ok(rose.includes("Canvas(bitmap).drawPicture(picture)"));
assert.ok(rose.includes("private var closedBitmap: Bitmap? = null"));
assert.ok(rose.includes("private var openBitmap: Bitmap? = null"));
assert.ok(rose.includes('audio/royal-rose-open.svg'));
assert.ok(rose.includes('audio/royal-rose-closed.svg'));
assert.ok(rose.includes("setImageBitmap(NativeRoseArtwork.get(context, false))"));
assert.ok(rose.includes("setImageBitmap(NativeRoseArtwork.get(context, active))"));
assert.ok(rose.includes("playSequentially(bloom, settle, finish)"));
assert.ok(rose.includes("PropertyValuesHolder.ofFloat(View.SCALE_X, 0.34f, 1.12f)"));
assert.ok(rose.includes("duration = 278L"));
assert.ok(rose.includes("duration = 163L"));
assert.ok(rose.includes("duration = 139L"));
assert.ok(rose.includes('contentDescription = "تشغيل: $itemLabel"'));
assert.ok(rose.includes('"إيقاف مؤقت: $itemLabel"'));
assert.doesNotMatch(rose, /android\\.webkit\\.WebView|JavascriptInterface/);
assert.doesNotMatch(gradle, /nativeRosePngSources|generateNativeRoseResources/);

assert.ok(activity.includes("NativeRosePlayButton"));
assert.ok(activity.includes("playPauseButton.setPlaybackActive(isPlaying)"));
assert.ok(activity.includes("onRoseClick"));
assert.ok(activity.includes('currentMediaItem?.mediaId == "radio:${station.url}"'));
assert.ok(activity.includes('currentMediaId == "ibtihal:$trackId"'));
assert.ok(activity.includes("pendingRoseBloomKeys.remove(key)"));
assert.ok(activity.includes("animateRose = playing && shouldAnimateRose(position)"));
assert.doesNotMatch(activity, /android\\.webkit\\.WebView|JavascriptInterface/);

console.log("Native rose play-control, original vector artwork, offline rendering, accessibility and bloom-animation checks passed.");
