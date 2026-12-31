from __future__ import annotations

import sys
import unittest
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
sys.path.insert(0, str(SCRIPTS))

from android_release_scope import (  # noqa: E402
    APPROVED_HARDENED_GRADLE_DIFF,
    APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF,
    has_android_release_impact,
)


class AndroidReleaseScopeTests(unittest.TestCase):
    def test_hardened_runtime_and_instrumentation_are_not_public_release_inputs(self):
        changed = [
            "android/app/src/hardened/java/com/anwar/R8Witness.kt",
            "android/app/src/testHardened/java/com/anwar/R8WitnessTest.kt",
            "android/app/src/androidTestHardened/java/com/anwar/R8WitnessInstrumentedTest.kt",
            "android/app/src/androidTestRelease/java/com/anwar/mofakira/NativeReleaseIntegrityInstrumentedTest.kt",
            "android/app/proguard-android-test-rules.pro",
            "r8-witness-lab/tools/scan_bytecode_calls.py",
        ]
        self.assertFalse(has_android_release_impact(changed))

    def test_exact_hardened_asset_registration_does_not_trigger_an_app_release(self):
        self.assertFalse(
            has_android_release_impact(
                ["android/app/build.gradle.kts"],
                "\n".join(APPROVED_HARDENED_GRADLE_DIFF),
            )
        )

    def test_exact_signed_release_r8_candidate_gradle_delta_does_not_trigger_a_public_update(self):
        self.assertFalse(
            has_android_release_impact(
                ["android/app/build.gradle.kts"],
                "\n".join(APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF),
            )
        )

    def test_focused_test_filter_is_in_the_exact_nonpublishing_gradle_allowlist(self):
        self.assertIn(
            '+        if (releaseCandidateTestFilter.isNotEmpty()) {',
            APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF,
        )
        self.assertNotIn(
            '+        if (enableR8ReleaseCandidate && releaseCandidateTestFilter.isNotEmpty()) {',
            APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF,
        )

    def test_candidate_only_version_code_is_part_of_the_exact_nonpublishing_gradle_delta(self):
        self.assertIn(
            '+val r8CandidateVersionCode = providers.gradleProperty("r8CandidateVersionCode")',
            APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF,
        )
        self.assertIn(
            '+                output.versionCode.set(r8CandidateVersionCode)',
            APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF,
        )
        self.assertIn(
            '+            throw GradleException("r8CandidateVersionCode must exceed the official Golden versionCode 97.")',
            APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF,
        )

    def test_any_unapproved_r8_candidate_gradle_change_fails_closed(self):
        changed = "\n".join(
            (*APPROVED_R8_RELEASE_CANDIDATE_GRADLE_DIFF, '+versionCode = 98')
        )
        self.assertTrue(
            has_android_release_impact(["android/app/build.gradle.kts"], changed)
        )

    def test_any_unapproved_gradle_change_fails_closed(self):
        changed = "\n".join(
            (*APPROVED_HARDENED_GRADLE_DIFF, '+versionCode = 97')
        )
        self.assertTrue(
            has_android_release_impact(["android/app/build.gradle.kts"], changed)
        )

    def test_release_and_main_sources_always_trigger_a_release(self):
        changed = [
            "android/app/src/main/java/com/anwar/MainActivity.kt",
            "android/app/src/release/AndroidManifest.xml",
            "android/app/proguard-rules.pro",
        ]
        self.assertTrue(has_android_release_impact(changed))

    def test_mixed_test_and_production_changes_still_trigger_a_release(self):
        changed = [
            "android/app/src/hardened/java/com/anwar/R8Witness.kt",
            "android/app/src/main/java/com/anwar/MainActivity.kt",
        ]
        self.assertTrue(has_android_release_impact(changed))

    def test_removing_or_rewriting_the_approved_gradle_lines_triggers_a_release(self):
        changed = "\n".join(APPROVED_HARDENED_GRADLE_DIFF[:-1])
        self.assertTrue(
            has_android_release_impact(["android/app/build.gradle.kts"], changed)
        )


if __name__ == "__main__":
    unittest.main()
