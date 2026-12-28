# Anouar Secure Core — Android native foundation

This directory is the isolated Rust foundation for the original native Android
application in `android/app`. It is intentionally built as a Rust
`cdylib` and exports a narrow JNI ABI for the package
`com.anwar.mofakira`.

## Current milestone

- Rust toolchain is pinned to 1.89.0.
- Android targets are pinned to the four supported Android ABIs:
  `arm64-v8a`, `armeabi-v7a`, `x86_64`, and `x86`.
- The crate exports a versioned JNI boundary and a non-sensitive smoke test.
- FFI entry points catch Rust panics and convert them to explicit error codes.
- CI runs formatting, Clippy with warnings denied, host unit tests, and NDK
  cross-compilation for all four Android ABIs.
- The native build is isolated from the production APK and does not modify the
  app's package identity, signing configuration, update flow, storage, or
  encrypted vaults.

## Explicit non-goals for this milestone

This crate does **not** implement cryptography, replace Android Keystore,
migrate existing encrypted data, load a native library in the production app,
or claim resistance to reverse engineering. The JNI symbols are an ABI
foundation only. No production Kotlin call site is enabled yet.

Cryptographic work must use maintained and independently reviewed
implementations, documented algorithm parameters, known-answer test vectors,
negative tests, and a migration design that preserves every existing vault.
No custom cipher, key derivation function, or memory-hard primitive will be
invented here.

## JNI contract

The first Kotlin declaration, when the app integration milestone is approved,
will be equivalent to:

```kotlin
package com.anwar.mofakira

internal class NativeCoreBridge {
    external fun nativeAbiVersion(): Int
    external fun nativeSelfTest(): Int
}
```

The exported native methods are:

- `nativeAbiVersion()`: returns ABI version `1`; negative means failure.
- `nativeSelfTest()`: returns `0` on success; negative means failure.

Do not call these methods until the generated shared library is packaged and
availability has been verified. The production app must retain a safe,
fully-tested Kotlin path until native integration has passed device tests.

## Required gates before production integration

1. Build all four Android ABIs in CI from the pinned Rust toolchain and NDK.
2. Verify the exported JNI symbols and ELF machine type for every ABI.
3. Add Kotlin/JNI integration tests, including missing-library and error paths.
4. Exercise the bridge on emulator and physical ARM hardware.
5. Run fuzz and boundary tests for every data-bearing FFI function.
6. Add cryptographic primitives only in a separate reviewable change with
   official known-answer vectors and compatibility tests.
7. Integrate Gradle packaging only after the isolated native build is green.
8. Keep the Golden branch unchanged until all required checks pass and the
   pull request is reviewed.

## Reproducibility

The toolchain and crate dependency graph are pinned. This is not yet a claim
of byte-for-byte reproducible APKs. A later build-integrity milestone must
pin Gradle, Android Gradle Plugin, Kotlin, NDK, JDK, Node, dependency
verification metadata, archive normalization, and signing inputs, then compare
independent clean builds. Signed APK reproducibility must be evaluated
separately from unsigned artifact reproducibility.
