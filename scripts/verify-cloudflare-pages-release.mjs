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
  const excludedPrefixes = [
    ".github/", "workers/", "functions/", "scripts/", "android/",
    "ANDROID-NATIVE/", "ANDROID-TASBIH/", "ANDROID-PACKAGING-ARCHIVE/",
    "twa/", "_recovery/", "tests/", "test/", "node_modules/",
    "coverage/", "dist/"
  ];
  if (
    [".gitignore", ".gitattributes", ".nojekyll", "_headers"].includes(repoPath) ||
    excludedPrefixes.some(prefix => repoPath.startsWith(prefix)) ||
    repoPath.endsWith(".md")
  ) return null;

  if (repoPath === ".well-known/assetlinks.json") return "/" + repoPath;
  if (repoPath === "ANWAR-SHIELD-ISO3166-1.tsv" ||
      repoPath === "assets/adhan/beautiful-adhan.ogg") return APP_BASE + repoPath;
  if (["robots.txt", "sitemap.xml", "privacy-security.html", "privacy-security.json"].includes(repoPath)) {
    return "/" + repoPath;
  }

  // Mirror the build script's reviewed allowlist. Unknown or development-only
  // paths are not production assets and must not become release probes.
  if (/^(?:index\.html|features\.html|origin-manifest\.json|manifest\.webmanifest|[^/]+\.(?:js|css|png|jpe?g|svg|webp|avif))$/u.test(repoPath)) {
    return APP_BASE + repoPath;
  }
  if (/^assets\/[^/]+\.(?:svg|png|jpe?g|webp|avif)$/u.test(repoPath)) {
    return APP_BASE + repoPath;
  }
  if (/^vendor\/[^/]+\.js$/u.test(repoPath) || /^vendor\/[^/]+-LICENSE\.txt$/u.test(repoPath)) {
    return APP_BASE + repoPath;
  }
  if (/^prosody\/(?:index\.html|[^/]+\.js|meters\/[^/]+\.js)$/u.test(repoPath)) {
    return APP_BASE + repoPath;
  }
  return null;
}

// Always probe the entry page and the complete local prosody module graph.
// These are user-facing routes and must remain reachable even when their files
// were not part of the latest commit's diff.
const productionProbePaths = [
  APP_BASE,
  APP_BASE + "index.html",
  APP_BASE + "manifest.webmanifest",
  APP_BASE + "service-worker.js",
  APP_BASE + "ANWAR-SHIELD-ISO3166-1.tsv",
  APP_BASE + "assets/adhan/beautiful-adhan.ogg",
  APP_BASE + "prosody/index.html",
  APP_BASE + "prosody/",
  APP_BASE + "prosody/anwar-prosody-ui.js",
  APP_BASE + "prosody/meters/index.js",
  APP_BASE + "prosody/anwar-prosody-engine.js",
  APP_BASE + "prosody/anwar-prosody-scanner.js",
  APP_BASE + "prosody/anwar-meter-grammar.js",
  APP_BASE + "prosody/anwar-prosody-runtime-learning.js",
  APP_BASE + "prosody/anwar-prosody-learning.js",
  APP_BASE + "prosody/anwar-prosody-mentor.js",
  APP_BASE + "prosody/anwar-prosody-study-ledger.js",
  APP_BASE + "prosody/anwar-prosody-evidence.js",
  APP_BASE + "prosody/anwar-tashkeel.js"
];
const changedFiles = [...new Set(changed.map(outputPathFor).filter(Boolean))];
if (changedFiles.length > 24) {
  throw new Error("Too many changed production assets to verify safely in one release: " + changedFiles.length);
}
const files = [...new Set([...productionProbePaths, ...changedFiles])];

const localHashes = new Map(files.map(outputPath => {
  const repoPath = outputPath === APP_BASE
    ? "index.html"
    : outputPath === APP_BASE + "prosody/"
      ? "prosody/index.html"
      : outputPath.startsWith(APP_BASE)
        ? outputPath.slice(APP_BASE.length)
        : outputPath.slice(1);
  const content = readFileSync(repoPath);
  return [outputPath, createHash("sha256").update(content).digest("hex")];
}));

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
      const canonicalProsodyRoute = outputPath === APP_BASE + "prosody/";
      const canonicalHomeRoute = outputPath === APP_BASE;
      if (
        (canonicalProsodyRoute || canonicalHomeRoute) &&
        currentUrl.pathname !== initialUrl.pathname
      ) {
        return {
          path: outputPath,
          status: response.status,
          matched: false,
          error: canonicalHomeRoute
            ? "original-notebook-route-redirected"
            : "canonical-prosody-route-redirected",
          finalPath: currentUrl.pathname
        };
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
