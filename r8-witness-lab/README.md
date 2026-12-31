# R8 Runtime Witness — isolated Android lab

This is a standalone Android application under the repository's isolated `r8-witness-lab/` directory. It has its own Gradle settings, application ID, dependencies, manifest, native library, and test target. It does not depend on the Golden Android app.

## Frozen v1 contract

- [witness-jsonl-v1.md](spec/witness-jsonl-v1.md)
- [witness-jsonl-v1.schema.json](spec/witness-jsonl-v1.schema.json)

The runtime writer emits `OBSERVED` records using the six required v1 fields and the optional `member` field. It records identifiers and JVM descriptors only, never user content or payload values.

## Implemented MVP components

- A real Android app with a distinct package ID and no `INTERNET` permission.
- Local append-only JSONL capture in app-private storage, with each record flushed and synced.
- Reflection, serialization, and JNI capture gateways exercised by an actual Release instrumentation test.
- A deterministic Reducer that validates JSONL strictly, classifies observations against four independent evidence channels, and creates rule proposals.
- Reflection proposals retain the exact reflected class and method because `-keepclassmembers` alone cannot preserve a class that R8 already removed. This stronger directive remains blocked until a named reviewer supplies a specific justification.
- A fail-closed Review Gate that requires explicit approval for every candidate rule and a written justification for directives broader than a narrow `-keepclassmembers` rule.
- A runtime Pipeline in the lab application so R8 must preserve the capture, Reducer, and Review Gate implementation.
- A Python Evidence Judge that verifies actual R8 mapping/usage/seeds/configuration reports and both JVM and Android instrumentation result XML.

## Build and test

Use JDK 17, Android SDK 36, NDK 27.2.12479018, and CMake 3.22.1.

```bash
gradle -p r8-witness-lab :app:assembleRelease
gradle -p r8-witness-lab :app:testReleaseUnitTest
gradle -p r8-witness-lab :app:connectedReleaseAndroidTest
python3 r8-witness-lab/tools/verify_r8_evidence.py --build-dir r8-witness-lab/app/build
```

GitHub Actions runs the minified Release build and instrumentation on macOS 14, using Hypervisor.Framework. The previous Ubuntu attempt was blocked before test execution because the standard hosted runner had no hardware CPU acceleration; that failure was environmental and the workflow now uses a supported hypervisor.

## Promotion policy

The lab branch is the source of truth until the complete CI run and Evidence Judge pass. Only the frozen schema and components with independent, reproducible test evidence are proposed to `stable/native-golden`. Runtime capture in this lab is not yet a production integration.
