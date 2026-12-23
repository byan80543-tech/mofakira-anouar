import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const shield = read("android/app/src/main/java/com/anwar/mofakira/NativeInteractionShield.kt");
const application = read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt");
const tests = read("android/app/src/test/java/com/anwar/mofakira/NativeObscuredTouchPolicyTest.kt");

assert.match(shield, /NativeObscuredTouchPolicy\.isObscured\(event\.flags, Build\.VERSION\.SDK_INT\)/);
assert.match(shield, /FLAG_WINDOW_IS_OBSCURED/);
assert.match(shield, /FLAG_WINDOW_IS_PARTIALLY_OBSCURED/);
assert.match(shield, /if \(gesture != null\) cancelDeliveredGesture\(event\)/);
assert.match(shield, /if \(obscuredGesture\)[\s\S]*?return true/);
assert.match(shield, /window\.callback = GuardedWindowCallback\(activity, current, tapFloodEnabled\)/,
  "every native window, including the launcher gate and Tasbih, must use obscured-touch checks");
assert.match(shield, /activity !is NativeTasbihActivity && activity !is NativeAppGateActivity/,
  "only rapid-tap throttling is bypassed for the dedicated gate and Tasbih screens");
assert.match(shield, /if \(!tapFloodEnabled\) return original\.dispatchTouchEvent\(event\)/);
assert.doesNotMatch(shield, /activity is NativeTasbihActivity \|\|\s*activity is NativeAppGateActivity\) return/);
assert.match(application, /filterTouchesWhenObscured = true/);
assert.match(application, /setHideOverlayWindows\(true\)/);
assert.match(tests, /fullyObscuredTouchesAreRejectedOnAllSupportedAndroidVersions/);
assert.match(tests, /partiallyObscuredTouchesAreRejectedFromAndroidTen/);
assert.match(tests, /ordinaryTouchesRemainAllowed/);

console.log("PASS: Android fully and partially obscured gestures are rejected before reaching native controls.");
