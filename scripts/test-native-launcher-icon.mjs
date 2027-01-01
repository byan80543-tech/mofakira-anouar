import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const readBytes = (path) => readFile(new URL("../" + path, import.meta.url));

const [manifest, gradle, adaptive, legacy, colors, legacyArtwork, adaptiveArtwork] = await Promise.all([
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml"),
  read("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml"),
  read("android/app/src/main/res/values/colors.xml"),
  readBytes("android/launcher-assets/ic_launcher_user_selected.webp"),
  readBytes("android/launcher-assets/ic_launcher_adaptive_foreground.webp")
]);

function verifyWebp(bytes, expectedSize, expectedSha256, label) {
  assert.equal(bytes.length, expectedSize, label + " byte length must remain exact");
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF", label + " must be a RIFF image");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP", label + " must be WebP");
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    expectedSha256,
    label + " must match the reviewed artwork exactly"
  );
}

verifyWebp(
  legacyArtwork,
  4648,
  "b3ca4c2669d2102a175c2d1eb297a8fac0f6b32af3b61c416eb69a6a09aded95",
  "full legacy launcher artwork"
);
verifyWebp(
  adaptiveArtwork,
  2032,
  "16bbe81d35b95af00a5e0e945d91d5b2bef1e1201391f18875dcdcb57a36d429",
  "adaptive safe-area artwork"
);

assert.match(manifest, /android:icon="@mipmap\/ic_launcher"/);
assert.match(manifest, /android:roundIcon="@mipmap\/ic_launcher"/);
assert.match(adaptive, /<background android:drawable="@color\/anwar_icon_background"/);
assert.match(adaptive, /<foreground android:drawable="@drawable\/ic_launcher_adaptive_foreground"/);
assert.match(legacy, /<bitmap/);
assert.match(legacy, /android:src="@drawable\/ic_launcher_user_selected"/);
assert.match(colors, /<color name="anwar_icon_background">#0B1428<\/color>/);

assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);
const versionCodeMatch = gradle.match(/versionCode = (\d+)/);
const versionNameMatch = gradle.match(/versionName = "([^"]+)"/);
assert.ok(versionCodeMatch, "the Android application must declare a versionCode");
assert.ok(Number(versionCodeMatch[1]) > 0, "the Android versionCode must be positive");
assert.ok(versionNameMatch, "the Android application must declare a versionName");
assert.match(versionNameMatch[1], /^\d+\.\d+\.\d+$/, "the Android versionName must be semantic");
assert.match(gradle, /launcherArtworkRoot\.resolve\("ic_launcher_user_selected\.webp"\)/);
assert.match(gradle, /launcherArtworkRoot\.resolve\("ic_launcher_adaptive_foreground\.webp"\)/);
assert.match(gradle, /prepareLauncherArtwork/);
assert.match(gradle, /b3ca4c2669d2102a175c2d1eb297a8fac0f6b32af3b61c416eb69a6a09aded95/);
assert.match(gradle, /16bbe81d35b95af00a5e0e945d91d5b2bef1e1201391f18875dcdcb57a36d429/);

console.log("PASS: exact full notebook artwork, adaptive safe-area artwork, WebP integrity, adaptive/legacy launcher wiring, package identity, and release version.");
