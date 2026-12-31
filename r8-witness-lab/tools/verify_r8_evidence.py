#!/usr/bin/env python3
"""Fail-closed judge for the isolated R8 Runtime Witness Release evidence."""
from __future__ import annotations

import argparse
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"[FAIL] {message}")
    print(f"[PASS] {message}")


def parse_suites(paths: list[Path]) -> list[ET.Element]:
    suites: list[ET.Element] = []
    for path in paths:
        try:
            root = ET.parse(path).getroot()
        except (ET.ParseError, OSError) as error:
            raise SystemExit(f"[FAIL] Cannot read test result {path}: {error}") from error
        if root.tag == "testsuite":
            suites.append(root)
        else:
            suites.extend(root.findall(".//testsuite"))
    return suites


def suite_passed(suite: ET.Element) -> bool:
    return (
        int(suite.attrib.get("failures", "0")) == 0
        and int(suite.attrib.get("errors", "0")) == 0
        and int(suite.attrib.get("skipped", "0")) == 0
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--build-dir", type=Path, required=True)
    args = parser.parse_args()
    build = args.build_dir
    mapping_dir = build / "outputs" / "mapping" / "release"

    required_reports = {
        "mapping.txt": mapping_dir / "mapping.txt",
        "usage.txt": mapping_dir / "usage.txt",
        "seeds.txt": mapping_dir / "seeds.txt",
        "configuration.txt": mapping_dir / "configuration.txt",
        "resources.txt": mapping_dir / "resources.txt",
    }
    for label, path in required_reports.items():
        require(path.is_file() and path.stat().st_size > 0, f"R8 report exists: {label}")

    mapping = required_reports["mapping.txt"].read_text(encoding="utf-8")
    usage = required_reports["usage.txt"].read_text(encoding="utf-8")
    seeds = required_reports["seeds.txt"].read_text(encoding="utf-8")
    configuration = required_reports["configuration.txt"].read_text(encoding="utf-8")

    reflection_target = "com.anouar.r8witness.fixture.ReflectiveFixture"
    jni_target = "com.anouar.r8witness.NativeBridge"

    require(
        reflection_target in usage,
        "R8 usage.txt records removal of the deliberate reflective-only seed"
    )
    require(
        jni_target not in usage,
        "R8 usage.txt does not record removal of the required JNI bridge"
    )
    require(
        jni_target in seeds and "java.lang.String echo(java.lang.String)" in seeds,
        "R8 seeds.txt preserves the JNI bridge and native echo member"
    )
    require(
        f"{jni_target} -> {jni_target}:" in mapping,
        "R8 mapping.txt preserves the externally linked JNI class name"
    )
    require(
        "-keepclasseswithmembernames,includedescriptorclasses class * {" in configuration
        and "native <methods>;" in configuration,
        "Effective R8 configuration contains the native-member name-preservation rule"
    )

    unit_xml = sorted((build / "test-results").rglob("TEST-*.xml"))
    unit_suites = parse_suites(unit_xml)
    unit_cases = {
        case.attrib.get("name", "")
        for suite in unit_suites
        for case in suite.findall("testcase")
    }
    require(bool(unit_suites), "JUnit XML reports exist for Reducer and Review Gate")
    require(
        any("missingCoverageBecomesUncovered" in name for name in unit_cases),
        "Reducer unit test detects an uncovered runtime request"
    )
    require(
        any("rejectsBroadKeepWithoutExplicitReview" in name for name in unit_cases),
        "Review Gate unit test rejects a broad rule without approval"
    )
    require(all(suite_passed(suite) for suite in unit_suites), "All Reducer and Review Gate JVM tests passed")

    android_xml = sorted((build / "outputs" / "androidTest-results").rglob("*.xml"))
    android_suites = parse_suites(android_xml)
    instrumented = [
        case
        for suite in android_suites
        for case in suite.findall("testcase")
        if case.attrib.get("name") == "capturesRealRequestsAcrossReflectionSerializationAndJni"
    ]
    require(bool(instrumented), "Release instrumentation executed the real Reflection / Serialization / JNI scenario")
    require(
        all(int(suite.attrib.get("failures", "0")) == 0 and int(suite.attrib.get("errors", "0")) == 0
            for suite in android_suites),
        "All Release instrumentation tests passed"
    )

    print("[PASS] R8 evidence Judge accepted all three lab acceptance dimensions.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except Exception as error:  # Fail closed on unexpected parser/runtime errors.
        print(f"[FAIL] Judge error: {error}", file=sys.stderr)
        raise SystemExit(2)
