#!/usr/bin/env python3
"""Extract exact method-call references from compiled JVM class files using javap."""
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
    errors: list[str] = []
    classes = class_names(roots)
    if not classes:
        raise SystemExit("[FAIL] No compiled application class files were found.")

    for _class_file, binary_name in classes:
        proc = subprocess.run(
            ["javap", "-classpath", classpath, "-c", "-p", binary_name],
            check=False, capture_output=True, text=True
        )
        if proc.returncode != 0:
            errors.append(f"{binary_name}: {proc.stderr.strip()}")
            continue

        current_member = "<unknown>"
        for line in proc.stdout.splitlines():
            signature = line.strip()
            if signature.endswith(";") and "(" in signature and not signature.startswith(
                ("descriptor:", "Code:", "LineNumberTable", "LocalVariableTable")
            ):
                before_args = signature.split("(", 1)[0].strip()
                current_member = before_args.split()[-1] if before_args else current_member

            match = CALL_RE.search(line)
            if not match:
                continue
            symbol = match.group("symbol").strip()
            if "." not in symbol:
                continue
            owner, member = symbol.rsplit(".", 1)
            owner = owner.replace("/", ".")
            descriptor = match.group("descriptor").strip()
            if not owner or not member or not descriptor.startswith("("):
                continue
            calls.add((owner, member, descriptor, binary_name + "#" + current_member))

    if errors:
        raise SystemExit("[FAIL] javap could not inspect every compiled class:\n" + "\n".join(errors))
    if not calls:
        raise SystemExit("[FAIL] No bytecode method-call references were extracted.")

    ordered = [
        {"target": target, "member": member, "descriptor": descriptor, "caller": caller}
        for target, member, descriptor, caller in sorted(calls)
    ]
    document = {
        "format": "r8-witness-bytecode-calls",
        "version": 1,
        "source": "javap -c over compiled Release application class files",
        "classCount": len(classes),
        "calls": ordered,
    }
    serialized = json.dumps(document, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    for output in (args.output, args.report):
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(serialized, encoding="utf-8")

    print(f"[PASS] Scanned {len(classes)} compiled application classes.")
    print(f"[PASS] Extracted {len(ordered)} exact method-call references.")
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
