package com.anwar.mofakira

import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaRedirectPolicy
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import com.anwar.mofakira.playback.RecordingRightsStatus
import java.io.File
import java.net.URL
import java.security.MessageDigest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Runtime checks for the media perimeter; tests do not open network connections. */
@RunWith(AndroidJUnit4::class)
class NativeMediaCatalogSecurityInstrumentedTest {
    private val approvedRadio = "https://asmaki.ma:8000/radio.mp3"

    @Test
    fun bundledQuranMetadataAndFixedRadioLabelRemainAvailableOffline() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val reciters = OfflineQuranCatalog.load(context)
        assertEquals(1, reciters.size)
        assertEquals("abdelrahman-benmoussa", reciters.first().id)
        assertEquals("عبد الرحمن بن موسى", reciters.first().name)
        assertEquals("MA", reciters.first().countryCode)
        assertEquals(RecordingRightsStatus.APPROVED, reciters.first().rightsStatus)
        assertTrue(reciters.first().rightsEvidence.isNotBlank())

        val stations = NativeMediaCatalog.offlineStations()
        assertEquals(1, stations.size)
        assertEquals(approvedRadio, stations.single().url)
        assertTrue(NativeMediaCatalog.isAllowedLiveRadioUrl(stations.single().url))
    }

    @Test
    fun onlyTheExplicitRadioOriginMayOpenNetworkAudio() {
        assertTrue(NativeMediaCatalog.isAllowedLiveRadioUrl(approvedRadio))
        val rejected = listOf(
            "http://asmaki.ma:8000/radio.mp3",
            "https://asmaki.ma/radio.mp3",
            "https://asmaki.ma:8443/radio.mp3",
            "https://asmaki.ma:8000/radio.mp3?token=external",
            "https://user@asmaki.ma:8000/radio.mp3",
            "https://asmaki.ma:8000/radio.mp3#fragment",
            "https://asmaki.ma:8000/live",
            "https://asmaki.ma:8000/admin",
            "https://mp3quran.net/radios/live",
            "https://server8.mp3quran.net/afs/001.mp3",
            "https://media.way2quran.com/recitation.mp3",
            "https://archive.org/download/lesson.mp3",
            "https://evil.example/audio.mp3",
            "https://asmaki.ma.evil.example:8000/radio.mp3"
        )
        rejected.forEach { assertFalse("Unexpected network audio origin: $it",
            NativeMediaCatalog.isAllowedLiveRadioUrl(it)) }
    }

    @Test
    fun redirectsCannotLeaveTheApprovedRadioHostOrPort() {
        val source = URL(approvedRadio)
        val samePath = NativeMediaRedirectPolicy.resolveRedirect(source, "/radio.mp3")
        assertNull("The stream endpoint must not redirect, even within its host", samePath)

        val rejected = listOf(
            "https://evil.example/audio.mp3",
            "https://server8.mp3quran.net/afs/001.mp3",
            "http://asmaki.ma:8000/live",
            "https://asmaki.ma:8443/live",
            "https://asmaki.ma:8000/live?token=x",
            "//evil.example/audio.mp3"
        )
        rejected.forEach { location ->
            assertNull("Redirect escaped the media perimeter: $location",
                NativeMediaRedirectPolicy.resolveRedirect(source, location))
        }
        assertNull(NativeMediaRedirectPolicy.resolveRedirect(source, null))
    }

    @Test
    fun localPlaybackAcceptsOnlyBundledPrivateAssetsAndCorrectMediaRole() {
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
            assertEquals("offline-quran:test-reciter:sample", bundledItem.mediaId)
            assertTrue(
                "MediaItem must retain its local configuration URI",
                bundledItem.localConfiguration != null
            )
            assertEquals("file", bundledItem.localConfiguration?.uri?.scheme)
            assertTrue(
                "Rejected bundled MediaItem: id=${bundledItem.mediaId}, uri=${bundledItem.localConfiguration?.uri}, uriAllowed=${OfflineQuranPlaybackPolicy.isAllowed(bundledItem.localConfiguration?.uri?.toString().orEmpty(), context)}",
                OfflineQuranPlaybackPolicy.isAllowedMediaItem(bundledItem, context)
            )

            val wrongLocalRole = MediaItem.Builder()
                .setMediaId("lesson:external")
                .setUri(Uri.fromFile(localTrack))
                .build()
            assertFalse(OfflineQuranPlaybackPolicy.isAllowedMediaItem(wrongLocalRole, context))

            val radioItem = MediaItem.Builder()
                .setMediaId("radio:$approvedRadio")
                .setUri(approvedRadio)
                .build()
            assertTrue(OfflineQuranPlaybackPolicy.isAllowedMediaItem(radioItem, context))

            val wrongRemoteRole = MediaItem.Builder()
                .setMediaId("lesson:external")
                .setUri(approvedRadio)
                .build()
            assertFalse(OfflineQuranPlaybackPolicy.isAllowedMediaItem(wrongRemoteRole, context))
        } finally {
            localTrack.delete()
            oldDownload.delete()
            outsideTrack.delete()
        }
    }

    @Test
    fun everyBundledQuranTrackIsRightsApprovedAndMatchesItsSha256() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val reciters = OfflineQuranCatalog.load(context)
        assertTrue(reciters.isNotEmpty())
        reciters.forEach { reciter ->
            reciter.tracks.forEach { track ->
                assertEquals(RecordingRightsStatus.APPROVED, reciter.rightsStatus)
                assertTrue("Missing reciter rights evidence: ${reciter.id}", reciter.rightsEvidence.isNotBlank())
                assertTrue("Missing track license: ${track.id}", track.license.isNotBlank())
                assertTrue("Missing track rights evidence: ${track.id}", track.rightsEvidence.isNotBlank())
                assertTrue("Unsafe bundled asset path: ${track.assetPath}",
                    OfflineQuranCatalog.isSafeBundledAudioPath(track.assetPath))
                val digest = MessageDigest.getInstance("SHA-256")
                context.assets.open(track.assetPath).use { input ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        digest.update(buffer, 0, count)
                    }
                }
                val actualSha256 = digest.digest().joinToString("") { "%02x".format(it) }
                assertEquals("Bundled audio hash mismatch for ${track.id}", track.sha256, actualSha256)
            }
        }
    }
}
