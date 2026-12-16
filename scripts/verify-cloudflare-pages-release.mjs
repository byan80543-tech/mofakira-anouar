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

const ROOT_RUNTIME_ASSETS = new Set([
  "index.html", "features.html", "origin-manifest.json", "manifest.webmanifest",
  "ANWAR-SHIELD-ISO3166-1.tsv",
  "adhkar-management.js", "adhkar-page-theme.js", "anwar-behavior-sentinel.js",
  "anwar-bird-clicks.js", "anwar-i18n.js", "anwar-shield-3d.js",
  "anwar-tool-center.js", "anwarx-export.js", "api-gateway-config.js",
  "app-core.js", "click-guard.js", "editor-dom-sanitizer.js",
  "editor-writing-intelligence.js", "floating-panels.js", "ibtihalat-radio.js",
  "inline-ribbon-panels.js", "local-prayer-engine.js", "local-speech-privacy.js",
  "official-adhkar.js", "origin-shield.js", "paper-vault.js", "poetry-dictation.js",
  "prayer-times.js", "protective-adhkar.js", "service-worker.js",
  "tasbih-controller.js", "toolbar-back-navigation.js", "twa-native-bridge.js",
  "update-notice-v2.js", "vault-crypto.js", "vault-device-unlock.js", "vault-storage.js",
  "anwar-i18n.css", "anwar-tool-center.css", "anwarx-export.css", "floating-panels.css",
  "ibtihalat-radio.css", "origin-shield.css", "paper-vault.css",
  "prayer-card-design.css", "update-notice-v2.css",
  "file_0000000027d082129d4c7e071d715655.png",
  "file_00000000670481f4ad879246afe6bae2.png",
  "icon-144.jpg", "icon-192.jpg", "icon-192.png", "icon-192.svg",
  "icon-512.png", "icon-512.svg", "icon-anwar.svg", "icon.svg"
]);
const NESTED_RUNTIME_ASSETS = new Set([
  "assets/bloom-closed.svg", "assets/bloom-open.svg", "assets/royal-rose-closed.svg",
  "assets/royal-rose-open.svg", "assets/tasbih-backdrop.svg", "assets/tasbih-medallion.svg",
  "assets/tasbih-mosque-emblem.svg", "assets/tasbih-tulip-garden.avif",
  "assets/tulip-cutout.svg", "assets/adhan/beautiful-adhan.ogg",
  "vendor/jspdf.umd.min.js", "vendor/praytime.js",
  "vendor/JSPDF-LICENSE.txt", "vendor/PRAYTIME-LICENSE.txt",
  "prosody/index.html",
  "prosody/anwar-basit-qafiya.js", "prosody/anwar-linguistic-library.js",
  "prosody/anwar-meter-grammar.js", "prosody/anwar-poem-input.js",
  "prosody/anwar-poem-layout.js", "prosody/anwar-poem-text.js",
  "prosody/anwar-prosody-change-challenge.js", "prosody/anwar-prosody-clock.js",
  "prosody/anwar-prosody-engine.js", "prosody/anwar-prosody-evidence.js",
  "prosody/anwar-prosody-foot-vocalization.js", "prosody/anwar-prosody-game-atlas.js",
  "prosody/anwar-prosody-glossary.js", "prosody/anwar-prosody-jigsaw.js",
  "prosody/anwar-prosody-learning.js", "prosody/anwar-prosody-letter-learning.js",
  "prosody/anwar-prosody-matrix.js", "prosody/anwar-prosody-mentor.js",
  "prosody/anwar-prosody-meter-challenge.js", "prosody/anwar-prosody-meter-changes.js",
  "prosody/anwar-prosody-network-model.js", "prosody/anwar-prosody-normalization.js",
  "prosody/anwar-prosody-quiz.js", "prosody/anwar-prosody-runtime-learning.js",
  "prosody/anwar-prosody-scanner.js", "prosody/anwar-prosody-study-ledger.js",
  "prosody/anwar-prosody-symbols.js", "prosody/anwar-prosody-tashkeel-bridge.js",
  "prosody/anwar-prosody-ui.js", "prosody/anwar-prosody-voices.js",
  "prosody/anwar-tashkeel.js",
  "prosody/meters/basit.js", "prosody/meters/hazaj.js", "prosody/meters/index.js",
  "prosody/meters/kamil.js", "prosody/meters/khafif.js", "prosody/meters/madid.js",
  "prosody/meters/mudari.js", "prosody/meters/mujtath.js", "prosody/meters/munsarih.js",
  "prosody/meters/muqtadib.js", "prosody/meters/mutadarik.js",
  "prosody/meters/mutaqarib.js", "prosody/meters/primitives.js",
  "prosody/meters/rajaz.js", "prosody/meters/ramal.js", "prosody/meters/saree.js",
  "prosody/meters/tawil.js", "prosody/meters/wafir.js"
]);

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
  if (["robots.txt", "sitemap.xml", "privacy-security.html", "privacy-security.json", "innovation.html"].includes(repoPath)) {
    return "/" + repoPath;
  }
  if (ROOT_RUNTIME_ASSETS.has(repoPath)) return APP_BASE + repoPath;
  if (NESTED_RUNTIME_ASSETS.has(repoPath)) return APP_BASE + repoPath;
  return null;
}

// Always probe the entry page and the complete local prosody module graph.
// These are user-facing routes and must remain reachable even when their files
// were not part of the latest commit's diff.
const productionProbePaths = [
  "/innovation.html",
  "/features.html",
  "/features.html",
  APP_BASE,
  APP_BASE + "index.html",
  APP_BASE + "features.html",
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
