import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

const manifest = read("android/app/src/main/AndroidManifest.xml");
const app = read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt");
const guard = read("android/app/src/main/java/com/anwar/mofakira/NativeInteractionGuard.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const writer = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const tasbih = read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt");
const media = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt");
const unitTests = read("android/app/src/test/java/com/anwar/mofakira/NativeInteractionGuardTest.kt");

assert.match(manifest, /android\.permission\.HIDE_OVERLAY_WINDOWS/,
  "the app must retain the Android overlay-hiding permission");
assert.match(app, /window\.setHideOverlayWindows\(true\)/,
  "Android 12+ app windows must hide non-system overlays");
assert.match(app, /filterTouchesWhenObscured = true/,
  "fully obscured touch events must be filtered");
assert.match(app, /FLAG_WINDOW_IS_PARTIALLY_OBSCURED/,
  "partial tapjacking must be checked explicitly");
assert.match(app, /droppingGesture/,
  "a partially obscured gesture must be dropped as one complete sequence");
assert.match(app, /delegate\.dispatchTouchEvent\(event\)/,
  "ordinary, unobscured touch gestures must continue to the original window");

assert.match(guard, /SystemClock\.elapsedRealtime\(\)/,
  "rate limiting must use a monotonic clock");
assert.match(guard, /minimumActionIntervalMs/);
assert.match(guard, /maximumActionCount/);
assert.match(guard, /maximumScopeCount/,
  "the limiter must catch both repeated commands and cycling across different buttons");
assert.match(guard, /blockedUntil/,
  "a burst must receive a bounded cooldown");
assert.match(guard, /blockedUntil > 0L && nowMs >= bucket\.blockedUntil/,
  "cooldown expiry must reset the bucket instead of permanently locking out the user");
assert.doesNotMatch(guard, /SharedPreferences|Settings\.Secure|ANDROID_ID|AccessibilityManager/,
  "the guard must not persist click history, fingerprint the device, or disable accessibility");

assert.match(home, /NativeInteractionGuard\.tryAcquire/,
  "home navigation must be rate limited at the command boundary");
assert.match(home, /home-navigation/);

assert.match(writer, /scopeKey = "writer-analysis"/);
assert.match(writer, /scopeKey = "writer-dialogs"/);
assert.match(writer, /scopeKey = "writer-exports"/);
assert.match(writer, /NativeInteractionGuard\.EXPENSIVE_ACTION/,
  "analysis and export commands must use the expensive-operation policy");

assert.match(notebook, /scopeKey = "notebook-navigation"/);
assert.match(notebook, /scopeKey = "notebook-dialogs"/);
assert.match(notebook, /scopeKey = "notebook-exports"/);
assert.match(notebook, /scopeKey = "notebook-imports"/);
assert.match(notebook, /var editorSavePending = false/,
  "the notebook editor must not allow concurrent save callbacks");
assert.match(notebook, /if \(editorSavePending\) return/);

const manualCounter = tasbih.slice(
  tasbih.indexOf("private fun incrementManually"),
  tasbih.indexOf("private fun addCount")
);
assert.match(manualCounter, /NativeInteractionGuard\.MANUAL_COUNTER/,
  "only manual counter input must be rate limited");
const autoCounter = tasbih.slice(
  tasbih.indexOf("private fun scheduleAutoCountTick"),
  tasbih.indexOf("private fun stopAutoCount")
);
assert.match(autoCounter, /addCount\(1, persist = persistThisTick\)/,
  "the user's selected-speed automatic counter must remain independent of manual tap limits");
assert.doesNotMatch(autoCounter, /incrementManually/);

assert.match(media, /mediaItems\.size <= MAX_RESTORED_ITEMS/,
  "the shared exported MediaSession must reject oversized incoming queues");

assert.match(unitTests, /repeatedSameActionIsDebouncedButDifferentCommandsRemainAvailable/);
assert.match(unitTests, /burstCooldownExpiresAndDoesNotCreatePermanentLockout/);
assert.match(unitTests, /scopeBurstAlsoStopsRapidCyclingAcrossDifferentButtons/);

console.log("Native Android click-flood, partial tapjacking and command-boundary rate-limit checks passed.");
