#!/usr/bin/env python3
"""Fail-closed judge for the isolated R8 Runtime Witness Release evidence."""
from __future__ import annotations

import argparse
import json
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
    lab_api = "com.anouar.r8witness.LabRuntimeApi"
    require(
        lab_api in seeds and lab_api not in usage,
        "R8 seeds preserve the stable AndroidTest API and usage.txt does not remove it"
    )
    require(
        f"{lab_api} -> {lab_api}:" in mapping,
        "R8 mapping preserves the Keep-annotated AndroidTest API name"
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

    test_mapping_dir = build / "outputs" / "mapping" / "releaseAndroidTest"
    test_mapping_file = test_mapping_dir / "mapping.txt"
    test_usage_file = test_mapping_dir / "usage.txt"
    test_seeds_file = test_mapping_dir / "seeds.txt"
    test_configuration_file = test_mapping_dir / "configuration.txt"
    require(test_mapping_file.is_file() and test_mapping_file.stat().st_size > 0,
            "AndroidTest R8 mapping report exists")
    require(test_seeds_file.is_file() and test_seeds_file.stat().st_size > 0,
            "AndroidTest R8 seeds report exists")
    require(test_configuration_file.is_file() and test_configuration_file.stat().st_size > 0,
            "AndroidTest effective R8 configuration report exists")
    test_mapping = test_mapping_file.read_text(encoding="utf-8")
    test_seeds = test_seeds_file.read_text(encoding="utf-8")
    test_configuration = test_configuration_file.read_text(encoding="utf-8")
    test_class = "com.anouar.r8witness.RuntimeWitnessInstrumentationTest"
    require(test_class in test_seeds,
            "AndroidTest seeds report contains the exact JUnit3 entrypoint")
    require(f"{test_class} -> {test_class}:" in test_mapping,
            "R8 mapping preserves the exact JUnit3 instrumentation test class and entrypoint name")
    if test_usage_file.is_file():
        test_usage = test_usage_file.read_text(encoding="utf-8")
        require(test_class not in test_usage,
                "AndroidTest usage report does not list the required test entrypoint as removed")
    else:
        # AGP/R8 omits usage.txt when no test classes were removed. In this
        # test-only variant, its effective configuration has explicit Keep-all
        # rules, which is stronger evidence that the missing usage file is empty.
        require(
            "-keep class * {*;}" in test_configuration
            and "-keep interface * {*;}" in test_configuration
            and "-keep enum * {*;}" in test_configuration,
            "AndroidTest configuration explicitly retains every class, interface, and enum when usage.txt is omitted"
        )

    bytecode_report = build / "reports" / "r8-witness" / "bytecode-evidence.json"
    require(
        bytecode_report.is_file() and bytecode_report.stat().st_size > 0,
        "Compiled-bytecode call-site evidence report exists"
    )
    bytecode = json.loads(bytecode_report.read_text(encoding="utf-8"))
    require(
        bytecode.get("format") == "r8-witness-bytecode-calls" and bytecode.get("version") == 1,
        "Bytecode scanner emitted the expected evidence format"
    )
    bytecode_calls = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("calls", [])
    }
    require(
        ("org.json.JSONObject", "put", "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;")
        in bytecode_calls,
        "Bytecode scanner found the compiled JSONObject.put call-site"
    )
    require(
        ("com.anouar.r8witness.NativeBridge", "echo", "(Ljava/lang/String;)Ljava/lang/String;")
        in bytecode_calls,
        "Bytecode scanner found the compiled JNI echo call-site"
    )
    keep_annotations = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("approvedKeepAnnotations", [])
    }
    library_baseline = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("libraryBaseline", [])
    }
    direct_bytecode = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("directBytecodeReferences", [])
    }
    native_key = (
        jni_target, "echo", "(Ljava/lang/String;)Ljava/lang/String;"
    )
    json_key = (
        "org.json.JSONObject", "put",
        "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;"
    )
    reflection_key = (
        reflection_target, "echo", "(Ljava/lang/String;)Ljava/lang/String;"
    )
    require(native_key in keep_annotations,
            "JNI echo is covered by the actual @Keep class annotation")
    require(json_key in library_baseline,
            "JSONObject.put is covered by its verified Android SDK library baseline")
    require(native_key not in direct_bytecode and json_key not in direct_bytecode,
            "Raw direct-call observations are not incorrectly promoted as R8 preservation proof")
    require(reflection_key not in bytecode_calls and reflection_key not in keep_annotations
            and reflection_key not in library_baseline,
            "Resource-only reflective target has no invented direct call, Keep, or library coverage")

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
        if case.attrib.get("name", "").startswith("testCapturesReducesAndReviewsRealReflectionSerializationAndJniRequests")
    ]
    require(bool(instrumented), "Release instrumentation executed the real Reflection / Serialization / JNI scenario")
    require(
        bool(android_suites) and all(suite_passed(suite) for suite in android_suites),
        "All Release instrumentation tests passed with no failures, errors, or skips"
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
