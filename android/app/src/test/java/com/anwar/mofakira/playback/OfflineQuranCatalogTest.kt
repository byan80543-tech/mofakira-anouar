package com.anwar.mofakira.playback

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OfflineQuranCatalogTest {
    private val catalog = """
        {
          "schemaVersion": 1,
          "policy": "bundled-audio-only",
          "reciters": [
            {
              "id": "tayeb-kahl-aloyoun",
              "name": "الطيب كحل العيون",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 2,
              "narration": "رواية مغربية",
              "style": "الترتيل المغربي الأصيل",
              "rightsStatus": "pending_review",
              "rightsEvidence": "",
              "tracks": []
            },
            {
              "id": "abdelrahman-benmoussa",
              "name": "عبد الرحمن بنموسى",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 1,
              "narration": "ورش عن نافع",
              "style": "القراءة المغربية الأصيلة والوقف الهبطي",
              "rightsStatus": "pending_review",
              "rightsEvidence": "",
              "tracks": []
            },
            {
              "id": "abdelhamid-ihsain",
              "name": "عبد الحميد أحساين",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 3,
              "narration": "ورش عن نافع",
              "style": "الترتيل المغربي",
              "tracks": []
            },
            {
              "id": "mohamed-eltrabi",
              "name": "محمد الترابي",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 4,
              "narration": "قراءة مغربية",
              "style": "القراءة المغربية",
              "tracks": []
            },
            {
              "id": "mohamed-kantaoui",
              "name": "محمد الكنتاوي",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 5,
              "narration": "قراءات مغربية",
              "style": "القراءة المغربية",
              "tracks": []
            }
          ]
        }
    """.trimIndent()

    @Test
    fun moroccanRecitersAreFirstAndOrderedByPriority() {
        val reciters = OfflineQuranCatalog.parse(catalog)
        assertEquals("abdelrahman-benmoussa", reciters.first().id)
        assertEquals("tayeb-kahl-aloyoun", reciters[1].id)
        assertEquals("abdelhamid-ihsain", reciters[2].id)
        assertEquals("mohamed-eltrabi", reciters[3].id)
        assertEquals("mohamed-kantaoui", reciters[4].id)
        assertEquals(5, reciters.size)
        assertTrue(reciters.all { it.countryCode == "MA" })
    }

    @Test
    fun pendingReviewMetadataDoesNotBlockAValidHashPinnedTrack() {
        val hash = "a".repeat(64)
        val json = """
            {
              "schemaVersion": 1,
              "policy": "bundled-audio-only",
              "reciters": [{
                "id": "reader-one",
                "name": "قارئ مغربي",
                "countryCode": "MA",
                "countryName": "المغرب",
                "priority": 1,
                "rightsStatus": "pending_review",
                "rightsEvidence": "",
                "tracks": [{
                  "id": "track-one",
                  "surahNumber": 1,
                  "assetPath": "quran-library/audio/reader-one/001.mp3",
                  "sha256": "$hash"
                }]
              }]
            }
        """.trimIndent()
        val reciter = OfflineQuranCatalog.parse(json).single()
        val track = reciter.tracks.single()
        assertTrue(OfflineQuranCatalog.isValidBundledTrack(reciter, track))
        assertEquals(1, OfflineQuranCatalog.validBroadcastTracks(listOf(reciter)).size)
    }

    @Test
    fun safeAudioPathsAreBoundToReaderAndSupportedContainer() {
        assertTrue(
            OfflineQuranCatalog.isSafeBundledAudioPath(
                "quran-library/audio/reader-one/001.mp3", "reader-one"
            )
        )
        assertTrue(
            OfflineQuranCatalog.isSafeBundledAudioPath(
                "quran-library/audio/reader-one/114.ogg", "reader-one"
            )
        )
        assertFalse(
            OfflineQuranCatalog.isSafeBundledAudioPath(
                "../audio/001.mp3", "reader-one"
            )
        )
        assertFalse(
            OfflineQuranCatalog.isSafeBundledAudioPath(
                "quran-library/audio/../../private.mp3", "reader-one"
            )
        )
        assertFalse(
            OfflineQuranCatalog.isSafeBundledAudioPath(
                "https://example.com/001.mp3", "reader-one"
            )
        )
        assertFalse(
            OfflineQuranCatalog.isSafeBundledAudioPath(
                "quran-library/audio/other-reader/001.mp3", "reader-one"
            )
        )
        assertFalse(
            OfflineQuranCatalog.isSafeBundledAudioPath(
                "quran-library/audio/reader-one/file.wav", "reader-one"
            )
        )
    }

    @Test
    fun dynamicallyDiscoveredTracksCanBeQueuedBeforeTheirBackgroundHashIsComputed() {
        val track = OfflineQuranTrack(
            id = "surah-001-mp3",
            surahNumber = 1,
            assetPath = "quran-library/audio/reader-one/001.mp3",
            sha256 = ""
        )
        val reciter = OfflineQuranReciter(
            id = "reader-one",
            name = "قارئ مغربي",
            countryCode = "MA",
            countryName = "المغرب",
            priority = 1,
            narration = "ورش عن نافع",
            style = "الترتيل المغربي",
            tracks = listOf(track)
        )
        assertTrue(OfflineQuranCatalog.isValidBundledTrack(reciter, track))
        assertEquals(1, OfflineQuranCatalog.validBroadcastTracks(listOf(reciter)).size)
    }

    @Test
    fun supportedAudioHeadersMustMatchTheirExtensions() {
        val mp3 = ByteArray(12).apply {
            this[0] = 'I'.code.toByte()
            this[1] = 'D'.code.toByte()
            this[2] = '3'.code.toByte()
        }
        val ogg = ByteArray(12).apply {
            this[0] = 'O'.code.toByte()
            this[1] = 'g'.code.toByte()
            this[2] = 'g'.code.toByte()
            this[3] = 'S'.code.toByte()
        }
        val m4a = ByteArray(12).apply {
            this[4] = 'f'.code.toByte()
            this[5] = 't'.code.toByte()
            this[6] = 'y'.code.toByte()
            this[7] = 'p'.code.toByte()
        }
        assertTrue(OfflineQuranCatalog.hasSupportedAudioSignature("mp3", mp3))
        assertTrue(OfflineQuranCatalog.hasSupportedAudioSignature("ogg", ogg))
        assertTrue(OfflineQuranCatalog.hasSupportedAudioSignature("m4a", m4a))
        assertFalse(OfflineQuranCatalog.hasSupportedAudioSignature("ogg", mp3))
        assertFalse(OfflineQuranCatalog.hasSupportedAudioSignature("wav", mp3))
    }
}
