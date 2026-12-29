# Quran text, font, and recitation provenance

This project keeps Quran content local-first. Text, font software, and recorded recitations are separate assets with separate provenance and usage terms. Approval of one asset never clears another.

## Selected path for the offline native app

| Asset | Candidate | Current decision |
| --- | --- | --- |
| Arabic Quran text | Tanzil Quran Text | Suitable for a verbatim bundled copy when its published attribution, link, and notice requirements are kept. Do not alter the text. |
| Arabic Quran typeface | Amiri / Amiri Quran | Suitable candidate for bundling under SIL Open Font License 1.1. Include the license and copyright notice; preserve Reserved Font Name conditions if modifying the font. |
| Moroccan Warsh typeface | King Fahd Complex Warsh font | Strong script/riwaya match for Moroccan reading, but the inspected download page does not state redistribution terms. Do not bundle until the applicable license/permission is confirmed. |
| Quran Foundation APIs | Official Content APIs | Optional integration route requiring developer registration and compliance with the current Developer Terms and content requirements. It is not needed for the offline-only build. |
| Moroccan recitation audio | Benmoussa and other Moroccan readers | Separate per-recording rights review remains mandatory. A public stream or download link is not permission to redistribute an MP3 inside the APK. |

## Tanzil text requirements

Tanzil publishes its Quran text under the notice "Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, License: Creative Commons Attribution 3.0", together with specific terms:

- distribute the text verbatim; changing the text is not allowed by the published terms;
- clearly identify Tanzil Project as the source;
- provide a link to https://tanzil.net so users can track updates;
- retain the copyright/license notice in verbatim copies and reproduce it appropriately in files containing a substantial portion of the text.

The app's Sources/About screen and the bundled asset's accompanying notice must satisfy these requirements. Record the exact downloaded edition, format, download date, and SHA-256. Never normalize, strip marks, replace characters, or silently correct the canonical bundled copy. Any app-specific search/index representation must be derived without changing the canonical text and must not be presented as a replacement for it.

Official references:
- License: https://tanzil.ca/docs/text_license
- Download and terms: https://tanzil.net/pub/download/v1.0/

## Font requirements

### Amiri / Amiri Quran

The Amiri project identifies the font as free and open source under the SIL Open Font License. The font may be bundled with software subject to the OFL conditions. Ship the full OFL text and project attribution with the font asset. Do not sell the font by itself. If modifying a font file, check the OFL Reserved Font Name clause and use a permitted renamed build where required.

References:
- Project and license: https://github.com/aliftype/amiri
- Amiri Quran font/license details: https://fontsource.org/fonts/amiri-quran/about
- OFL text: https://openfontlicense.org/

### King Fahd Complex Warsh font

The official page identifies the Warsh-from-Nafi font, describes its use across the Maghreb and provides a versioned ZIP plus SHA-256. This is a particularly relevant rendering candidate for a Moroccan Warsh experience. However, the page inspected for this record does not itself expose a clear font redistribution license. Keep it out of the APK until the Complex confirms the relevant terms or provides a license that permits app embedding and redistribution.

Reference:
- https://qurancomplex.gov.sa/fonts/warsh

## Quran Foundation API route

Quran Foundation publishes official Content APIs under Developer Terms updated 2026-12-28. The terms permit in-app display of its content but prohibit selling, sublicensing, or redistributing raw content as a dataset or prepackaged content bundle. For offline copies, Content Sync is the only permitted path and must be refreshed at least every seven days when connectivity permits. Recitation audio may be downloaded only at the end user's request (or by an explicit user-enabled setting), kept in app-private storage, credited to Quran Foundation and the reciter, and removed/replaced when required by Content Sync changes or a rights-holder request. Font files and Mushaf images have a separate bundling exception for an active Developer Console account, with Quran Foundation attribution.

This route is not selected for the current radio: the feature is designed around pre-bundled, local-only recordings and no recurring service synchronization. Do not scrape Quran.com, create a build-time Quran Foundation content bundle, or use standard API responses as an offline dataset. If the app later chooses this API route, it must first adopt the Developer Console/account obligations, Content Sync refresh process, and the user-driven audio download lifecycle.

References:
- Developer portal: https://quran.com/devs
- Connected Apps: https://api-docs.quran.foundation/docs/connected-apps/
- Developer Terms of Service (updated 2026-12-28): https://api-docs.quran.foundation/legal/developer-terms/
- General service terms: https://quran.com/terms-and-conditions

## Recitation text alignment

The Benmoussa catalogue entry identifies the recordings as Warsh from Nafi and notes that its own reader displays Hafs text instead. The current offline radio is a surah-level audio queue, not an ayah-synchronized mushaf. Do not show verse highlighting or claim word/ayah alignment until a matching Warsh text source and verified timing metadata are available.

Reference:
- https://www.allahservants.com/en/listen/abderrahman-benmoussa

## Audio rights remain independent

The Moroccan Ministry of Habous has described an archive containing twenty complete Moroccan khatmas, including seventeen reciters who each recorded a complete Warsh mushaf, with الحاج عبد الرحمان بنموسى named as the oldest. This is an important provenance lead, not a redistribution license. Internet Archive likewise warns that it does not guarantee the copyright status of uploaded items; use rights need to be checked on the individual item's metadata and confirmed with the relevant rights holder where unclear.

References:
- Ministry of Habous announcement: https://www.habous.gov.ma/التعليم-العتيق/32-أنشطة-أمير-المؤمنين.html?start=150
- Internet Archive rights guidance: https://archivesupport.zendesk.com/hc/en-us/articles/360014759692-Rights

## Required evidence before adding an asset

For every bundled Quran-related asset, retain:
1. exact asset name, version/edition, source URL, retrieval date, and SHA-256;
2. the applicable license text or written permission and the required attribution;
3. recitation riwaya and reader identity, where applicable;
4. a verification record appropriate to the asset: canonical-text integrity, font rendering/Unicode coverage, or audio identity/quality and file integrity.

The current PR #857 radio implementation remains local-only. This document does not claim that audio files have been cleared or bundled.


## Moroccan recording and neighboring rights review

The Moroccan Decree 2.12.239 defines recording of the Holy Quran to include recording a recitation on magnetic tapes or electronic media, and treats publishing/distribution as making it available to the public through communication and publication channels. Its Article 3 points to conditions applicable to licensing. Moroccan copyright legislation also gives performers and phonogram producers specific authorization rights. Before a historical or broadcast recording is bundled in the app, confirm the applicable authorization and the separate rights of the performer, phonogram producer, and any broadcast/archive owner. Do not infer those permissions from a publicly accessible stream or from the fact that the recording is religious.

This is an internal sourcing gate, not a statement that every existing recording automatically requires the same new permit. For a candidate supplied by a government, broadcaster, archive, family, or rights holder, retain the written permission and exact permitted uses (offline app embedding, copying into an APK, public playback, territories, term, and attribution) in the internal evidence record.

References:
- Moroccan Decree 2.12.239: https://madda.ma/ar/decret-2-12-239
- Moroccan Copyright and Neighboring Rights Law 2.00: https://www.haca.ma/ar/ظهير-شريف-رقم-20-00-1-الصادر-في-9-ذي-القعدة-1420-15-فبراير-2000-بتنفيذ-القانون-رقم-00-2-المتعلق
