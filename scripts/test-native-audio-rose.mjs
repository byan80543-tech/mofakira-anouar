import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const readText = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const activity = readText("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const rose = readText("../android/app/src/main/java/com/anwar/mofakira/NativeRosePlayButton.kt");
const gradle = readText("../android/app/build.gradle.kts");

function pngCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Validate the complete PNG container, not just the signature and dimensions.
// AAPT2 previously failed on corrupt palette/chunk data that the old test missed.
function assertValidBundledPng(name) {
  const encoded = readText(`../android/app/src/main/rose-png-base64/${name}.png.b64`)
    .replace(/\\s+/g, "");
  assert.match(encoded, /^[A-Za-z0-9+/]+={0,2}$/, `${name}: invalid Base64 source`);

  const bytes = Buffer.from(encoded, "base64");
  assert.equal(
    bytes.toString("base64").replace(/=+$/g, ""),
    encoded.replace(/=+$/g, ""),
    `${name}: Base64 source did not round-trip`
  );
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(bytes.readUInt32BE(16), 96);
  assert.equal(bytes.readUInt32BE(20), 96);

  const chunkTypes = [];
  let offset = 8;
  let foundEnd = false;
  while (offset < bytes.length) {
    assert.ok(offset + 12 <= bytes.length, `${name}: truncated PNG chunk header`);
    const dataLength = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const dataEnd = offset + 8 + dataLength;
    assert.ok(dataEnd + 4 <= bytes.length, `${name}: ${type} chunk exceeds file`);

    const expectedCrc = bytes.readUInt32BE(dataEnd);
    const actualCrc = pngCrc32(bytes.subarray(offset + 4, dataEnd));
    assert.equal(actualCrc, expectedCrc, `${name}: ${type} chunk CRC mismatch`);

    chunkTypes.push(type);
    offset = dataEnd + 4;
    if (type === "IEND") {
      foundEnd = true;
      assert.equal(offset, bytes.length, `${name}: data exists after IEND`);
      break;
    }
  }

  assert.ok(foundEnd, `${name}: missing IEND chunk`);
  assert.equal(chunkTypes[0], "IHDR");
  assert.ok(chunkTypes.includes("IDAT"), `${name}: missing image data`);
  assert.equal(chunkTypes.at(-1), "IEND");
}

assertValidBundledPng("anwar_rose_closed");
assertValidBundledPng("anwar_rose_open");
assert.ok(gradle.includes('tasks.register("generateNativeRoseResources")'));
assert.ok(gradle.includes("Base64.getDecoder().decode(encoded)"));
assert.ok(gradle.includes("dependsOn(generateNativeRoseResources)"));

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
assert.doesNotMatch(rose, /android\\.webkit\\.WebView|JavascriptInterface/);

assert.ok(activity.includes("NativeRosePlayButton"));
assert.ok(activity.includes("playPauseButton.setPlaybackActive(isPlaying)"));
assert.ok(activity.includes("onRoseClick"));
assert.ok(activity.includes('currentMediaItem?.mediaId == "radio:${station.url}"'));
assert.ok(activity.includes('currentMediaId == "ibtihal:$trackId"'));
assert.ok(activity.includes("pendingRoseBloomKeys.remove(key)"));
assert.ok(activity.includes("animateRose = playing && shouldAnimateRose(position)"));
assert.doesNotMatch(activity, /android\\.webkit\\.WebView|JavascriptInterface/);

console.log("Native rose play-control, valid PNG chunk integrity, accessibility and bloom-animation checks passed.");
