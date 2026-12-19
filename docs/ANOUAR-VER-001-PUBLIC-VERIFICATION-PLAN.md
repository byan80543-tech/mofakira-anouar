# ANOUAR-VER-001 — Public Verification Plan
**Status:** Draft 0.1 — proposed gates; not evidence that the current release has passed them  
**Target:** original native Android application under `android/app`  
**Branch:** `security/anouar-independence-docs`  
**Principle:** every public claim must map to a reproducible command, artifact, test result, or independently checkable record.

## 1. Verification statement

A release is verifiable only when an independent reviewer can:
1. identify the exact source commit and build recipe;
2. reproduce the application binary using the documented toolchain;
3. inspect the final APK's package identity, signing certificate, permissions, components and dependencies;
4. verify the release signature and published fingerprints;
5. run the offline, storage, restore and upgrade test suite;
6. compare the published SBOM and provenance to the exact release artifact.

A green CI badge alone is not proof of all these properties.

## 2. Release artifact set

Publish alongside each release:
- APK (and split APKs only if explicitly supported).
- SHA-256 of the exact distributed APK.
- Signing-certificate SHA-256 fingerprint and signature-verification output.
- Source commit ID and source archive checksum.
- Build environment lockfile/toolchain versions.
- SBOM in SPDX JSON or CycloneDX JSON.
- Build provenance/attestation linking source commit, workflow, builder identity and artifact digest.
- Merged-manifest permission/component report.
- Test summary, emulator/API levels, and restore-test result.
- Human-readable release notes and any migration warnings.

Never publish private signing keys, passwords, vault samples containing user data, or recovery shares.

## 3. Reproducible-build procedure

1. Pin JDK, Gradle wrapper, Android Gradle Plugin, Kotlin, SDK/build-tools, NDK (if used), dependency versions and build scripts.
2. Pin GitHub Actions to reviewed full commit SHAs; use least-privilege workflow permissions and disable persisted checkout credentials unless required.
3. Build from a clean checkout at the recorded commit in a clean environment.
4. Build the same commit independently using the published instructions.
5. Compare the unsigned APK or normalized build outputs. Account for signing as a separate controlled step; do not claim that two signed APK byte hashes must match unless the signing process itself is proven deterministic.
6. Verify the release signature on the distributed APK and compare the certificate fingerprint with the independently published expected fingerprint.
7. Publish any non-reproducible files and causes explicitly; do not silently waive differences.

F-Droid documents reproducible verification and signature handling. If F-Droid distribution is selected, use the upstream-signed APK verification route where retaining the existing developer signing identity is required. Android does not permit a normal in-place update signed by an unrelated key.

## 4. Core build: network and Google-service gates

### Manifest gate
- Inspect the merged release manifest, not only `src/main/AndroidManifest.xml`.
- Assert that `android.permission.INTERNET` is absent from the final Core APK.
- Assert that no network-related permission is introduced by a library manifest.
- Keep an allowlist of every permission with a written user-facing reason.
- Fail CI on any unreviewed permission, exported component, provider authority, intent filter, or permission-protection change.

### Runtime gate
- Run the Core APK in an emulator with network available and in airplane mode.
- Instrument socket creation / network API usage and verify the app cannot establish outbound connections.
- Test every screen and workflow while offline, including writing, search, autosave, AnouarX, recovery export/import, alarms, and media behavior.
- Verify no external intent or content provider silently exports private content. User-initiated share/export is a separate, explicit flow.
- Scan Gradle dependency graph and SBOM for Google Play Services, Firebase, analytics, crash-reporting, push, attribution, and advertising SDKs. A source-level grep alone is insufficient.

The current source manifest declares INTERNET and the current updater performs release checks/downloads. The Core gate therefore requires a deliberate product decision about removing or separating in-app update networking; it is not a manifest-only cosmetic edit.

## 5. Signing and update trust

- Keep the production Android app signing key offline, encrypted at rest, with at least one independently protected backup and a documented custodian/recovery procedure.
- CI must never receive the long-lived production private key for routine tests or pull-request builds.
- Release signing occurs in a controlled offline release step or a tightly isolated signing environment with explicit human approval.
- Publish the signing certificate fingerprint through at least two independent channels (for example, repository release page and a separately controlled printed/offline record).
- Verify each APK with Android's signing tools and reject certificate/package/version mismatches.
- Any update metadata must be authenticated; a SHA-256 checksum alone detects accidental corruption but does not authenticate who published the file.
- No silent installation: the user sees the version, release notes, artifact identity and Android's own installation confirmation.
- Do not change the existing production package ID or signing identity as part of this project. A different signing key means a distinct app identity and a separate migration path.

## 6. SBOM and dependency governance

Generate an SBOM for the exact release build, preferably SPDX or CycloneDX, including:
- direct and transitive libraries;
- package name, version, ecosystem, source/license where available;
- hashes for resolved artifacts;
- build plugins and AndroidX components;
- native libraries and bundled assets where applicable.

CI must fail or require explicit review for:
- unpinned or dynamic dependency versions;
- new network-capable SDKs;
- known critical/high vulnerabilities without a documented disposition;
- unexpected license changes;
- dependency additions that introduce new manifest permissions or exported components.

Store the SBOM as a release artifact and sign/attest it together with the APK digest.

## 7. Required automated tests

| Gate | Minimum assertion |
|---|---|
| Manifest | INTERNET absent in Core; permission allowlist exact |
| Package identity | applicationId, version, signing certificate unchanged |
| Components | exported activities/services/receivers/providers explicitly reviewed |
| Network | Core cannot open outbound sockets; offline workflows pass |
| Storage | encrypted values at rest; no plaintext in logs or backup staging |
| Tamper | modified/truncated encrypted files fail closed |
| Restore | clean emulator can restore from offline recovery media |
| Recovery | every 2-of-3 share pair succeeds; each single share fails |
| Interruption | process kill/power-loss simulation preserves previous valid copy |
| Update | valid signed update preserves app identity and user data; invalid signature rejected |
| Screen privacy | recents, screenshot, clipboard and background-lock behavior tested |
| Dependencies | SBOM generated; unexpected Google/Firebase/analytics SDKs fail review |
| Reproducibility | independent build output comparison recorded |

## 8. Distribution channels

- **Direct APK:** publish the exact developer-signed APK, checksum, certificate fingerprint, source commit, SBOM and verification instructions.
- **F-Droid:** submit source/build metadata and pursue reproducible verification. To preserve the existing installed app's update path, configure distribution so the developer's signing identity is retained; do not accept a repository-generated unrelated key without an explicit migration decision.
- **Source-first:** publish build instructions, toolchain versions, dependency lock data, test vectors and verification scripts.
- **No store dependency:** installation and updates remain user-controlled. Android may still display its normal sideloading and package-installer warnings.

## 9. Public verification commands

The release guide must provide tested commands (with exact paths and expected outputs) equivalent to:

```sh
sha256sum app-release.apk
apksigner verify --verbose --print-certs app-release.apk
apkanalyzer manifest permissions app-release.apk
apkanalyzer manifest application-id app-release.apk
```

The exact command syntax and tool versions must be validated against the release toolchain before publication. Include a script that compares actual permissions and package identity against the approved baseline.

## 10. Release policy

A release is **not approved** if:
- the final Core APK contains INTERNET;
- the package ID or signing certificate unexpectedly changes;
- the SBOM is missing or materially incomplete;
- the source-to-artifact provenance is missing;
- recovery has not been restored on a clean offline emulator;
- any migration can overwrite the only valid copy;
- any critical test is skipped without an explicit documented exception.

## 11. References

- F-Droid reproducible builds: https://f-droid.org/docs/Reproducible_Builds/
- F-Droid submission and signing notes: https://f-droid.org/docs/Submitting_to_F-Droid_Quick_Start_Guide/
- Android app signing: https://developer.android.com/studio/publish/app-signing
- Android manifest permissions: https://developer.android.com/guide/topics/manifest/uses-permission-element
- SPDX: https://spdx.dev/
- CycloneDX: https://cyclonedx.org/
- SLSA provenance: https://slsa.dev/spec/v1.0/provenance
