#!/usr/bin/env python3
"""Decide whether a verified source change affects the public Android APK."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path
from typing import Sequence

PRODUCTION_SCOPE_PATHS = (
    "android/**",
    "prosody/**",
    "assets/adhan/**",
    "official-adhkar.js",
    "anwarx-export.js",
    "vault-crypto.js",
    "scripts/build-native-prosody-bundle.mjs",
    "scripts/export-native-prosody-clock-catalog.mjs",
    "scripts/generate-native-adhkar-catalog.mjs",
    ":(exclude)android/README.md",
)

TEST_ONLY_PREFIXES = (
    "android/app/src/hardened/",
    "android/app/src/testHardened/",
    "android/app/src/androidTestHardened/",
    "android/app/src/androidTestRelease/",
    "r8-witness-lab/",
)

TEST_ONLY_PATHS = {
    "android/app/proguard-android-test-rules.pro",
}

# This is the only Gradle build-script delta that may be ignored: it adds
# evidence assets solely to the non-production hardened source set.
APPROVED_HARDENED_GRADLE_DIFF = (
    "+// Generated R8 witness evidence is packaged only into the non-production hardened APK.",
    '+android.sourceSets.getByName("hardened").assets.srcDir(',
    '+    layout.buildDirectory.dir("generated/r8-witness/hardened-assets")',
    "+)",
)

# Exact CI-only switch that adds the isolated R8 witness to the real Release
# build type for a signed, non-published candidate. Its default is false, so
# this diff does not change the production APK or trigger a public app update.
APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF = (
    "+",
    "+// The official Release profile remains unminified by default. CI may set this",
    "+// explicit flag to run a signed, non-published R8 candidate using the exact",
    "+// Release build type, application ID, version, and runtime certificate pin.",
    "+val enableR8ReleaseCandidate = providers.gradleProperty(\"enableR8ReleaseCandidate\")",
    "+    .map { value ->",
    "+        value.toBooleanStrictOrNull()",
    "+            ?: throw GradleException(\"enableR8ReleaseCandidate must be true or false.\")",
    "+    }",
    "+    .orElse(false)",
    "+    .get()",
    "+",
    "+/*",
    "+ * A signed R8 upgrade candidate may use a temporary versionCode greater than",
    "+ * the currently published APK. This override is candidate-only and never",
    "+ * changes the official Golden versionCode used by normal Release builds.",
    "+ */",
    "+val r8CandidateVersionCode = providers.gradleProperty(\"r8CandidateVersionCode\")",
    "+    .map { value ->",
    "+        value.toIntOrNull()?.takeIf { it > 0 }",
    "+            ?: throw GradleException(\"r8CandidateVersionCode must be a positive integer.\")",
    "+    }",
    "+    .orNull",
    "+if (r8CandidateVersionCode != null && !enableR8ReleaseCandidate) {",
    "+    throw GradleException(\"r8CandidateVersionCode is valid only for an R8 Release candidate.\")",
    "+}",
    "+if (r8CandidateVersionCode != null && r8CandidateVersionCode <= 97) {",
    "+    throw GradleException(\"r8CandidateVersionCode must exceed the official Golden versionCode 97.\")",
    "+}",
    "+        // Apply any explicit CI instrumentation filter through the Android",
    "+        // Gradle DSL for focused Hardened and signed Release candidate runs.",
    "+        // A plain -P property is not forwarded to AndroidJUnitRunner.",
    "+        val releaseCandidateTestFilter = providers.gradleProperty(",
    "+            \"android.testInstrumentationRunnerArguments.class\"",
    "+        ).orNull?.trim().orEmpty()",
    "+        if (releaseCandidateTestFilter.isNotEmpty()) {",
    "+            testInstrumentationRunnerArguments[\"class\"] = releaseCandidateTestFilter",
    "+        }",
    "+            // Only the protected CI candidate sets this flag. Normal Release",
    "+            // publishing remains unchanged until the candidate is explicitly approved.",
    "+            isMinifyEnabled = enableR8ReleaseCandidate",
    "+            isShrinkResources = enableR8ReleaseCandidate",
    "+            if (enableR8ReleaseCandidate) {",
    "+                // The separate instrumentation APK calls this exact ABI by name.",
    "+                // Keep it only for the signed candidate, never for a normal public Release.",
    "+                proguardFiles(rootProject.file(\"../r8-witness-lab/proguard-r8-release-candidate.pro\"))",
    "+            }",
    "+",
    "+// The signed Release candidate borrows only the hardened witness/probe sources.",
    "+// This source-set wiring exists only when CI explicitly enables the candidate;",
    "+// ordinary Release builds never package the witness, fixture, host activity, or",
    "+// generated evidence, and their R8/resource-shrinking defaults remain unchanged.",
    "+if (enableR8ReleaseCandidate) {",
    "+    android.sourceSets.getByName(\"release\").apply {",
    "+        java.srcDir(\"src/hardened/java\")",
    "+        res.srcDir(\"src/hardened/res\")",
    "+        manifest.srcFile(\"src/hardened/AndroidManifest.xml\")",
    "+        jniLibs.srcDir(nativeCoreJniLibs)",
    "+        assets.srcDir(layout.buildDirectory.dir(\"generated/r8-witness/release-assets\"))",
    "+    }",
    "+    android.sourceSets.getByName(\"testRelease\").java.srcDir(\"src/testHardened/java\")",
    "+    android.sourceSets.getByName(\"androidTestRelease\").java.srcDir(\"src/androidTestHardened/java\")",
    "+}",
    "+        if (enableR8ReleaseCandidate) {",
    "+            dependsOn(buildNativeCoreForAndroid)",
    "+        }",
    "+    if (enableR8ReleaseCandidate) {",
    "+        beforeVariants(selector().withBuildType(\"release\")) { variantBuilder ->",
    "+            variantBuilder.enableAndroidTest = true",
    "+        }",
    "+    }",
    "+    if (enableR8ReleaseCandidate && r8CandidateVersionCode != null) {",
    "+        onVariants(selector().withBuildType(\"release\")) { variant ->",
    "+            variant.outputs.forEach { output ->",
    "+                output.versionCode.set(r8CandidateVersionCode)",
    "+            }",
    "+        }",
    "+    }",
)


def changed_content_lines(diff: str) -> tuple[str, ...]:
    """Return only added/removed content lines, excluding diff file headers."""
    return tuple(
        line
        for line in diff.splitlines()
        if (line.startswith("+") or line.startswith("-"))
        and not line.startswith("+++")
        and not line.startswith("---")
    )


def is_test_only_path(path: str) -> bool:
    return path in TEST_ONLY_PATHS or any(
        path.startswith(prefix) for prefix in TEST_ONLY_PREFIXES
    )


def has_android_release_impact(
    changed_files: Sequence[str],
    gradle_diff: str = "",
) -> bool:
    """Fail closed: ignore only isolated test inputs and one exact Gradle addition."""
    gradle_changes = changed_content_lines(gradle_diff)
    for path in changed_files:
        if path == "android/app/build.gradle.kts":
            if gradle_changes in (
                APPROVED_HARDENED_GRADLE_DIFF,
                APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF,
            ):
                continue
            return True
        if is_test_only_path(path):
            continue
        return True
    return False


def _git(*args: str) -> str:
    return subprocess.check_output(
        ["git", *args],
        text=True,
        encoding="utf-8",
        stderr=subprocess.STDOUT,
    )


def _append(path: str | None, content: str) -> None:
    if path:
        with Path(path).open("a", encoding="utf-8") as output:
            output.write(content)


def main() -> int:
    event_name = os.environ.get("EVENT_NAME", "")
    if event_name == "workflow_dispatch":
        _append(os.environ.get("GITHUB_OUTPUT"), "build=true\n")
        _append(
            os.environ.get("GITHUB_STEP_SUMMARY"),
            "### Android release scope\nManual production update requested.\n",
        )
        print("Manual production update requested.")
        return 0

    base = os.environ.get("LAST_RELEASE_SHA", "").strip()
    current = os.environ.get("CURRENT_SHA", "").strip()
    if not base or not current:
        raise SystemExit("LAST_RELEASE_SHA and CURRENT_SHA are required.")

    changed_files = [
        item for item in _git(
            "diff", "--name-only", base, current, "--", *PRODUCTION_SCOPE_PATHS
        ).splitlines() if item
    ]
    gradle_diff = ""
    if "android/app/build.gradle.kts" in changed_files:
        gradle_diff = _git(
            "diff", "--no-ext-diff", "--unified=0", base, current, "--",
            "android/app/build.gradle.kts"
        )

    should_build = has_android_release_impact(changed_files, gradle_diff)
    if should_build:
        message = (
            "Android production sources or shared application assets changed; "
            "a new signed update is required."
        )
    else:
        message = (
            "Only isolated hardened/test tooling changed; the published production "
            "APK is unaffected, so no new app update will be published."
        )

    _append(os.environ.get("GITHUB_OUTPUT"), f"build={'true' if should_build else 'false'}\n")
    _append(
        os.environ.get("GITHUB_STEP_SUMMARY"),
        f"### Android release scope\n{message}\n",
    )
    print(message)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
