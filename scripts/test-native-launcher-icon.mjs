import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

const [manifest, gradle, adaptive, foreground, legacy, colors] = await Promise.all([
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts"),
  read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml"),
  read("android/app/src/main/res/drawable/ic_launcher_foreground.xml"),
  read("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml"),
  read("android/app/src/main/res/values/colors.xml")
]);

const parts = await Promise.all(
  Array.from({ length: 8 }, (_, index) =>
    readFile(
      new URL(
        "../android/launcher-assets/ic_launcher_user_selected.webp.base64.part" + String(index).padStart(2, "0"),
        import.meta.url
      ),
      "ascii"
    )
  )
);
const encoded = parts.join("").replace(/\s+/g, "");
const artwork = Buffer.from(encoded, "base64");

assert.equal(artwork.length, 46028, "the exact approved artwork byte length must be preserved");
assert.equal(
  createHash("sha256").update(artwork).digest("hex"),
  "1b29a68d68297b0761a58d9a036e08aa5c5c035dfa86c26ee4e296cdc8e6d418",
  "the artwork must be the exact approved transparent NB / NOTEBOOK / Anouar image"
);
assert.equal(artwork.toString("ascii", 0, 4), "RIFF");
assert.equal(artwork.toString("ascii", 8, 12), "WEBP");

assert.match(manifest, /android:icon="@mipmap\/ic_launcher"/);
assert.match(manifest, /android:roundIcon="@mipmap\/ic_launcher"/);
assert.match(adaptive, /<background android:drawable="@drawable\/ic_launcher_user_selected"/);
assert.match(adaptive, /<foreground android:drawable="@drawable\/ic_launcher_foreground"/);
assert.match(foreground, /<vector/);
assert.match(foreground, /android:fillColor="#00000000"/);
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
assert.match(gradle, /launcherArtworkBase64Parts = \(0\.\.7\)/);
assert.match(gradle, /expectedSha256 = "1b29a68d68297b0761a58d9a036e08aa5c5c035dfa86c26ee4e296cdc8e6d418"/);
assert.match(gradle, /dependsOn\(prepareLauncherArtwork\)/);

console.log("PASS: exact approved English gold artwork, transparency-capable WebP bytes, adaptive safe-area placement, legacy icon, package identity, and release version.");
