import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const gate = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt", import.meta.url),
  "utf8"
);
const home = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt", import.meta.url),
  "utf8"
);
const main = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt", import.meta.url),
  "utf8"
);
const lessonsQuickLaunch = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeLessonsQuickLaunchActivity.kt", import.meta.url),
  "utf8"
);
const radioQuickLaunch = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt", import.meta.url),
  "utf8"
);
const activity = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt", import.meta.url),
  "utf8"
);
const manifest = readFileSync(
  new URL("../android/app/src/main/AndroidManifest.xml", import.meta.url),
  "utf8"
);

assert.ok(!gate.includes("NativeAudioActivity"),
  "the isolated Tasbih wall no longer contains duplicate Quran, radio or lesson routes");
assert.ok(home.includes('glyph = HomeGlyph.RADIO'));
assert.ok(home.includes('label = "القرآن الكريم والإذاعات"'));
assert.ok(home.includes("onClick = onQuickPlayRadio"));
assert.ok(main.includes("onQuickPlayRadio = { startRadioQuickLaunch() }"));
assert.ok(main.includes("Intent(this, NativeRadioQuickLaunchActivity::class.java)"),
  "the home radio icon must use the invisible one-tap launcher, not open the Quran library");
assert.ok(radioQuickLaunch.includes("NativeMediaCatalog.quickRadioStation()"));
assert.ok(radioQuickLaunch.includes("player.setMediaItem(item)"));
assert.ok(radioQuickLaunch.includes("player.prepare()"));
assert.ok(radioQuickLaunch.includes("player.play()"));
assert.ok(radioQuickLaunch.includes("finish()"));
assert.ok(!radioQuickLaunch.includes("NativeAudioActivity"),
  "radio quick launch must not open the Quran selection screen");
assert.ok(lessonsQuickLaunch.includes("player.setMediaItems(items, 0, 0L)"),
  "the lesson entry starts its existing native playlist without opening the audio library");
for (const mode of ["MODE_QURAN", "MODE_RADIO", "MODE_LESSONS"]) {
  assert.ok(activity.includes(mode), "The native audio activity must support " + mode + ".");
}
assert.ok(manifest.includes('android:name=".NativeAudioActivity"'),
  "The native Quran/audio library must remain registered in AndroidManifest.xml.");
assert.ok(manifest.includes('android:name=".NativeRadioQuickLaunchActivity"'),
  "the invisible one-tap Quran radio launcher must be registered in AndroidManifest.xml.");
assert.ok(manifest.includes('android:name=".NativeLessonsQuickLaunchActivity"'),
  "the invisible one-tap lesson launcher is registered in AndroidManifest.xml.");
console.log("Native audio entry routing checks passed.");
