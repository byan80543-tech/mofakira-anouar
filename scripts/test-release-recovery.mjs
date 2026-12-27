import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const pages = read('.github/workflows/deploy-cloudflare-pages.yml');
const android = read('.github/workflows/android-release.yml');
const quality = read('.github/workflows/quality.yml');
const identity = read('PROJECT-IDENTITY.md');
const recovery = read('RELEASE-RECOVERY.md');

assert.match(pages, /workflow_run\.head_sha/);
assert.match(pages, /github\.event\.workflow_run\.conclusion == 'success'/);
assert.match(pages, /github\.event\.workflow_run\.head_branch == 'main'/);
assert.match(android, /workflow_dispatch:[\s\S]*?publish:/);
assert.match(android, /github\.event_name == 'workflow_dispatch'/);
assert.match(android, /github\.event\.inputs\.publish == 'true'/);
assert.match(android, /github\.ref == 'refs\/heads\/stable\/native-golden'/);
assert.match(android, /workflow_run:[\s\S]*?Build Anwar Android Companion/,
  'a successful Golden Android validation build must trigger the official signing workflow');
assert.match(android, /github\.event\.workflow_run\.conclusion == 'success'/);
assert.match(android, /github\.event\.workflow_run\.head_branch == 'stable\/native-golden'/);
assert.match(android, /github\.event\.workflow_run\.workflow_id == 425136865/,
  'only the canonical Android build workflow may start publishing');
assert.match(android, /needs\.verify-android-signing\.outputs\.ready == 'true'/);
assert.match(android, /gh api (?:--paginate --slurp )?\"repos\/\$GITHUB_REPOSITORY\/releases\?per_page=100\"/,
  'the release pipeline must discover prior Android releases through the authenticated REST API');
assert.match(android, /select\(\.tag_name \| startswith\(\"android-v\"\)\)/,
  'the signing restore step must select the latest Android release tag');
assert.doesNotMatch(android, /gh release list/,
  'release discovery must not silently treat an unavailable CLI listing as a first release');
assert.match(android, /gh api --paginate --slurp/,
  'all release pages must be inspected before choosing the signing key');
assert.match(android, /gh api \"repos\/\$GITHUB_REPOSITORY\/releases\/tags\/\$LAST_ANDROID_TAG\"/,
  'the selected release metadata must be read directly before restoring its key');
assert.match(android, /jq -r '\.assets\[\]\.name'/,
  'the persistent encrypted signing asset must be verified from the selected release');
assert.doesNotMatch(android, /gh release view|gh release list/,
  'release discovery and asset validation must not rely on the failing CLI list/view path');
assert.match(android, /MessageDigest|sha256sum/);
assert.match(android, /versionCode/);
assert.match(identity, /بيانات نسخة الويب تُحفظ/);
assert.match(identity, /بيانات تطبيق Android الأصلية تُحفظ/);
assert.match(recovery, /لا تستخدم force-push/);
assert.match(recovery, /لا يمكن تثبيت APK أقدم/);
assert.match(recovery, /لا يغيّر إصدار Android المنشور/);
assert.match(recovery, /لا يتراجع عن نشر الويب/);
assert.match(quality, /node scripts\/test-release-recovery\.mjs/);

console.log('Independent release recovery safeguards passed: exact-source Pages gate, Android signing gate, package integrity, isolated rollback procedures and independent data stores.');
