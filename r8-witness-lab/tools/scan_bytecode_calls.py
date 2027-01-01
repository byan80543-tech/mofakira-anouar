#!/usr/bin/env python3
"""Extract compiled call-sites and independently approved R8 coverage."""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from concurrent.futures import Executor, ThreadPoolExecutor
from pathlib import Path
from typing import Callable, Iterable, TypeVar

_PARALLEL_BATCH_SIZE = 64
_MAX_JAVAP_WORKERS = min(8, max(1, os.cpu_count() or 1))
_T = TypeVar("_T")
_R = TypeVar("_R")

CALL_RE = re.compile(
    r"// (?:InterfaceMethod|Method) (?P<symbol>[^:]+):(?P<descriptor>\([^)]*\)\S+)\s*$"
)
APPROVED_KEEP_ALL_CLASS_RE = re.compile(
    r"(?m)^\s*-keep\s+class\s+"
    r"(?P<target>[A-Za-z_$][A-Za-z0-9_.$]*)\s*\{\s*\*\s*;\s*\}\s*(?:#.*)?$"
)


def class_names(roots: list[Path]) -> list[tuple[Path, str]]:
    results: list[tuple[Path, str]] = []
    seen: set[str] = set()
    for root in roots:
        if not root.is_dir():
            raise SystemExit(f"[FAIL] Compiled class directory does not exist: {root}")
        for path in sorted(root.rglob("*.class")):
            relative = path.relative_to(root).with_suffix("")
            binary_name = ".".join(relative.parts)
            if binary_name not in seen:
                seen.add(binary_name)
                results.append((path, binary_name))
    return results


def has_class_keep_annotation(javap_output: str) -> bool:
    """Return true only for a Keep annotation in javap's class-level annotation section."""
    class_end = javap_output.rfind("\n}")
    if class_end < 0:
        raise ValueError("javap output is missing the class-body terminator")
    class_annotations = javap_output[class_end + 2:]
    return "androidx.annotation.Keep" in class_annotations


def parse_approved_keep_all_classes(rule_text: str) -> set[str]:
    """Accept only explicit, exact-class -keep rules whose body keeps all members."""
    return {match.group("target") for match in APPROVED_KEEP_ALL_CLASS_RE.finditer(rule_text)}


def approved_keep_all_classes(rule_paths: list[Path]) -> set[str]:
    results: set[str] = set()
    for path in rule_paths:
        if not path.is_file():
            raise SystemExit(f"[FAIL] Approved R8 rules file does not exist: {path}")
        results.update(parse_approved_keep_all_classes(path.read_text(encoding="utf-8")))
    return results


def ordered_parallel_map(
    executor: Executor,
    function: Callable[[_T], _R],
    items: Iterable[_T],
    batch_size: int = _PARALLEL_BATCH_SIZE,
) -> Iterable[_R]:
    """Run bounded batches concurrently while preserving input/result order."""
    if batch_size < 1:
        raise ValueError("batch_size must be positive")
    batch: list[_T] = []
    for item in items:
        batch.append(item)
        if len(batch) == batch_size:
            yield from executor.map(function, batch)
            batch.clear()
    if batch:
        yield from executor.map(function, batch)


def _inspect_compiled_class(
    item: tuple[Path, str],
    classpath: str,
) -> tuple[str, int, str, str]:
    _class_file, binary_name = item
    proc = subprocess.run(
        ["javap", "-classpath", classpath, "-v", "-c", "-p", binary_name],
        check=False, capture_output=True, text=True
    )
    return binary_name, proc.returncode, proc.stdout, proc.stderr


def _inspect_library_class(
    target: str,
    android_jars: list[Path],
) -> tuple[str, set[tuple[str, str]]]:
    for android_jar in android_jars:
        proc = subprocess.run(
            ["javap", "-classpath", str(android_jar), "-s", "-p", target],
            check=False, capture_output=True, text=True
        )
        if proc.returncode == 0:
            return target, method_signatures(proc.stdout)
    return target, set()


def method_signatures(javap_output: str) -> set[tuple[str, str]]:
    """Return (member, JVM descriptor) pairs declared by one javap class listing."""
    found: set[tuple[str, str]] = set()
    current_member: str | None = None
    for line in javap_output.splitlines():
        signature = line.strip()
        if signature.endswith(";") and "(" in signature and not signature.startswith(
            ("descriptor:", "Code:", "LineNumberTable", "LocalVariableTable")
        ):
            before_args = signature.split("(", 1)[0].strip()
            current_member = before_args.split()[-1] if before_args else None
            continue
        if current_member and signature.startswith("descriptor:"):
            descriptor = signature.split(":", 1)[1].strip()
            if descriptor.startswith("("):
                found.add((current_member, descriptor))
            current_member = None
    return found


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--classes", action="append", type=Path, required=True)
    parser.add_argument("--classpath", action="append", default=[])
    parser.add_argument("--variant", default="hardened",
                        help="Android build variant whose compiled class files are scanned")
    parser.add_argument("--rules", action="append", type=Path, default=[],
                        help="Version-controlled ProGuard/R8 rules used as approved-rule evidence")
    parser.add_argument("--output", type=Path, required=True,
                        help="Asset JSON consumed by the app's BytecodeEvidenceReader")
    parser.add_argument("--report", type=Path, required=True,
                        help="Build report copy retained with the CI evidence")
    args = parser.parse_args()

    roots = [path.resolve() for path in args.classes]
    classpath_entries = [str(path) for path in roots] + list(args.classpath)
    classpath = ":".join(classpath_entries)

    calls: set[tuple[str, str, str, str]] = set()
    keep_classes: set[str] = set()
    errors: list[str] = []
    classes = class_names(roots)
    if not classes:
        raise SystemExit("[FAIL] No compiled application class files were found.")

    explicit_keep_all_classes = approved_keep_all_classes(args.rules)

    # javap starts one JVM process per class. Run a small, fixed number in
    # parallel and consume bounded batches in the original sorted class order.
    # This changes runtime only; every class is still inspected and errors still fail closed.
    with ThreadPoolExecutor(max_workers=_MAX_JAVAP_WORKERS) as executor:
        inspections = ordered_parallel_map(
            executor,
            lambda item: _inspect_compiled_class(item, classpath),
            classes,
        )
        for binary_name, returncode, javap_output, javap_error in inspections:
            if returncode != 0:
                errors.append(f"{binary_name}: {javap_error.strip()}")
                continue

            # Only a class-level @Keep annotation authorizes all members of the class.
            # Method-level annotations do not silently widen to the containing class.
            if has_class_keep_annotation(javap_output):
                keep_classes.add(binary_name)

            current_member = "<unknown>"
            for line in javap_output.splitlines():
                signature = line.strip()
                if signature.startswith(("public ", "protected ", "private ")) and signature.endswith(";") and "(" in signature:
                    before_args = signature.split("(", 1)[0].strip()
                    tokens = before_args.split()
                    current_member = tokens[-1].rsplit(".", 1)[-1] if tokens else current_member

                match = CALL_RE.search(line)
                if not match:
                    continue
                symbol = match.group("symbol").strip()
                if "." not in symbol:
                    continue
                owner, member = symbol.rsplit(".", 1)
                owner = owner.replace("/", ".").rstrip('"')
                member = member.strip('"')
                descriptor = match.group("descriptor").strip()
                if not owner or not member or not descriptor.startswith("("):
                    continue
                calls.add((owner, member, descriptor, binary_name + "#" + current_member))

    if errors:
        raise SystemExit("[FAIL] javap could not inspect every compiled class:\n" + "\n".join(errors))
    if not calls:
        raise SystemExit("[FAIL] No bytecode method-call references were extracted.")

    observed_symbols = {(target, member, descriptor) for target, member, descriptor, _ in calls}

    # Direct invoke instructions are retained as raw call-site facts only. They do
    # not prove that a reflective name/identity is outside R8 transformations.
    # Coverage comes only from a pre-existing exact class-level keep rule, an actual
    # class-level @Keep, an SDK library baseline, or separate verified boundary proof.
    approved_rules = {
        (target, member, descriptor)
        for target, member, descriptor in observed_symbols
        if target in explicit_keep_all_classes
    }
    approved_keep = {
        (target, member, descriptor)
        for target, member, descriptor in observed_symbols
        if target in keep_classes
    }

    android_jars = [Path(entry) for entry in args.classpath if entry.endswith(".jar")]
    library_baseline: set[tuple[str, str, str]] = set()
    compiled_names = {name for _, name in classes}
    library_targets = sorted(
        {target for target, _, _ in observed_symbols if target not in compiled_names}
    )
    with ThreadPoolExecutor(max_workers=_MAX_JAVAP_WORKERS) as executor:
        library_inspections = ordered_parallel_map(
            executor,
            lambda target: _inspect_library_class(target, android_jars),
            library_targets,
        )
        for target, declared in library_inspections:
            for call_target, member, descriptor in observed_symbols:
                if call_target == target and (member, descriptor) in declared:
                    library_baseline.add((call_target, member, descriptor))

    ordered_calls = [
        {"target": target, "member": member, "descriptor": descriptor, "caller": caller}
        for target, member, descriptor, caller in sorted(calls)
    ]

    def serialize_keys(items: set[tuple[str, str, str]]) -> list[dict[str, str]]:
        return [
            {"target": target, "member": member, "descriptor": descriptor}
            for target, member, descriptor in sorted(items)
        ]

    document = {
        "format": "r8-witness-bytecode-calls",
        "version": 1,
        "source": f"javap -v -c over compiled {args.variant} variant class files",
        "classCount": len(classes),
        "calls": ordered_calls,
        "approvedRules": serialize_keys(approved_rules),
        "approvedKeepAnnotations": serialize_keys(approved_keep),
        "libraryBaseline": serialize_keys(library_baseline),
        "directBytecodeReferences": serialize_keys(observed_symbols),
        "verifiedOutsideR8Surface": [],
    }
    serialized = json.dumps(document, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    for output in (args.output, args.report):
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(serialized, encoding="utf-8")

    print(f"[PASS] Scanned {len(classes)} compiled application classes.")
    print(f"[PASS] Extracted {len(ordered_calls)} exact method-call references.")
    print(f"[PASS] Verified {len(approved_rules)} calls covered by pre-existing exact-class R8 rules.")
    print(f"[PASS] Verified {len(approved_keep)} calls covered by class-level Keep annotations.")
    print(f"[PASS] Verified {len(library_baseline)} Android SDK baseline calls.")
    print(f"[PASS] Recorded {len(observed_symbols)} raw direct call-site facts without promoting them to coverage.")
    print("[PASS] Verified 0 targets outside the relevant R8 transformation surface.")
    print(f"[PASS] Wrote app evidence asset: {args.output}")
    print(f"[PASS] Wrote CI evidence report: {args.report}")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except Exception as error:
        print(f"[FAIL] Bytecode scanner error: {error}", file=sys.stderr)
        raise SystemExit(2)
