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
  '-keep class androidx.tracing.** { *; }' \
  '-keep class kotlin.** { *; }' \
  '-keep class com.anwar.mofakira.NativeCoreBridge { *; }' \
  '-keep class com.anwar.mofakira.NativeCoreBridge$Companion { *; }'; do
  if ! grep -Fq -- "$required_rule" "$ROOT/android/app/proguard-rules.pro"; then
    echo "Hardened app R8 runtime keep rule is missing: $required_rule" >&2
    exit 1
  fi
done
for required_rule in \
  '-keep class kotlin.** { *; }' \
  '-keep class androidx.test.** { *; }' \
  '-keep class androidx.tracing.** { *; }' \
  '-keep class com.anwar.mofakira.NativeCoreBridgeInstrumentedTest { *; }'; do
  if ! grep -Fq -- "$required_rule" "$ROOT/android/app/proguard-android-test-rules.pro"; then
    echo "Hardened test APK R8 runtime keep rule is missing: $required_rule" >&2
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
    if gradle -p "$worktree/android" clean :app:assembleHardened \
      --no-build-cache --no-configuration-cache --no-daemon --max-workers=2 --console=plain \
      > "$build_log" 2>&1; then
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
  if [[ "$HASH_A" == "$HASH_B" ]]; then
    printf 'signed_apk_bytes=identical\n'
  else
    printf 'signed_apk_bytes=differ\n'
    printf 'signed_apk_difference=android_signature_block_or_container_bytes\n'
  fi
} | tee "$REPORT"

if [[ "$ENTRY_CONTENTS_IDENTICAL" != true || "$ZIP_METADATA_IDENTICAL" != true || "$SIGNER_IDENTICAL" != true ]]; then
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
  echo "PASS: unsigned APK payload and ZIP metadata are reproducible; signed APK hashes differ only in the Android signing container."
else
  echo "PASS: signed APK is byte-for-byte reproducible: $HASH_A"
fi
