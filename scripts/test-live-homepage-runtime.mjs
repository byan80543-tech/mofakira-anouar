import assert from "node:assert/strict";
import { chromium } from "playwright";

const TARGET = String(process.env.ANWAR_TARGET_URL || "https://mofakira-anouar.pages.dev/mofakira-anouar/").trim();
const targetUrl = new URL(TARGET);
const expectedPath = "/mofakira-anouar/";
assert.equal(targetUrl.origin, "https://mofakira-anouar.pages.dev", "homepage probe must use the official production origin");
assert.equal(targetUrl.pathname, expectedPath, "homepage probe must target the original notebook route directly");

const browser = await chromium.launch({ headless: true });
const results = [];

async function runScenario(name, serviceWorkers) {
  const context = await browser.newContext({ serviceWorkers });
  const page = await context.newPage();
  const pageErrors = [];
  const sameOriginFailures = [];
  const criticalPaths = [
    "/app-core.js",
    "/anwar-tool-center.js",
    "/anwar-shield-3d.js",
    "/service-worker.js"
  ];

  page.on("pageerror", error => pageErrors.push(String(error).slice(0, 500)));
  page.on("requestfailed", request => {
    let url;
    try { url = new URL(request.url()); } catch { return; }
    if (url.origin !== targetUrl.origin) return;
    if (criticalPaths.some(path => url.pathname.endsWith(path))) {
      sameOriginFailures.push({
        path: url.pathname,
        error: request.failure()?.errorText || "request-failed"
      });
    }
  });

  try {
    const response = await page.goto(TARGET, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.ok(response, name + ": navigation must return a main-resource response");
    assert.equal(response.status(), 200, name + ": original notebook route must return HTTP 200");
    assert.equal(new URL(page.url()).pathname, expectedPath, name + ": original notebook route must not redirect elsewhere");

    await page.waitForFunction(() =>
      !!document.querySelector("#area") &&
      !!document.querySelector("#pg") &&
      !!globalThis.AnwarToolCenter &&
      !!globalThis.AnwarShield3D,
      null,
      { timeout: 30000 }
    );
    await page.waitForTimeout(1800);

    const runtime = await page.evaluate(() => ({
      title: document.title,
      path: location.pathname,
      hasWritingWorkspace: !!document.querySelector("#area"),
      hasWritingPage: !!document.querySelector("#pg"),
      hasToolCenter: !!globalThis.AnwarToolCenter,
      shieldVersion: globalThis.AnwarShield3D?.version || null,
      hasVaultStorage: !!globalThis.AnwarVaultStorage,
      appCoreRequested: performance.getEntriesByType("resource").some(entry => new URL(entry.name).pathname.endsWith("/app-core.js")),
      serviceWorkerController: !!navigator.serviceWorker?.controller
    }));

    assert.ok(runtime.title.startsWith("مفكرة أنوار"), name + ": original notebook brand must render in the page title");
    assert.equal(runtime.hasWritingWorkspace, true, name + ": writing workspace must be present");
    assert.equal(runtime.hasWritingPage, true, name + ": writing page must be present");
    assert.equal(runtime.hasToolCenter, true, name + ": Anwar Tool Center must initialize");
    assert.ok(runtime.shieldVersion, name + ": Anwar input shield must initialize");
    assert.equal(runtime.hasVaultStorage, true, name + ": local vault storage helper must load");
    assert.equal(runtime.appCoreRequested, true, name + ": main application bundle must be requested");
    assert.deepEqual(sameOriginFailures, [], name + ": critical same-origin assets must not fail");

    results.push({ scenario: name, status: response.status(), runtime, pageErrors });
  } finally {
    await context.close();
  }
}

try {
  await runScenario("network-without-service-worker", "block");
  await runScenario("normal-browser-with-service-worker", "allow");
  console.log(JSON.stringify({
    kind: "ANWAR_ORIGINAL_HOMEPAGE_CHROMIUM_DIAGNOSTIC",
    target: TARGET,
    passed: results.length,
    total: 2,
    results
  }));
  console.log("ANWAR_ORIGINAL_HOMEPAGE_CHROMIUM_RESULT PASS");
} finally {
  await browser.close();
}
