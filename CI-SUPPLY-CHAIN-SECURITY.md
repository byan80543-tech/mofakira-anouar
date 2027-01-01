# CI and Supply-Chain Security Baseline

**Baseline date:** 1 January 2027  
**Repository:** `byan80543-tech/mofakira-anouar`  
**Current web target:** `https://byan80543-tech.github.io/mofakira-anouar/`

## Changes in this hardening pass

- Third-party GitHub Actions are pinned to reviewed full commit SHAs rather than mutable major-version tags.
- Every `actions/checkout` step sets `persist-credentials: false`.
- The asset-generation job in `quality.yml` is read-only. It no longer commits or pushes generated files from a pull-request workflow.
- Generated PNG icons and the approved adhan file are uploaded as a temporary CI artifact, restored in the read-only validation job, and compared against the committed release inputs.
- Pillow is pinned to 13.0.0 for reproducible icon generation.
- Playwright is pinned to 1.65.1 for browser-based security tests.
- The Android release publisher accepts only a successful `Build Anwar Android Companion` workflow run from the same canonical repository on `stable/native-golden`, and validates ancestry against the latest published Android release before building/publishing.
- The production Android release job restores the persistent signer, verifies the APK certificate against the embedded signing pin, compares it with the currently published APK signer, and refuses reused or non-increasing version codes.
- `CodeQL security analysis`, `Quality checks`, and `Security boundary validation` now run on pushes to both `main` and `stable/native-golden`; their pull-request triggers also cover both branches.
- The Android CodeQL job provisions the pinned Android NDK, Rust toolchain, and `cargo-ndk` required by the native JNI build before compiling Android/Kotlin sources.
- The media staging workflow is restricted to the expected same-repository branch and main as its base.
- `scripts/test-workflow-supply-chain.mjs` checks action immutability, checkout credential handling, least-privilege boundaries, and production workflow guards.

## Reviewed action pins

| Action | Release | Commit |
|---|---|---|
| actions/checkout | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| actions/setup-node | v7.1.0 | `949feb2413d6458794dcd2491c4babbbce0c15c1` |
| actions/setup-python | v7.1.0 | `6d4fd22b20465ccc0f7354476588e8df7c9ca0e0` |
| actions/setup-java | v6.3.0 | `d1374f8ac74474200d16ef8ecee22c7ae7a51880` |
| actions/cache | v6.1.0 | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` |
| actions/upload-artifact | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| actions/download-artifact | v8.0.2 | `9000827ccba6bdab643e8b6fd33ac0654aef8333` |
| android-actions/setup-android | v4.0.4 | `be39fa834029ff78f1a44aa3bb0819b8fc2bd8fd` |
| gradle/actions/setup-gradle | v6.4.1 | `8da46b539cd8fe6ab27ca75128919a18d757604c` |
| reactivecircus/android-emulator-runner | v2.38.0 | `a421e43855164a8197daf9d8d40fe71c6996bb0d` |
| github/codeql-action/init and analyze | v4.39.5 | `915412ff23e8b7659517e607487dbeae018f2934` |

The pins are intentionally updated as a reviewed set. When changing an action, verify the upstream release and its signed/verified commit, update the exact SHA and release comment, then update this regression baseline.

## Production controls retained

- Web deployment and Android package release are separate pipelines. The Android release publisher is tied to the successful same-repository Android build on `stable/native-golden`; the publisher validates source ancestry, package identity, signing certificate, update metadata, and monotonically increasing version codes.
- API Gateway deployment remains disabled unless the repository owner sets `ANWAR_API_GATEWAY_PRODUCTION_READY=true`; this baseline does not bypass that approval gate.
- Production live-security checks continue to run only against the exact successful production deployment.
- User notes, vault plaintext, app-vault keys, and passwords are not added to CI logs or ordinary build artifacts. The public encrypted Android release-signing backup is a separate, documented exception requiring private-storage migration (see above).

## Branch protection state verified on 1 January 2027

- The active ruleset `27608771` is named `main` and targets only the default branch. It blocks deletion and non-fast-forward updates, requires a pull request, and requires these checks: `static-validation`, `Analyze JavaScript and Python`, and `deployment-trust-boundary`.
- The main ruleset currently permits zero approving reviews and does not require the branch to be up to date (`strict_required_status_checks_policy=false`).
- The official `stable/native-golden` branch was returned by GitHub with `protected=false`; no active ruleset currently targets it. Workflow triggers running on the branch are not a substitute for required status checks or protection against direct pushes.

Before treating Golden's branch gate as complete, create a separate active ruleset for `refs/heads/stable/native-golden`. Require at least:

- `static-validation`
- `Analyze JavaScript and Python`
- `Analyze Android Java and Kotlin`
- `deployment-trust-boundary`

Also require the branch to be up to date and block force pushes and deletion. A review requirement can remain zero for a single-maintainer workflow if necessary, but the status checks should be mandatory. Confirm the exact check names in GitHub's ruleset UI after their first successful runs.

This repository integration can read GitHub rulesets but does not expose ruleset creation or mutation, so this setting must be applied in GitHub repository Settings → Rules → Rulesets.

## Remaining signing-backup exposure

The Android Release currently publishes `anwar-release-keystore.jks.gpg` as a public encrypted Release asset so the next signed build can restore the persistent signing key. The asset is ciphertext, not the plaintext keystore, and its GPG encryption uses AES-256; however, public ciphertext permits offline passphrase guessing. Migrate this backup to a private, access-controlled secret/storage location and test restoration before removing the existing asset. Do not delete the only working backup before that migration is verified.


## Scope and limitations

This baseline hardens CI trust boundaries. It does not deploy the optional API Gateway, provide server-side WAF protection to a static Pages app, or prove that a device or browser is uncompromised. Successful CI is evidence for the specific checks run, not a guarantee of immunity from compromise.
