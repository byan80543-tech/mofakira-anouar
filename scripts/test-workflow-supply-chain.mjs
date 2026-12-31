import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workflowDir = path.join(root, '.github', 'workflows');

const PINNED_ACTIONS = Object.freeze({
  'actions/checkout': '3d3c42e5aac5ba805825da76410c181273ba90b1',
  'actions/setup-node': '949feb2413d6458794dcd2491c4babbbce0c15c1',
  'actions/setup-python': '6d4fd22b20465ccc0f7354476588e8df7c9ca0e0',
  'actions/setup-java': 'd1374f8ac74474200d16ef8ecee22c7ae7a51880',
  'actions/cache': '55cc8345863c7cc4c66a329aec7e433d2d1c52a9',
  'actions/upload-artifact': 'cf430e030ddbb5b0abf93d22962f4752f3646cd9',
  'actions/download-artifact': '9000827ccba6bdab643e8b6fd33ac0654aef8333',
  'android-actions/setup-android': 'be39fa834029ff78f1a44aa3bb0819b8fc2bd8fd',
  'gradle/actions/setup-gradle': '8da46b539cd8fe6ab27ca75128919a18d757604c',
  'reactivecircus/android-emulator-runner': 'a421e43855164a8197daf9d8d40fe71c6996bb0d',
  'github/codeql-action/init': '915412ff23e8b7659517e607487dbeae018f2934',
  'github/codeql-action/analyze': '915412ff23e8b7659517e607487dbeae018f2934'
});

const workflowFiles = fs.readdirSync(workflowDir)
  .filter(name => name.endsWith('.yml') || name.endsWith('.yaml'))
  .sort();
assert.ok(workflowFiles.length > 0, 'workflow directory is not empty');

let pinnedCount = 0;
let checkoutCount = 0;

for (const name of workflowFiles) {
  const source = fs.readFileSync(path.join(workflowDir, name), 'utf8');
  assert.match(source, /^permissions:\s*$/m, name + ' must declare explicit workflow permissions');

  const lines = source.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^\s*(?:-\s*)?uses:\s*([^\s#]+)(?:\s+#.*)?$/);
    if (!match) continue;

    const target = match[1];
    const separator = target.lastIndexOf('@');
    assert.ok(separator > 0, name + ' action must use an immutable ref: ' + target);
    const action = target.slice(0, separator);
    const ref = target.slice(separator + 1);
    assert.match(ref, /^[a-f0-9]{40}$/, name + ' action ref must be a full 40-character commit SHA');
    assert.ok(Object.hasOwn(PINNED_ACTIONS, action), name + ' action has no reviewed pin: ' + action);
    assert.equal(ref, PINNED_ACTIONS[action], name + ' action pin drift: ' + action);
    pinnedCount += 1;

    if (action === 'actions/checkout') {
      checkoutCount += 1;
      const indent = lines[i].match(/^\s*/)[0].length;
      const inlineSequenceItem = /^\s*-\s*uses:/.test(lines[i]);
      const stepIndent = inlineSequenceItem ? indent : Math.max(0, indent - 2);
      const withIndent = inlineSequenceItem ? indent + 2 : indent;
      let end = lines.length;
      for (let j = i + 1; j < lines.length; j += 1) {
        if (new RegExp('^ {' + stepIndent + '}-\\s').test(lines[j])) {
          end = j;
          break;
        }
      }
      const block = lines.slice(i, end).join('\n');
      assert.match(block, new RegExp('^ {' + withIndent + '}with:\\s*$', 'm'),
        name + ' checkout with: must be nested at the step-key indentation');
      assert.match(block, new RegExp('^ {' + (withIndent + 2) + '}persist-credentials:\\s*false\\s*$', 'm'),
        name + ' checkout must not persist GitHub credentials');
    }
  }
}

assert.ok(pinnedCount >= 30, 'expected broad action pin coverage; found ' + pinnedCount);
assert.ok(checkoutCount >= 15, 'expected checkout coverage across workflows; found ' + checkoutCount);

const read = name => fs.readFileSync(path.join(workflowDir, name), 'utf8');
const quality = read('quality.yml');
const generator = quality.slice(quality.indexOf('  generate-pwa-icons:'), quality.indexOf('  static-validation:'));
assert.match(generator, /permissions:\n      contents: read/, 'asset generation must be read-only');
assert.doesNotMatch(generator, /contents:\s*write|git\s+push|git\s+commit/, 'asset generation must not receive write access or push');
assert.match(generator, /Pillow==13\.0\.0/, 'image generator dependency must be pinned');
assert.match(generator, /actions\/upload-artifact@[a-f0-9]{40}/, 'generated assets must be uploaded as a CI artifact');
assert.match(quality, /actions\/download-artifact@[a-f0-9]{40}/, 'validation must restore generated assets');
assert.match(quality, /git diff --exit-code -- icon-192\.png icon-512\.png assets\/adhan\/beautiful-adhan\.ogg/,
  'generated files must match the committed release inputs');
assert.match(quality, /node scripts\/test-workflow-supply-chain\.mjs/, 'supply-chain guard must run in CI');
assert.match(quality, /playwright@1\.65\.1/, 'browser security tests must use the reviewed stable Playwright release');
assert.doesNotMatch(quality, /playwright@1\.56\.1/, 'obsolete browser test dependency must be removed');

const androidRelease = read('android-release.yml');
assert.match(androidRelease, /workflow_run:[\s\S]*?Build Anwar Android Companion/,
  'signed Android release must wait for the native Android build and runtime validation');
assert.match(androidRelease, /workflow_run\.conclusion == 'success'/,
  'signed Android release must reject failed Android validation');
assert.match(androidRelease, /workflow_run\.head_branch == 'stable\/native-golden'/,
  'signed Android release must be restricted to the native Golden branch');
assert.match(androidRelease, /workflow_run\.repository\.full_name == github\.repository/);
assert.match(androidRelease, /workflow_run\.head_repository\.full_name == github\.repository/);
assert.match(androidRelease, /workflow_run\.path == '\.github\/workflows\/build-anwar-android\.yml'/);
assert.match(androidRelease, /workflow_run\.workflow_id == 425136865/,
  'signed Android release must trust only the native Android workflow');
assert.doesNotMatch(androidRelease, /Cloudflare|Pages|deploy-cloudflare-pages/,
  'the signed native Android release must be independent of website deployment');
assert.doesNotMatch(androidRelease, /^  push:/m,
  'signed Android release must not publish directly from an unverified push');
assert.match(androidRelease, /:\(exclude\)android\/README\.md/,
  'documentation-only edits must not trigger a duplicate signed APK release');
assert.doesNotMatch(androidRelease, /scripts\/test-\*\.mjs/,
  'test-only edits must not trigger a duplicate signed APK release');
assert.match(androidRelease, /needs:\s*(?:detect-release-changes|\n\s*-\s*detect-release-changes)/,
  'signed Android release must depend on exact source-change detection');
assert.match(androidRelease, /workflow_run\.head_sha \|\| github\.sha/,
  'Android release must build the exact commit whose native CI succeeded');
assert.match(androidRelease, /gh api --paginate --slurp[\s\S]*?git merge-base --is-ancestor[\s\S]*?python3 scripts\/android_release_scope\.py/,
  'Android release must gate exact source ancestry and delegate payload detection to the tested scope classifier');
const androidReleaseScope = fs.readFileSync(path.join(root, 'scripts/android_release_scope.py'), 'utf8');
assert.match(androidReleaseScope, /"diff", "--name-only", base, current, "--", \*PRODUCTION_SCOPE_PATHS/,
  'Android release scope must compare the published tag with the verified source commit');
assert.match(androidReleaseScope, /:\(exclude\)android\/README\.md/,
  'documentation-only Android README edits must remain excluded');
assert.match(androidReleaseScope, /TEST_ONLY_PREFIXES[\s\S]*?android\/app\/src\/hardened\/[\s\S]*?android\/app\/src\/testHardened\/[\s\S]*?android\/app\/src\/androidTestHardened\/[\s\S]*?r8-witness-lab\//,
  'the release classifier must isolate hardened witness and test-only source sets');
assert.match(androidReleaseScope, /APPROVED_HARDENED_GRADLE_DIFF/,
  'the classifier must restrict the Gradle exception to the exact hardened asset registration');
const androidGradle = fs.readFileSync(path.join(root, 'android/app/build.gradle.kts'), 'utf8');
for (const contract of [
  'tasks.register<Sync>("syncNativeProsodySources")',
  'tasks.register<Exec>("bundleNativeProsodyEngine")',
  'scripts/build-native-prosody-bundle.mjs',
  'nativeProsodyBundle',
  'assets.srcDir(nativeProsodyBundle)',
  'androidx.javascriptengine:javascriptengine:1.1.1'
]) {
  assert.ok(androidGradle.includes(contract), 'Android must use its isolated native prosody bundle: ' + contract);
}
assert.doesNotMatch(androidGradle, /androidx\.webkit|syncAnwarWebAssets|buildCanonicalPagesArtifact|build-cloudflare-pages\.sh|ANWAR_PAGES_DIST_DIR|src\/main\/assets\/www/,
  'Android Gradle must not build or package the website');
for (const releaseScope of [
  '"android/**"', '"prosody/**"', '"assets/adhan/**"',
  '"official-adhkar.js"', '"anwarx-export.js"', '"vault-crypto.js"',
  '"scripts/build-native-prosody-bundle.mjs"',
  '"scripts/export-native-prosody-clock-catalog.mjs"',
  '"scripts/generate-native-adhkar-catalog.mjs"'
]) {
  assert.ok(androidReleaseScope.includes(releaseScope),
    'Android release classifier must watch the required native input: ' + releaseScope);
}
for (const websiteScope of ["'*.html'", "'*.css'", "'*.webmanifest'", "'workers/**'", "'functions/**'", "'vendor/**'"]) {
  assert.ok(!androidRelease.includes(websiteScope),
    'Android release change detection must not be coupled to website files: ' + websiteScope);
}
const nativeSeparationTest = fs.readFileSync(path.join(root, 'scripts/test-android-native-separation.mjs'), 'utf8');
assert.match(nativeSeparationTest, /createConnectedInstanceAsync/);
assert.match(nativeSeparationTest, /NativeAnouarXActivity/);
assert.match(nativeSeparationTest, /AnwarAndroidPalette/);
assert.match(nativeSeparationTest, /doesNotMatch\(sources\.appGradle/);
const pagesBuilder = fs.readFileSync(path.join(root, 'scripts/build-cloudflare-pages.sh'), 'utf8');
assert.ok(pagesBuilder.includes("prosody/index.html"),
  'the website keeps its own independent prosody page');
assert.ok(pagesBuilder.includes("prosody/meters/index.js"),
  'the website keeps its own independent prosody meter registry');
assert.doesNotMatch(pagesBuilder, /native-editor-bridge\.html|native-editor-bridge\.js/,
  'the obsolete hidden Android bridge page must not be published by the website');

const twaRelease = read('twa-release.yml');
assert.match(twaRelease, /workflow_run:[\s\S]*?Verify Anwar Notebook Cloudflare Pages deployment/,
  'signed TWA release must wait for the exact production Pages deployment verification');
assert.match(twaRelease, /workflow_run\.head_branch == 'main'/,
  'TWA release must be restricted to the verified main-branch deployment');
assert.match(twaRelease, /workflow_run\.repository\.full_name == github\.repository/);
assert.match(twaRelease, /workflow_run\.path == '\.github\/workflows\/deploy-cloudflare-pages\.yml'/);
assert.match(twaRelease, /detect-release-changes:[\s\S]*?signed-release:[\s\S]*?needs: detect-release-changes/,
  'TWA signing is gated by explicit detection of source changes after Pages verification');
assert.match(twaRelease, /ref: \$\{\{ github\.event_name == 'workflow_run' && github\.event\.workflow_run\.head_sha \|\| github\.sha \}\}/,
  'TWA build uses the exact commit whose Pages deployment was verified');
assert.match(twaRelease, /\.\/gradlew --no-daemon --stacktrace assembleRelease/,
  'signed APK generation must stream Gradle output instead of using Bubblewrap buffered execution');
assert.match(twaRelease, /\.\/gradlew --no-daemon --stacktrace bundleRelease/,
  'signed App Bundle generation must stream Gradle output instead of using Bubblewrap buffered execution');
assert.match(twaRelease, /build-tools\/36\.1\.0\/apksigner|BUILD_TOOLS="\$ANDROID_HOME\/build-tools\/36\.1\.0"[\s\S]*?apksigner" sign/,
  'the release APK must be signed explicitly with the verified keystore');
assert.match(twaRelease, /jarsigner -verbose -sigalg SHA256withRSA -digestalg SHA-256/,
  'the release App Bundle must be signed explicitly with Bubblewrap-compatible JAR signature algorithms');
assert.doesNotMatch(twaRelease, /^\s*bubblewrap build\b/m,
  'the production release must not use Bubblewrap CLI buffered Gradle execution');

const mediaStaging = read('media-security-staging.yml');
assert.match(mediaStaging, /github\.event\.pull_request\.base\.repo\.full_name == github\.repository/);
assert.match(mediaStaging, /github\.base_ref == 'main'/);
assert.match(mediaStaging, /github\.head_ref == 'security\/media-src-audit-2026-11-26'/);

const pagesDeploy = read('deploy-cloudflare-pages.yml');
assert.match(pagesDeploy, /github\.event\.workflow_run\.head_branch == 'main'/);
assert.match(pagesDeploy, /github\.event\.workflow_run\.repository\.full_name == github\.repository/);
assert.match(pagesDeploy, /persist-credentials: false/);

const workerDeploy = read('deploy-anwar-api-gateway.yml');
assert.match(workerDeploy, /vars\.ANWAR_API_GATEWAY_PRODUCTION_READY == 'true'/);
assert.match(workerDeploy, /github\.ref == 'refs\/heads\/main'/);

const liveSecurity = read('live-production-security.yml');
assert.match(liveSecurity, /playwright@1\.65\.1/, 'live production browser tests must use the reviewed stable Playwright release');
assert.match(liveSecurity, /github\.event\.workflow_run\.head_branch == 'main'/);
assert.match(liveSecurity, /github\.event\.workflow_run\.repository\.full_name == github\.repository/);

console.log('Workflow security baseline passed: ' + workflowFiles.length +
  ' workflow files, ' + pinnedCount + ' immutable action references, ' +
  checkoutCount + ' credential-free checkouts.');
