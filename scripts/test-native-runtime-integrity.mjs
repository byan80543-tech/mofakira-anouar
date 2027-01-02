import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const gradle = read("../android/app/build.gradle.kts");
const guard = read("../android/app/src/main/java/com/anwar/mofakira/NativeRuntimeIntegrityGuard.kt");
const application = read("../android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt");
const ledger = read("../android/app/src/main/java/com/anwar/mofakira/NativeShadowLedger.kt");
const release = read("../.github/workflows/android-release.yml");
const buildWorkflow = read("../.github/workflows/build-anwar-android.yml");
const r8Candidate = read("../scripts/validate-r8-release-candidate.sh");
const r8CiCandidate = read("../scripts/validate-r8-release-variant.sh");
const mainManifest = read("../android/app/src/main/AndroidManifest.xml");
const r8WitnessTest = read("../android/app/src/androidTestHardened/java/com/anwar/mofakira/NativeR8WitnessInstrumentedTest.kt");
const r8ReleaseIntegrityTest = read("../android/app/src/androidTestRelease/java/com/anwar/mofakira/NativeReleaseIntegrityInstrumentedTest.kt");
const r8CandidateProguard = read("../r8-witness-lab/proguard-r8-release-candidate.pro");
const r8ReleaseScope = read("../scripts/android_release_scope.py");
const r8ReleaseScopeTests = read("../r8-witness-lab/tests/test_android_release_scope.py");

const proguard = read("../android/app/proguard-rules.pro");
assert.match(proguard, /-keep class com\.anwar\.mofakira\.NativeCoreBridge \{ \*; \}/);
assert.match(proguard, /-keep class com\.anwar\.mofakira\.NativeCoreBridge\$Companion \{ \*; \}/);
assert.doesNotMatch(proguard, /-keep class (?:androidx\.tracing|kotlin)\.\*\* \{ \*; \}/,
  "Broad test-runner rules must not be present in production ProGuard rules.");
const testProguard = read("../android/app/proguard-android-test-rules.pro");
assert.match(testProguard, /-keep class kotlin\.\*\* \{ \*; \}/);
assert.match(testProguard, /-keep class androidx\.test\.\*\* \{ \*; \}/);
assert.match(testProguard, /-keep class androidx\.tracing\.\*\* \{ \*; \}/);
assert.match(testProguard, /NativeCoreBridgeInstrumentedTest/);
assert.match(testProguard, /NativeR8WitnessInstrumentedTest/);
assert.match(testProguard, /NativeReleaseIntegrityInstrumentedTest/);
assert.match(buildWorkflow, /android\.testInstrumentationRunnerArguments\.class=com\.anwar\.mofakira\.NativeCoreBridgeInstrumentedTest,com\.anwar\.mofakira\.NativeR8WitnessInstrumentedTest/);
const witness = read("../android/app/src/hardened/java/com/anwar/mofakira/r8witness/RuntimeWitness.kt");
assert.match(witness, /context\.applicationContext\.noBackupFilesDir/);
assert.match(witness, /MAX_LOG_BYTES = 1_048_576L/);
assert.match(witness, /MAX_LINE_BYTES = 8_192/);
assert.match(witness, /stream\.fd\.sync\(\)/);
assert.match(witness, /finally \{[\s\S]*line\.fill\(0\)/);
assert.match(witness, /fun readLines\(context: Context\): List<String> = synchronized\(lock\)/);
assert.match(witness, /Could not clear the previous private witness log/);
assert.doesNotMatch(witness, /return output\.absolutePath/);
const debugProsodyHost = read("../android/app/src/debug/java/com/anwar/mofakira/NativeProsodyBridgeTestHostActivity.kt");
const hardenedProsodyHost = read("../android/app/src/hardened/java/com/anwar/mofakira/NativeProsodyBridgeTestHostActivity.kt");
const hardenedManifest = read("../android/app/src/hardened/AndroidManifest.xml");
assert.match(debugProsodyHost, /class NativeProsodyBridgeTestHostActivity/);
assert.match(hardenedProsodyHost, /class NativeProsodyBridgeTestHostActivity/);
assert.match(hardenedManifest, /android:name=".NativeProsodyBridgeTestHostActivity"/);

assert.match(gradle, /EXPECTED_SIGNING_CERT_SHA256/);
assert.match(gradle, /ANWAR_RELEASE_CERT_SHA256/);
assert.match(gradle, /verifyReleaseSigningPin/);
assert.match(gradle, /preReleaseBuild/);
assert.match(gradle, /enableR8ReleaseCandidate/);
assert.match(gradle, /isMinifyEnabled = true/);
assert.match(gradle, /isShrinkResources = true/);
assert.doesNotMatch(gradle, /isMinifyEnabled = enableR8ReleaseCandidate/);
assert.doesNotMatch(gradle, /isShrinkResources = enableR8ReleaseCandidate/);
assert.match(gradle, /proguard-r8-release-candidate\.pro/);
assert.match(gradle, /testProguardFiles \+= file\("proguard-android-test-rules\.pro"\)/);
const officialVersionCode = Number(gradle.match(/val officialGoldenVersionCode = (\d+)/)?.[1]);
assert.ok(Number.isSafeInteger(officialVersionCode) && officialVersionCode > 100,
  "the official Golden versionCode must advance monotonically");
assert.match(gradle, /versionName = "\d+\.\d+\.\d+"/);
assert.match(gradle, /r8CandidateVersionCode <= officialGoldenVersionCode/);
assert.match(gradle, /versionCode = officialGoldenVersionCode/);
assert.match(r8CandidateProguard, /-keep class com\.anwar\.mofakira\.NativeRuntimeIntegrityGuard \{ \*; \}/);
assert.match(r8CandidateProguard, /-keep enum com\.anwar\.mofakira\.NativeRuntimeIntegrityStatus \{ \*; \}/);
assert.match(gradle, /testRelease.*src\/testHardened/);
assert.ok(gradle.includes('if (releaseCandidateTestFilter.isNotEmpty()) {'));
assert.ok(!gradle.includes('if (enableR8ReleaseCandidate && releaseCandidateTestFilter.isNotEmpty())'));
assert.ok(gradle.includes("output.versionCode.set(r8CandidateVersionCode)"));
assert.ok(gradle.includes("versionCode = officialGoldenVersionCode"));
assert.ok(r8Candidate.includes('CANDIDATE_VERSION_CODE="$((10#$SOURCE_VERSION_CODE + 1))"'));
assert.ok(r8Candidate.includes('"-Pr8CandidateVersionCode=$CANDIDATE_VERSION_CODE"'));
assert.ok(r8Candidate.includes('"$CANDIDATE_CODE" == "$CANDIDATE_VERSION_CODE"'));
assert.ok(r8CiCandidate.includes("versionCode='\\([^']*\\)'"), "CI candidate parser must stop before the closing quote");
assert.ok(r8CiCandidate.includes('"$CANDIDATE_CODE" == "$SOURCE_CODE"'), "CI candidate must retain the official Golden versionCode");
assert.match(mainManifest, /android:name=".NativeAppGateActivity"[\s\S]*?android:exported="true"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
assert.ok(r8CiCandidate.includes('LAUNCHER_ACTIVITY="$(sed -n "'));
assert.ok(r8CiCandidate.includes('"$LAUNCHER_ACTIVITY" == "$ANDROID_PACKAGE.NativeAppGateActivity"'));
// NativeAppGateActivity is a transient router: validate dispatch and the
// persistent app process, not a wait for the router itself to remain resumed.
assert.ok(r8CiCandidate.includes('adb shell am start -n "$ANDROID_PACKAGE/$LAUNCHER_ACTIVITY"'));
assert.doesNotMatch(r8CiCandidate, /adb shell am start -W/);
assert.ok(r8CiCandidate.includes("START_STATUS=$?"));
assert.ok(r8CiCandidate.includes('adb shell cmd package resolve-activity --brief'));
assert.ok(r8CiCandidate.includes('adb shell pidof "$ANDROID_PACKAGE"'));
assert.doesNotMatch(r8CiCandidate, /adb shell monkey -p/);
assert.match(gradle, /r8CandidateVersionCode/);
assert.doesNotMatch(r8Candidate, /No class filter is supplied/);
assert.match(gradle, /androidTestRelease.*src\/androidTestHardened/);
assert.match(gradle, /buildNativeCoreForAndroid/);
assert.match(gradle, /buildConfigField.*EXPECTED_SIGNING_CERT_SHA256.*releaseCertificateSha256/);
assert.match(gradle, /create\("hardened"\)[\s\S]*?EXPECTED_SIGNING_CERT_SHA256/);
const hardenedBuildType = gradle.match(/create\("hardened"\) \{([\s\S]*?)\n        \}/)?.[1] ?? "";
assert.ok(
  hardenedBuildType.indexOf('initWith(getByName("release"))') <
    hardenedBuildType.indexOf('buildConfigField("String", "EXPECTED_SIGNING_CERT_SHA256"'),
  "The hardened variant must override the Release signing pin after initWith."
);

assert.match(guard, /BuildConfig\.BUILD_TYPE != "release"/);
assert.match(guard, /PackageManager\.GET_SIGNING_CERTIFICATES/);
assert.match(guard, /MessageDigest\.isEqual/);
assert.match(guard, /Debug\.isDebuggerConnected\(\)/);
assert.match(guard, /Debug\.waitingForDebugger\(\)/);
assert.match(guard, /SIGNATURE_MISMATCH/);
assert.match(guard, /SIGNATURE_PIN_MISSING/);
assert.doesNotMatch(guard, /https?:\/\//);

assert.match(application, /verifyRuntimeIntegrity\(\)/);
assert.match(application, /NativeRuntimeIntegrityGuard\.verify/);
for (const signal of [
  "APP_SIGNATURE_PIN_MISSING",
  "APP_SIGNATURE_UNAVAILABLE",
  "APP_SIGNATURE_MISMATCH",
  "RELEASE_DEBUGGABLE",
  "RELEASE_DEBUGGER_ATTACHED",
]) {
  assert.match(ledger, new RegExp(signal));
}

assert.match(release, /keytool -exportcert/);
assert.match(release, /ANWAR_RELEASE_CERT_SHA256=/);
assert.match(release, /EXPECTED_SIGNING_CERT_SHA256/);
assert.match(release, /persistent release certificate, and embedded runtime pin match/);
assert.match(release, /github\.event\.workflow_run\.head_branch == 'stable\/native-golden'/);
assert.match(release, /github\.event\.workflow_run\.conclusion == 'success'/);
assert.match(release, /workflow_id == 425136865/);
assert.ok(!release.includes('validate-r8-candidate-only:'));
assert.ok(!release.includes('r8_candidate: ${{ steps.scope.outputs.r8_candidate }}'));
assert.ok(buildWorkflow.includes('  detect-r8-candidate-scope:'));
assert.ok(buildWorkflow.includes('  validate-r8-persistent-candidate:'));
const detectR8CandidateJob = buildWorkflow.slice(buildWorkflow.indexOf('  detect-r8-candidate-scope:'), buildWorkflow.indexOf('  validate-r8-persistent-candidate:'));
assert.ok(detectR8CandidateJob.includes("github.event_name == 'push' && github.ref == 'refs/heads/stable/native-golden'"));
assert.ok(detectR8CandidateJob.includes('r8_candidate: ${{ steps.scope.outputs.r8_candidate }}'));
assert.ok(detectR8CandidateJob.includes('python3 scripts/android_release_scope.py'));
assert.ok(detectR8CandidateJob.includes('android/app/build.gradle.kts'));
assert.ok(detectR8CandidateJob.includes('r8-witness-lab'));
assert.ok(!release.includes('anwar-persistent-signer-r8-validation-evidence'));
const persistentCandidateJob = buildWorkflow.slice(buildWorkflow.indexOf('  validate-r8-persistent-candidate:'));
assert.ok(persistentCandidateJob.includes("github.event_name == 'push'"));
assert.ok(persistentCandidateJob.includes("github.ref == 'refs/heads/stable/native-golden'"));
assert.ok(persistentCandidateJob.includes("needs.detect-r8-candidate-scope.outputs.r8_candidate == 'true'"));
assert.ok(persistentCandidateJob.includes("needs.detect-r8-candidate-scope.outputs.build == 'false'"));
assert.ok(persistentCandidateJob.includes('needs:'));
assert.ok(persistentCandidateJob.includes('- android-debug-apk'));
assert.ok(persistentCandidateJob.includes('- kmp-ios-targets'));
assert.ok(persistentCandidateJob.includes('- reproducible-hardened-apk'));
assert.ok(persistentCandidateJob.includes('ANWAR_SOURCE_BRANCH: stable/native-golden'));
assert.ok(persistentCandidateJob.includes('ANWAR_SOURCE_REVISION: ${{ github.sha }}'));
assert.ok(persistentCandidateJob.includes('run: bash scripts/validate-r8-release-candidate.sh'));
assert.ok(!persistentCandidateJob.includes('gh release create'));
assert.ok(!persistentCandidateJob.includes('app-release.apk'));
assert.ok(persistentCandidateJob.includes('anwar-persistent-signer-r8-validation-evidence'));
assert.ok(persistentCandidateJob.includes('anwar-release-keystore.jks.gpg'));
assert.ok(persistentCandidateJob.includes('gpg --batch --yes'));
assert.ok(persistentCandidateJob.includes('keytool -exportcert'));
assert.ok(persistentCandidateJob.includes('ANWAR_RELEASE_CERT_SHA256=$CERT_SHA256'));
assert.ok(persistentCandidateJob.includes('Prepare the complete offline Baqarah recording'));
assert.ok(persistentCandidateJob.includes('cargo install cargo-ndk --version 3.5.4'));
assert.ok(persistentCandidateJob.includes('github.sha'));
assert.ok(!persistentCandidateJob.includes('sdkmanager "emulator"'));
assert.ok(!persistentCandidateJob.includes('adb install'));
assert.ok(persistentCandidateJob.includes('timeout-minutes: 120'));
assert.ok(r8Candidate.includes('SOURCE_COMMIT="${ANWAR_SOURCE_REVISION:-$(git rev-parse HEAD)}"'));
assert.match(release, /python3 scripts\/android_release_scope\.py/);
assert.match(release, /validate-r8-release-candidate\.sh/);
const officialVersionCodeReader = "awk '/^val officialGoldenVersionCode =/ { print $4; exit }' android/app/build.gradle.kts";
assert.ok(release.includes(officialVersionCodeReader),
  "both release-package stages must read the official Golden versionCode source");
assert.ok(r8Candidate.includes(officialVersionCodeReader),
  "the persistent-signer R8 candidate must read the official Golden versionCode source");
assert.ok(r8CiCandidate.includes(officialVersionCodeReader),
  "the CI-signer R8 candidate must read the official Golden versionCode source");
assert.match(release, /anwar-signed-release-r8-candidate-evidence/);
assert.match(release, /Clear the R8 candidate build before producing the public Release APK/);
const keyRestorePosition = release.indexOf('Restore or create the persistent encrypted release key');
const audioPreparePosition = release.indexOf('Prepare the offline Baqarah recording for the signed Android APK');
const rustSetupPosition = release.indexOf('Install the pinned Rust toolchain and Android targets for R8 validation');
const persistentR8Position = release.indexOf('Validate signed Release R8 candidate with the persistent Golden certificate');
const r8EvidencePosition = release.indexOf('Upload persistent-signer R8 candidate evidence without publishing an APK');
const r8CleanPosition = release.indexOf('Clear the R8 candidate build before producing the public Release APK');
const publicBuildPosition = release.indexOf('Build the signed production APK');
assert.ok(keyRestorePosition >= 0 && keyRestorePosition < audioPreparePosition);
assert.ok(audioPreparePosition < rustSetupPosition && rustSetupPosition < persistentR8Position && persistentR8Position < r8EvidencePosition);
assert.ok(r8EvidencePosition < r8CleanPosition && r8CleanPosition < publicBuildPosition);
const rustSetupBlock = release.slice(rustSetupPosition, persistentR8Position);
assert.ok(rustSetupBlock.includes('cargo install cargo-ndk --version 3.5.4 --locked'));
const persistentReleaseR8 = release.slice(persistentR8Position, r8EvidencePosition);
assert.ok(persistentReleaseR8.includes('ANWAR_RELEASE_PASSWORD: ${{ secrets.ANWAR_RELEASE_PASSWORD }}'));
assert.ok(persistentReleaseR8.includes('ANWAR_SOURCE_BRANCH: ${{ github.event_name == \'workflow_run\' && github.event.workflow_run.head_branch || github.ref_name }}'));
assert.ok(persistentReleaseR8.includes('ANWAR_SOURCE_REVISION: ${{ github.event_name == \'workflow_run\' && github.event.workflow_run.head_sha || github.sha }}'));
assert.ok(persistentReleaseR8.includes('run: bash scripts/validate-r8-release-candidate.sh'));
const r8EvidenceBlock = release.slice(r8EvidencePosition, r8CleanPosition);
assert.ok(r8EvidenceBlock.includes('anwar-signed-release-r8-candidate-evidence'));
assert.ok(!r8EvidenceBlock.includes('app-release.apk'));
assert.ok(release.includes('echo "LAST_ANDROID_TAG=$LAST_ANDROID_TAG" >> "$GITHUB_ENV"'));
assert.match(release, /gradle -p android clean --no-daemon --console=plain/);
assert.match(r8Candidate, /enableR8ReleaseCandidate=true/);
assert.match(r8Candidate, /connectedReleaseAndroidTest/);
assert.match(r8Candidate, /verify_golden_hardened_evidence\.py/);
assert.doesNotMatch(r8WitnessTest, /NativeRuntimeIntegrityGuard|releaseCandidateUsesEmbeddedSigningPinAndProductionRuntimeGuard/);
assert.match(r8ReleaseIntegrityTest, /releaseCandidateUsesEmbeddedSigningPinAndProductionRuntimeGuard/);
assert.match(r8ReleaseIntegrityTest, /NativeRuntimeIntegrityGuard\.verify/);
assert.match(r8Candidate, /adb install -r "\$CANDIDATE_APK"/);
assert.ok(r8Candidate.includes('LAUNCHER_ACTIVITY="$(sed -n "'));
assert.ok(r8Candidate.includes('PREVIOUS_LAUNCHER_ACTIVITY="$(sed -n "'));
assert.ok(r8Candidate.includes('adb shell am start -n "$ANDROID_PACKAGE/$PREVIOUS_LAUNCHER_ACTIVITY"'));
assert.ok(r8Candidate.includes('adb shell am start -n "$ANDROID_PACKAGE/$LAUNCHER_ACTIVITY"'));
assert.doesNotMatch(r8Candidate, /adb shell am start -W/);
assert.ok(r8Candidate.includes("sdkmanager --licenses <<< \"$(printf 'y\\n%.0s' {1..100})\""));
assert.doesNotMatch(r8Candidate, /yes\s*\|\s*sdkmanager --licenses/);
assert.ok(r8Candidate.includes("PREVIOUS_START_STATUS=$?"));
assert.ok(r8Candidate.includes("CANDIDATE_START_STATUS=$?"));
assert.ok(r8Candidate.includes('adb shell pidof "$ANDROID_PACKAGE"'));
assert.doesNotMatch(r8Candidate, /adb shell monkey -p/);
assert.match(r8Candidate, /apk_published=false/);
assert.match(r8Candidate, /ANWAR_SOURCE_BRANCH/);
assert.match(r8Candidate, /adb uninstall "\$ANDROID_PACKAGE"/);
assert.match(r8CiCandidate, /-PenableR8ReleaseCandidate=true/);
assert.match(r8CiCandidate, /connectedReleaseAndroidTest/);
assert.match(r8CiCandidate, /android\.testInstrumentationRunnerArguments\.class=com\.anwar\.mofakira\.NativeR8WitnessInstrumentedTest,com\.anwar\.mofakira\.NativeReleaseIntegrityInstrumentedTest/);
assert.match(r8Candidate, /android\.testInstrumentationRunnerArguments\.class=com\.anwar\.mofakira\.NativeR8WitnessInstrumentedTest,com\.anwar\.mofakira\.NativeReleaseIntegrityInstrumentedTest/);
assert.match(r8CiCandidate, /temporary-ci-keystore/);
assert.match(r8CiCandidate, /apk_published=false/);
assert.match(r8ReleaseScope, /APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF/);
assert.match(r8ReleaseScopeTests, /test_exact_signed_release_r8_candidate_gradle_delta_does_not_trigger_a_public_update/);
assert.match(r8ReleaseScopeTests, /test_any_unapproved_r8_candidate_gradle_change_fails_closed/);
assert.match(buildWorkflow, /validate-r8-release-variant\.sh/);
assert.match(buildWorkflow, /anwar-signed-release-r8-ci-evidence/);
assert.match(buildWorkflow, /test-native-runtime-integrity\.mjs/);
assert.match(buildWorkflow, /android-release\.yml/);

console.log("Release runtime integrity pin wiring passed.");
