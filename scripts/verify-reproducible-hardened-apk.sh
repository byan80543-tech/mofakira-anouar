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
{
  printf 'commit=%s\n' "$COMMIT"
  printf 'source_date_epoch=%s\n' "$SOURCE_DATE_EPOCH"
  printf 'artifact=a.apk\nsha256=%s\n' "$HASH_A"
  printf 'artifact=b.apk\nsha256=%s\n' "$HASH_B"
} | tee "$REPORT"

if [[ "$HASH_A" != "$HASH_B" ]]; then
  echo "Hardened APK outputs are not byte-for-byte reproducible in the pinned CI environment." >&2
  cmp -l "$APK_A" "$APK_B" | head -n 20 || true
  exit 1
fi

echo "Reproducible hardened APK verified: $HASH_A"
