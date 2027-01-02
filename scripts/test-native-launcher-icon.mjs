import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const artworkPath = new URL("../android/launcher-assets/ic_launcher_user_selected.webp", import.meta.url);
const [manifest, gradle, adaptive, legacy, colors, artwork] = await Promise.all([
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml"),
  read("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml"),
  read("android/app/src/main/res/values/colors.xml"),
  readFile(artworkPath)
]);

assert.equal(artwork.length, 1742, "the full safe-area artwork byte length must remain exact");
assert.equal(artwork.toString("ascii", 0, 4), "RIFF");
assert.equal(artwork.toString("ascii", 8, 12), "WEBP");
assert.equal(
  createHash("sha256").update(artwork).digest("hex"),
  "5d71f189d032035b9ac197e2f3c3767caab37ff5e72cf251e1888e576a8c1c2b",
  "the launcher artwork must match the reviewed full-notebook safe-area image"
);

assert.match(manifest, /android:icon="@mipmap\/ic_launcher"/);
assert.match(manifest, /android:roundIcon="@mipmap\/ic_launcher"/);
assert.match(adaptive, /<background android:drawable="@color\/anwar_icon_background"/);
assert.match(adaptive, /<foreground android:drawable="@drawable\/ic_launcher_adaptive_foreground"/);
assert.match(legacy, /<bitmap/);
assert.match(legacy, /android:src="@drawable\/ic_launcher_user_selected"/);
assert.match(colors, /<color name="anwar_icon_background">#0B1428<\/color>/);
assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);
const versionCodeMatch = gradle.match(/val officialGoldenVersionCode = (\d+)/);
const versionCodeAssignment = gradle.match(/versionCode = officialGoldenVersionCode/);
const versionNameMatch = gradle.match(/versionName = "([^"]+)"/);
assert.ok(versionCodeMatch && Number(versionCodeMatch[1]) > 0);
assert.ok(versionCodeAssignment, "the app must use the single official Golden versionCode source");
assert.ok(versionNameMatch);
assert.match(versionNameMatch[1], /^\d+\.\d+\.\d+$/);
assert.match(gradle, /launcherArtworkRoot\.resolve\("ic_launcher_user_selected\.webp"\)/);
assert.match(gradle, /5d71f189d032035b9ac197e2f3c3767caab37ff5e72cf251e1888e576a8c1c2b/);
assert.match(gradle, /dependsOn\(prepareLauncherArtwork\)/);

console.log("PASS: full notebook artwork fits the adaptive safe area; exact WebP integrity, adaptive/legacy wiring, package identity and release version verified.");
