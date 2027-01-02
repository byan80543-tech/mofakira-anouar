#!/usr/bin/env bash
set -euo pipefail

REPOSITORY="byan80543-tech/mofakira-anouar"
ANDROID_PACKAGE="com.anwar.mofakira"
BUILD_DIR="android/app/build"
CANDIDATE_APK="$BUILD_DIR/outputs/apk/release/app-release.apk"
ATTESTATION="$BUILD_DIR/reports/r8-witness/r8-release-candidate-attestation.txt"
EMULATOR_NAME="anwar-r8-release-api35"
AVD_HOME="${RUNNER_TEMP:-/tmp}/anwar-r8-avd"
EMULATOR_LOG="${RUNNER_TEMP:-/tmp}/anwar-r8-release-emulator.log"

fail() {
  echo "::error::$*" >&2
  exit 1
}

[[ "$GITHUB_REPOSITORY" == "$REPOSITORY" ]] || fail "R8 candidate validation is restricted to the official repository."
[[ "$ANWAR_SOURCE_BRANCH" == "stable/native-golden" ]] || fail "R8 candidate validation is restricted to stable/native-golden."
[[ -n "${ANWAR_RELEASE_PASSWORD:-}" ]] || fail "The persistent Android release signing secret is unavailable."
[[ "${ANWAR_RELEASE_CERT_SHA256:-}" =~ ^[0-9a-f]{64}$ ]] || fail "The persistent Android release certificate pin is unavailable."
[[ -s "${ANWAR_RELEASE_KEYSTORE_PATH:-}" ]] || fail "The restored persistent Android release keystore is unavailable."

SOURCE_COMMIT="${ANWAR_SOURCE_REVISION:-$(git rev-parse HEAD)}"
[[ "$SOURCE_COMMIT" =~ ^[0-9a-f]{40}$ ]] || fail "The exact verified source commit is unavailable for the R8 attestation."

APKSIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
AAPT="$ANDROID_HOME/build-tools/36.0.0/aapt"
[[ -x "$APKSIGNER" && -x "$AAPT" ]] || fail "Pinned Android Build Tools 36.0.0 are not installed."

SOURCE_VERSION_CODE="$(awk '/^val officialGoldenVersionCode =/ { print $4; exit }' android/app/build.gradle.kts)"
[[ "$SOURCE_VERSION_CODE" =~ ^[0-9]+$ ]] || fail "Could not read the official Golden versionCode."
CANDIDATE_VERSION_CODE="$((10#$SOURCE_VERSION_CODE + 1))"
GRADLE_CANDIDATE_ARGS=(
  -PandroidTestBuildType=release
  -PenableR8ReleaseCandidate=true
  "-Pr8CandidateVersionCode=$CANDIDATE_VERSION_CODE"
)

# Build the exact Release build type with R8/resource shrinking enabled only
# for this signed, non-published candidate invocation. The candidate-only
# versionCode is one step above the public source so Android performs a real
# forward update test; the official source version remains unchanged.
gradle -p android "${GRADLE_CANDIDATE_ARGS[@]}" \
  :app:compileReleaseKotlin --no-daemon --console=plain

python3 -m unittest discover -s r8-witness-lab/tests -v

python3 r8-witness-lab/tools/scan_bytecode_calls.py \
  --variant release \
  --classes "$BUILD_DIR/tmp/kotlin-classes/release" \
  --classpath "$ANDROID_HOME/platforms/android-36/android.jar" \
  --rules android/app/proguard-rules.pro \
  --output "$BUILD_DIR/generated/r8-witness/release-assets/witness-bytecode-evidence.json" \
  --report "$BUILD_DIR/reports/r8-witness/golden-release-bytecode-evidence.json"

gradle -p android "${GRADLE_CANDIDATE_ARGS[@]}" \
  :app:assembleRelease :app:testReleaseUnitTest :shared-core:jvmTest \
  --no-daemon --console=plain

# Boot a real API 35 emulator for the complete minified Release instrumentation suite.
# Feed licence acceptance through a finite here-string, not `yes | sdkmanager`.
# sdkmanager exits as soon as all licences are accepted; then `yes` receives
# SIGPIPE. With this script's pipefail setting that harmless SIGPIPE aborts CI.
sdkmanager --licenses <<< "$(printf 'y\n%.0s' {1..100})" >/dev/null
sdkmanager "emulator" "system-images;android-35;default;x86_64"
mkdir -p "$AVD_HOME"
export ANDROID_AVD_HOME="$AVD_HOME"
printf 'no\n' | "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager" create avd \
  --force --name "$EMULATOR_NAME" \
  --package "system-images;android-35;default;x86_64" \
  --path "$AVD_HOME/$EMULATOR_NAME.avd"

echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm
sudo chmod 666 /dev/kvm
[[ -r /dev/kvm && -w /dev/kvm ]] || fail "The runner cannot access /dev/kvm for Android x86_64 emulation."

"$ANDROID_HOME/emulator/emulator" -avd "$EMULATOR_NAME" \
  -no-window -no-audio -no-boot-anim -gpu software \
  -no-snapshot -wipe-data -memory 3072 -cores 2 -accel auto \
  > "$EMULATOR_LOG" 2>&1 &
EMULATOR_PID=$!

cleanup() {
  adb emu kill >/dev/null 2>&1 || true
  kill "$EMULATOR_PID" 2>/dev/null || true
}
trap cleanup EXIT

if ! timeout 180s adb wait-for-device; then
  tail -n 120 "$EMULATOR_LOG" || true
  fail "Signed Release candidate emulator did not register with ADB."
fi

booted=false
for attempt in {1..60}; do
  completed="$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)"
  if [[ "$completed" == "1" ]]; then
    booted=true
    break
  fi
  if ! kill -0 "$EMULATOR_PID" 2>/dev/null; then
    tail -n 120 "$EMULATOR_LOG" || true
    fail "Signed Release candidate emulator exited during boot."
  fi
  sleep 3
done
[[ "$booted" == "true" ]] || {
  adb logcat -d -t 250 2>/dev/null || true
  tail -n 120 "$EMULATOR_LOG" || true
  fail "Signed Release candidate emulator did not finish booting."
}

adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0

gradle -p android "${GRADLE_CANDIDATE_ARGS[@]}" \
  :app:tasks --all --console=plain | tee "$RUNNER_TEMP/r8-release-gradle-tasks.txt"
grep -Fq "connectedReleaseAndroidTest" "$RUNNER_TEMP/r8-release-gradle-tasks.txt" \
  || fail "The signed Release candidate instrumentation task was not registered."

# Release instrumentation is explicitly filtered to the R8 witness and
# runtime-integrity ABI tests. White-box tests that bind internal app symbols
# are validated separately; these focused tests must survive actual R8 obfuscation.
gradle -p android "${GRADLE_CANDIDATE_ARGS[@]}" \
  -Pandroid.testInstrumentationRunnerArguments.class=com.anwar.mofakira.NativeR8WitnessInstrumentedTest,com.anwar.mofakira.NativeReleaseIntegrityInstrumentedTest \
  :app:connectedReleaseAndroidTest --no-daemon --console=plain

python3 r8-witness-lab/tools/verify_golden_hardened_evidence.py \
  --build-dir "$BUILD_DIR" --variant release

[[ -s "$CANDIDATE_APK" ]] || fail "The signed minified Release candidate APK was not produced."
"$APKSIGNER" verify --verbose --print-certs "$CANDIDATE_APK" \
  > "$RUNNER_TEMP/r8-candidate-certificate.txt"
CANDIDATE_CERT="$(sed -n 's/.*certificate SHA-256 digest: //p' "$RUNNER_TEMP/r8-candidate-certificate.txt" | head -n 1 | tr '[:upper:]' '[:lower:]' | tr -d ':')"
[[ "$CANDIDATE_CERT" == "$ANWAR_RELEASE_CERT_SHA256" ]] \
  || fail "The R8 candidate is not signed with the persistent Golden release certificate."

BUILD_CONFIG_FILE="$(find "$BUILD_DIR/generated/source/buildConfig/release" -name BuildConfig.java -print -quit)"
[[ -n "$BUILD_CONFIG_FILE" && -f "$BUILD_CONFIG_FILE" ]] || fail "The signed candidate BuildConfig is missing."
EMBEDDED_CERT="$(sed -n 's/.*EXPECTED_SIGNING_CERT_SHA256 = "\([0-9a-fA-F]*\)".*/\1/p' "$BUILD_CONFIG_FILE" | head -n 1 | tr '[:upper:]' '[:lower:]')"
[[ "$EMBEDDED_CERT" == "$ANWAR_RELEASE_CERT_SHA256" ]] \
  || fail "The candidate runtime signing pin differs from the persistent release certificate."

BADGING="$("$AAPT" dump badging "$CANDIDATE_APK")"
PACKAGE_NAME="$(sed -n "s/^package: name='\([^']*\)'.*/\1/p" <<< "$BADGING" | head -n 1)"
CANDIDATE_CODE="$(sed -n "s/^package: name='[^']*' versionCode='\([^']*\)'.*/\1/p" <<< "$BADGING" | head -n 1)"
LAUNCHER_ACTIVITY="$(sed -n "s/^launchable-activity: name='\([^']*\)'.*/\1/p" <<< "$BADGING" | head -n 1)"
[[ "$LAUNCHER_ACTIVITY" == "$ANDROID_PACKAGE.NativeAppGateActivity" ]] || fail "The minified R8 candidate APK has no expected MAIN/LAUNCHER entry."
[[ "$PACKAGE_NAME" == "$ANDROID_PACKAGE" && "$CANDIDATE_CODE" == "$CANDIDATE_VERSION_CODE" ]] \
  || fail "The R8 candidate package identity or candidate-only forward versionCode is incorrect."

# Instrumentation installed the candidate already. Remove it before installing
# the older public APK so Android can perform a genuine forward update test.
adb uninstall "$ANDROID_PACKAGE" >/dev/null 2>&1 || true

PREVIOUS_APK=""
if [[ -n "${LAST_ANDROID_TAG:-}" ]]; then
  mkdir -p "$RUNNER_TEMP/r8-previous-release"
  gh release download "$LAST_ANDROID_TAG" --repo "$REPOSITORY" \
    --pattern "mofakira-anwar-release.apk" --dir "$RUNNER_TEMP/r8-previous-release"
  PREVIOUS_APK="$RUNNER_TEMP/r8-previous-release/mofakira-anwar-release.apk"
  [[ -s "$PREVIOUS_APK" ]] || fail "The previous public Golden APK could not be retrieved."
  "$APKSIGNER" verify --verbose --print-certs "$PREVIOUS_APK" \
    > "$RUNNER_TEMP/r8-previous-certificate.txt"
  PREVIOUS_CERT="$(sed -n 's/.*certificate SHA-256 digest: //p' "$RUNNER_TEMP/r8-previous-certificate.txt" | head -n 1 | tr '[:upper:]' '[:lower:]' | tr -d ':')"
  PREVIOUS_BADGING="$("$AAPT" dump badging "$PREVIOUS_APK")"
  PREVIOUS_PACKAGE="$(sed -n "s/^package: name='\([^']*\)'.*/\1/p" <<< "$PREVIOUS_BADGING" | head -n 1)"
  PREVIOUS_CODE="$(sed -n "s/^package: name='[^']*' versionCode='\([^']*\)'.*/\1/p" <<< "$PREVIOUS_BADGING" | head -n 1)"
  PREVIOUS_LAUNCHER_ACTIVITY="$(sed -n "s/^launchable-activity: name='\([^']*\)'.*/\1/p" <<< "$PREVIOUS_BADGING" | head -n 1)"
  [[ "$PREVIOUS_LAUNCHER_ACTIVITY" == "$ANDROID_PACKAGE.NativeAppGateActivity" ]] || fail "The previously published APK has no expected MAIN/LAUNCHER entry."
  [[ "$PREVIOUS_CERT" == "$ANWAR_RELEASE_CERT_SHA256" && "$PREVIOUS_PACKAGE" == "$ANDROID_PACKAGE" ]] \
    || fail "The previously published APK does not match the official package and signing identity."
  (( 10#$CANDIDATE_CODE > 10#$PREVIOUS_CODE )) \
    || fail "The signed R8 candidate is not a forward update over the published APK."

  adb install "$PREVIOUS_APK"
  # NativeAppGateActivity is a transient router; use an asynchronous start and
  # verify the application process after the route has completed.
  set +e
  PREVIOUS_START_RESULT="$(adb shell am start -n "$ANDROID_PACKAGE/$PREVIOUS_LAUNCHER_ACTIVITY" 2>&1)"
  PREVIOUS_START_STATUS=$?
  set -e
  printf '%s\n' "$PREVIOUS_START_RESULT"
  if [[ "$PREVIOUS_START_STATUS" -ne 0 ]] || grep -Eq "Error type|^Error:|Permission Denial|SecurityException|does not exist" <<< "$PREVIOUS_START_RESULT"; then
    fail "The previously published Golden launcher could not be dispatched (adb exit=$PREVIOUS_START_STATUS)."
  fi
  sleep 5
  adb shell pidof "$ANDROID_PACKAGE" >/dev/null \
    || fail "The previously published Golden APK did not stay running after launch."
  adb install -r "$CANDIDATE_APK"
else
  adb install "$CANDIDATE_APK"
fi

adb shell am force-stop "$ANDROID_PACKAGE"
# NativeAppGateActivity immediately forwards to NativeNotebookActivity and
# finishes itself, so -W would wait on the transient router rather than the app.
set +e
CANDIDATE_START_RESULT="$(adb shell am start -n "$ANDROID_PACKAGE/$LAUNCHER_ACTIVITY" 2>&1)"
CANDIDATE_START_STATUS=$?
set -e
printf '%s\n' "$CANDIDATE_START_RESULT"
if [[ "$CANDIDATE_START_STATUS" -ne 0 ]] || grep -Eq "Error type|^Error:|Permission Denial|SecurityException|does not exist" <<< "$CANDIDATE_START_RESULT"; then
  fail "The signed R8 candidate launcher could not be dispatched (adb exit=$CANDIDATE_START_STATUS)."
fi
sleep 5
adb shell pidof "$ANDROID_PACKAGE" >/dev/null || {
  adb logcat -d -t 400 || true
  fail "The signed R8 candidate failed to stay running after install or upgrade."
}
adb shell dumpsys package "$ANDROID_PACKAGE" | grep -F "versionCode=$CANDIDATE_CODE" >/dev/null \
  || fail "The installed package does not report the candidate versionCode after upgrade."

mkdir -p "$(dirname "$ATTESTATION")"
{
  printf 'source_commit=%s\n' "$SOURCE_COMMIT"
  printf 'package=%s\n' "$PACKAGE_NAME"
  printf 'version_code=%s\n' "$CANDIDATE_CODE"
  printf 'signer_sha256=%s\n' "$CANDIDATE_CERT"
  printf 'candidate_apk_sha256=%s\n' "$(sha256sum "$CANDIDATE_APK" | awk '{print $1}')"
  printf 'r8_enabled=true\n'
  printf 'resource_shrinking=true\n'
  printf 'runtime_certificate_guard=TRUSTED\n'
  printf 'upgrade_tested=%s\n' "$( [[ -n "$PREVIOUS_APK" ]] && echo true || echo first-install )"
  printf 'apk_published=false\n'
} | tee "$ATTESTATION"
