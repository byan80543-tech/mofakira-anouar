package com.anwar.mofakira.playback

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.assertFalse
import org.junit.Test

class OfflineQuranCatalogTest {
    private val catalog = """
        {
          "schemaVersion": 1,
          "policy": "bundled-audio-only",
          "reciters": [
            {
              "id": "abdelrahman-benmoussa",
              "name": "عبد الرحمن بن موسى",
              "countryCode": "MA",
              "countryName": "المغرب",
              "priority": 1,
              "rightsStatus": "approved",
              "rightsEvidence": "user-confirmed-original-recording",
              "tracks": []
            }
          ]
        }
    """.trimIndent()

    @Test
    fun catalogueContainsOnlyTheReciterWhoseRecordingWasSubmitted() {
        val reciters = OfflineQuranCatalog.parse(catalog)
        assertEquals(1, reciters.size)
        assertEquals("abdelrahman-benmoussa", reciters.single().id)
        assertEquals("عبد الرحمن بن موسى", reciters.single().name)
        assertEquals(RecordingRightsStatus.APPROVED, reciters.single().rightsStatus)
        assertTrue(reciters.single().rightsEvidence.isNotBlank())
        assertTrue(reciters.single().tracks.isEmpty())
    }

    @Test
    fun unsafeAssetPathsAreRejected() {
        assertTrue(OfflineQuranCatalog.isSafeBundledAudioPath("quran-library/audio/ma/abdelrahman-benmoussa/057-al-hadid.mp3"))
        assertFalse(OfflineQuranCatalog.isSafeBundledAudioPath("../audio/057-al-hadid.mp3"))
        assertFalse(OfflineQuranCatalog.isSafeBundledAudioPath("quran-library/audio/../../private.mp3"))
        assertFalse(OfflineQuranCatalog.isSafeBundledAudioPath("https://example.com/057-al-hadid.mp3"))
        assertFalse(OfflineQuranCatalog.isSafeBundledAudioPath("quran-library/audio/ma/reader/057-al-hadid.wav"))
    }
}
