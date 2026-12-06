import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const root = process.cwd();
const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), "anwar-pages-build-"));
const dist = path.join(temporaryRoot, "dist");

function exists(file) {
  try { statSync(file); return true; } catch { return false; }
}

try {
  execFileSync("bash", ["scripts/build-cloudflare-pages.sh"], {
    cwd: root,
    env: { ...process.env, ANWAR_PAGES_DIST_DIR: dist },
    stdio: "pipe"
  });

  const app = path.join(dist, "mofakira-anouar");
  for (const file of [
    "index.html",
    "app-core.js",
    "api-gateway-config.js",
    "service-worker.js",
    "manifest.webmanifest",
    "origin-manifest.json",
    "twa-native-bridge.js"
  ]) {
    assert.ok(exists(path.join(app, file)), "missing application asset: " + file);
  }

  for (const file of [
    "_headers",
    "index.html",
    "robots.txt",
    "sitemap.xml",
    "privacy-security.html",
    "privacy-security.json",
    ".well-known/assetlinks.json"
  ]) {
    assert.ok(exists(path.join(dist, file)), "missing root deployment asset: " + file);
  }

  for (const directory of [
    ".github",
    "workers",
    "functions",
    "scripts",
    "android",
    "ANDROID-NATIVE",
    "ANDROID-TASBIH",
    "ANDROID-PACKAGING-ARCHIVE",
    "twa",
    "_recovery",
    "tests",
    "test"
  ]) {
    assert.equal(exists(path.join(dist, directory)), false, "development-only content must not be published: " + directory);
  }

  for (const file of [
    "prosody/index.html",
    "prosody/anwar-prosody-engine.js",
    "prosody/anwar-prosody-scanner.js",
    "prosody/anwar-meter-grammar.js",
    "prosody/anwar-prosody-ui.js",
    "prosody/anwar-tashkeel.js",
    "prosody/anwar-prosody-evidence.js"
  ]) {
    assert.ok(exists(path.join(app, file)), "missing prosody release asset: " + file);
  }

  const manifest = JSON.parse(readFileSync(path.join(app, "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.scope, "/mofakira-anouar/");
  assert.equal(manifest.start_url, "/mofakira-anouar/");
  const rootIndex = readFileSync(path.join(dist, "index.html"), "utf8");
  assert.match(rootIndex, /url=\/mofakira-anouar\//);
  const headers = readFileSync(path.join(dist, "_headers"), "utf8");
  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /anwar-api-gateway\.byan80543\.workers\.dev/);
  const assetLinks = JSON.parse(readFileSync(path.join(dist, ".well-known/assetlinks.json"), "utf8"));
  assert.ok(assetLinks.some(item => item.relation?.includes("delegate_permission/common.use_as_origin") && item.target?.package_name === "com.anwar.mofakira.twa"), "published asset links must enable the verified TWA postMessage origin");

  const config = readFileSync(path.join(app, "api-gateway-config.js"), "utf8");
  assert.match(config, /https:\/\/anwar-api-gateway\.byan80543\.workers\.dev/);

  console.log("Cloudflare Pages artifact tests passed: app path, manifest scope, CSP, gateway origin and source exclusions.");
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}
