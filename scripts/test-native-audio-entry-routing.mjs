import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const gate = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/ReligiousGateActivity.kt", import.meta.url),
  "utf8"
);
const main = readFileSync(
  new URL("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt", import.meta.url),
  "utf8"
);
const launcher = readFileSync(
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

assert.ok(main.includes("onOpenRadio = { open(NativeRadioQuickLaunchActivity::class.java) }"),
  "the primary home launches the invisible one-tap radio service directly.");
assert.ok(gate.includes('PortalItem(R.drawable.ic_service_radio, "إذاعة أنوار المحلية", "سورة البقرة بصوت عبد الرحمن بنموسى")'),
  "the legacy religious gate keeps only the single local radio card.");
assert.ok(gate.includes("openRadio()"));
assert.ok(gate.includes("Intent(this, NativeRadioQuickLaunchActivity::class.java)"));
assert.doesNotMatch(gate, /القرآن الكريم|الدروس والمحاضرات|الابتهالات|NativeAudioActivity/);
assert.doesNotMatch(activity, /MODE_QURAN to "القرآن"|MODE_LESSONS to "الدروس"|MODE_IBTIHALAT to "الابتهالات"/);
assert.ok(launcher.includes("player.setMediaItem(target)"));
assert.ok(launcher.includes("player.play()"));
assert.ok(!launcher.includes("NativeAudioActivity::class.java"));
assert.ok(manifest.includes('android:name=".NativeAudioActivity"'),
  "the native player controls remain available for playback sessions.");
assert.ok(manifest.includes('android:name=".NativeRadioQuickLaunchActivity"'),
  "the invisible direct-play activity is registered.");
console.log("Native audio entry routing checks passed.");
