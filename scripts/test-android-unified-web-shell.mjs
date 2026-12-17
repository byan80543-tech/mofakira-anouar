import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (path) => readFileSync(resolve(root, path), "utf8");

const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const legacy = read("android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const webIndex = read("index.html");
const webCore = read("app-core.js");
const gradle = read("android/app/build.gradle.kts");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const androidWorkflow = read(".github/workflows/build-anwar-android.yml");
const pagesBuilder = read("scripts/build-cloudflare-pages.sh");

// The production launcher is Android-native. The canonical PWA remains
// bundled as a separate, explicitly reachable compatibility destination.
assert.match(main, /NativeHomeScreen/,
  "Android starts with its native Compose home");
assert.match(main, /onOpenFullExperience = \{ open\(LegacyWebActivity::class\.java\) \}/,
  "the complete canonical PWA remains available as a separate destination");
assert.match(legacy, /WebViewAssetLoader\.Builder\(\)/);
assert.match(legacy, /WebViewClientCompat/);
assert.match(legacy, /appassets\.androidplatform\.net/);
assert.match(legacy, /assets\/www\/index\.html/);
assert.match(legacy, /settings\.allowFileAccess = false/);
assert.match(legacy, /AnwarAdhanBridge/);
assert.match(legacy, /AnwarAndroidBridge/);
assert.match(legacy, /handleAndroidNavigationMessage/);
assert.match(legacy, /"notebook" -> NativeNotebookActivity::class\.java/);
assert.match(legacy, /"services" -> ReligiousGateActivity::class\.java/);
assert.match(webIndex, /id="androidNativeShortcuts"/);
assert.match(webIndex, /id="androidNativeNotebookBtn"/);
assert.match(webIndex, /id="androidNativeServicesBtn"/);
assert.match(webCore, /AnwarAndroidBridge/);
assert.match(webCore, /OPEN_NATIVE_SCREEN/);
assert.match(legacy, /AnwarVaultBridge/);
assert.match(legacy, /AnouarDocumentBridge/);
assert.match(legacy, /setOf\(SITE_ORIGIN\)/);
assert.doesNotMatch(legacy, /mofakira-anouar\.pages\.dev|byan80543-tech\.github\.io/);
assert.match(notebook, /class NativeNotebookActivity/);
assert.match(manifest, /android:name="\.NativeNotebookActivity"/);
assert.match(manifest, /android:name="\.LegacyWebActivity"/);

// Gradle delegates all runtime-file selection to the same reviewed production
// builder used by Cloudflare. This avoids two independent asset allow-lists.
assert.match(gradle, /tasks\.register<Exec>\("buildCanonicalPagesArtifact"\)/);
assert.match(gradle, /scripts\/build-cloudflare-pages\.sh/);
assert.match(gradle, /ANWAR_PAGES_DIST_DIR/);
assert.match(gradle, /tasks\.register<Sync>\("syncAnwarWebAssets"\)/);
assert.match(gradle, /dependsOn\(buildCanonicalPagesArtifact\)/);
assert.match(gradle, /canonicalPagesDist\.map \{ it\.dir\("mofakira-anouar"\) \}/);
assert.match(gradle, /dependsOn\(syncAnwarWebAssets\)/);
assert.doesNotMatch(gradle, /include\("prosody\/\*\.js"\)/,
  "Gradle must not maintain a separate partial prosody asset list");

// Android validation and release packaging must run when the prosody page or
// any of its nested engine/meter modules changes.
assert.ok((androidWorkflow.match(/- "prosody\/\*\*"/g) || []).length >= 2,
  "both pull_request and push filters must include all prosody assets");
assert.match(androidWorkflow, /:app:syncAnwarWebAssets/);
assert.match(androidWorkflow, /test-android-unified-web-shell\.mjs/);
assert.match(pagesBuilder, /prosody\/index\.html/);
assert.match(pagesBuilder, /prosody\/meters\/index\.js/);

// The Gradle sync task creates both directories. Compare their file inventories
// and bytes so a removed, extra, stale, or altered asset fails the build.
const pagesApp = resolve(root, "android/app/build/canonical-pages/mofakira-anouar");
const androidApp = resolve(root, "android/app/src/main/assets/www");
assert.ok(existsSync(pagesApp), "canonical Cloudflare Pages application artifact was not built");
assert.ok(existsSync(androidApp), "Android WebView asset directory was not synchronized");

function inventory(directory) {
  const result = [];
  const visit = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const full = resolve(folder, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) result.push(relative(directory, full).split(sep).join("/"));
      else throw new Error("Unexpected non-file asset entry: " + full);
    }
  };
  visit(directory);
  return result.sort();
}

const pagesFiles = inventory(pagesApp);
const androidFiles = inventory(androidApp);
assert.deepEqual(androidFiles, pagesFiles,
  "Android must contain exactly the canonical Pages app asset set");
for (const path of pagesFiles) {
  const pagesBytes = readFileSync(resolve(pagesApp, path));
  const androidBytes = readFileSync(resolve(androidApp, path));
  assert.deepEqual(androidBytes, pagesBytes,
    "Android asset differs from canonical Pages artifact: " + path);
}

for (const required of [
  "index.html",
  "features.html",
  "app-core.js",
  "api-gateway-config.js",
  "service-worker.js",
  "manifest.webmanifest",
  "assets/adhan/beautiful-adhan.ogg",
  "vendor/jspdf.umd.min.js",
  "prosody/index.html",
  "prosody/native-clock.html",
  "prosody/anwar-prosody-engine.js",
  "prosody/anwar-prosody-qafiya.js",
  "prosody/anwar-prosody-ui.js",
  "prosody/native-editor-bridge.html",
  "prosody/native-editor-bridge.js",
  "prosody/meters/index.js"
]) {
  assert.ok(pagesFiles.includes(required), "canonical Pages application is missing required runtime asset: " + required);
}

console.log(
  "PASS: Android WebView assets are byte-for-byte identical to the Cloudflare Pages application artifact (" +
  pagesFiles.length + " files)."
);
