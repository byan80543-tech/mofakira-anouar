#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INSTALLER="$ROOT/scripts/install-pinned-android-ndk.sh"
TEMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEMP_ROOT"' EXIT

mkdir -p "$TEMP_ROOT/bin" "$TEMP_ROOT/home"

cat > "$TEMP_ROOT/bin/sdkmanager" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail

COUNT_FILE="${MOCK_COUNT_FILE:?MOCK_COUNT_FILE is required}"
COUNT=0
[[ -f "$COUNT_FILE" ]] && COUNT="$(cat "$COUNT_FILE")"
COUNT=$((COUNT + 1))
printf '%s\n' "$COUNT" > "$COUNT_FILE"

NDK_DIR="$ANDROID_HOME/ndk/27.2.12479018"
if [[ "$COUNT" -eq 1 ]]; then
  mkdir -p "$ANDROID_HOME/.temp" "$ANDROID_USER_HOME/cache" "$NDK_DIR"
  printf 'partial download\n' > "$NDK_DIR/source.properties"
  exit 1
fi

if [[ -e "$ANDROID_HOME/.temp" || -e "$ANDROID_USER_HOME/cache" ]]; then
  echo "Failed NDK download caches were not cleaned before retry." >&2
  exit 9
fi

CLANG_DIR="$NDK_DIR/toolchains/llvm/prebuilt/linux-x86_64/bin"
mkdir -p "$CLANG_DIR"
printf 'Pkg.Revision = 27.2.12479018\n' > "$NDK_DIR/source.properties"
printf '#!/usr/bin/env sh\nexit 0\n' > "$CLANG_DIR/clang"
printf '#!/usr/bin/env sh\nexit 0\n' > "$NDK_DIR/ndk-build"
chmod +x "$CLANG_DIR/clang" "$NDK_DIR/ndk-build"
MOCK
chmod +x "$TEMP_ROOT/bin/sdkmanager"

export ANDROID_HOME="$TEMP_ROOT/sdk"
export ANDROID_USER_HOME="$TEMP_ROOT/android-user"
export HOME="$TEMP_ROOT/home"
export PATH="$TEMP_ROOT/bin:$PATH"
export MOCK_COUNT_FILE="$TEMP_ROOT/sdkmanager-calls"
export NDK_INSTALL_RETRY_DELAY_SECONDS=0
export GITHUB_ENV="$TEMP_ROOT/github-env"

bash "$INSTALLER" 27.2.12479018
[[ "$(cat "$MOCK_COUNT_FILE")" == "2" ]]
grep -Fxq "ANDROID_NDK_HOME=$ANDROID_HOME/ndk/27.2.12479018" "$GITHUB_ENV"
grep -Fxq "ANDROID_NDK_ROOT=$ANDROID_HOME/ndk/27.2.12479018" "$GITHUB_ENV"

# A verified installation must be reused without another network download.
GITHUB_ENV="$TEMP_ROOT/github-env-second" bash "$INSTALLER" 27.2.12479018
[[ "$(cat "$MOCK_COUNT_FILE")" == "2" ]]

echo "PASS: NDK installer retries a corrupt download, clears partial caches, verifies the compiler, and reuses a valid installation."
