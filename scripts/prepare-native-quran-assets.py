#!/usr/bin/env python3
"""Fetch a small selection from the Archive.org Quran.com.co CC0-labelled item.

Only selected MP3 entries are extracted through HTTP range requests; the full
multi-gigabyte ZIPs are not downloaded. Playback in the installed app is local.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import sys
from pathlib import Path
from remotezip import RemoteZip

ARCHIVE_ITEM = "https://archive.org/details/Quran.com.co"
ARCHIVE_DOWNLOAD = "https://archive.org/download/Quran.com.co/"

SURAH_NAMES = [
    "الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف",
    "الأنفال", "التوبة", "يونس", "هود", "يوسف", "الرعد", "إبراهيم", "الحجر",
    "النحل", "الإسراء", "الكهف", "مريم", "طه", "الأنبياء", "الحج", "المؤمنون",
    "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم", "لقمان",
    "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر",
    "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح",
    "الحجرات", "ق", "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة",
    "الحديد", "المجادلة", "الحشر", "الممتحنة", "الصف", "الجمعة", "المنافقون",
    "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج", "نوح",
    "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ",
    "النازعات", "عبس", "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج",
    "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد", "الشمس", "الليل", "الضحى",
    "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات",
    "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون",
    "الكوثر", "الكافرون", "النصر", "المسد", "الإخلاص", "الفلق", "الناس"
]

RECITERS = [
    {
        "id": "hussary_warsh",
        "short": "الحصري",
        "name": "الشيخ محمود خليل الحصري",
        "narration": "ورش عن نافع",
        "style": "المرتّل",
        "zip": "Quran.com.co.MahmoudKhalilAlHussary-Warsh128Kbps.zip",
        "surahs": [1, 18, 36, 55, 56, 67, *range(78, 115)],
    },
    {
        "id": "abdulbasit_mujawwad",
        "short": "عبد الباسط",
        "name": "الشيخ عبد الباسط عبد الصمد",
        "narration": "حفص عن عاصم",
        "style": "المجوّد",
        "zip": "Quran.com.co.AbdulbasitAbdulsamadMojawwad-128Kbps.zip",
        "surahs": [1, 18, 36, 55, 67, 112, 113, 114],
    },
    {
        "id": "minshawi_tartil",
        "short": "المنشاوي",
        "name": "الشيخ محمد صديق المنشاوي",
        "narration": "حفص عن عاصم",
        "style": "المرتّل",
        "zip": "Quran.com.co.MohammedSiddiqAlMinshawi-Tartil-128Kbps.zip",
        "surahs": [1, 18, 36, 55, 67, 112, 113, 114],
    },
]

LICENSE_LABEL = "CC0 1.0 Universal (declared on the Archive.org item page)"
MAX_TRACK_BYTES = 80 * 1024 * 1024


def surah_number_from_filename(name: str) -> int | None:
    stem = Path(name).stem.lower()
    match = re.match(r"^\s*0*(\d{1,3})(?:\D|$)", stem)
    if match:
        number = int(match.group(1))
        if 1 <= number <= 114:
            return number
    match = re.search(r"(?:surah|sura|chapter)[\s._-]*0*(\d{1,3})(?:\D|$)", stem)
    if match:
        number = int(match.group(1))
        if 1 <= number <= 114:
            return number
    aliases = {
        1: ("al-fatiha", "alfatiha", "fatiha"),
        18: ("al-kahf", "alkahf", "kahf"),
        36: ("ya-seen", "yaseen", "yasin", "ya-sin"),
        55: ("ar-rahman", "arrahman", "rahman"),
        56: ("al-waqia", "alwaqia", "waqia", "waqiah"),
        67: ("al-mulk", "almulk", "mulk"),
    }
    compact = re.sub(r"[^a-z0-9]", "", stem)
    for number, variants in aliases.items():
        if any(re.sub(r"[^a-z0-9]", "", item) in compact for item in variants):
            return number
    return None


def copy_verified_entry(zip_file: RemoteZip, entry_name: str, target: Path) -> tuple[int, str]:
    target.parent.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    written = 0
    temporary = target.with_suffix(target.suffix + ".part")
    try:
        with zip_file.open(entry_name) as source, temporary.open("wb") as output:
            while True:
                block = source.read(1024 * 1024)
                if not block:
                    break
                written += len(block)
                if written > MAX_TRACK_BYTES:
                    raise RuntimeError(f"Selected Quran track is unexpectedly large: {entry_name}")
                digest.update(block)
                output.write(block)
            output.flush()
            os.fsync(output.fileno())
        if written < 4_000:
            raise RuntimeError(f"Selected Quran track is empty or truncated: {entry_name}")
        temporary.replace(target)
        return written, digest.hexdigest()
    finally:
        if temporary.exists():
            temporary.unlink()


def choose_entries(names: list[str], requested: list[int]) -> dict[int, str]:
    candidates: dict[int, list[str]] = {}
    for name in names:
        if name.endswith("/") or Path(name).suffix.lower() != ".mp3":
            continue
        number = surah_number_from_filename(Path(name).name)
        if number is not None:
            candidates.setdefault(number, []).append(name)
    chosen: dict[int, str] = {}
    for number in requested:
        options = candidates.get(number, [])
        if not options:
            raise RuntimeError(
                f"Archive ZIP has no whole-surah MP3 for Surah {number} "
                f"({SURAH_NAMES[number - 1]}). Sample entries: {names[:30]}"
            )
        options.sort(key=lambda item: (len(Path(item).name), len(item), item.lower()))
        chosen[number] = options[0]
    return chosen


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: prepare-native-quran-assets.py <output-assets-directory>")
    output_root = Path(sys.argv[1]).resolve()
    quran_root = output_root / "quran"
    if quran_root.exists():
        shutil.rmtree(quran_root)
    quran_root.mkdir(parents=True, exist_ok=True)

    catalog_tracks = []
    notice_lines = [
        "مكتبة القرآن المحلية — مفكرة أنوار",
        f"Archive item: {ARCHIVE_ITEM}",
        f"License label: {LICENSE_LABEL}",
        "The source item declares CC0 1.0 Universal in its Usage metadata.",
        "Selected MP3 entries are kept unmodified and embedded in the Android APK.",
        "The installed application does not contact Archive.org or any stream endpoint during Quran playback.",
        "",
    ]

    for reciter in RECITERS:
        zip_url = ARCHIVE_DOWNLOAD + reciter["zip"]
        print(f"Inspecting remote ZIP by HTTP range: {reciter['zip']}", flush=True)
        with RemoteZip(zip_url) as archive:
            names = archive.namelist()
            selected = choose_entries(names, reciter["surahs"])
            for number, entry_name in sorted(selected.items()):
                output_file = quran_root / reciter["id"] / f"{number:03d}.mp3"
                size, sha256 = copy_verified_entry(archive, entry_name, output_file)
                asset_path = f"quran/{reciter['id']}/{number:03d}.mp3"
                catalog_tracks.append({
                    "id": f"{reciter['id']}_{number:03d}",
                    "reciterId": reciter["id"],
                    "reciterShortName": reciter["short"],
                    "reciterLabel": f"{reciter['name']} — {reciter['narration']} · {reciter['style']}",
                    "narration": reciter["narration"],
                    "surahNumber": number,
                    "surahName": SURAH_NAMES[number - 1],
                    "assetPath": asset_path,
                    "sizeBytes": size,
                    "sha256": sha256,
                    "license": LICENSE_LABEL,
                    "sourceItem": ARCHIVE_ITEM,
                    "sourceZip": reciter["zip"],
                    "sourceEntry": entry_name,
                })
                print(
                    f"Added {reciter['short']} / {number:03d} {SURAH_NAMES[number - 1]} "
                    f"{size:,} bytes sha256={sha256}",
                    flush=True
                )
                notice_lines.append(
                    f"{reciter['name']} | {reciter['narration']} | "
                    f"{number:03d} {SURAH_NAMES[number - 1]} | {entry_name}"
                )

    if not catalog_tracks:
        raise RuntimeError("No local Quran tracks were extracted.")
    catalog = {
        "schemaVersion": 1,
        "sourceItem": ARCHIVE_ITEM,
        "license": LICENSE_LABEL,
        "tracks": catalog_tracks,
    }
    (quran_root / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )
    (quran_root / "SOURCES.txt").write_text("\n".join(notice_lines) + "\n", encoding="utf-8")
    total_bytes = sum(item["sizeBytes"] for item in catalog_tracks)
    print(f"Prepared {len(catalog_tracks)} local Quran tracks ({total_bytes:,} bytes total).", flush=True)


if __name__ == "__main__":
    main()
