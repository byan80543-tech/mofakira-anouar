# إذاعة أنوار المحلية

## Scope

The native Android radio is a local Quran broadcast, not an internet stream.
The initial catalogue is limited to five Moroccan reciters, with الحاج عبد الرحمن
بنموسى as the lead identity and Warsh عن نافع as the expected narration for his
catalogue entry.

Each radio programme must be a complete mushaf: exactly 114 distinct surahs,
with no missing or duplicated surah. The playback queue is ordered by surah
number and loops as a continuous broadcast.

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

## Recording admission and rights

A reciter is not broadcast-eligible unless the catalogue records approval for
redistribution, each of the 114 tracks contains its own license and evidence,
each asset path is inside quran-library/audio/, and each SHA-256 is present.
A metadata entry alone never makes a recording playable.

The public catalogue pages for عبد الرحمن بنموسى show a full set of 114
surahs in Warsh, but catalogue availability is not a redistribution license.
The historical cassette packaging includes a reproduction-prohibition notice.
No recitation asset may be bundled until the rightsholder or authorised
custodian provides written permission for inclusion and redistribution.


## Moroccan recording and permission route

The Moroccan Ministry of Habous records that a collection presented by the
Minister contains twenty complete Moroccan Quran khatmas, with seventeen
reciters each recording a full mushaf in Warsh; the oldest named reciter is
الحاج عبد الرحمان بنموسى. This establishes a credible archive lead, not a
licence to copy or redistribute the audio.

The Moroccan legal framework defines recording, publication and distribution
of the Mushaf as regulated operations. The Mohammed VI Foundation for the
Publication of the Holy Quran is the relevant national body for supervision and
licensing. Before using the historical Benmoussa recording, obtain written
authorization that explicitly covers the underlying sound recording and its
inclusion, local storage, and redistribution inside the Anouar application.
Keep any separate rights-holder permission and Foundation authorization in the
recording's evidence file.

Public institutional contact listed by the Foundation:
- Address: زاوية شارع عبد الله ابن ياسين وزقاق ابن زيدون، المحمدية، المغرب
- Telephone: +212 5 23 31 85 10
- Email: fondmed6@gmail.com

No audio is to be added merely because it can be streamed, downloaded, or found
on a public catalogue page.

## Current implementation status

The offline playback boundary, complete-mushaf gate, radio UI route, queue
construction, and local-only Media3 data-source guard are implemented on the
feature branch. The catalogue currently contains reader metadata only:
recording rights remain pending and the tracks list is empty. Therefore the
radio screen correctly reports that the library is awaiting authorised audio;
it must not claim that live Quran broadcasting is already playable.

## Acceptance checks before merge

1. Build Debug, Release and Hardened variants.
2. Run JVM tests and Android instrumentation on a supported emulator.
3. Assert that every network URI and external content URI is rejected at both
   MediaSession and DataSource boundaries.
4. Verify a fixture catalogue with 114 unique tracks is accepted only when
   rights evidence exists; 113 tracks, duplicate surahs, foreign reciters,
   missing hashes, or missing licences are rejected.
5. Under airplane mode, play all 114 surahs in order, verify transition to the
   next surah, repeat at the end, pause/resume, headset controls, background
   playback, process recreation and encrypted queue restoration.
6. Measure APK and private-storage size with the licensed audio pack included;
   no audio asset may be added without an explicit size budget and hash review.
7. Confirm the adhan service and its bundled recording remain unchanged.
