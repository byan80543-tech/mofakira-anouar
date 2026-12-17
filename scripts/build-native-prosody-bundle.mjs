import assert from "node:assert/strict";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const inputRoot = resolve(process.argv[2] ?? "");
const outputRoot = resolve(process.argv[3] ?? "");
assert.ok(process.argv[2] && process.argv[3], "Usage: node scripts/build-native-prosody-bundle.mjs <source-dir> <output-dir>");
assert.ok(statSync(inputRoot).isDirectory(), "Native prosody source directory does not exist.");

const normalizedRoot = join(outputRoot, ".normalized-source");
const outputFile = join(outputRoot, "native-prosody-engine.js");
rmSync(outputRoot, { recursive: true, force: true });
mkdirSync(normalizedRoot, { recursive: true });

function collectJavaScript(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectJavaScript(path) : path.endsWith(".js") ? [path] : [];
  });
}

const sourceFiles = collectJavaScript(inputRoot);
assert.ok(sourceFiles.length > 0, "No canonical prosody JavaScript modules were staged.");
for (const file of sourceFiles) {
  const relativePath = relative(inputRoot, file);
  const destination = join(normalizedRoot, relativePath);
  mkdirSync(dirname(destination), { recursive: true });
  const source = readFileSync(file, "utf8");
  // Version query strings are cache-busters for browser module loading. They
  // do not affect the source identity inside this deterministic Android bundle.
  const normalized = source.replace(
    /(\\b(?:from|import)\\s*["'])([^"']+)(["'])/g,
    (_match, prefix, specifier, suffix) =>
      prefix + specifier.replace(/\\.js\\?[^"'#]+$/, ".js") + suffix
  );
  writeFileSync(destination, normalized, "utf8");
}

const entryPoint = join(normalizedRoot, "native-editor-bridge.js");
assert.ok(statSync(entryPoint).isFile(), "The canonical native prosody entry point is missing.");
mkdirSync(outputRoot, { recursive: true });
const result = spawnSync("npx", [
  "--yes",
  "esbuild@0.25.12",
  entryPoint,
  "--bundle",
  "--format=iife",
  "--platform=browser",
  "--target=es2022",
  "--tree-shaking=true",
  "--minify",
  `--outfile=${outputFile}`
], { stdio: "inherit" });

if (result.error) throw result.error;
assert.equal(result.status, 0, "Pinned esbuild failed to bundle the canonical prosody modules.");
const bundle = readFileSync(outputFile, "utf8");
assert.ok(bundle.length > 20_000, "The generated prosody bundle is unexpectedly small.");
assert.ok(bundle.length <= 4 * 1024 * 1024, "The generated prosody bundle exceeded the safe asset limit.");
assert.match(bundle, /analyzeNativePoem/);
assert.match(bundle, /__ANWAR_NATIVE_RESPONSE/);
console.log(`Native prosody bundle created: ${bundle.length} bytes from ${sourceFiles.length} local source modules.`);
