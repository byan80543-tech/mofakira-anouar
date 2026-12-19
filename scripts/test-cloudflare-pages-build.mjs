import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const root = process.cwd();
const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), "anwar-pages-build-"));
const dist = path.join(temporaryRoot, "dist");

function exists(file) {
  try { statSync(file); return true; } catch { return false; }
}

function listFiles(directory, root = directory, output = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) listFiles(fullPath, root, output);
    else output.push(path.relative(root, fullPath).replaceAll(path.sep, "/"));
  }
  return output;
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
    "twa-native-bridge.js",
    "features.html",
    "ANWAR-SHIELD-ISO3166-1.tsv",
    "assets/adhan/beautiful-adhan.ogg"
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
    "innovation.html",
    "features.html",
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

  for (const directory of [
    "mofakira-anouar",
    "prosody/backups",
    "prosody/fixtures",
    "prosody/unified-preview"
  ]) {
    assert.equal(exists(path.join(app, directory)), false,
      "non-runtime or legacy asset path must not be published: " + directory);
  }

  const prosodyReleaseFiles = [
    "prosody/index.html",
    "prosody/anwar-prosody-ui.js",
    "prosody/anwar-prosody-engine.js",
    "prosody/anwar-prosody-scanner.js",
    "prosody/anwar-meter-grammar.js",
    "prosody/anwar-prosody-runtime-learning.js",
    "prosody/anwar-prosody-qafiya.js",
    "prosody/anwar-prosody-learning.js",
    "prosody/anwar-prosody-mentor.js",
    "prosody/anwar-prosody-study-ledger.js",
    "prosody/anwar-prosody-evidence.js",
    "prosody/anwar-tashkeel.js",
    "prosody/meters/index.js"
  ];
  for (const file of prosodyReleaseFiles) {
    assert.ok(exists(path.join(app, file)), "missing prosody release asset: " + file);
  }

  // Verify every same-directory ES module imported by the browser entry point
  // is present in the sanitized Pages artifact, not merely in the source tree.
  const prosodyUiPath = path.join(root, "prosody", "anwar-prosody-ui.js");
  const prosodyUi = readFileSync(prosodyUiPath, "utf8");
  const localImports = [...prosodyUi.matchAll(/\bfrom\s*["'](\.\/[^"']+)["']/gu)]
    .map(match => match[1]);
  assert.ok(localImports.length > 0, "prosody browser entry point must declare local modules");
  for (const specifier of localImports) {
    // Cache-busting query/hash fragments are URL metadata, not filesystem
    // path components. Resolve the underlying module path while preserving
    // the original specifier in any diagnostic.
    const modulePath = specifier.split(/[?#]/u, 1)[0];
    const sourceModule = path.resolve(path.dirname(prosodyUiPath), modulePath);
    const relativeModule = path.relative(root, sourceModule);
    assert.ok(!relativeModule.startsWith("..") && !path.isAbsolute(relativeModule),
      "prosody import must remain inside the repository: " + specifier);
    assert.ok(exists(path.join(app, relativeModule)),
      "missing imported prosody module in Pages artifact: " + specifier);
  }

  const serviceWorker = readFileSync(path.join(app, "service-worker.js"), "utf8");
  const shellAssetsMatch = serviceWorker.match(/const SHELL_ASSETS=\[([\s\S]*?)\];/u);
  assert.ok(shellAssetsMatch, "the production service worker must declare its offline shell assets");
  const shellAssets = [...shellAssetsMatch[1].matchAll(/["']([^"']+)["']/gu)].map(match => match[1]);
  assert.ok(shellAssets.length >= 50, "the offline shell must retain its complete local resource list");
  assert.ok(exists(path.join(app, "solar-engine-lab/index.html")),
    "the blank solar lab page must be included in the sanitized Pages artifact");
  assert.ok(exists(path.join(app, "solar-engine-lab/engine.js")),
    "the local solar engine must be included in the sanitized Pages artifact");
  const solarLabHtml = readFileSync(path.join(app, "solar-engine-lab/index.html"), "utf8");
  assert.match(solarLabHtml, /<body>\\s*<\\/body>/,
    "the sanitized solar lab remains a completely blank white page");
  assert.match(solarLabHtml, /default-src 'none'; script-src 'self'/,
    "the sanitized solar lab retains its restrictive content security policy");
  for (const asset of shellAssets) {
    const localPath = asset.split(/[?#]/u, 1)[0];
    if (!localPath.startsWith("./")) continue;
    const relative = localPath.slice(2);
    assert.ok(exists(path.join(app, relative)),
      "an offline shell resource is missing from the sanitized Pages artifact: " + asset);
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

  const innovationPage = readFileSync(path.join(dist, "innovation.html"), "utf8");
  assert.match(innovationPage, /<title>مفكرة أنوار \| سجل الابتكار والتوثيق الشامل للمشروع<\/title>/);
  assert.match(innovationPage, /rel="canonical" href="https:\/\/mofakira-anouar\.pages\.dev\/innovation\.html"/);
  assert.match(innovationPage, /name="robots" content="index,follow/);
  const featuresPage = readFileSync(path.join(dist, "features.html"), "utf8");
  assert.match(featuresPage, /rel="canonical" href="https:\/\/mofakira-anouar\.pages\.dev\/features\.html"/);

  const cloudflareSitemap = readFileSync(path.join(dist, "sitemap.xml"), "utf8");
  assert.match(cloudflareSitemap, /https:\/\/mofakira-anouar\.pages\.dev\/innovation\.html/);
  assert.match(cloudflareSitemap, /https:\/\/mofakira-anouar\.pages\.dev\/features\.html/);
  assert.match(cloudflareSitemap, /https:\/\/mofakira-anouar\.pages\.dev\/mofakira-anouar\//);
  assert.match(cloudflareSitemap, /https:\/\/mofakira-anouar\.pages\.dev\/privacy-security\.html/);
  assert.doesNotMatch(cloudflareSitemap, /byan80543-tech\.github\.io/,
    "Cloudflare deployment sitemap must use its own origin");

  for (const file of [
    "vendor/jspdf.umd.min.js",
    "vendor/praytime.js",
    "vendor/JSPDF-LICENSE.txt",
    "vendor/PRAYTIME-LICENSE.txt"
  ]) {
    assert.ok(exists(path.join(app, file)), "missing approved vendor runtime or license: " + file);
  }

  const builder = readFileSync(path.join(root, "scripts/build-cloudflare-pages.sh"), "utf8");
  assert.doesNotMatch(builder, /^\\s+\\*\\.(?:js|css|png|jpe?g|svg|webp|avif)/mu,
    "the public artifact builder must not publish arbitrary root files by extension");
  for (const approved of [
    "innovation.html", "features.html",
    "app-core.js", "vault-crypto.js", "vault-storage.js",
    "editor-dom-sanitizer.js", "service-worker.js", "local-speech-privacy.js",
    "anwar-tool-center.js", "twa-native-bridge.js",
    "floating-panels.js", "ibtihalat-radio.js",
    "assets/tulip-cutout.svg", "assets/tasbih-tulip-garden.avif",
    "assets/adhan/beautiful-adhan.ogg",
    "vendor/jspdf.umd.min.js", "vendor/praytime.js",
    "prosody/anwar-tashkeel.js", "prosody/anwar-prosody-qafiya.js", "prosody/meters/index.js"
  ]) {
    assert.ok(builder.includes(approved), "the builder's explicit allowlist must retain " + approved);
  }

  const publishedFiles = listFiles(dist);
  assert.ok(publishedFiles.length > 0, "the release artifact must contain reviewed public files");
  for (const file of publishedFiles) {
    const isApprovedCountryCatalogue = file === "mofakira-anouar/ANWAR-SHIELD-ISO3166-1.tsv";
    if (!isApprovedCountryCatalogue) {
      assert.doesNotMatch(file, /\.tsv$/iu, "only the reviewed country catalogue may be published as TSV: " + file);
    }
    assert.doesNotMatch(file, /(^|\/)\.env(?:\.|$)|\.(?:pem|key|p12|pfx|jks|keystore|mjs|md|log|bak|sql|db|zip)$/iu,
      "private, development, or source-only file must not enter the public artifact: " + file);
    assert.doesNotMatch(file, /(^|\/)(?:README(?:\.|$)|fixtures?\/|backups?\/|unified-preview\/)/iu,
      "documentation and test-only paths must not enter the public artifact: " + file);
  }

  const config = readFileSync(path.join(app, "api-gateway-config.js"), "utf8");
  assert.match(config, /https:\/\/anwar-api-gateway\.byan80543\.workers\.dev/);

  console.log("Cloudflare Pages artifact tests passed: app path, manifest scope, sitemap origin, CSP, gateway origin and source exclusions.");
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}
