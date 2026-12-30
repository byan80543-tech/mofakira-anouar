#!/usr/bin/env bash
set -euo pipefail

NDK_VERSION="${1:-27.2.12479018}"
SDK_ROOT="${ANDROID_HOME:?ANDROID_HOME must be set by the Android SDK setup step}"
NDK_DIR="$SDK_ROOT/ndk/$NDK_VERSION"
NDK_CLANG="$NDK_DIR/toolchains/llvm/prebuilt/linux-x86_64/bin/clang"
SDK_MANAGER="$(command -v sdkmanager || true)"
SDK_USER_HOME="${ANDROID_USER_HOME:-$HOME/.android}"
RETRY_DELAY_BASE="${NDK_INSTALL_RETRY_DELAY_SECONDS:-5}"

if [[ ! "$RETRY_DELAY_BASE" =~ ^[0-9]+$ ]]; then
  echo "::error::NDK_INSTALL_RETRY_DELAY_SECONDS must be a non-negative integer."
  exit 1
fi

if [[ -z "$SDK_MANAGER" ]]; then
  echo "::error::sdkmanager is not available on PATH."
  exit 1
fi

is_valid_ndk() {
  [[ -s "$NDK_DIR/source.properties" ]] &&
    grep -Eq "^Pkg\.Revision[[:space:]]*=[[:space:]]*${NDK_VERSION}$" "$NDK_DIR/source.properties" &&
    [[ -x "$NDK_CLANG" ]] &&
    [[ -x "$NDK_DIR/ndk-build" ]]
}

if ! is_valid_ndk; then
  installed=false
  for attempt in 1 2 3; do
    echo "Installing Android NDK $NDK_VERSION (attempt $attempt/3)."

    # sdkmanager can leave a truncated archive or a partially extracted NDK after a
    # transient network failure. Remove only the failed package and download caches.
    rm -rf -- "$NDK_DIR" "$SDK_ROOT/.temp" "$SDK_USER_HOME/cache"

    if "$SDK_MANAGER" --sdk_root="$SDK_ROOT" --install "ndk;$NDK_VERSION"; then
      if is_valid_ndk; then
        installed=true
        break
      fi
      echo "::warning::NDK installer returned success, but the installed package failed integrity checks."
    else
      echo "::warning::NDK installation attempt $attempt failed."
    fi

    rm -rf -- "$NDK_DIR" "$SDK_ROOT/.temp" "$SDK_USER_HOME/cache"
    if [[ "$attempt" -lt 3 ]]; then
      if [[ "$RETRY_DELAY_BASE" -gt 0 ]]; then
        sleep "$((attempt * RETRY_DELAY_BASE))"
      fi
    fi
  done

  if [[ "$installed" != true ]]; then
    echo "::error::Could not install a valid Android NDK $NDK_VERSION after three clean attempts."
    exit 1
  fi
else
  echo "Android NDK $NDK_VERSION is already installed and passed integrity checks."
fi

if [[ -n "${GITHUB_ENV:-}" ]]; then
  {
    echo "ANDROID_NDK_HOME=$NDK_DIR"
    echo "ANDROID_NDK_ROOT=$NDK_DIR"
  } >> "$GITHUB_ENV"
fi

echo "PASS: Android NDK $NDK_VERSION and its LLVM compiler are ready."
