package com.anwar.mofakira

import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import com.anwar.mofakira.playback.OfflineQuranReciter
import com.anwar.mofakira.playback.OfflineQuranTrack
import com.anwar.mofakira.playback.RecordingRightsStatus
import com.anwar.mofakira.playback.NativeMediaCatalog
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Runtime checks for the local-only audio perimeter; tests never open network connections. */
@RunWith(AndroidJUnit4::class)
class NativeMediaCatalogSecurityInstrumentedTest {
    @Test
    fun bundledQuranMetadataIsMoroccanAndRadioHasNoRemoteStation() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val reciters = OfflineQuranCatalog.load(context)
        assertTrue(reciters.isNotEmpty())
        assertEquals("abdelrahman-benmoussa", reciters.first().id)
        assertTrue("The initial radio catalogue is intentionally limited.", reciters.size <= 5)
        assertTrue("The initial radio identity is Moroccan.", reciters.all { it.countryCode == "MA" })
        assertEquals(114, NativeMediaCatalog.surahNames.size)
        assertTrue(reciters.none(OfflineQuranCatalog::isApprovedCompleteMushaf))
    }

    @Test
    fun allNetworkAudioSchemesAreRejectedAtThePlaybackBoundary() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val rejected = listOf(
            "https://asmaki.ma:8000/radio.mp3",
            "https://mp3quran.net/radios/live",
            "https://server8.mp3quran.net/afs/001.mp3",
            "http://example.org/stream.mp3",
            "ftp://example.org/audio.mp3",
            "content://com.example.provider/audio",
            "file:///etc/passwd"
        )
        rejected.forEach { uri ->
            assertFalse("Unexpected media URI accepted: $uri",
                OfflineQuranPlaybackPolicy.isAllowed(uri, context))
        }

        val remoteRadioItem = MediaItem.Builder()
            .setMediaId("radio:https://asmaki.ma:8000/radio.mp3")
            .setUri("https://asmaki.ma:8000/radio.mp3")
            .build()
        assertFalse(OfflineQuranPlaybackPolicy.isAllowedMediaItem(remoteRadioItem, context))
    }

    @Test
    fun localPlaybackAcceptsOnlyBundledPrivateQuranFilesAndCorrectMediaRole() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val bundledDirectory = File(context.filesDir, "quran-library/bundled/test-reciter")
        assertTrue(bundledDirectory.mkdirs() || bundledDirectory.isDirectory)
        val localTrack = File(bundledDirectory, "sample.mp3")
            .apply { writeBytes(ByteArray(4_096)) }
        val oldDownload = File(context.filesDir, "quran-library/downloads/test-reciter/sample.mp3")
            .apply {
                parentFile?.mkdirs()
                writeBytes(ByteArray(4_096))
            }
        val outsideTrack = File(context.filesDir, "not-quran/sample.mp3").apply {
            parentFile?.mkdirs()
            writeBytes(ByteArray(4_096))
        }
        try {
            assertTrue(OfflineQuranPlaybackPolicy.isAllowed(localTrack.toURI().toString(), context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed(oldDownload.toURI().toString(), context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed(outsideTrack.toURI().toString(), context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed("file:///etc/passwd", context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed("file://untrusted.example/data/audio.mp3", context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed("content://com.example.provider/audio", context))

            val bundledItem = MediaItem.Builder()
                .setMediaId("offline-quran:test-reciter:sample")
                .setUri(Uri.fromFile(localTrack))
                .build()
            assertTrue(OfflineQuranPlaybackPolicy.isAllowedMediaItem(bundledItem, context))

            val wrongLocalRole = MediaItem.Builder()
                .setMediaId("lesson:external")
                .setUri(Uri.fromFile(localTrack))
                .build()
            assertFalse(OfflineQuranPlaybackPolicy.isAllowedMediaItem(wrongLocalRole, context))
        } finally {
            localTrack.delete()
            oldDownload.delete()
            outsideTrack.delete()
        }
    }

    @Test
    fun radioRequiresExactly114SurahsAndDocumentedRights() {
        val tracks = (1..114).map { surah ->
            OfflineQuranTrack(
                id = "track-$surah",
                surahNumber = surah,
                assetPath = "quran-library/audio/abdelrahman-benmoussa/$surah.mp3",
                sha256 = "a".repeat(64),
                license = "Written redistribution permission",
                rightsEvidence = "rights-record-$surah"
            )
        }
        fun reciter(
            status: RecordingRightsStatus = RecordingRightsStatus.APPROVED,
            evidence: String = "permission-record"
        ) = OfflineQuranReciter(
            id = "abdelrahman-benmoussa",
            name = "عبد الرحمن بنموسى",
            countryCode = "MA",
            countryName = "المغرب",
            priority = 1,
            narration = "ورش عن نافع",
            style = "الترتيل المغربي",
            rightsStatus = status,
            rightsEvidence = evidence,
            tracks = tracks
        )

        assertTrue(OfflineQuranCatalog.isApprovedCompleteMushaf(reciter()))
        assertFalse(OfflineQuranCatalog.isApprovedCompleteMushaf(
            reciter().copy(tracks = tracks.dropLast(1))
        ))
        val duplicatedSurah = tracks.dropLast(1) + tracks.last().copy(surahNumber = 113)
        assertFalse(OfflineQuranCatalog.isApprovedCompleteMushaf(
            reciter().copy(tracks = duplicatedSurah)
        ))
        assertFalse(OfflineQuranCatalog.isApprovedCompleteMushaf(
            reciter(status = RecordingRightsStatus.PENDING_REVIEW)
        ))
        assertFalse(OfflineQuranCatalog.isApprovedCompleteMushaf(reciter(evidence = "")))
        assertFalse(OfflineQuranCatalog.isApprovedCompleteMushaf(
            reciter().copy(tracks = tracks.toMutableList().also {
                it[0] = it[0].copy(license = "")
            })
        ))
    }

    @Test
    fun catalogueNeverPromotesUnverifiedRecordingsToTheBroadcastQueue() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        OfflineQuranCatalog.load(context).forEach { reciter ->
            if (reciter.rightsStatus != RecordingRightsStatus.APPROVED) {
                assertFalse(OfflineQuranCatalog.isApprovedCompleteMushaf(reciter))
            }
        }
    }
}
