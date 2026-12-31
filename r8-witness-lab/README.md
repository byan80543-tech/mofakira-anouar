# R8 Runtime Witness — isolated Android lab

This is a standalone Android application under the isolated `r8-witness-lab/` directory. It has its own Gradle settings, application ID, dependencies, manifest, native library, and test target. It does not depend on the Golden Android app.

## Frozen v1 contract

- [witness-jsonl-v1.md](spec/witness-jsonl-v1.md)
- [witness-jsonl-v1.schema.json](spec/witness-jsonl-v1.schema.json)

The runtime writer emits `OBSERVED` records using the six required v1 fields and the optional `member` field. It records identifiers and JVM descriptors only, never user content or payload values.

## Implemented MVP components

- A standalone Android app with a distinct package ID and no `INTERNET` permission.
- Local append-only JSONL capture in app-private storage, with each record flushed and synced.
- Reflection, serialization, and JNI capture gateways exercised by a minified Release instrumentation test.
- A deterministic Reducer that validates JSONL strictly, classifies observations against approved rules, Keep Annotations, baselines, and direct-call evidence, and creates narrow proposals.
- Direct-call evidence is generated from the actual compiled Release `.class` files with `javap -v -c`; the generated JSON asset is loaded by the runtime Pipeline. Coverage is granted only when the scanner also verifies an `@Keep` annotation or an exact method signature in the Android SDK baseline. No direct-reference names are hardcoded in the live app.
- A reflection-only target deliberately reached through a resource string, so its absence from direct-call evidence can be observed and classified as `UNCOVERED`.
- Reflection proposals retain only the exact class and method because `-keepclassmembers` alone cannot preserve a class already removed by R8. This class-retaining directive remains blocked until a named human reviewer provides a specific justification.
- A fail-closed Review Gate; the live app never creates a reviewer or self-approves a proposal.
- A Keep-annotated, narrow AndroidTest ABI so the separately minified test APK can invoke the test entrypoint without forcing broad Keep rules on the internal engine.
- Platform `InstrumentationTestRunner` with a Java `InstrumentationTestCase`, avoiding AndroidX Test's Kotlin-backed `FileTestStorage` dependency in the minified target process.
- One exact `-keep,allowoptimization` entrypoint rule for the separately shrunk JUnit3 test APK; the Judge verifies its identity mapping and non-removal independently from the app APK.
- A Python Evidence Judge that verifies the scanned call-sites, R8 mapping/usage/seeds/configuration reports, and JVM/Android instrumentation XML.

## Build and test

Use JDK 17, Android SDK 36, NDK 27.2.12479018, and CMake 3.22.1.

```bash
gradle -p r8-witness-lab :app:compileReleaseKotlin :app:compileReleaseJavaWithJavac
python3 r8-witness-lab/tools/scan_bytecode_calls.py \
  --classes r8-witness-lab/app/build/tmp/kotlin-classes/release \
  --classes r8-witness-lab/app/build/intermediates/javac/release/compileReleaseJavaWithJavac/classes \
  --classpath "$ANDROID_HOME/platforms/android-36/android.jar" \
  --output r8-witness-lab/app/src/main/assets/witness-bytecode-evidence.json \
  --report r8-witness-lab/app/build/reports/r8-witness/bytecode-evidence.json
gradle -p r8-witness-lab :app:assembleRelease :app:assembleReleaseAndroidTest :app:testReleaseUnitTest
gradle -p r8-witness-lab :app:connectedReleaseAndroidTest
python3 r8-witness-lab/tools/verify_r8_evidence.py --build-dir r8-witness-lab/app/build
```

GitHub Actions uses the hosted Ubuntu runner with the Android emulator's explicit TCG software-CPU mode because standard hosted Linux runners do not expose nested virtualization. The test step has a 20-minute emulator boot limit and retains the APKs, R8 reports, bytecode evidence, and XML test results.

## Promotion policy

The lab branch is the source of truth until the complete CI run and Evidence Judge pass. Only the frozen schema and components with independent, reproducible test evidence are proposed to `stable/native-golden`. The app package, R8 configuration, signing, and release process remain untouched until production integration is separately reviewed.
