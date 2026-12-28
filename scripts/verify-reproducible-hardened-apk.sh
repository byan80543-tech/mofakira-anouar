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
  gradle -p "$worktree/android" clean :app:assembleHardened \
    --no-build-cache --no-configuration-cache --no-daemon --console=plain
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
    printf '%s  %s\\n' "$digest" "$entry"
  done < <(unzip -Z1 "$apk" | LC_ALL=C sort) > "$output"
}

entry_hashes "$APK_A" "$TEMP_ROOT/a.entries"
entry_hashes "$APK_B" "$TEMP_ROOT/b.entries"
diff -u "$TEMP_ROOT/a.entries" "$TEMP_ROOT/b.entries" > "$ENTRY_DIFF" || true

{
  printf 'commit=%s\\n' "$COMMIT"
  printf 'source_date_epoch=%s\\n' "$SOURCE_DATE_EPOCH"
  printf 'artifact=a.apk\\nsha256=%s\\n' "$HASH_A"
  printf 'artifact=b.apk\\nsha256=%s\\n' "$HASH_B"
  if cmp -s "$TEMP_ROOT/a.entries" "$TEMP_ROOT/b.entries"; then
    printf 'entry_contents=identical\\n'
    printf 'difference=zip_container_metadata_or_signing_block\\n'
  else
    printf 'entry_contents=differ\\n'
    printf 'entry_diff=%s\\n' "$ENTRY_DIFF"
  fi
} | tee "$REPORT"

if [[ "$HASH_A" != "$HASH_B" ]]; then
  echo "Hardened APK outputs are not byte-for-byte reproducible in the pinned CI environment." >&2
  cmp -l "$APK_A" "$APK_B" | head -n 20 || true
  exit 1
fi

echo "Reproducible hardened APK verified: $HASH_A"
