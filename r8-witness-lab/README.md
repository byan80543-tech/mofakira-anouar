# R8 Runtime Witness — isolated Android lab

This is a standalone Android application under the repository's isolated `r8-witness-lab/` directory. It has its own Gradle settings, application ID, dependencies, manifest, native library, and test target. It does not depend on the Golden Android app.

## Frozen v1 contract

- [witness-jsonl-v1.md](spec/witness-jsonl-v1.md)
- [witness-jsonl-v1.schema.json](spec/witness-jsonl-v1.schema.json)

The runtime writer emits `OBSERVED` records using the six required v1 fields and the optional `member` field. It records identifiers and descriptors, never user payloads.

## Implemented source — validation pending

- Standalone Android Gradle application with a separate package and no network permission.
- Local append-only JSONL writer in app-private storage; each record is flushed and synced.
- Runtime gateways for reflection, serialization, and JNI.
- A deterministic Reducer that validates JSONL strictly, classifies requests from four independent approved-evidence channels, and proposes only exact-signature `-keepclassmembers` rules.
- A resource-named reflection seed intentionally left without a keep rule so the Release R8 run can expose the missing edge.
- A native JNI library built with the Android NDK.
- JVM tests for coverage classification, fail-closed JSONL parsing, and narrow proposal output.
- Instrumentation test that invokes all three gateways in the minified `Release` variant and checks the exact JSONL field set.

These source components are **not marked accepted** until the Android build and emulator instrumentation run pass in GitHub Actions and the R8 mapping/usage reports are retained.

## Build and test

Use JDK 17, Android SDK 36, NDK 27.2.12479018, and CMake 3.22.1.

```bash
gradle -p r8-witness-lab :app:assembleRelease
gradle -p r8-witness-lab :app:connectedReleaseAndroidTest
```

The R8 mapping and usage reports are under `app/build/outputs/mapping/release/`.

## Promotion policy

The lab branch is the source of truth until each component has reproducible CI evidence. Only independently validated, production-safe pieces are proposed to `stable/native-golden`. Runtime capture in this lab is not yet a production integration.
