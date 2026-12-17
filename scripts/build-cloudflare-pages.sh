#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

DEST="${ANWAR_PAGES_DIST_DIR:-dist}"
case "$DEST" in
  ""|"/"|"."|".." )
    echo "::error::Unsafe Cloudflare Pages output directory."
    exit 1
    ;;
esac

rm -rf -- "$DEST"
mkdir -p "$DEST/mofakira-anouar"

copied_app_files=0
copied_root_files=0
excluded_files=0

while IFS= read -r -d '' file; do
  case "$file" in
    .gitignore|.gitattributes|.nojekyll|_headers|dist/*|node_modules/*|coverage/*|\
    .github/*|workers/*|functions/*|scripts/*|android/*|ANDROID-NATIVE/*|ANDROID-TASBIH/*|\
    ANDROID-PACKAGING-ARCHIVE/*|twa/*|_recovery/*|tests/*|test/*)
      excluded_files=$((excluded_files + 1))
      continue
      ;;
    .well-known/assetlinks.json)
      mkdir -p "$DEST/.well-known"
      cp "$file" "$DEST/$file"
      copied_root_files=$((copied_root_files + 1))
      continue
      ;;
    robots.txt|sitemap.xml|privacy-security.html|privacy-security.json|innovation.html|anouarx.html)
      cp "$file" "$DEST/$file"
      copied_root_files=$((copied_root_files + 1))
      continue
      ;;
    */*)
      # Match only one-level runtime assets plus the explicitly approved deeper
      # meter modules and offline adhan. Never publish fixtures, tests, backups,
      # previews, arbitrary nested files, or documentation.
      case "$file" in
        assets/bloom-closed.svg|assets/bloom-open.svg|assets/royal-rose-closed.svg|\
        assets/royal-rose-open.svg|assets/tasbih-backdrop.svg|assets/tasbih-medallion.svg|\
        assets/tasbih-mosque-emblem.svg|assets/tasbih-tulip-garden.avif|assets/tulip-cutout.svg|\
        assets/adhan/beautiful-adhan.ogg|\
        vendor/jspdf.umd.min.js|vendor/praytime.js|vendor/JSPDF-LICENSE.txt|vendor/PRAYTIME-LICENSE.txt|\
        prosody/index.html|prosody/native-clock.html|prosody/native-editor-bridge.html|prosody/native-editor-bridge.js|prosody/anwar-basit-qafiya.js|prosody/anwar-linguistic-library.js|\
        prosody/anwar-meter-grammar.js|prosody/anwar-poem-input.js|prosody/anwar-poem-layout.js|\
        prosody/anwar-poem-text.js|prosody/anwar-prosody-change-challenge.js|prosody/anwar-prosody-clock.js|\
        prosody/anwar-prosody-engine.js|prosody/anwar-prosody-evidence.js|\
        prosody/anwar-prosody-foot-vocalization.js|prosody/anwar-prosody-game-atlas.js|\
        prosody/anwar-prosody-glossary.js|prosody/anwar-prosody-jigsaw.js|\
        prosody/anwar-prosody-learning.js|prosody/anwar-prosody-letter-learning.js|\
        prosody/anwar-prosody-qafiya.js|\
        prosody/anwar-prosody-matrix.js|prosody/anwar-prosody-mentor.js|\
        prosody/anwar-prosody-meter-challenge.js|prosody/anwar-prosody-meter-changes.js|\
        prosody/anwar-prosody-network-model.js|prosody/anwar-prosody-normalization.js|\
        prosody/anwar-prosody-quiz.js|prosody/anwar-prosody-runtime-learning.js|\
        prosody/anwar-prosody-scanner.js|prosody/anwar-prosody-study-ledger.js|\
        prosody/anwar-prosody-symbols.js|prosody/anwar-prosody-tashkeel-bridge.js|\
        prosody/anwar-prosody-ui.js|prosody/anwar-prosody-voices.js|prosody/anwar-tashkeel.js|\
        prosody/meters/basit.js|prosody/meters/hazaj.js|prosody/meters/index.js|\
        prosody/meters/kamil.js|prosody/meters/khafif.js|prosody/meters/madid.js|\
        prosody/meters/mudari.js|prosody/meters/mujtath.js|prosody/meters/munsarih.js|\
        prosody/meters/muqtadib.js|prosody/meters/mutadarik.js|prosody/meters/mutaqarib.js|\
        prosody/meters/primitives.js|prosody/meters/rajaz.js|prosody/meters/ramal.js|\
        prosody/meters/saree.js|prosody/meters/tawil.js|prosody/meters/wafir.js)
          ;;
        *)
          excluded_files=$((excluded_files + 1))
          continue
          ;;
      esac
      ;;
    *)
      # Root application files have a narrow reviewed filename allowlist.
      case "$file" in
        index.html|features.html|origin-manifest.json|manifest.webmanifest|ANWAR-SHIELD-ISO3166-1.tsv|\
        adhkar-management.js|adhkar-page-theme.js|anwar-behavior-sentinel.js|anwar-bird-clicks.js|\
        anwar-i18n.js|anwar-shield-3d.js|anwar-tool-center.js|anwarx-export.js|\
        api-gateway-config.js|app-core.js|click-guard.js|editor-dom-sanitizer.js|\
        editor-writing-intelligence.js|floating-panels.js|inline-ribbon-panels.js|ibtihalat-radio.js|\
        local-prayer-engine.js|local-speech-privacy.js|official-adhkar.js|origin-shield.js|\
        paper-vault.js|poetry-dictation.js|prayer-times.js|protective-adhkar.js|\
        service-worker.js|tasbih-controller.js|toolbar-back-navigation.js|twa-native-bridge.js|\
        update-notice-v2.js|vault-crypto.js|vault-device-unlock.js|vault-storage.js|\
        anwar-i18n.css|anwar-tool-center.css|anwarx-export.css|floating-panels.css|\
        ibtihalat-radio.css|origin-shield.css|paper-vault.css|prayer-card-design.css|update-notice-v2.css|\
        file_0000000027d082129d4c7e071d715655.png|file_00000000670481f4ad879246afe6bae2.png|\
        icon-144.jpg|icon-192.jpg|icon-192.png|icon-192.svg|icon-512.png|icon-512.svg|icon-anwar.svg|icon.svg)
          ;;
        *)
          excluded_files=$((excluded_files + 1))
          continue
          ;;
      esac
      ;;
  esac

  mkdir -p "$DEST/mofakira-anouar/$(dirname "$file")"
  cp "$file" "$DEST/mofakira-anouar/$file"
  copied_app_files=$((copied_app_files + 1))
done < <(git ls-files -z)

# Keep the features page inside the canonical application artifact for Android
# WebView parity, and publish the same file at the shorter public SEO URL.
test -s "$DEST/mofakira-anouar/features.html"
cp "$DEST/mofakira-anouar/features.html" "$DEST/features.html"
copied_root_files=$((copied_root_files + 1))

# Generate the Cloudflare Pages sitemap from the canonical public URLs.
# The innovation record is the primary project-introduction page; the app,
# features page and privacy statement remain separately discoverable.
cat > "$DEST/sitemap.xml" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://mofakira-anouar.pages.dev/innovation.html</loc>
    <lastmod>2026-12-16</lastmod>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://mofakira-anouar.pages.dev/mofakira-anouar/</loc>
    <lastmod>2026-12-16</lastmod>
  </url>
  <url>
    <loc>https://mofakira-anouar.pages.dev/features.html</loc>
    <lastmod>2026-12-16</lastmod>
  </url>
  <url>
    <loc>https://mofakira-anouar.pages.dev/anouarx.html</loc>
    <lastmod>2026-12-16</lastmod>
    <priority>0.95</priority>
  </url>
  <url>
    <loc>https://mofakira-anouar.pages.dev/privacy-security.html</loc>
    <lastmod>2026-12-16</lastmod>
  </url>
</urlset>
EOF

if [ -f .well-known/assetlinks.json ]; then
  test -s "$DEST/.well-known/assetlinks.json"
  python3 -m json.tool "$DEST/.well-known/assetlinks.json" >/dev/null
  python3 - "$DEST/.well-known/assetlinks.json" <<'PY'
import json
import sys
from pathlib import Path

statements = json.loads(Path(sys.argv[1]).read_text())
assert isinstance(statements, list) and statements, "assetlinks.json must contain at least one statement"
matches = [
    item for item in statements
    if item.get("target", {}).get("namespace") == "android_app"
    and item.get("target", {}).get("package_name") == "com.anwar.mofakira.twa"
]
assert any("delegate_permission/common.handle_all_urls" in item.get("relation", []) for item in matches), "assetlinks.json must authorize the configured TWA URL scope"
assert any("delegate_permission/common.use_as_origin" in item.get("relation", []) for item in matches), "assetlinks.json must authorize the TWA origin for its authenticated postMessage bridge"
for statement in matches:
    fingerprints = statement.get("target", {}).get("sha256_cert_fingerprints", [])
    assert fingerprints and all(len(x) == 95 and x.count(":") == 31 for x in fingerprints), "Invalid SHA-256 signing certificate fingerprint"
PY
fi

# Pages reads _headers from the output root; it must not be placed inside the PWA folder.
test -s _headers
cp _headers "$DEST/_headers"

cat > "$DEST/index.html" <<'EOF'
<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0; url=/mofakira-anouar/">
  <title>مفكرة أنوار</title>
</head>
<body>
  <p><a href="/mofakira-anouar/">افتح مفكرة أنوار</a></p>
</body>
</html>
EOF

APP="$DEST/mofakira-anouar"
for file in index.html app-core.js api-gateway-config.js service-worker.js manifest.webmanifest origin-manifest.json; do
  test -s "$APP/$file"
done
for file in features.html prosody/index.html prosody/native-editor-bridge.html prosody/native-editor-bridge.js prosody/anwar-prosody-engine.js prosody/anwar-prosody-scanner.js prosody/anwar-meter-grammar.js prosody/anwar-prosody-ui.js prosody/anwar-prosody-qafiya.js prosody/anwar-tashkeel.js prosody/anwar-prosody-evidence.js; do
  test -s "$APP/$file"
done
for file in robots.txt sitemap.xml privacy-security.html privacy-security.json innovation.html anouarx.html features.html; do
  test -s "$DEST/$file"
done

python3 -m json.tool "$DEST/privacy-security.json" >/dev/null
python3 -m json.tool "$APP/manifest.webmanifest" >/dev/null
grep -Fq "Sitemap: https://mofakira-anouar.pages.dev/sitemap.xml" "$DEST/robots.txt"
grep -Fq "https://mofakira-anouar.pages.dev/innovation.html" "$DEST/sitemap.xml"
grep -Fq "https://mofakira-anouar.pages.dev/features.html" "$DEST/sitemap.xml"
grep -Fq "https://mofakira-anouar.pages.dev/anouarx.html" "$DEST/sitemap.xml"
grep -Fq '<link rel="canonical" href="https://mofakira-anouar.pages.dev/innovation.html">' "$DEST/innovation.html"

test -s "$DEST/_headers"
grep -q "Content-Security-Policy:" "$DEST/_headers"
grep -q "frame-ancestors 'none'" "$DEST/_headers"
grep -q "X-Content-Type-Options: nosniff" "$DEST/_headers"
grep -q "Strict-Transport-Security: max-age=31536000" "$DEST/_headers"
grep -Fq "https://anwar-api-gateway.byan80543.workers.dev" "$DEST/_headers"
grep -Fq 'globalThis.ANWAR_API_GATEWAY_BASE = "https://anwar-api-gateway.byan80543.workers.dev";' "$APP/api-gateway-config.js"
grep -Fq 'url=/mofakira-anouar/' "$DEST/index.html"

# Repository automation, worker implementation, native projects and recovery sources
# are intentionally not part of the public Pages artifact.
for path in .github workers scripts android ANDROID-NATIVE ANDROID-TASBIH ANDROID-PACKAGING-ARCHIVE twa _recovery tests test; do
  test ! -e "$DEST/$path" || {
    echo "::error::Private or development-only path leaked into the Pages artifact: $path"
    exit 1
  }
done

echo "Cloudflare Pages artifact passed: app_files=$copied_app_files root_files=$copied_root_files excluded_source_files=$excluded_files"
