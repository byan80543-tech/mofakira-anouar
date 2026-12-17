import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (path) => readFileSync(resolve(root, path), "utf8");

const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const writing = read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt");
const runtime = read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyRuntime.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const gradle = read("android/app/build.gradle.kts");
const workflow = read(".github/workflows/build-anwar-android.yml");
const pagesBuilder = read("scripts/build-cloudflare-pages.sh");
const legacyActivityPath = resolve(root, "android/app/src/main/java/com/anwar/mofakira/LegacyWebActivity.kt");

// Android contains one native home/editor. No generic activity can render the
// full PWA home behind, underneath or beside the Compose screens.
assert.match(main, /NativeHomeScreen/);
assert.match(main, /NativeWritingActivity::class\.java/);
assert.doesNotMatch(main, /LegacyWebActivity|onOpenFullExperience/);
assert.match(main, /onOpenProsodyClock = \{ open\(NativeProsodyClockActivity::class\.java\) \}/);
assert.match(home, /HomeServiceItem\("ساعة العقارب العروضية"\)/);
assert.match(home, /onOpenProsodyClock\(\)/);
assert.doesNotMatch(home, /LegacyWebActivity|onOpenFullExperience|النسخة الكاملة/);
assert.doesNotMatch(notebook, /LegacyWebActivity/);
assert.doesNotMatch(writing, /LegacyWebActivity/);
assert.ok(!manifest.includes('android:name=".LegacyWebActivity"'));
assert.equal(existsSync(legacyActivityPath), false,
  "the retired full-web activity source must remain deleted");

// The sole WebView is a 1px hidden, origin-restricted bridge for the shared
// meter engine, not a notebook/home UI. It loads the isolated prosody bundle.
assert.match(writing, /visibility = View\.INVISIBLE/);
assert.match(writing, /NativeProsodyRuntime\(this, prosodyWebView\)/);
assert.match(runtime, /WebViewAssetLoader\.Builder\(\)/);
assert.match(runtime, /WebViewCompat\.addWebMessageListener/);
assert.match(runtime, /allowFileAccess = false/);
assert.match(runtime, /allowContentAccess = false/);
assert.match(runtime, /private const val BRIDGE_PATH = "\/assets\/prosody\/native-editor-bridge\.html"/);
assert.match(runtime, /private const val SITE_ORIGIN = "https:\/\/appassets\.androidplatform\.net"/);

// Reuse the exact reviewed Pages build as a source, but copy ONLY the local
// prosody engine bundle into the APK. The PWA index/editor/home are not shipped.
assert.match(gradle, /tasks\.register<Exec>\("buildCanonicalPagesArtifact"\)/);
assert.match(gradle, /scripts\/build-cloudflare-pages\.sh/);
assert.match(gradle, /ANWAR_PAGES_DIST_DIR/);
assert.match(gradle, /tasks\.register<Sync>\("syncAnwarWebAssets"\)/);
assert.match(gradle, /from\(canonicalPagesDist\.map \{ it\.dir\("mofakira-anouar\/prosody"\) \}\)/);
assert.match(gradle, /into\(nativeProsodyAssets\)/);
assert.match(gradle, /dependsOn\(syncAnwarWebAssets\)/);
assert.match(gradle, /tasks\.register<Exec>\("generateNativeAdhkarCatalog"\)/);
assert.match(gradle, /dependsOn\(generateNativeAdhkarCatalog\)/);
assert.doesNotMatch(gradle, /src\/main\/assets\/www|it\.dir\("mofakira-anouar"\)\s*\}/);

// The sync task runs immediately before this check. Assert byte parity for the
// complete prosody folder; stale files, missing meter modules and mismatches fail.
const pagesProsody = resolve(root, "android/app/build/canonical-pages/mofakira-anouar/prosody");
const androidProsody = resolve(root, "android/app/src/main/assets/prosody");
assert.ok(existsSync(pagesProsody), "canonical Pages prosody artifact was not built");
assert.ok(existsSync(androidProsody), "Android prosody bridge bundle was not synchronized");

function inventory(directory) {
  const result = [];
  const visit = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const full = resolve(folder, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) result.push(relative(directory, full).split(sep).join("/"));
      else throw new Error("Unexpected non-file prosody asset: " + full);
    }
  };
  visit(directory);
  return result.sort();
}
const canonicalFiles = inventory(pagesProsody);
const androidFiles = inventory(androidProsody);
assert.deepEqual(androidFiles, canonicalFiles,
  "Android must contain exactly the canonical local prosody engine assets");
for (const relativePath of canonicalFiles) {
  assert.deepEqual(
    readFileSync(resolve(androidProsody, relativePath)),
    readFileSync(resolve(pagesProsody, relativePath)),
    "Android prosody module differs from the reviewed Pages artifact: " + relativePath
  );
}

for (const required of [
  "native-editor-bridge.html",
  "native-editor-bridge.js",
  "anwar-poem-text.js",
  "anwar-prosody-runtime-learning.js",
  "anwar-prosody-qafiya.js",
  "anwar-prosody-tashkeel-bridge.js",
  "anwar-prosody-engine.js"
]) {
  assert.ok(canonicalFiles.includes(required),
    "canonical prosody bundle is missing required module: " + required);
}
assert.ok(!existsSync(resolve(root, "android/app/src/main/assets/www/index.html")),
  "the old PWA homepage must not be copied into Android assets");
assert.match(workflow, /node scripts\/test-android-unified-web-shell\.mjs/);
assert.match(workflow, /:app:syncAnwarWebAssets/);
assert.match(pagesBuilder, /prosody\/index\.html/);

console.log(
  "PASS: Android has a single native home/editor and embeds only the canonical offline prosody engine (" +
  canonicalFiles.length + " files); the legacy PWA homepage is not packaged."
);
