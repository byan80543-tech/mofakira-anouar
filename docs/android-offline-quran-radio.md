# إذاعة أنوار المحلية

## Scope

The native Android radio is a local Quran broadcast, not an internet stream.
The initial catalogue is limited to five Moroccan reciters, led by الحاج عبد الرحمن
بنموسى. The first usable release does **not** wait for one reciter to have a
complete mushaf.

A single individually approved and hash-verified surah is enough to appear in
the radio. The broadcast queue combines available surahs from different
Moroccan reciters, sorts them by surah number, and selects one recording for
each surah (reader priority breaks duplicates). As more recordings are added,
the queue grows until it covers all 114 surahs. Any current partial queue loops
continuously; missing surahs are shown as not yet included.

## User-facing presentation

The app shows a single native radio identity:
- **إذاعة أنوار المحلية للقرآن الكريم**
- **يُتلى آناء الليل وأطراف النهار**

It does not show external websites, archive/provider names, source URLs, or a file/source browser. It does not expose the bundled audio clips as a user-managed file collection. The user sees and controls the radio station; source clips remain implementation details.

## Local clip architecture

Approved recordings are shipped as app assets under quran-library/audio/. At runtime the catalog selects the approved clips, verifies their SHA-256, and copies them into the app-private filesDir/quran-library/bundled/<reciter-id>/ area. Playback reads only those verified private files through the native Media3 service. No clip is imported from the phone, indexed into shared storage, or exposed through a file picker. The station builds one continuous queue from available clips, follows Quran surah order, and repeats the current partial queue.

## Playback boundary

- The home radio launcher opens the native offline-radio surface.
- The shared Android MediaSession remains the background playback owner.
- The player accepts only app-private, hash-verified Quran files beneath
  filesDir/quran-library/bundled/<reciter-id>/.
- Both the UI and MediaSession validate each media item.
- The Media3 data-source wrapper rejects network, content-provider and
  non-catalogued file URIs before opening a source.
- Radio playback has no station URL, HTTP data source, remote catalogue lookup,
  or network availability check.
- The app's Internet permission remains for the independently verified app
  updater; it is not a radio playback capability.

## Incremental recording catalogue

Each reciter may contribute any number of surahs from 1 to 114. A track is
eligible independently when:
- its reciter is in the Moroccan catalogue;
- the reciter's recording status is approved and its evidence reference exists;
- that track has a unique safe asset path, SHA-256, individual license field,
  and individual rights-evidence reference;
- the audio asset is bundled under quran-library/audio/ and passes hash
  verification before being copied into app-private storage.

The radio does not require 114 tracks from one reciter. It combines the
approved tracks of all catalogue reciters. If two readers have the same surah,
the lower catalogue priority is selected deterministically. The normal Quran
library may still present each approved reader's individual surahs separately.

## Moroccan recording leads

The Moroccan Ministry of Habous records a collection containing twenty
complete Moroccan Quran khatmas, with seventeen reciters each recording a full
mushaf in Warsh; the oldest named reciter is الحاج عبد الرحمان بنموسى. Public
catalogue pages also list 114 recitations attributed to Benmoussa. These are
useful archive leads for sourcing individual surahs and completing the radio
gradually; the catalogue itself does not embed remote URLs or stream from them.

No audio is added merely because it can be streamed or downloaded from a public
page. Each bundled recording must have its source and usage basis recorded
alongside its individual asset metadata. The implementation remains local-only
after installation.

## Research references for the first audio pack

- Moroccan Ministry of Habous: the national collection of twenty Moroccan
  khatmas and the seventeen reciters, including Benmoussa:
  https://www.habous.gov.ma/التعليم-العتيق/32-أنشطة-أمير-المؤمنين.html?start=150
- Public Benmoussa catalogue listing 114 Warsh recitations:
  https://www.allahservants.com/en/listen/abderrahman-benmoussa
- Historical 60-cassette archive description:
  https://www.rudraveena.org/theBlog/oriental-traditional-music.blogspot.com/2018/05/haj-abderrahman-ben-moussa-1908-1997.html

These are discovery and provenance leads. The actual audio files must be checked
for completeness, recording identity, quality, and the terms attached to their
source before being copied into the bundled assets. Public streaming or download
availability is not treated as proof of permission to redistribute inside an APK.

## Current implementation status

The local-only MediaSession boundary, per-track admission rule, mixed-reciter
queue builder, partial queue repeat behavior, and radio UI are implemented on
the feature branch. The current catalogue still contains reader metadata only
and no bundled audio tracks, so the first approved local clips must still be
bundled before the radio can produce sound. The UI now accepts the first approved surah and
does not wait for a complete mushaf.

## Acceptance checks before merge

1. Build Debug, Release and Hardened variants.
2. Run JVM tests and Android instrumentation on a supported emulator.
3. Assert that every network URI and external content URI is rejected at both
   MediaSession and DataSource boundaries.
4. Verify that one approved surah is accepted; a missing per-track evidence
   reference, hash, safe asset path, or Moroccan reciter identity is rejected.
5. Verify that different reciters can contribute disjoint surahs to one
   ordered queue, and duplicate surahs are resolved deterministically.
6. Under airplane mode, play the available partial queue, transition between
   surahs, repeat the queue, pause/resume, use headset controls, continue in
   background, and restore the encrypted queue after process recreation.
7. Measure APK and private-storage size as audio assets are added; confirm the
   adhan service and its bundled recording remain unchanged.
