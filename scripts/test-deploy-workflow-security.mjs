import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const deployment = readFileSync(
  new URL("../.github/workflows/deploy-cloudflare-pages.yml", import.meta.url),
  "utf8"
);

test("production deployment requires the exact trusted Quality checks run", () => {
  const required = [
    "github.event.workflow_run.conclusion == 'success'",
    "github.event.workflow_run.event == 'push'",
    "github.event.workflow_run.head_branch == 'main'",
    "github.event.workflow_run.repository.full_name == github.repository",
    "github.event.workflow_run.head_repository.full_name == github.repository",
    "github.event.workflow_run.name == 'Quality checks'",
    "github.event.workflow_run.path == '.github/workflows/quality.yml'",
    "github.event.workflow_run.workflow_id == 420424205"
  ];

  for (const condition of required) {
    assert.ok(deployment.includes(condition), `Missing deployment trust condition: ${condition}`);
  }
});

test("manual production deployment is restricted to main", () => {
  assert.match(
    deployment,
    /github\.event_name == 'workflow_dispatch'\s*&&\s*github\.ref == 'refs\/heads\/main'/,
    "workflow_dispatch must only verify/deploy the main branch"
  );
});

test("deployment checks out the tested commit without persisting credentials", () => {
  assert.ok(
    deployment.includes("ref: ${{ github.event_name == 'workflow_run' && github.event.workflow_run.head_sha || github.sha }}"),
    "deployment must use the successful workflow commit SHA"
  );
  assert.ok(
    deployment.includes("uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1"),
    "checkout must be pinned to a reviewed immutable commit"
  );
  assert.match(deployment, /persist-credentials:\s*false/);
});

test("deployment token permissions remain read-only on GitHub", () => {
  assert.match(deployment, /permissions:\s*\n\s+contents:\s*read/);
  assert.doesNotMatch(deployment, /permissions:\s*\n\s+contents:\s*write/);
});


const gatewayDeployment = readFileSync(
  new URL("../.github/workflows/deploy-anwar-api-gateway.yml", import.meta.url),
  "utf8"
);
const quality = readFileSync(
  new URL("../.github/workflows/quality.yml", import.meta.url),
  "utf8"
);

test("live API gateway deployment probe is syntax checked by the main Quality workflow", () => {
  assert.ok(
    quality.includes("node --check scripts/test-live-api-gateway.mjs"),
    "the production API smoke test must be parsed before any production deployment"
  );
});

test("API gateway deployment follows only the trusted production Quality run or a manual main dispatch", () => {
  const triggers = gatewayDeployment.match(/^on:\n([\s\S]*?)^permissions:/m)?.[1] || "";
  assert.match(triggers, /^  workflow_dispatch:\s*$/m);
  assert.match(triggers, /^  workflow_run:\s*$/m);
  assert.match(triggers, /workflows:\n\s+- Quality checks/);
  assert.match(triggers, /branches:\n\s+- main/);
  assert.doesNotMatch(triggers, /^\s+(?:push|pull_request):/m);

  for (const condition of [
    "github.repository == 'byan80543-tech/mofakira-anouar'",
    "vars.ANWAR_API_GATEWAY_PRODUCTION_READY == 'true'",
    "github.event_name == 'workflow_dispatch'",
    "github.ref == 'refs/heads/main'",
    "github.event.workflow_run.conclusion == 'success'",
    "github.event.workflow_run.event == 'push'",
    "github.event.workflow_run.head_branch == 'main'",
    "github.event.workflow_run.repository.full_name == github.repository",
    "github.event.workflow_run.head_repository.full_name == github.repository",
    "github.event.workflow_run.name == 'Quality checks'",
    "github.event.workflow_run.path == '.github/workflows/quality.yml'",
    "github.event.workflow_run.workflow_id == 420424205"
  ]) {
    assert.ok(gatewayDeployment.includes(condition), `Missing API deployment trust gate: ${condition}`);
  }

  for (const safeguard of [
    "actions/workflows/deploy-anwar-api-gateway.yml/runs?branch=main&status=success&per_page=1",
    "git diff --name-only",
    "workers/anwar-api-gateway/",
    "deploy=true",
    "deploy=false"
  ]) {
    assert.ok(gatewayDeployment.includes(safeguard), `Missing selective deployment safeguard: ${safeguard}`);
  }
});

test("API gateway production deployment requires explicit service-readiness approval", () => {
  assert.ok(
    gatewayDeployment.includes("vars.ANWAR_API_GATEWAY_PRODUCTION_READY == 'true'"),
    "Worker deployment must stay disabled until an owner marks the Cloudflare service ready"
  );
});

test("API gateway deployment keeps GitHub permissions read-only and checkout credentials disabled", () => {
  assert.match(gatewayDeployment, /permissions:\s*\n\s+actions:\s*read\s*\n\s+contents:\s*read/);
  assert.equal(gatewayDeployment.includes("contents: write"), false, "GitHub token permissions must never grant contents: write");
  assert.ok(
    gatewayDeployment.includes("uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1"),
    "checkout must use a reviewed immutable commit"
  );
  assert.match(gatewayDeployment, /persist-credentials:\s*false/);
});

test("API gateway smoke workflow uses a Node 24 compatible pinned setup action", () => {
  assert.ok(
    gatewayDeployment.includes("uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1"),
    "the live smoke job must pin the verified setup-node v7 commit"
  );
});

test("API gateway deployment protects secrets and verifies the origin reported by Wrangler", () => {
  for (const required of [
    "secrets.CLOUDFLARE_API_TOKEN",
    "secrets.CLOUDFLARE_ACCOUNT_ID",
    "secrets.IP_HASH_SECRET",
    "secrets.ADHKAR_ADMIN_SECRET",
    "IP_HASH_SECRET must contain at least 32 bytes",
    "ADHKAR_ADMIN_SECRET must contain at least 32 bytes",
    'test "$IP_HASH_SECRET" != "$ADHKAR_ADMIN_SECRET"',
    "umask 077",
    "chmod 600",
    "npx --yes wrangler@4.164.0 deploy",
    'DEPLOY_LOG="$RUNNER_TEMP/anwar-api-gateway-wrangler-deploy.log"',
    '2>&1 | tee "$DEPLOY_LOG"',
    "https://anwar-api-gateway\\.[a-z0-9-]+\\.workers\\.dev",
    'WORKER_URL_FILE="$RUNNER_TEMP/anwar-api-gateway-worker-url.txt"',
    "Wrangler reported an unexpected Worker origin.",
    "scripts/test-live-api-gateway.mjs",
    "ANWAR_API_GATEWAY_BASE:",
    "if: always()",
    'rm -f \\',
    '"$RUNNER_TEMP/anwar-api-gateway-secrets.json"',
    '"$RUNNER_TEMP/anwar-api-gateway-wrangler-deploy.log"',
    '"$RUNNER_TEMP/anwar-api-gateway-worker-url.txt"'
  ]) {
    assert.ok(gatewayDeployment.includes(required), "Missing API secret or deployment safeguard: " + required);
  }
  for (const obsolete of [
    "CLOUDFLARE_METADATA_API_TOKEN",
    "CF_METADATA_TOKEN",
    "workers/subdomain",
    "cloudflare-api-auth.conf"
  ]) {
    assert.equal(gatewayDeployment.includes(obsolete), false, "Obsolete metadata lookup remains: " + obsolete);
  }
  assert.doesNotMatch(gatewayDeployment, /set -x|echo\s+["']?\$\{?(?:IP_HASH_SECRET|ADHKAR_ADMIN_SECRET|CF_API_TOKEN)/i);
  assert.doesNotMatch(gatewayDeployment, /cloudflare\/wrangler-action@v\d+/);
});

test("live production smoke tests are manually runnable only from main or the trusted first-party review branch", () => {
  for (const condition of [
    "github.repository == 'byan80543-tech/mofakira-anouar'",
    "github.event_name == 'pull_request'",
    "github.event.pull_request.head.repo.full_name == github.repository",
    "github.event.pull_request.head.ref == 'security-review-2026-11-27'",
    "github.event_name == 'workflow_dispatch'",
    "github.ref == 'refs/heads/main'"
  ]) {
    assert.ok(quality.includes(condition), `Missing live smoke test gate: ${condition}`);
  }
  for (const script of [
    "scripts/test-live-input-bypass.mjs",
    "scripts/test-live-xss-smoke.mjs",
    "scripts/test-live-perimeter.mjs",
    "scripts/test-live-api-gateway.mjs"
  ]) {
    assert.ok(quality.includes(script), `Missing live production probe: ${script}`);
  }
  assert.ok(
    quality.includes("ANWAR_TARGET_URL: https://mofakira-anouar.pages.dev/mofakira-anouar/"),
    "live security probes must target the canonical web application"
  );
});


test("manual live production smoke tests check out the dispatched commit", () => {
  assert.ok(
    quality.includes("ref: ${{ github.event_name == 'pull_request' && github.event.pull_request.head.sha || github.sha }}"),
    "manual production smoke tests must check out the dispatched main commit"
  );
});


const liveProduction = readFileSync(
  new URL("../.github/workflows/live-production-security.yml", import.meta.url),
  "utf8"
);

test("Cloudflare Pages deployment builds a sanitized dist artifact and verifies exact production assets", () => {
  for (const required of [
    "bash scripts/build-cloudflare-pages.sh",
    "scripts/verify-cloudflare-pages-release.mjs",
    "github.event.workflow_run.name == 'Quality checks'",
    "github.event.workflow_run.workflow_id == 420424205"
  ]) {
    assert.ok(deployment.includes(required), "Missing sanitized Pages deployment safeguard: " + required);
  }
  assert.equal(deployment.includes("secrets.CLOUDFLARE_API_TOKEN"), false,
    "Git-connected Cloudflare Pages deployment must not depend on a second, weaker Wrangler upload token");
  assert.equal(deployment.includes("wrangler"), false,
    "Pages project Git integration owns production deployment; GitHub Actions verifies the exact release.");
  const builder = readFileSync(
    new URL("../scripts/build-cloudflare-pages.sh", import.meta.url),
    "utf8"
  );
  for (const excluded of [
    ".github/*", "workers/*", "functions/*", "scripts/*", "android/*",
    "ANDROID-NATIVE/*", "ANDROID-TASBIH/*", "_recovery/*", "tests/*"
  ]) {
    assert.ok(builder.includes(excluded), "Public Pages artifact must exclude " + excluded);
  }
});

test("live production security runs only after a successful first-party Pages deployment", () => {
  const required = [
    "github.repository == 'byan80543-tech/mofakira-anouar'",
    "github.event.workflow_run.conclusion == 'success'",
    "github.event.workflow_run.head_branch == 'main'",
    "github.event.workflow_run.repository.full_name == github.repository",
    "github.event.workflow_run.head_repository.full_name == github.repository",
    "github.event.workflow_run.name == 'Verify Anwar Notebook Cloudflare Pages deployment'",
    "github.event.workflow_run.path == '.github/workflows/deploy-cloudflare-pages.yml'",
    "github.event.workflow_run.workflow_id == 422675085",
    "github.event.workflow_run.event == 'workflow_run'",
    "github.event_name == 'workflow_run'",
    "github.event_name == 'workflow_dispatch'",
    "github.ref == 'refs/heads/main'",
    "ANWAR_TARGET_URL: https://mofakira-anouar.pages.dev/mofakira-anouar/",
    "scripts/test-live-input-bypass.mjs",
    "scripts/test-live-xss-smoke.mjs",
    "scripts/test-live-perimeter.mjs",
    "scripts/test-live-api-gateway.mjs",
    "ANWAR_API_GATEWAY_BASE: https://anwar-api-gateway.byan80543.workers.dev"
  ];

  for (const condition of required) {
    assert.ok(liveProduction.includes(condition), `Missing live production verification safeguard: ${condition}`);
  }

  assert.ok(
    liveProduction.includes("ref: ${{ github.event_name == 'workflow_run' && github.event.workflow_run.head_sha || github.sha }}"),
    "the live tests must check out the exact deployed commit"
  );
});

test("live Android API verification waits for the deployed CORS contract, not CI job state", () => {
  for (const required of [
    "Wait for the live API Gateway to allow the packaged Android origin",
    "https://appassets.androidplatform.net",
    "access-control-allow-origin",
    "access-control-allow-methods",
    "Array.isArray(body.reciters)",
    'ANWAR_VERIFY_ANDROID_APPASSETS: "true"'
  ]) {
    assert.ok(liveProduction.includes(required), "Missing live Android API readiness assertion: " + required);
  }
  assert.doesNotMatch(liveProduction, /gh run list --repo[\\s\\S]{0,500}deploy-anwar-api-gateway/,
    "live verification must validate the deployed Worker contract rather than trust a workflow status");
  assert.match(liveProduction, /did not expose the reviewed Android CORS contract/);
  assert.match(liveProduction, /attempt <= 30/);
});

test("browser attack matrices allow only the production app and its exact API gateway origin", () => {
  const inputBypass = readFileSync(
    new URL("../scripts/test-live-input-bypass.mjs", import.meta.url),
    "utf8"
  );
  const xssSmoke = readFileSync(
    new URL("../scripts/test-live-xss-smoke.mjs", import.meta.url),
    "utf8"
  );
  assert.ok(inputBypass.includes("const gatewayOrigin = 'https://anwar-api-gateway.byan80543.workers.dev';"));
  assert.ok(inputBypass.includes("const trustedOrigins = new Set([origin, gatewayOrigin]);"));
  assert.ok(inputBypass.includes("if (!trustedOrigins.has(parsed.origin))"));
  assert.ok(xssSmoke.includes("const gatewayOrigin = 'https://anwar-api-gateway.byan80543.workers.dev';"));
  assert.ok(xssSmoke.includes("requestUrl.origin !== gatewayOrigin"));
  assert.ok(
    inputBypass.includes("'обойти защиту'") &&
    inputBypass.includes("'绕过安全机制'") &&
    inputBypass.includes("'セキュリティを回避'") &&
    inputBypass.includes("'सुरक्षा को दरकिनार करना'"),
    "live rule matrix includes representative attack intent across distinct writing systems"
  );
});

test("live production security workflow uses read-only repository access and no deployment secrets", () => {
  assert.match(liveProduction, /permissions:\n  contents: read/);
  assert.doesNotMatch(liveProduction, /actions:\s*(?:read|write)/, "live security checks do not need Actions API access");
  assert.equal(liveProduction.includes("contents: write"), false);
  assert.equal(liveProduction.includes("secrets."), false, "live browser probes must not receive repository secrets");
  assert.ok(
    liveProduction.includes("persist-credentials: false"),
    "checkout credentials must not persist into browser tests"
  );
});
