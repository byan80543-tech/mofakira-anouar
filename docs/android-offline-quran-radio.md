# إذاعة أنوار المحلية

## Scope

The native Android radio is a local Quran broadcast, not an internet stream.
The initial catalogue contains up to five Moroccan reciters, led by الحاج عبد الرحمن بنموسى.
The first usable release does not wait for one reciter to have a complete mushaf.

The player starts with any valid local surahs discovered in the bundled assets.
The queue combines available surahs from different reciters, sorts them by surah
number, and selects one recording for each surah (reader priority breaks duplicates).
As more recordings are added to the app assets, the queue grows. The current partial
queue loops continuously.

## User-facing presentation

The app shows one native radio identity:
- **إذاعة أنوار المحلية للقرآن الكريم**
- **يُتلى آناء الليل وأطراف النهار**

The app does not display external websites, source URLs, archive/provider names,
or a browsable list of source files. Source clips remain implementation details.

## Adding audio files

Place files under the matching reader directory in Android assets:

```text
android/app/src/main/assets/quran-library/audio/<reciter-id>/<surah-number>.<extension>
```

Supported extensions and actual container signatures:
- `mp3`: ID3 tag or MPEG audio frame sync.
- `ogg`: OggS container signature.
- `m4a`: ISO Base Media File Format `ftyp` marker.

Use the surah number from 1 to 114. Examples:

```text
quran-library/audio/abdelrahman-benmoussa/001.mp3
quran-library/audio/abdelrahman-benmoussa/002.ogg
quran-library/audio/reader-two/003.m4a
```

The loader discovers filenames automatically without reading large audio files
on the UI thread; no per-surah entry needs to be added to `catalog.json`. When a
recording is selected for playback, a worker checks the file signature, streams
the asset into app-private storage while calculating SHA-256, then recomputes
the copied file's SHA-256 and requires an exact match before it becomes playable.
An explicit expected SHA-256 in a catalogue entry, when present, is checked too.
A file that fails either check is not added to the queue.

Reader metadata (name, Moroccan identity, narration, style and priority) remains
in `catalog.json`. Playback admission does not depend on rights-status, license,
or evidence fields.

## Local clip architecture

At runtime, valid APK assets are copied into the app-private
`filesDir/quran-library/bundled/<reciter-id>/` area. Playback reads only those
verified private files through the native Media3 service. No clip is imported
from the phone, indexed into shared storage, or exposed through a file picker.
The station builds one continuous queue from available clips, follows Quran
surah order, and repeats the current partial queue.

## Playback boundary

- The home radio launcher opens the native offline-radio surface.
- The shared Android MediaSession remains the background playback owner.
- The player accepts only app-private files beneath
  `filesDir/quran-library/bundled/<reciter-id>/`.
- Both the UI and MediaSession validate each media item.
- The Media3 data-source wrapper rejects network, content-provider and
  non-catalogued file URIs before opening a source.
- Radio playback has no station URL, HTTP data source, remote catalogue lookup,
  or network availability check.
- The app's Internet permission remains for the independently verified app
  updater; it is not a radio playback capability.

## Queue behavior

Each reader may contribute any number of surahs from 1 to 114. The radio
combines all discovered valid tracks. If two readers have the same surah,
the lower catalogue priority is selected deterministically. The queue loops
even when it contains only one surah; it does not wait for a complete mushaf.

## Current implementation status

The native station UI, automatic asset discovery, supported-container checks,
SHA-256 verification, private-storage installation, mixed-reciter queue,
partial queue repeat behavior, and local-only MediaSession boundary are
implemented on the feature branch. The repository currently contains the
asset-placement instructions but no real recitation files; the player becomes
audible once those files are added to the asset directories and a new APK is built.

## Acceptance checks

1. Build Debug and Hardened variants.
2. Run JVM tests and Android instrumentation on a supported emulator.
3. Assert that network and external content URIs are rejected at MediaSession
   and DataSource boundaries.
4. Verify that metadata marked `pending_review` does not affect local playback
   admission when a valid bundled track is present.
5. Verify MP3, OGG and M4A signatures are accepted only with matching extensions.
6. Verify corrupted hashes and malformed audio signatures are rejected.
7. Verify automatic discovery, mixed-reader surah ordering, duplicate selection,
   partial queue repeat, MediaSession controls, background playback and
   process restoration.
8. Under airplane mode, play the available local queue and transition between
   surahs; confirm the adhan service and its bundled recording remain unchanged.
