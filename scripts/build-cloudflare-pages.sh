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
    robots.txt|sitemap.xml|privacy-security.html|privacy-security.json)
      cp "$file" "$DEST/$file"
      copied_root_files=$((copied_root_files + 1))
      continue
      ;;
    */*)
      # Match only one-level runtime assets plus the explicitly approved deeper
      # meter modules and offline adhan. Never publish fixtures, tests, backups,
      # previews, arbitrary nested files, or documentation.
      if [[ "$file" =~ ^assets/[^/]+\.(svg|png|jpg|jpeg|webp|avif)$ ||
            "$file" == "assets/adhan/beautiful-adhan.ogg" ||
            "$file" =~ ^vendor/[^/]+\.js$ ||
            "$file" =~ ^vendor/[^/]+-LICENSE\.txt$ ||
            "$file" == "prosody/index.html" ||
            "$file" =~ ^prosody/[^/]+\.js$ ||
            "$file" =~ ^prosody/meters/[^/]+\.js$ ]]; then
        :
      else
        excluded_files=$((excluded_files + 1))
        continue
      fi
      ;;
    *)
      # Root application files have a narrow reviewed extension/path allowlist.
      case "$file" in
        index.html|features.html|origin-manifest.json|manifest.webmanifest|ANWAR-SHIELD-ISO3166-1.tsv|\
        *.js|*.css|*.png|*.jpg|*.jpeg|*.svg|*.webp|*.avif)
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

# The repository sitemap targets the canonical GitHub Pages site. The
# Cloudflare mirror is a separate deployment origin, so generate its sitemap
# inside the build artifact rather than rewriting the source sitemap.
cat > "$DEST/sitemap.xml" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://mofakira-anouar.pages.dev/mofakira-anouar/</loc>
    <lastmod>2026-12-13</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://mofakira-anouar.pages.dev/privacy-security.html</loc>
    <lastmod>2026-12-13</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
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
for file in prosody/index.html prosody/anwar-prosody-engine.js prosody/anwar-prosody-scanner.js prosody/anwar-meter-grammar.js prosody/anwar-prosody-ui.js prosody/anwar-tashkeel.js prosody/anwar-prosody-evidence.js; do
  test -s "$APP/$file"
done
for file in robots.txt sitemap.xml privacy-security.html privacy-security.json; do
  test -s "$DEST/$file"
done

python3 -m json.tool "$DEST/privacy-security.json" >/dev/null
python3 -m json.tool "$APP/manifest.webmanifest" >/dev/null
grep -Fq "Sitemap: https://mofakira-anouar.pages.dev/sitemap.xml" "$DEST/robots.txt"
grep -Fq "https://mofakira-anouar.pages.dev/privacy-security.html" "$DEST/sitemap.xml"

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
