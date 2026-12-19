# ANOUAR-SEC-001 — Threat Model
**Status:** Draft 0.1 — design and audit baseline, not a security certification  
**Target:** the original native Android application under `android/app`  
**Baseline reviewed:** repository `main`, commit `303997ff3f6f21ef88b841f7be9789a563c2eb53`  
**Rule:** documentation-only work; no application source, package identity, signing configuration, or user data is changed by this document.

## 1. Security objectives

1. Keep notebook contents confidential at rest and during locked states.
2. Detect tampering and corruption before importing, restoring, or replacing user data.
3. Preserve user control: no mandatory account, cloud storage, analytics, or Google Play Services.
4. Make the core build incapable of opening network sockets by omitting the INTERNET permission from the final merged APK, and verify the final artifact rather than trusting source declarations.
5. Keep user data exportable in a documented, independently implementable format.
6. Preserve the existing production package identity, signing lineage, and local data during all upgrades.
7. Make security claims reproducible from source, build instructions, artifacts, and test evidence.

## 2. Assets to protect

- Writing drafts, saved works, formatting, tables, titles, previews, and metadata.
- Private-vault content and recovery material.
- Encryption keys, passphrases, recovery shares, and device-bound credentials.
- AnouarX documents and their integrity.
- Backup generations, import/export files, and recovery state.
- Release signing keys, update metadata, source provenance, and build artifacts.
- User privacy signals: clipboard contents, screen previews, logs, crash reports, notifications, and temporary files.

## 3. Adversaries and scenarios

| Threat actor / event | Desired protection | Required evidence |
|---|---|---|
| Lost or stolen locked phone | Device credential gate; encrypted storage; protected previews | Instrumented lock/background tests; offline storage inspection |
| Malicious app on same device | Private app sandbox; non-exported components; narrow providers and URI grants | Manifest/component audit; intent and provider tests |
| Attacker with copied app data but no device key | Hardware-backed/non-exportable key where available; authenticated encryption | Keystore capability report; copied-data decryption test |
| Attacker modifies backup or document | Authenticated format; reject before replacing local data | Bit-flip, truncation, field-substitution and rollback tests |
| Malicious or compromised update channel | Signed APK, signing-certificate continuity, verified metadata and explicit install | Signature verification; hash/signature mismatch tests |
| Compromised dependency or build runner | Pinned dependencies/actions, SBOM, isolated signing, reproducible build | SBOM, provenance, clean-room rebuild |
| App/site/service provider seeking content | Offline core; no telemetry; no network permission in final core APK | Merged-manifest audit; static and runtime network tests |
| App abandoned or developer unavailable | Public format specification, test vectors, independent reader | Third-party implementation and cross-implementation tests |
| User forgets password or loses device | Independently stored recovery material and tested restore path | 2-of-3 recovery drills on clean emulator/device |
| Forensic or privileged attacker while app is unlocked | Minimize plaintext lifetime and exposure; clearly document residual OS/root limits | Memory/log/clipboard/recents review; no absolute-erasure claim |

## 4. Trust boundaries

- **Android OS / hardware:** Keystore, biometric/device credential, app sandbox, file picker and URI permission system.
- **Application process:** plaintext exists here while the user is actively editing; app-level controls cannot fully defend against a fully compromised OS or privileged process.
- **Local persistent storage:** encrypted envelopes, database files, preferences, temporary files, backups and exported documents.
- **External recovery media:** user-controlled USB/OTG or offline transfer. Treat every imported file as untrusted input.
- **Build and release infrastructure:** source repository, CI runners, dependency repositories, artifact store, offline release signer and public verification channels.
- **Optional network channel:** excluded from the core build. Any future network-enabled companion must be separately identified and reviewed.

## 5. Current source observations — not final APK findings

The reviewed native source currently contains:
- `AnwarEncryptedStore` using AES/GCM/NoPadding with a 256-bit Android Keystore key, 96-bit IV validation, namespace AAD, read-back verification, rollback on failed writes, and clearing of a temporary UTF-8 byte buffer.
- `NativeWritingStore` storing validated writing snapshots through that encrypted store.
- An Android manifest that currently declares `android.permission.INTERNET`, `REQUEST_INSTALL_PACKAGES`, `RECORD_AUDIO`, wake-lock, boot, alarm, notification, and media-playback permissions.
- `AppUpdateManager` that performs network-based release checks and downloads, then asks Android to confirm installation.
- No direct Google Play Services dependency is visible in the reviewed app dependency block; transitive dependency and final APK inspection remain required.

These observations are limited to source files on the reviewed commit. They do not establish the contents, permissions, signature, or behavior of a separately supplied APK. The web vault implementation is a separate system and must not be treated as proof of native Android encryption behavior.

## 6. Non-goals and honest limits

- No application can guarantee protection from an attacker controlling a rooted/compromised OS while plaintext is actively displayed.
- Java/Kotlin cannot promise complete physical zeroization of every plaintext copy in managed memory. The goal is minimizing copies and lifetime, not claiming perfect RAM erasure.
- A decoy/duress vault is not a guarantee of plausible deniability against forensic examination and can create data-loss risk; it requires a separate design review and explicit user consent.
- Removing INTERNET disables in-app network operations, including the current in-app updater. Core/offline distribution and update delivery must be redesigned and tested together.
- A different signing key cannot be treated as an ordinary update to the existing installed package. A separately signed companion requires a distinct package identity and explicit migration/export design.

## 7. Acceptance gates

No security feature is accepted until:
1. The production baseline is backed up and its signing certificate/package identity recorded without exposing private keys.
2. The exact production APK is inspected; merged manifest, permissions, components, dependencies and signature are recorded.
3. Tests cover existing user data, migration, corruption, interruption, rollback, backup/restore and update continuity.
4. The core APK has no INTERNET permission in its final manifest and fails network capability tests.
5. No user data is logged, uploaded, or placed in CI artifacts.
6. Results are reproducible and linked to the exact source commit and artifact hash.

## 8. Open decisions before implementation

- Confirm the exact golden APK artifact and its SHA-256/signing-certificate fingerprint.
- Inventory every network-dependent feature and decide which are removed from Core or moved to a separate companion.
- Select and review the Argon2id implementation and device-calibrated parameter policy.
- Finalize the binary container and canonical encoding for `.anouar`.
- Select a reviewed Shamir Secret Sharing implementation and recovery-share encoding.
- Define release signing custody, key-rotation contingency, and independent fingerprint publication.

## 9. References

- Android Keystore: https://developer.android.com/privacy-and-security/keystore
- Android app manifest permissions: https://developer.android.com/guide/topics/manifest/uses-permission-element
- OWASP MASVS: https://mas.owasp.org/MASVS/
- RFC 9106 (Argon2): https://www.rfc-editor.org/rfc/rfc9106
- F-Droid reproducible builds: https://f-droid.org/docs/Reproducible_Builds/
