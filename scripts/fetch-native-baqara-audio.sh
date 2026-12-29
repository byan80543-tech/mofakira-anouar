#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "\${BASH_SOURCE[0]}")/.." && pwd)"
DEST="$ROOT/android/app/src/main/assets/quran-library/audio/abdelrahman-benmoussa/002.mp3"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT
mkdir -p "$(dirname "$DEST")"

if ! command -v ffmpeg >/dev/null 2>&1 || ! command -v ffprobe >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update
    sudo apt-get install --yes ffmpeg
  else
    echo "ffmpeg and ffprobe are required to prepare the bundled Quran recording." >&2
    exit 1
  fi
fi

SOURCE_FILE="\${BAQARA_AUDIO_SOURCE:-}"
if [[ -z "$SOURCE_FILE" ]]; then
  SOURCE_FILE="$WORK_DIR/source.mp3"
  DOWNLOADED=false
  SOURCE_URLS=(
    "https://download.tvquran.com/download/recitations/243/187/002.mp3"
    "https://ia800608.us.archive.org/31/items/alfirdwsiy1433_gmail_46799767979696767967469644696496799201706/002.mp3"
  )
  for SOURCE_URL in "\${SOURCE_URLS[@]}"; do
    echo "Downloading the full Baqarah recording from the selected reciter library..."
    if curl --fail --location --retry 2 --retry-all-errors --connect-timeout 20 \
      --max-time 2400 --user-agent 'Mofakira-Anouar-Android/1.0' \
      --output "$SOURCE_FILE" "$SOURCE_URL"; then
      if ffprobe -v error -show_entries format=duration \
        -of default=noprint_wrappers=1:nokey=1 "$SOURCE_FILE" >/dev/null 2>&1; then
        DOWNLOADED=true
        break
      fi
    fi
    rm -f "$SOURCE_FILE"
  done
  [[ "$DOWNLOADED" == true ]] || {
    echo "Could not retrieve a valid full-length Baqarah MP3 from either source." >&2
    exit 1
  }
fi

test -s "$SOURCE_FILE"
SOURCE_DURATION="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$SOURCE_FILE")"
awk -v duration="$SOURCE_DURATION" 'BEGIN { exit !(duration >= 8200 && duration <= 8210) }' || {
  echo "Unexpected Baqarah recording duration: \${SOURCE_DURATION}s (expected about 2:16:45)." >&2
  exit 1
}

TEMP_OUTPUT="$WORK_DIR/002.mp3"
ffmpeg -hide_banner -loglevel error -y -i "$SOURCE_FILE" \
  -map 0:a:0 -vn -map_metadata -1 -ac 1 -ar 44100 \
  -c:a libmp3lame -b:a 80k -compression_level 0 \
  -id3v2_version 3 -write_id3v1 1 \
  -metadata title='سورة البقرة' \
  -metadata artist='عبد الرحمن بنموسى' \
  "$TEMP_OUTPUT"

OUTPUT_DURATION="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$TEMP_OUTPUT")"
OUTPUT_CODEC="$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of default=noprint_wrappers=1:nokey=1 "$TEMP_OUTPUT")"
OUTPUT_CHANNELS="$(ffprobe -v error -select_streams a:0 -show_entries stream=channels -of default=noprint_wrappers=1:nokey=1 "$TEMP_OUTPUT")"
[[ "$OUTPUT_CODEC" == "mp3" && "$OUTPUT_CHANNELS" == "1" ]] || {
  echo "Prepared Quran file failed MP3/mono validation." >&2
  exit 1
}
awk -v duration="$OUTPUT_DURATION" 'BEGIN { exit !(duration >= 8200 && duration <= 8210) }' || {
  echo "Prepared Quran file duration changed unexpectedly: \${OUTPUT_DURATION}s." >&2
  exit 1
}
ffmpeg -hide_banner -loglevel error -i "$TEMP_OUTPUT" -f null -

install -m 0644 "$TEMP_OUTPUT" "$DEST.tmp"
mv -f "$DEST.tmp" "$DEST"

BYTES="$(stat -c '%s' "$DEST")"
SHA256="$(sha256sum "$DEST" | awk '{print $1}')"
echo "Bundled Baqarah audio: \${BYTES} bytes; duration \${OUTPUT_DURATION}s; SHA-256 \${SHA256}."
if [[ -n "\${GITHUB_STEP_SUMMARY:-}" ]]; then
  {
    echo '### Offline Quran audio asset'
    echo '- Surah: Al-Baqarah (002)'
    echo '- Reciter: Abdulrahman Benmoussa'
    echo '- Playback mode: bundled APK asset; no runtime network access'
    echo "- Duration: \${OUTPUT_DURATION}s"
    echo "- File size: \${BYTES} bytes"
    echo "- SHA-256: \${SHA256}"
  } >> "$GITHUB_STEP_SUMMARY"
fi
