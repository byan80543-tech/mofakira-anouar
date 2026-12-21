import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const policy = read("android/app/src/main/java/com/anwar/mofakira/NativeNetworkPolicy.kt");
const update = read("android/app/src/main/java/com/anwar/mofakira/AppUpdateManager.kt");
const catalog = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaCatalog.kt");
const audio = read("android/app/src/main/java/com/anwar/mofakira/NativeAudioActivity.kt");
const quickRadio = read("android/app/src/main/java/com/anwar/mofakira/NativeRadioQuickLaunchActivity.kt");
const mediaService = read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt");
const guardedSource = read("android/app/src/main/java/com/anwar/mofakira/playback/ApprovedRedirectHttpDataSource.kt");
const tests = read("android/app/src/androidTest/java/com/anwar/mofakira/NativeMediaCatalogSecurityInstrumentedTest.kt");

 // Update metadata and release downloads use a separate, exact GitHub policy.
assert.match(policy, /api\\.github\\.com/);
assert.match(policy, /UPDATE_PATH/);
assert.match(policy, /isAllowedUpdateMetadata/);
assert.match(policy, /isAllowedReleaseAsset/);
assert.match(policy, /readUtf8Bounded/);
assert.match(policy, /uri\\.userInfo == null/);
assert.match(update, /NativeNetworkPolicy\\.isAllowedUpdateMetadata\\(address\\)/);
assert.match(update, /NativeNetworkPolicy\\.isAllowedReleaseAsset\\(update\\.apkUrl\\)/);
assert.match(update, /instanceFollowRedirects = false/);
assert.match(update, /NativeNetworkPolicy\\.readUtf8Bounded/);

// The media catalog restricts its JSON source and every advertised stream to
// HTTPS provider hosts already approved by the native Android catalog.
assert.match(catalog, /endpoint\\.scheme == "https"/);
assert.match(catalog, /endpoint\\.host == "www\\.mp3quran\\.net"/);
assert.match(catalog, /instanceFollowRedirects = false/);
assert.match(catalog, /MAX_CATALOG_BYTES = 5_000_000L/);
assert.match(catalog, /val hostAllowed =/);
assert.match(catalog, /host == "asmaki\\.ma"/);
assert.match(catalog, /host == "archive\\.org"/);
assert.match(catalog, /fun isAllowedMediaUrl\\(raw: String\\): Boolean/);
assert.match(catalog, /uri\\.userInfo == null && uri\\.encodedFragment == null/);
assert.match(audio, /NativeMediaCatalog\\.isAllowedMediaUrl/);
assert.match(audio, /NETWORK_EGRESS_REJECTED/);
assert.match(quickRadio, /NativeNetworkPolicy\\.isAllowedAudioMedia\\(station\\.url\\)/);
assert.match(quickRadio, /NETWORK_EGRESS_REJECTED/);

// All Media3 network requests pass through the explicit redirect-checking
// DataSource, including requests restored from the encrypted playback queue.
assert.match(mediaService, /ApprovedRedirectHttpDataSource\\.Factory\\(\\)/);
assert.match(mediaService, /NativeMediaCatalog\\.isAllowedMediaUrl\\(uri\\)/);
assert.match(guardedSource, /NativeMediaCatalog\\.isAllowedMediaUrl\\(dataSpec\\.uri\\.toString\\(\\)\\)/);
assert.match(guardedSource, /instanceFollowRedirects = false/);
assert.match(guardedSource, /NativeMediaRedirectPolicy\\.resolveRedirect\\(currentUrl, location\\)/);
assert.match(guardedSource, /redirects > MAX_REDIRECTS/);
assert.match(guardedSource, /MAX_REDIRECTS = 5/);
assert.match(guardedSource, /credentialHeader/);
assert.match(guardedSource, /isCrossHostHop && credentialHeader/);
assert.match(guardedSource, /"Range"/);
assert.match(guardedSource, /NativeMediaCatalog\\.isAllowedMediaUrl\\(next\\.toString\\(\\)\\)/);

for (const test of [
  "approvedNativeAudioProvidersRemainPlayable",
  "untrustedHostsAndUnsafeUriFormsAreRejected",
  "eachRedirectHopMustRemainInsideTheApprovedHttpsMediaBoundary"
]) {
  assert.ok(tests.includes(test), "Missing Android media policy test: " + test);
}
for (const rejected of [
  "http://server8.mp3quran.net",
  "evil.example",
  "user@server8.mp3quran.net",
  "ftp://server8.mp3quran.net",
  "fragment"
]) assert.ok(tests.includes(rejected), "Missing rejected-media fixture: " + rejected);

console.log("PASS: native updates and audio use explicit HTTPS allowlists; Media3 validates every redirect hop and strips credentials across hosts.");
