from __future__ import annotations

import sys
import unittest
from pathlib import Path

TOOLS = Path(__file__).resolve().parents[1] / "tools"
sys.path.insert(0, str(TOOLS))

from scan_bytecode_calls import has_class_keep_annotation, parse_approved_keep_all_classes  # noqa: E402


class ClassKeepDetectionTests(unittest.TestCase):
    def test_method_level_keep_does_not_cover_the_whole_class(self) -> None:
        javap_output = """class example.MethodOnlyKeep {
  public void retainedMethod();
    RuntimeVisibleAnnotations:
      androidx.annotation.Keep
}
"""
        self.assertFalse(has_class_keep_annotation(javap_output))

    def test_class_level_keep_is_detected_after_class_body(self) -> None:
        javap_output = """class example.ClassKeep {
}
RuntimeVisibleAnnotations:
  0: #12()
    androidx.annotation.Keep
"""
        self.assertTrue(has_class_keep_annotation(javap_output))

    def test_missing_class_body_terminator_fails_closed(self) -> None:
        with self.assertRaises(ValueError):
            has_class_keep_annotation("class example.Broken { RuntimeVisibleAnnotations: androidx.annotation.Keep")

    def test_exact_class_wildcard_keep_rule_is_approved(self) -> None:
        rules = """
# Existing, reviewed JNI boundary rule.
-keep class com.anwar.mofakira.NativeCoreBridge { *; }
-keep class com.anwar.mofakira.NativeCoreBridge$Companion { *; }
"""
        self.assertEqual(
            {
                "com.anwar.mofakira.NativeCoreBridge",
                "com.anwar.mofakira.NativeCoreBridge$Companion",
            },
            parse_approved_keep_all_classes(rules),
        )

    def test_package_wildcards_and_keepclassmembers_are_not_promoted(self) -> None:
        rules = """
-keep class kotlin.** { *; }
-keep class androidx.tracing.** { *; }
-keepclassmembers class com.example.DirectTarget { public void call(); }
"""
        self.assertEqual(set(), parse_approved_keep_all_classes(rules))


if __name__ == "__main__":
    unittest.main()
