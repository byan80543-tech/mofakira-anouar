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
              "narration": "قيد توثيق الرواية لكل تسجيل",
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
              "rightsStatus": "pending_review",
              "rightsEvidence": "",
              "tracks": []
            },
            {
              "id": "mohamed-eltrabi",
              "name": "محمد الترابي",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 4,
              "narration": "قيد التوثيق",
              "style": "القراءة المغربية",
              "rightsStatus": "pending_review",
              "rightsEvidence": "",
              "tracks": []
            },
            {
              "id": "mohamed-kantaoui",
              "name": "محمد الكنتاوي",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 5,
              "narration": "قيد التوثيق",
              "style": "القراءة المغربية",
              "rightsStatus": "pending_review",
              "rightsEvidence": "",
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
    fun pendingRightsNeverProducePlayableTracks() {
        val reciters = OfflineQuranCatalog.parse(catalog)
        assertTrue(reciters.all { it.rightsStatus == RecordingRightsStatus.PENDING_REVIEW })
        assertTrue(reciters.all { it.tracks.isEmpty() })
        assertFalse(reciters.any {
            it.rightsStatus == RecordingRightsStatus.APPROVED && it.tracks.isNotEmpty()
        })
    }

    @Test
    fun unsafeAssetPathsAreRejected() {
        assertTrue(OfflineQuranCatalog.isSafeBundledAudioPath("quran-library/audio/ma/reader/001.mp3"))
        assertFalse(OfflineQuranCatalog.isSafeBundledAudioPath("../audio/001.mp3"))
        assertFalse(OfflineQuranCatalog.isSafeBundledAudioPath("quran-library/audio/../../private.mp3"))
        assertFalse(OfflineQuranCatalog.isSafeBundledAudioPath("https://example.com/001.mp3"))
    }
}
