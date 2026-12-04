import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const ORIGIN = "https://mofakira-anouar.pages.dev";
const APP_BASE = "/mofakira-anouar/";
const COMMIT = String(process.env.GITHUB_SHA || "").trim();

if (!/^[a-f0-9]{40}$/i.test(COMMIT)) {
  throw new Error("GITHUB_SHA must be the exact 40-character commit checked out for this verification.");
}

const changed = execFileSync("git", ["diff", "--name-only", "HEAD^", "HEAD"], {
  encoding: "utf8"
}).split(/\r?\n/).map(value => value.trim()).filter(Boolean);

function outputPathFor(repoPath) {
  if (
    repoPath === ".gitignore" ||
    repoPath === ".gitattributes" ||
    repoPath === ".nojekyll" ||
    repoPath === "_headers" ||
    repoPath.startsWith(".github/") ||
    repoPath.startsWith("workers/") ||
    repoPath.startsWith("functions/") ||
    repoPath.startsWith("scripts/") ||
    repoPath.startsWith("android/") ||
    repoPath.startsWith("ANDROID-NATIVE/") ||
    repoPath.startsWith("ANDROID-TASBIH/") ||
    repoPath.startsWith("ANDROID-PACKAGING-ARCHIVE/") ||
    repoPath.startsWith("twa/") ||
    repoPath.startsWith("_recovery/") ||
    repoPath.startsWith("tests/") ||
    repoPath.startsWith("test/") ||
    repoPath.startsWith("node_modules/") ||
    repoPath.startsWith("coverage/") ||
    repoPath.endsWith(".md") ||
    repoPath.startsWith("dist/")
  ) return null;

  if (repoPath.startsWith(".well-known/")) return "/" + repoPath;
  if (["robots.txt", "sitemap.xml", "privacy-security.html", "privacy-security.json"].includes(repoPath)) {
    return "/" + repoPath;
  }
  return APP_BASE + repoPath;
}

const files = [...new Set(changed.map(outputPathFor).filter(Boolean))];
if (!files.length) files.push(APP_BASE + "origin-manifest.json");
if (files.length > 24) {
  throw new Error("Too many changed production assets to verify safely in one release: " + files.length);
}

const localHashes = new Map(files.map(outputPath => {
  const repoPath = outputPath.startsWith(APP_BASE)
    ? outputPath.slice(APP_BASE.length)
    : outputPath.slice(1);
  const content = readFileSync(repoPath);
  return [outputPath, createHash("sha256").update(content).digest("hex")];
}));


const APP_URL = new URL(APP_BASE, ORIGIN);

async function fetchSameOrigin(path) {
  let current = new URL(path, ORIGIN);
  for (let redirects = 0; redirects <= 5; redirects += 1) {
    const response = await fetch(current, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      headers: { Accept: "*/*", "Cache-Control": "no-cache, no-store", Pragma: "no-cache" }
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error(path + ": redirect without Location");
      const next = new URL(location, current);
      if (next.origin !== ORIGIN || next.username || next.password) {
        throw new Error(path + ": cross-origin or credentialed redirect refused");
      }
      current = next;
      continue;
    }
    return { response, url: current };
  }
  throw new Error(path + ": too many redirects");
}

async function verifyOriginRouting() {
  const failures = [];
  const root = await fetchSameOrigin("/");
  const rootType = root.response.headers.get("content-type") || "";
  const rootHtml = await root.response.text();
  if (!root.response.ok || !rootType.toLowerCase().includes("text/html")) {
    failures.push({ path: "/", status: root.response.status, contentType: rootType });
  }
  if (!/url=\\/mofakira-anouar\\//i.test(rootHtml) || !rootHtml.includes('href="/mofakira-anouar/"')) {
    failures.push({ path: "/", error: "root redirect/entry link missing" });
  }

  const app = await fetchSameOrigin(APP_BASE);
  const appType = app.response.headers.get("content-type") || "";
  const appHtml = await app.response.text();
  if (!app.response.ok || !appType.toLowerCase().includes("text/html")) {
    failures.push({ path: APP_BASE, status: app.response.status, contentType: appType });
  }
  if (!appHtml.includes("<title>مفكرة أنوار</title>") ||
      !appHtml.includes('href="https://mofakira-anouar.pages.dev/mofakira-anouar/"')) {
    failures.push({ path: APP_BASE, error: "application HTML identity/canonical missing" });
  }

  const localAssets = new Set();
  for (const tag of appHtml.matchAll(/<(script|link)\\b[^>]*>/gi)) {
    const element = tag[0];
    const isScript = /^<script\\b/i.test(element);
    const isLink = /^<link\\b/i.test(element);
    if (!isScript && !isLink) continue;
    const match = (isScript ? /\\bsrc\\s*=\\s*["']([^"']+)["']/i : /\\bhref\\s*=\\s*["']([^"']+)["']/i).exec(element);
    if (!match) continue;
    const asset = new URL(match[1], APP_URL);
    if (asset.origin !== ORIGIN || !/\\.(?:js|css|json|webmanifest|png|svg|ico)(?:$|\\?)/i.test(asset.href)) continue;
    localAssets.add(asset.pathname + asset.search);
  }
  localAssets.add(APP_BASE + "service-worker.js");
  localAssets.add(APP_BASE + "manifest.webmanifest");

  for (const asset of [...localAssets].sort()) {
    try {
      const result = await fetchSameOrigin(asset);
      if (!result.response.ok) failures.push({ path: asset, status: result.response.status });
    } catch (error) {
      failures.push({ path: asset, error: String(error).slice(0, 160) });
    }
  }

  const manifestResult = await fetchSameOrigin(APP_BASE + "manifest.webmanifest");
  if (manifestResult.response.ok) {
    const manifest = await manifestResult.response.json();
    if (manifest.scope !== APP_BASE || manifest.start_url !== APP_BASE) {
      failures.push({ path: APP_BASE + "manifest.webmanifest", error: "manifest scope/start_url mismatch" });
    }
  }
  console.log(JSON.stringify({
    kind: "production-origin-routing-smoke",
    rootStatus: root.response.status,
    appStatus: app.response.status,
    checkedLocalAssets: localAssets.size,
    failures
  }));
  if (failures.length) throw new Error("Production origin routing smoke test failed: " + JSON.stringify(failures));
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function checkFile(outputPath, expectedHash) {
  const encodedPath = outputPath.split("/").map((part, index) => index === 0 ? "" : encodeURIComponent(part)).join("/");
  const initialUrl = new URL(encodedPath, ORIGIN);
  initialUrl.searchParams.set("__anwar_release_probe", COMMIT.slice(0, 12));
  let currentUrl = initialUrl;
  try {
    for (let redirectCount = 0; redirectCount <= 5; redirectCount += 1) {
      const response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
        headers: {
          Accept: "*/*",
          "Cache-Control": "no-cache, no-store",
          Pragma: "no-cache"
        }
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) {
          return { path: outputPath, status: response.status, matched: false, error: "redirect-without-location" };
        }
        const nextUrl = new URL(location, currentUrl);
        if (nextUrl.origin !== ORIGIN || nextUrl.username || nextUrl.password) {
          return {
            path: outputPath,
            status: response.status,
            matched: false,
            error: "cross-origin-or-credentialed-redirect-refused",
            redirectOrigin: nextUrl.origin
          };
        }
        currentUrl = nextUrl;
        continue;
      }
      if (!response.ok) {
        return { path: outputPath, status: response.status, matched: false, finalPath: currentUrl.pathname };
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      const actualHash = createHash("sha256").update(bytes).digest("hex");
      return {
        path: outputPath,
        status: response.status,
        matched: actualHash === expectedHash,
        expected: expectedHash.slice(0, 12),
        actual: actualHash.slice(0, 12),
        finalPath: currentUrl.pathname
      };
    }
    return { path: outputPath, status: 0, matched: false, error: "too-many-same-origin-redirects" };
  } catch (error) {
    return { path: outputPath, status: 0, matched: false, error: String(error).slice(0, 180) };
  }
}

await verifyOriginRouting();

console.log(JSON.stringify({
  kind: "CLOUDFLARE_PAGES_RELEASE_VERIFICATION",
  origin: ORIGIN,
  commit: COMMIT,
  assets: files
}));

for (let attempt = 1; attempt <= 30; attempt += 1) {
  const results = await Promise.all(files.map(file => checkFile(file, localHashes.get(file))));
  const passed = results.every(result => result.matched);
  console.log(JSON.stringify({
    kind: "production-asset-check",
    attempt,
    passed: results.filter(result => result.matched).length,
    total: results.length,
    results
  }));
  if (passed) {
    console.log("CLOUDFLARE_PAGES_RELEASE_RESULT PASS");
    process.exit(0);
  }
  if (attempt < 30) await delay(10_000);
}

console.error("CLOUDFLARE_PAGES_RELEASE_RESULT FAIL: production did not serve the exact checked-out asset hashes.");
process.exitCode = 1;
