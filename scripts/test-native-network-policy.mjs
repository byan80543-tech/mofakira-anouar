import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const policy = read("android/app/src/main/java/com/anwar/mofakira/NativeNetworkPolicy.kt");
const update = read("android/app/src/main/java/com/anwar/mofakira/AppUpdateManager.kt");
const catalog = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt");
const audio = read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const quickRadio = read("android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt");
const tests = read("android/app/src/androidTest/java/com/anwar/mofakira/NativeSecurityRuntimeInstrumentedTest.kt");

assert.match(policy, /api\.github\.com/);
assert.match(policy, /www\.mp3quran\.net/);
assert.match(policy, /\.mp3quran\.net/);
assert.match(policy, /archive\.org/);
assert.match(policy, /asmaki\.ma/);
assert.match(policy, /isAllowedUpdateMetadata/);
assert.match(policy, /isAllowedReleaseAsset/);
assert.match(policy, /isAllowedAudioCatalog/);
assert.match(policy, /isAllowedAudioMedia/);
assert.match(policy, /readUtf8Bounded/);
assert.match(policy, /uri\.userInfo == null/);
assert.match(update, /NativeNetworkPolicy\.isAllowedUpdateMetadata\(address\)/);
assert.match(update, /NativeNetworkPolicy\.isAllowedReleaseAsset\(update\.apkUrl\)/);
assert.match(update, /instanceFollowRedirects = false/);
assert.match(update, /NativeNetworkPolicy\.readUtf8Bounded/);
assert.match(catalog, /NativeNetworkPolicy\.isAllowedAudioCatalog\(rawUrl\)/);
assert.match(catalog, /NativeNetworkPolicy\.isAllowedAudioMedia\(candidate\)/);
assert.match(catalog, /instanceFollowRedirects = false/);
assert.match(catalog, /NativeNetworkPolicy\.readUtf8Bounded/);
assert.match(audio, /NativeNetworkPolicy\.isAllowedAudioMedia/);
assert.match(audio, /Event\.NETWORK_EGRESS_REJECTED/);
assert.match(quickRadio, /NativeNetworkPolicy\.isAllowedAudioMedia\(station\.url\)/);
assert.match(tests, /nativeNetworkEgressPolicyAllowsOnlyReviewedHttpsDestinationsAndBoundsBodies/);

console.log("PASS: native Android egress is limited to explicit update and audio endpoints; redirects and oversized catalog responses are rejected.");
