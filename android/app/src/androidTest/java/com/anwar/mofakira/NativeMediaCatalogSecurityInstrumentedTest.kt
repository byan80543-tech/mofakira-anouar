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
    fun oneApprovedSurahIsEnoughAndDifferentRecitersCanCompleteTheQueue() {
        fun track(id: String, surah: Int) = OfflineQuranTrack(
            id = id,
            surahNumber = surah,
            assetPath = "quran-library/audio/$id.mp3",
            sha256 = "a".repeat(64),
            license = "Approved local redistribution",
            rightsEvidence = "recording-evidence-$id"
        )
        fun reciter(
            id: String,
            name: String,
            priority: Int,
            tracks: List<OfflineQuranTrack>,
            status: RecordingRightsStatus = RecordingRightsStatus.APPROVED,
            evidence: String = "reciter-evidence-$id"
        ) = OfflineQuranReciter(
            id = id,
            name = name,
            countryCode = "MA",
            countryName = "المغرب",
            priority = priority,
            narration = "ورش عن نافع",
            style = "الترتيل المغربي",
            rightsStatus = status,
            rightsEvidence = evidence,
            tracks = tracks
        )

        val benmoussa = reciter(
            "abdelrahman-benmoussa",
            "عبد الرحمن بنموسى",
            1,
            listOf(track("benmoussa-fatiha", 1), track("benmoussa-baqara", 2))
        )
        val secondReader = reciter(
            "reader-two",
            "قارئ مغربي آخر",
            2,
            listOf(track("reader-two-baqara", 2), track("reader-two-imran", 3))
        )

        assertTrue(OfflineQuranCatalog.isApprovedTrack(benmoussa, benmoussa.tracks.first()))
        assertFalse(OfflineQuranCatalog.isApprovedCompleteMushaf(benmoussa))

        val queue = OfflineQuranCatalog.approvedBroadcastTracks(listOf(benmoussa, secondReader))
        assertEquals(listOf(1, 2, 3), queue.map { it.track.surahNumber })
        assertEquals(
            listOf("abdelrahman-benmoussa", "abdelrahman-benmoussa", "reader-two"),
            queue.map { it.reciter.id }
        )
        assertEquals(3, queue.size)
    }

    @Test
    fun aTrackWithoutItsOwnRightsEvidenceCannotJoinTheBroadcast() {
        val track = OfflineQuranTrack(
            id = "track-one",
            surahNumber = 1,
            assetPath = "quran-library/audio/track-one.mp3",
            sha256 = "a".repeat(64),
            license = "Approved local redistribution",
            rightsEvidence = ""
        )
        val reciter = OfflineQuranReciter(
            id = "abdelrahman-benmoussa",
            name = "عبد الرحمن بنموسى",
            countryCode = "MA",
            countryName = "المغرب",
            priority = 1,
            narration = "ورش عن نافع",
            style = "الترتيل المغربي",
            rightsStatus = RecordingRightsStatus.APPROVED,
            rightsEvidence = "reciter-evidence",
            tracks = listOf(track)
        )
        assertFalse(OfflineQuranCatalog.isApprovedTrack(reciter, track))
        assertTrue(OfflineQuranCatalog.approvedBroadcastTracks(listOf(reciter)).isEmpty())
    }

    @Test
    fun everyBroadcastEntryPassesItsIndividualRecordingChecks() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val reciters = OfflineQuranCatalog.load(context)
        val queue = OfflineQuranCatalog.approvedBroadcastTracks(reciters)
        assertEquals(queue.size, queue.map { it.track.surahNumber }.distinct().size)
        queue.forEach { entry ->
            assertTrue(OfflineQuranCatalog.isApprovedTrack(entry.reciter, entry.track))
        }
    }
}
