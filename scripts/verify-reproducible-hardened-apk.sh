#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
COMMIT="${GITHUB_SHA:-$(git -C "$ROOT" rev-parse HEAD)}"
TEMP_ROOT="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/anwar-reproducible-hardened"
WORKTREE_A="$TEMP_ROOT/build-a"
WORKTREE_B="$TEMP_ROOT/build-b"
APK_A="$TEMP_ROOT/a.apk"
APK_B="$TEMP_ROOT/b.apk"
REPORT="$ROOT/android/app/build/reports/reproducibility/hardened-apk.txt"
ENTRY_DIFF="$ROOT/android/app/build/reports/reproducibility/hardened-apk-entry-diff.txt"
ZIP_META_DIFF="$ROOT/android/app/build/reports/reproducibility/hardened-apk-zip-metadata-diff.txt"

for required_rule in \
  '-keep class com.anwar.mofakira.NativeCoreBridge { *; }' \
  '-keep class com.anwar.mofakira.NativeCoreBridge$Companion { *; }'; do
  if ! grep -Fq -- "$required_rule" "$ROOT/android/app/proguard-rules.pro"; then
    echo "Hardened app R8 JNI keep rule is missing: $required_rule" >&2
    exit 1
  fi
done
for required_rule in \
  '-keep class kotlin.** { *; }' \
  '-keep class androidx.test.** { *; }' \
  '-keep class androidx.tracing.** { *; }' \
  '-keep class com.anwar.mofakira.NativeCoreBridgeInstrumentedTest { *; }' \
  '-keep class com.anwar.mofakira.NativeR8WitnessInstrumentedTest { *; }'; do
  if ! grep -Fq -- "$required_rule" "$ROOT/android/app/proguard-android-test-rules.pro"; then
    echo "Hardened test APK R8 runtime keep rule is missing: $required_rule" >&2
    exit 1
  fi
done


for test_only_rule in \
  '-keep class kotlin.** { *; }' \
  '-keep class androidx.tracing.** { *; }'; do
  if grep -Fq -- "$test_only_rule" "$ROOT/android/app/proguard-rules.pro"; then
    echo "Test-only R8 keep rule leaked into production app rules: $test_only_rule" >&2
    exit 1
  fi
done

rm -rf "$TEMP_ROOT"
mkdir -p "$TEMP_ROOT" "$(dirname "$REPORT")"
git -C "$ROOT" worktree add --detach "$WORKTREE_A" "$COMMIT"
git -C "$ROOT" worktree add --detach "$WORKTREE_B" "$COMMIT"

cleanup() {
  git -C "$ROOT" worktree remove --force "$WORKTREE_A" >/dev/null 2>&1 || true
  git -C "$ROOT" worktree remove --force "$WORKTREE_B" >/dev/null 2>&1 || true
}
trap cleanup EXIT

export TZ=UTC
export LC_ALL=C
export SOURCE_DATE_EPOCH="$(git -C "$ROOT" show -s --format=%ct "$COMMIT")"

build_one() {
  local worktree="$1"
  local destination="$2"
  local build_log="$TEMP_ROOT/$(basename "$worktree").gradle.log"
  local attempt
  for attempt in 1 2 3 4; do
    if {
      gradle -p "$worktree/android" clean \
        --no-build-cache --no-configuration-cache --no-daemon --max-workers=2 --console=plain
      gradle -p "$worktree/android" -PandroidTestBuildType=hardened :app:compileHardenedKotlin \
        --no-build-cache --no-configuration-cache --no-daemon --max-workers=2 --console=plain
      python3 -m unittest discover -s "$worktree/r8-witness-lab/tests" -v
      python3 "$worktree/r8-witness-lab/tools/scan_bytecode_calls.py" \
        --classes "$worktree/android/app/build/tmp/kotlin-classes/hardened" \
        --classpath "$ANDROID_HOME/platforms/android-36/android.jar" \
        --rules "$worktree/android/app/proguard-rules.pro" \
        --output "$worktree/android/app/build/generated/r8-witness/hardened-assets/witness-bytecode-evidence.json" \
        --report "$worktree/android/app/build/reports/r8-witness/golden-hardened-bytecode-evidence.json"
      gradle -p "$worktree/android" -PandroidTestBuildType=hardened :app:assembleHardened \
        --no-build-cache --no-configuration-cache --no-daemon --max-workers=2 --console=plain
    } > "$build_log" 2>&1; then
      cat "$build_log"
      break
    fi
    if grep -q "Received status code 429 from server" "$build_log" && [[ "$attempt" -lt 4 ]]; then
      echo "Maven Central rate-limited the clean build (HTTP 429); retry $attempt/3 after backoff."
      sleep $((attempt * 20))
      continue
    fi
    cat "$build_log" >&2
    return 1
  done
  local apk
  apk="$(find "$worktree/android/app/build/outputs/apk/hardened" -maxdepth 1 -type f -name '*.apk' -print -quit)"
  if [[ -z "$apk" || ! -f "$apk" ]]; then
    echo "No hardened APK was produced in $worktree" >&2
    exit 1
  fi
  cp "$apk" "$destination"
}

build_one "$WORKTREE_A" "$APK_A"
build_one "$WORKTREE_B" "$APK_B"

HASH_A="$(sha256sum "$APK_A" | awk '{print $1}')"
HASH_B="$(sha256sum "$APK_B" | awk '{print $1}')"

entry_hashes() {
  local apk="$1"
  local output="$2"
  while IFS= read -r entry; do
    [[ "$entry" == */ ]] && continue
    local digest
    digest="$(unzip -p "$apk" "$entry" | sha256sum | awk '{print $1}')"
    printf '%s  %s\n' "$digest" "$entry"
  done < <(unzip -Z1 "$apk" | LC_ALL=C sort) > "$output"
}

zip_metadata() {
  local apk="$1"
  local output="$2"
  python3 - "$apk" > "$output" <<'PY'
import json
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as archive:
    entries = []
    for item in archive.infolist():
        entries.append({
            "name": item.filename,
            "date_time": item.date_time,
            "compress_type": item.compress_type,
            "file_size": item.file_size,
            "compress_size": item.compress_size,
            "crc": item.CRC,
            "flag_bits": item.flag_bits,
            "external_attr": item.external_attr,
            "internal_attr": item.internal_attr,
            "create_system": item.create_system,
            "create_version": item.create_version,
            "extract_version": item.extract_version,
            "header_offset": item.header_offset,
            "extra": item.extra.hex(),
            "comment": item.comment.hex(),
        })
    print(json.dumps(entries, ensure_ascii=False, separators=(",", ":")))
PY
}

entry_hashes "$APK_A" "$TEMP_ROOT/a.entries"
entry_hashes "$APK_B" "$TEMP_ROOT/b.entries"
zip_metadata "$APK_A" "$TEMP_ROOT/a.zipmeta"
zip_metadata "$APK_B" "$TEMP_ROOT/b.zipmeta"
diff -u "$TEMP_ROOT/a.entries" "$TEMP_ROOT/b.entries" > "$ENTRY_DIFF" || true
diff -u "$TEMP_ROOT/a.zipmeta" "$TEMP_ROOT/b.zipmeta" > "$ZIP_META_DIFF" || true

APKSIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
"$APKSIGNER" verify --verbose --print-certs "$APK_A" > "$TEMP_ROOT/a.signer"
"$APKSIGNER" verify --verbose --print-certs "$APK_B" > "$TEMP_ROOT/b.signer"
CERT_A="$(sed -n 's/.*certificate SHA-256 digest: //p' "$TEMP_ROOT/a.signer" | head -n 1 | tr '[:upper:]' '[:lower:]' | tr -d ':')"
CERT_B="$(sed -n 's/.*certificate SHA-256 digest: //p' "$TEMP_ROOT/b.signer" | head -n 1 | tr '[:upper:]' '[:lower:]' | tr -d ':')"

ENTRY_CONTENTS_IDENTICAL=false
ZIP_METADATA_IDENTICAL=false
SIGNER_IDENTICAL=false
cmp -s "$TEMP_ROOT/a.entries" "$TEMP_ROOT/b.entries" && ENTRY_CONTENTS_IDENTICAL=true
cmp -s "$TEMP_ROOT/a.zipmeta" "$TEMP_ROOT/b.zipmeta" && ZIP_METADATA_IDENTICAL=true
[[ -n "$CERT_A" && "$CERT_A" == "$CERT_B" ]] && SIGNER_IDENTICAL=true

# Compare the complete APK after removing only the Android Signing Block.
# ZIP-entry equality alone does not prove that all bytes outside the signing
# block (including the central directory and EOCD) are reproducible.
python3 - "$APK_A" "$APK_B" > "$TEMP_ROOT/signing-block-comparison.txt" <<'PY'
import hashlib
import struct
import sys

MAGIC = b"APK Sig Block 42"

def inspect(path):
    data = open(path, "rb").read()
    lower = max(0, len(data) - (22 + 65535))
    eocd = data.rfind(b"PK\x05\x06", lower)
    if eocd < 0 or eocd + 22 > len(data):
        raise SystemExit(f"Missing ZIP EOCD in {path}")
    central_dir = struct.unpack_from("<I", data, eocd + 16)[0]
    if central_dir < 24 or data[central_dir - 16:central_dir] != MAGIC:
        raise SystemExit(f"Missing APK Signing Block in {path}; v2/v3 signing evidence is required")
    size = struct.unpack_from("<Q", data, central_dir - 24)[0]
    start = central_dir - size - 8
    if start < 0 or struct.unpack_from("<Q", data, start)[0] != size:
        raise SystemExit(f"Malformed APK Signing Block in {path}")
    block = data[start:central_dir]
    without_block = data[:start] + data[central_dir:]
    return hashlib.sha256(without_block).hexdigest(), hashlib.sha256(block).hexdigest()

for path in sys.argv[1:]:
    print(*inspect(path))
PY
read -r STRIPPED_HASH_A SIGNING_BLOCK_HASH_A < <(sed -n '1p' "$TEMP_ROOT/signing-block-comparison.txt")
read -r STRIPPED_HASH_B SIGNING_BLOCK_HASH_B < <(sed -n '2p' "$TEMP_ROOT/signing-block-comparison.txt")
SIGNING_BLOCK_ONLY_DIFFERENCE=false
[[ "$STRIPPED_HASH_A" == "$STRIPPED_HASH_B" ]] && SIGNING_BLOCK_ONLY_DIFFERENCE=true

{
  printf 'commit=%s\n' "$COMMIT"
  printf 'source_date_epoch=%s\n' "$SOURCE_DATE_EPOCH"
  printf 'signed_apk_sha256_a=%s\n' "$HASH_A"
  printf 'signed_apk_sha256_b=%s\n' "$HASH_B"
  printf 'zip_entry_contents_identical=%s\n' "$ENTRY_CONTENTS_IDENTICAL"
  printf 'zip_entry_metadata_identical=%s\n' "$ZIP_METADATA_IDENTICAL"
  printf 'signer_certificate_sha256_a=%s\n' "$CERT_A"
  printf 'signer_certificate_sha256_b=%s\n' "$CERT_B"
  printf 'signer_certificate_identical=%s\n' "$SIGNER_IDENTICAL"
  printf 'apk_without_signing_block_sha256_a=%s\n' "$STRIPPED_HASH_A"
  printf 'apk_without_signing_block_sha256_b=%s\n' "$STRIPPED_HASH_B"
  printf 'apk_signing_block_sha256_a=%s\n' "$SIGNING_BLOCK_HASH_A"
  printf 'apk_signing_block_sha256_b=%s\n' "$SIGNING_BLOCK_HASH_B"
  printf 'signing_block_only_difference=%s\n' "$SIGNING_BLOCK_ONLY_DIFFERENCE"
  if [[ "$HASH_A" == "$HASH_B" ]]; then
    printf 'signed_apk_bytes=identical\n'
  else
    printf 'signed_apk_bytes=differ\n'
  fi
} | tee "$REPORT"

if [[ "$ENTRY_CONTENTS_IDENTICAL" != true || "$ZIP_METADATA_IDENTICAL" != true || "$SIGNER_IDENTICAL" != true || "$SIGNING_BLOCK_ONLY_DIFFERENCE" != true ]]; then
  echo "Hardened APK payload, ZIP metadata, or signing identity is not reproducible." >&2
  echo "Entry-content diff: $ENTRY_DIFF" >&2
  echo "ZIP-metadata diff: $ZIP_META_DIFF" >&2
  if [[ "$ENTRY_CONTENTS_IDENTICAL" != true ]]; then
    echo "::group::First ZIP entry payload differences"
    sed -n '1,80p' "$ENTRY_DIFF" || true
    echo "::endgroup::"
  fi
  if [[ "$ZIP_METADATA_IDENTICAL" != true ]]; then
    echo "::group::First ZIP metadata differences"
    sed -n '1,80p' "$ZIP_META_DIFF" || true
    echo "::endgroup::"
  fi
  exit 1
fi

if [[ "$HASH_A" != "$HASH_B" ]]; then
  echo "PASS: every APK byte outside the Android Signing Block is reproducible."
else
  echo "PASS: signed APK is byte-for-byte reproducible: $HASH_A"
fi
