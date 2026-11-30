# CI and Supply-Chain Security Baseline

**Baseline date:** 30 November 2026  
**Repository:** `byan80543-tech/mofakira-anouar`  
**Production web target:** `https://mofakira-anouar.pages.dev/mofakira-anouar/`

## Changes in this hardening pass

- Third-party GitHub Actions are pinned to reviewed full commit SHAs rather than mutable major-version tags.
- Every `actions/checkout` step sets `persist-credentials: false`.
- The asset-generation job in `quality.yml` is read-only. It no longer commits or pushes generated files from a pull-request workflow.
- Generated PNG icons and the approved adhan file are uploaded as a temporary CI artifact, restored in the read-only validation job, and compared against the committed release inputs.
- Pillow is pinned to 13.0.0 for reproducible icon generation.
- Playwright is pinned to 1.65.1 for browser-based security tests.
- Android release signing and TWA signing workflows are restricted to the canonical repository's `main` branch.
- Editing the Android release workflow alone does not trigger APK publication; production APK release is an explicit main-branch dispatch or a change to release inputs, preventing a CI-only merge from unexpectedly publishing a new APK.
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

- Cloudflare Pages deployment remains limited to a successful trusted Quality run on `main`, or a manual dispatch from `main`.
- API Gateway deployment remains disabled unless the repository owner sets `ANWAR_API_GATEWAY_PRODUCTION_READY=true`; this pass does not bypass that explicit approval gate.
- Production live-security checks continue to run only against the exact successful production deployment.
- User notes, vault plaintext, passwords, and vault keys are not added to CI logs or artifacts. The generated-assets artifact contains only public static assets.

## Remaining repository setting that must be configured outside this workflow change

The active main-branch ruleset (ID `27608771`) requires pull requests and blocks deletion/non-fast-forward updates, but the retrieved configuration has **no required status checks** and allows zero approvals. This is not fixable by changing a file in the repository; the available GitHub repository connection exposes ruleset reads but not ruleset mutation.

Before considering the branch gate complete, configure the main ruleset to require successful checks at minimum:

- `Quality checks / static-validation`
- `CodeQL security analysis / Analyze JavaScript and Python`
- `Security boundary validation / deployment-trust-boundary`

Require the branch to be up to date before merging, and keep force-push/deletion blocked. A one-review requirement is a separate governance choice; for a single-maintainer project it may be impractical, but status checks should not be optional.

## Scope and limitations

This baseline hardens CI trust boundaries. It does not deploy the optional API Gateway, provide server-side WAF protection to a static Pages app, or prove that a device or browser is uncompromised. Successful CI is evidence for the specific checks run, not a guarantee of immunity from compromise.
