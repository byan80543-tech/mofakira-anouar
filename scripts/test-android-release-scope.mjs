import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(
  new URL("../.github/workflows/android-release.yml", import.meta.url),
  "utf8"
);
const pushBlock = workflow.match(/^  push:\n([\s\S]*?)(?=^\S|^  \w+:)/m)?.[1] || "";
const dispatchBlock = workflow.match(/^  workflow_dispatch:\s*$/m);

assert.ok(dispatchBlock, "Android release remains manually publishable");
assert.ok(pushBlock.includes("branches: [main]"), "automatic releases are main-only");
for (const path of [
  '"android/**"',
  '"*.js"',
  '"*.css"',
  '"*.html"',
  '"*.json"',
  '"*.webmanifest"',
  '"assets/**"',
  '"vendor/**"'
]) {
  assert.ok(pushBlock.includes(path), "client application changes must remain eligible for Android packaging: " + path);
}
assert.ok(!pushBlock.includes('"workers/**"'),
  "backend Worker changes must not trigger an unrelated Android APK release");
assert.ok(!pushBlock.includes('".github/workflows/android-release.yml"'),
  "editing release policy alone must not publish a new APK");

console.log("Android release scope passed: Android and client assets trigger packaging; API Worker and release-policy-only changes do not.");
