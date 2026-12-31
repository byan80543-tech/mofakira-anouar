#!/usr/bin/env python3
"""Extract exact call-sites and independently approved R8 coverage from Release bytecode."""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

CALL_RE = re.compile(
    r"// (?:InterfaceMethod|Method) (?P<symbol>[^:]+):(?P<descriptor>\([^)]*\)\S+)\s*$"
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
    return re.search(r"(?m)^\s*androidx\\.annotation\\.Keep\\s*$", class_annotations) is not None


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

    for _class_file, binary_name in classes:
        proc = subprocess.run(
            ["javap", "-classpath", classpath, "-v", "-c", "-p", binary_name],
            check=False, capture_output=True, text=True
        )
        if proc.returncode != 0:
            errors.append(f"{binary_name}: {proc.stderr.strip()}")
            continue

        # Only a class-level @Keep annotation authorizes all members of the class.
        # Method-level annotations do not silently widen to the containing class.
        if has_class_keep_annotation(proc.stdout):
            keep_classes.add(binary_name)

        current_member = "<unknown>"
        for line in proc.stdout.splitlines():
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

    # A direct invoke instruction is evidence of a call-site, not by itself an R8
    # preservation guarantee. Only explicit @Keep annotations and methods verified
    # in the Android framework baseline contribute to COVERED.
    approved_keep = {
        (target, member, descriptor)
        for target, member, descriptor in observed_symbols
        if target in keep_classes
    }

    android_jars = [Path(entry) for entry in args.classpath if entry.endswith(".jar")]
    library_baseline: set[tuple[str, str, str]] = set()
    for target in sorted({target for target, _, _ in observed_symbols if target not in {name for _, name in classes}}):
        for android_jar in android_jars:
            proc = subprocess.run(
                ["javap", "-classpath", str(android_jar), "-s", "-p", target],
                check=False, capture_output=True, text=True
            )
            if proc.returncode == 0:
                declared = method_signatures(proc.stdout)
                for call_target, member, descriptor in observed_symbols:
                    if call_target == target and (member, descriptor) in declared:
                        library_baseline.add((call_target, member, descriptor))
                break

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
        "source": "javap -v -c over compiled Release application class files",
        "classCount": len(classes),
        "calls": ordered_calls,
        "approvedKeepAnnotations": serialize_keys(approved_keep),
        "libraryBaseline": serialize_keys(library_baseline),
        "directBytecodeReferences": [],
    }
    serialized = json.dumps(document, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    for output in (args.output, args.report):
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(serialized, encoding="utf-8")

    print(f"[PASS] Scanned {len(classes)} compiled application classes.")
    print(f"[PASS] Extracted {len(ordered_calls)} exact method-call references.")
    print(f"[PASS] Verified {len(approved_keep)} Keep-annotated call(s).")
    print(f"[PASS] Verified {len(library_baseline)} Android SDK baseline call(s).")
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
