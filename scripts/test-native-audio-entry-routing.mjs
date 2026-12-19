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
assert.ok(home.includes('HomeServiceItem("القرآن الكريم")'),
  "Quran is reached from the consolidated radio icon on the home screen");
assert.ok(home.includes('HomeHeaderAction(\n                    glyph = HomeGlyph.RADIO,\n                    label = "تشغيل الإذاعة المباشرة",\n                    onClick = onOpenRadio\n                )'));
assert.ok(main.includes("onOpenAudio = { openAudio(NativeAudioActivity.MODE_QURAN) }"));
assert.ok(main.includes("onOpenRadio = { open(NativeRadioQuickLaunchActivity::class.java) }"));
assert.ok(lessonsQuickLaunch.includes("player.setMediaItems(items, 0, 0L)"),
  "the lesson entry starts its existing native playlist without opening the audio library");
for (const mode of ["MODE_QURAN", "MODE_RADIO", "MODE_LESSONS"]) {
  assert.ok(activity.includes(mode), "The native audio activity must support " + mode + ".");
}
assert.ok(manifest.includes('android:name=".NativeAudioActivity"'),
  "The native audio activity must be registered in AndroidManifest.xml.");
assert.ok(manifest.includes('android:name=".NativeLessonsQuickLaunchActivity"'),
  "the invisible one-tap lesson launcher is registered in AndroidManifest.xml.");
console.log("Native audio entry routing checks passed.");
