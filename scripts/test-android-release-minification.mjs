import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(repositoryRoot, path), "utf8");

const gradle = await read("android/app/build.gradle.kts");
const appRules = await read("android/app/proguard-rules.pro");
const testRules = await read("android/app/proguard-android-test-rules.pro");
const hardenedRuntimeRules = await read("android/app/proguard-rules-hardened-test-runtime.pro");

const releaseStart = gradle.indexOf('getByName("release")');
const hardenedStart = gradle.indexOf('create("hardened")', releaseStart);
assert.ok(releaseStart >= 0 && hardenedStart > releaseStart,
  "Could not isolate the Android Release build-type configuration.");
const releaseBlock = gradle.slice(releaseStart, hardenedStart);

const officialVersionCode = Number(gradle.match(/val officialGoldenVersionCode = (\d+)/)?.[1] ?? 0);
assert.ok(Number.isSafeInteger(officialVersionCode) && officialVersionCode > 100,
  "The official Golden versionCode must advance beyond the previous public build.");
assert.match(gradle, /versionCode\s*=\s*officialGoldenVersionCode/);
assert.match(gradle, /versionName\s*=\s*"\d+\.\d+\.\d+"/);
assert.match(gradle, /r8CandidateVersionCode\s*<=\s*officialGoldenVersionCode/,
  "A temporary R8 candidate version must exceed the current official versionCode.");
assert.match(releaseBlock, /isMinifyEnabled\s*=\s*true/,
  "Official Release builds must always enable R8 minification.");
assert.match(releaseBlock, /isShrinkResources\s*=\s*true/,
  "Official Release builds must always enable resource shrinking.");
assert.doesNotMatch(releaseBlock, /isMinifyEnabled\s*=\s*enableR8ReleaseCandidate/,
  "R8 must not depend on a candidate-only CI flag.");
assert.match(releaseBlock, /testProguardFiles\s*\+=\s*file\("proguard-android-test-rules\.pro"\)/,
  "Instrumentation-specific preservation rules must remain scoped to the test APK.");
const releaseCandidateBlock = releaseBlock.slice(releaseBlock.indexOf("if (enableR8ReleaseCandidate)"));
assert.match(releaseCandidateBlock, /proguardFiles\(file\("proguard-rules-hardened-test-runtime\.pro"\)\)/,
  "The signed R8 Release candidate must preserve AndroidJUnitRunner runtime classes.");
assert.doesNotMatch(releaseBlock.slice(0, releaseBlock.indexOf("if (enableR8ReleaseCandidate)")),
  /proguard-rules-hardened-test-runtime\.pro/,
  "The AndroidJUnitRunner runtime rules must not apply to ordinary public Release builds.");

const hardenedBlock = gradle.slice(hardenedStart, gradle.indexOf("\n        }", hardenedStart));
assert.match(hardenedBlock, /testProguardFiles\s*\+=\s*file\("proguard-android-test-rules\.pro"\)/,
  "The minified hardened instrumentation APK must retain AndroidX Test runner dependencies.");
assert.match(hardenedBlock, /proguardFiles\(file\("proguard-rules-hardened-test-runtime\.pro"\)\)/,
  "The hardened target APK must preserve runtime dependencies loaded by AndroidJUnitRunner.");
assert.ok(!appRules.includes("proguard-rules-hardened-test-runtime.pro"),
  "Hardened instrumentation runtime rules must never be added to the production app ProGuard rules.");
assert.match(hardenedRuntimeRules, /-keep class kotlin\.\*\* \{ \*; \}/,
  "The isolated hardened target must preserve Kotlin runtime classes used by AndroidX Test.");
assert.match(hardenedRuntimeRules, /-keep class androidx\.tracing\.\*\* \{ \*; \}/,
  "The isolated hardened target must preserve AndroidX tracing loaded by AndroidJUnitRunner.");
assert.match(gradle, /androidTestImplementation\("androidx\.tracing:tracing:1\.2\.0"\)/,
  "AndroidX Test Runner tracing must be available to the instrumentation APK.");

for (const rule of [
  "-keep class kotlin.** { *; }",
  "-keep class androidx.tracing.** { *; }"
]) {
  assert.ok(!appRules.includes(rule),
    `Test-runner-only rule leaked into production app rules: ${rule}`);
  assert.ok(testRules.includes(rule),
    `Test-runner rule is missing from the dedicated test rules: ${rule}`);
}

assert.ok(appRules.includes("-keep class com.anwar.mofakira.NativeCoreBridge { *; }"),
  "The exact JNI bridge preservation rule must remain in the app rules.");

console.log("[PASS] Official Golden Release is permanently R8-minified and resource-shrunk.");
console.log("[PASS] Test APK and hardened target preserve runner runtime dependencies without affecting public Release.");
console.log("[PASS] Official release identity and candidate-only forward version guard are consistent.");
