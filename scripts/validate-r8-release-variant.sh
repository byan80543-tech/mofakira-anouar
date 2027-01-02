#!/usr/bin/env bash
set -eEuo pipefail

# Preserve the exact failing shell command in CI logs; never print secret values.
trap 'status=$?; printf "::error::R8 Release candidate command failed (exit %s): %s\\n" "$status" "$BASH_COMMAND" >&2' ERR

ANDROID_PACKAGE="com.anwar.mofakira"
BUILD_DIR="android/app/build"
CANDIDATE_APK="$BUILD_DIR/outputs/apk/release/app-release.apk"
ATTESTATION="$BUILD_DIR/reports/r8-witness/r8-release-ci-attestation.txt"
SIGNING_DIR="$RUNNER_TEMP/r8-release-ci-signing"
KEYSTORE="$SIGNING_DIR/r8-ci-candidate.jks"
PASSWORD="R8-Candidate-CI-Only-$(openssl rand -hex 24)"
APKSIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
AAPT="$ANDROID_HOME/build-tools/36.0.0/aapt"

fail() {
  echo "::error::$*" >&2
  exit 1
}

[[ -d "$ANDROID_HOME" ]] || fail "Android SDK is not configured."
[[ -x "$APKSIGNER" && -x "$AAPT" ]] || fail "Pinned Android Build Tools 36.0.0 are not installed."
command -v keytool >/dev/null || fail "Java keytool is unavailable."
command -v openssl >/dev/null || fail "OpenSSL is unavailable."
adb get-state >/dev/null 2>&1 || fail "The API 35 emulator is not connected."

mkdir -p "$SIGNING_DIR"
chmod 700 "$SIGNING_DIR"
keytool -genkeypair -noprompt -v -storetype JKS \
  -keystore "$KEYSTORE" \
  -storepass "$PASSWORD" \
  -keypass "$PASSWORD" \
  -alias anwar-release -keyalg RSA -keysize 2048 -validity 2 \
  -dname "CN=Anwar R8 Candidate CI, OU=Validation, O=Anouar, C=MA" \
  > "$SIGNING_DIR/keytool.log" 2>&1
chmod 600 "$KEYSTORE"

CERT_SHA256="$(keytool -exportcert -keystore "$KEYSTORE" \
  -storepass "$PASSWORD" -alias anwar-release | sha256sum | awk '{print $1}')"
[[ "$CERT_SHA256" =~ ^[0-9a-f]{64}$ ]] || fail "Could not derive the temporary CI signing certificate fingerprint."

# This temporary key exists only in the CI runner. It exercises the real Release
# signing/runtime-pin path without using the official persistent production secret.
export ANWAR_RELEASE_KEYSTORE_PATH="$KEYSTORE"
export ANWAR_RELEASE_PASSWORD="$PASSWORD"
export ANWAR_RELEASE_CERT_SHA256="$CERT_SHA256"
export ANWAR_SOURCE_REVISION="$GITHUB_SHA"
export ANWAR_BUILD_RUN_ID="$GITHUB_RUN_ID"

gradle -p android -PandroidTestBuildType=release -PenableR8ReleaseCandidate=true \
  :app:compileReleaseKotlin --no-daemon --console=plain

python3 -m unittest discover -s r8-witness-lab/tests -v

python3 r8-witness-lab/tools/scan_bytecode_calls.py \
  --variant release \
  --classes "$BUILD_DIR/tmp/kotlin-classes/release" \
  --classpath "$ANDROID_HOME/platforms/android-36/android.jar" \
  --rules android/app/proguard-rules.pro \
  --output "$BUILD_DIR/generated/r8-witness/release-assets/witness-bytecode-evidence.json" \
  --report "$BUILD_DIR/reports/r8-witness/golden-release-bytecode-evidence.json"

gradle -p android -PandroidTestBuildType=release -PenableR8ReleaseCandidate=true \
  :app:assembleRelease :app:testReleaseUnitTest :shared-core:jvmTest \
  --no-daemon --console=plain

# Release instrumentation is intentionally limited to the R8 witness and
# runtime-integrity ABI tests. The wider hardened suite contains white-box
# tests that link internal class/member names directly; those are run on the
# hardened variant, while this candidate must validate R8-obfuscated Release.
gradle -p android -PandroidTestBuildType=release -PenableR8ReleaseCandidate=true \
  -Pandroid.testInstrumentationRunnerArguments.class=com.anwar.mofakira.NativeR8WitnessInstrumentedTest,com.anwar.mofakira.NativeReleaseIntegrityInstrumentedTest \
  :app:connectedReleaseAndroidTest --no-daemon --console=plain

python3 r8-witness-lab/tools/verify_golden_hardened_evidence.py \
  --build-dir "$BUILD_DIR" --variant release

[[ -s "$CANDIDATE_APK" ]] || fail "The signed minified Release candidate APK was not produced."
"$APKSIGNER" verify --verbose --print-certs "$CANDIDATE_APK" \
  > "$SIGNING_DIR/candidate-certificate.txt"
CANDIDATE_CERT="$(sed -n 's/.*certificate SHA-256 digest: //p' "$SIGNING_DIR/candidate-certificate.txt" | head -n 1 | tr '[:upper:]' '[:lower:]' | tr -d ':')"
[[ "$CANDIDATE_CERT" == "$ANWAR_RELEASE_CERT_SHA256" ]] \
  || fail "The CI Release candidate does not match its temporary runtime signing pin."

BADGING="$("$AAPT" dump badging "$CANDIDATE_APK")"
PACKAGE_NAME="$(sed -n "s/^package: name='\([^']*\)'.*/\1/p" <<< "$BADGING" | head -n 1)"
CANDIDATE_CODE="$(sed -n "s/^package: name='[^']*' versionCode='\([^']*\)'.*/\1/p" <<< "$BADGING" | head -n 1)"
LAUNCHER_ACTIVITY="$(sed -n "s/^launchable-activity: name='\([^']*\)'.*/\1/p" <<< "$BADGING" | head -n 1)"
[[ -n "$LAUNCHER_ACTIVITY" ]] || fail "The minified Release APK has no MAIN/LAUNCHER activity in its packaged manifest."
[[ "$LAUNCHER_ACTIVITY" == "$ANDROID_PACKAGE.NativeAppGateActivity" ]] || fail "The Release APK exposes an unexpected launcher activity: ${LAUNCHER_ACTIVITY:-none}."
SOURCE_CODE="$(awk '/^val officialGoldenVersionCode =/ { print $4; exit }' android/app/build.gradle.kts)"
[[ "$PACKAGE_NAME" == "$ANDROID_PACKAGE" && "$CANDIDATE_CODE" == "$SOURCE_CODE" ]] \
  || fail "The CI Release candidate package identity or versionCode differs from Golden source."

# connectedAndroidTest owns its install lifecycle and must not be treated as
# the source of truth for the package state after the instrumentation task.
# Reinstall the exact candidate APK explicitly before testing its launcher.
set +e
INSTALL_RESULT="$(adb install -r "$CANDIDATE_APK" 2>&1)"
INSTALL_STATUS=$?
set -e
printf '%s\n' "$INSTALL_RESULT"
if [[ "$INSTALL_STATUS" -ne 0 ]] || ! grep -Fq "Success" <<< "$INSTALL_RESULT"; then
  fail "Could not explicitly install the signed Release candidate after instrumentation (adb exit=$INSTALL_STATUS)."
fi
INSTALLED_APK_PATH="$(adb shell pm path "$ANDROID_PACKAGE" 2>&1)"
printf '%s\n' "$INSTALLED_APK_PATH"
grep -Fq "package:" <<< "$INSTALLED_APK_PATH" \
  || fail "Android Package Manager cannot resolve the explicitly installed Release candidate."

adb shell am force-stop "$ANDROID_PACKAGE" >/dev/null 2>&1 || true
# The launcher is a transient router: onCreate starts NativeNotebookActivity and
# immediately finishes. Do not use am start -W, which waits for that transient
# Activity to resume rather than validating the routed application process.
# Capture the immediate start result, then verify the process remains alive below.
set +e
START_RESULT="$(adb shell am start -n "$ANDROID_PACKAGE/$LAUNCHER_ACTIVITY" 2>&1)"
START_STATUS=$?
set -e
printf '%s\n' "$START_RESULT"
if [[ "$START_STATUS" -ne 0 ]] || grep -Eq "Error type|^Error:|Permission Denial|SecurityException|does not exist" <<< "$START_RESULT"; then
  echo "::error::Explicit launcher start failed (adb exit=$START_STATUS)." >&2
  echo "::group::Installed package and launcher resolution" >&2
  adb shell pm path "$ANDROID_PACKAGE" 2>&1 || true
  adb shell cmd package resolve-activity --brief "$ANDROID_PACKAGE/$LAUNCHER_ACTIVITY" 2>&1 || true
  adb shell dumpsys package "$ANDROID_PACKAGE" 2>&1 | grep -E "versionCode=|NativeAppGateActivity|enabled=|stopped=" | head -n 60 || true
  echo "::endgroup::" >&2
  echo "::group::Android launch and crash diagnostics" >&2
  adb logcat -d -t 700 2>&1 | grep -Ei "FATAL EXCEPTION|AndroidRuntime|ActivityTaskManager|ActivityManager|Permission Denial|not exported|Unable to start|ClassNotFoundException|NoClassDefFoundError|does not exist" | tail -n 160 || true
  echo "::endgroup::" >&2
  fail "The explicit Android launcher activity did not start successfully; see the preserved ADB and logcat diagnostics."
fi
sleep 5
adb shell pidof "$ANDROID_PACKAGE" >/dev/null || {
  adb logcat -d -t 400 || true
  fail "The minified Release candidate did not stay running after instrumentation."
}
adb shell dumpsys package "$ANDROID_PACKAGE" | grep -F "versionCode=$CANDIDATE_CODE" >/dev/null \
  || fail "The installed CI candidate does not report the expected versionCode."

mkdir -p "$(dirname "$ATTESTATION")"
{
  printf 'source_commit=%s\n' "$GITHUB_SHA"
  printf 'package=%s\n' "$PACKAGE_NAME"
  printf 'version_code=%s\n' "$CANDIDATE_CODE"
  printf 'signer_sha256=%s\n' "$CANDIDATE_CERT"
  printf 'candidate_apk_sha256=%s\n' "$(sha256sum "$CANDIDATE_APK" | awk '{print $1}')"
  printf 'signer_source=temporary-ci-keystore\n'
  printf 'runtime_certificate_guard=TRUSTED\n'
  printf 'r8_enabled=true\n'
  printf 'resource_shrinking=true\n'
  printf 'full_release_instrumentation=passed\n'
  printf 'apk_published=false\n'
} | tee "$ATTESTATION"

# Do not leave the temporary private key in a later workflow step or artifact.
rm -f "$KEYSTORE" "$SIGNING_DIR/keytool.log" "$SIGNING_DIR/candidate-certificate.txt"
