#!/usr/bin/env python3
"""Fail-closed Judge for the real Golden hardened-variant R8 witness run."""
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


def suites(paths: list[Path]) -> list[ET.Element]:
    results: list[ET.Element] = []
    for path in paths:
        try:
            root = ET.parse(path).getroot()
        except (ET.ParseError, OSError) as error:
            raise SystemExit(f"[FAIL] Cannot read test report {path}: {error}") from error
        if root.tag == "testsuite":
            results.append(root)
        else:
            results.extend(root.findall(".//testsuite"))
    return results


def no_failures_no_skips(items: list[ET.Element]) -> bool:
    return bool(items) and all(
        int(item.attrib.get("failures", "0")) == 0
        and int(item.attrib.get("errors", "0")) == 0
        and int(item.attrib.get("skipped", "0")) == 0
        for item in items
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--build-dir", type=Path, required=True)
    parser.add_argument("--variant", choices=("hardened", "release"), default="hardened")
    args = parser.parse_args()
    build = args.build_dir
    variant = args.variant
    variant_title = "Golden hardened" if variant == "hardened" else "Golden signed Release candidate"
    variant_lower = "hardened" if variant == "hardened" else "signed Release candidate"

    mapping_dir = build / "outputs" / "mapping" / variant
    reports = {
        name: mapping_dir / name
        for name in ("mapping.txt", "usage.txt", "seeds.txt", "configuration.txt")
    }
    for name, path in reports.items():
        require(path.is_file() and path.stat().st_size > 0, f"{variant_title} R8 report exists: {name}")

    mapping = reports["mapping.txt"].read_text(encoding="utf-8")
    usage = reports["usage.txt"].read_text(encoding="utf-8")
    seeds = reports["seeds.txt"].read_text(encoding="utf-8")
    configuration = reports["configuration.txt"].read_text(encoding="utf-8")
    approved_source_rules = (build.parent / "proguard-rules.pro").read_text(encoding="utf-8")
    preexisting_jni_rule = "-keep class com.anwar.mofakira.NativeCoreBridge { *; }"

    reflection_target = "com.anwar.mofakira.r8witness.ReflectiveOnlyFixture"
    jni_target = "com.anwar.mofakira.NativeCoreBridge"
    test_api = "com.anwar.mofakira.r8witness.NativeR8WitnessProbe"

    require(reflection_target in usage,
            "R8 usage.txt records removal of the resource-only reflected Golden fixture")
    require(reflection_target not in mapping,
            "R8 mapping.txt does not retain a removed reflection-only class")
    require(jni_target in seeds and jni_target not in usage,
            "R8 seeds preserve the JNI bridge and usage.txt does not remove it")
    require(f"{jni_target} -> {jni_target}:" in mapping,
            "R8 mapping preserves the exact JNI owner class name")
    require(test_api in seeds and test_api not in usage,
            "R8 seeds preserve the stable hardened witness API")
    require(f"{test_api} -> {test_api}:" in mapping,
            "R8 mapping preserves the hardened witness API identity")
    require(preexisting_jni_rule in approved_source_rules,
            "JNI coverage rule is present in the original version-controlled ProGuard baseline")
    normalized_configuration = " ".join(configuration.split())
    require(" ".join(preexisting_jni_rule.split()) in normalized_configuration,
            f"Effective {variant_lower} R8 configuration contains the exact pre-existing JNI keep rule")
    require("androidx.annotation.Keep" in configuration,
            f"Effective {variant_lower} R8 configuration preserves the narrow test-only probe ABI")

    bytecode_report = build / "reports" / "r8-witness" / f"golden-{variant}-bytecode-evidence.json"
    require(bytecode_report.is_file() and bytecode_report.stat().st_size > 0,
            f"{variant_title} compiled-bytecode evidence report exists")
    bytecode = json.loads(bytecode_report.read_text(encoding="utf-8"))
    require(bytecode.get("format") == "r8-witness-bytecode-calls" and bytecode.get("version") == 1,
            "Golden scanner emitted the v1 bytecode evidence format")
    calls = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("calls", [])
    }
    approved_rules = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("approvedRules", [])
    }
    approved_keep = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("approvedKeepAnnotations", [])
    }
    library_baseline = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("libraryBaseline", [])
    }
    direct_calls = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("directBytecodeReferences", [])
    }
    verified_outside = {
        (item.get("target"), item.get("member"), item.get("descriptor"))
        for item in bytecode.get("verifiedOutsideR8Surface", [])
    }

    json_put = (
        "org.json.JSONObject", "put",
        "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;"
    )
    jni_abi = (jni_target, "nativeAbiVersion", "()I")
    jni_self_test = (jni_target, "nativeSelfTest", "()I")
    reflection_key = (reflection_target, "run", "()V")

    require(json_put in calls and json_put in library_baseline,
            "Golden notebook JSON calls are verified against the Android SDK library baseline")
    require(jni_abi in calls and jni_abi in approved_rules,
            "Golden JNI ABI call-site is covered by the pre-existing exact-class R8 rule")
    require(jni_self_test in calls and jni_self_test in approved_rules,
            "Golden JNI self-test call-site is covered by the pre-existing exact-class R8 rule")
    require(jni_abi not in approved_keep and jni_self_test not in approved_keep,
            "JNI coverage is not fabricated from a newly added main-source Keep annotation")
    require(direct_calls == calls,
            "Raw direct bytecode call-sites are recorded separately from R8 preservation proof")
    require(not verified_outside,
            "The scanner does not fabricate outside-R8-surface proof from direct invocation alone")
    require(reflection_key not in calls and reflection_key not in direct_calls
            and reflection_key not in approved_rules and reflection_key not in approved_keep
            and reflection_key not in library_baseline and reflection_key not in verified_outside,
            "The resource-only reflection target has no fabricated direct, Keep, rule, baseline, or boundary coverage")

    unit_task = f"test{variant[0].upper()}{variant[1:]}UnitTest"
    unit_reports = sorted((build / "test-results" / unit_task).rglob("TEST-*.xml"))
    unit_suites = suites(unit_reports)
    unit_names = {
        case.attrib.get("name", "")
        for suite in unit_suites
        for case in suite.findall("testcase")
    }
    require(any("missingCoverageBecomesUncovered" in name for name in unit_names),
            f"{variant_title} Reducer test detects uncovered observations")
    require(any("rejectsBroadKeepWithoutExplicitReview" in name for name in unit_names),
            f"{variant_title} Review Gate test blocks unreviewed broad rules")
    require(no_failures_no_skips(unit_suites),
            f"All {variant_title} JVM unit tests pass without skips")

    android_reports = sorted((build / "outputs" / "androidTest-results" / "connected" / variant).rglob("*.xml"))
    android_suites = suites(android_reports)
    target_method = "hardenedGoldenUsesRealNotebookCodecAndRustJniAndDetectsRemovedReflection"
    target_cases = [
        case
        for suite in android_suites
        for case in suite.findall("testcase")
        if case.attrib.get("name", "").startswith(target_method)
    ]
    require(bool(target_cases),
            f"{variant_title} instrumentation executed the real codec / JNI / reflection scenario")
    require(no_failures_no_skips(android_suites),
            f"{variant_title} instrumentation passed with no failures, errors, or skips")

    if variant == "release":
        integrity_method = "releaseCandidateUsesEmbeddedSigningPinAndProductionRuntimeGuard"
        integrity_cases = [
            case
            for suite in android_suites
            for case in suite.findall("testcase")
            if case.attrib.get("name", "").startswith(integrity_method)
        ]
        require(bool(integrity_cases),
                "Signed Release candidate executed the official runtime signing-pin guard test")
        require(
            all(not case.findall("failure") and not case.findall("error") for case in integrity_cases),
            "Signed Release candidate runtime signing-pin guard passed"
        )
        candidate_guard_rules = (
            "-keep class com.anwar.mofakira.NativeRuntimeIntegrityGuard { *; }",
            "-keep enum com.anwar.mofakira.NativeRuntimeIntegrityStatus { *; }",
        )
        require(
            all(" ".join(rule.split()) in normalized_configuration for rule in candidate_guard_rules),
            "Signed Release candidate preserves only the exact runtime-integrity ABI needed by its separate instrumentation APK"
        )

    print(f"[PASS] {variant_title} R8 Runtime Witness acceptance passed.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except Exception as error:
        print(f"[FAIL] Golden R8 Judge error: {error}", file=sys.stderr)
        raise SystemExit(2)
