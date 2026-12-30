import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const initScript = readFileSync(
  "SOVEREIGNTY-KIT/tools/cyclonedx-sbom.init.gradle",
  "utf8",
);

const initScriptRepositories = initScript.match(
  /initscript\\s*\\{\\s*repositories\\s*\\{([\\s\\S]*?)\\n\\s*\\}/,
);
assert.ok(initScriptRepositories, "CycloneDX init script must declare initscript repositories");
assert.match(
  initScriptRepositories[1],
  /mavenCentral\\s*\\(\\s*\\)/,
  "CycloneDX runtime dependencies must resolve from Maven Central",
);
assert.match(
  initScriptRepositories[1],
  /gradlePluginPortal\\s*\\(\\s*\\)/,
  "CycloneDX plugin marker must remain resolvable from the Gradle Plugin Portal",
);
assert.match(
  initScript,
  /org\\.cyclonedx\\.bom:org\\.cyclonedx\\.bom\\.gradle\\.plugin:3\\.6\\.1/,
  "CycloneDX Gradle plugin version must remain explicitly pinned",
);
assert.match(
  initScript,
  /failOnUnresolvedDependencies\\s*=\\s*true/,
  "SBOM generation must continue to fail on unresolved dependencies",
);

console.log("PASS: CycloneDX plugin and runtime repositories are configured; plugin version is pinned; unresolved dependencies remain fatal.");
