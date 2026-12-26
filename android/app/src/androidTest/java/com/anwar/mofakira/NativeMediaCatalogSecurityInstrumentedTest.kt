package com.anwar.mofakira

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaRedirectPolicy
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.NativeQuranDownloadManager
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.net.URL

/**
 * Runtime checks for the native media host boundary. These tests do not access
 * the network and can run on the API 35 emulator with airplane mode enabled.
 */
@RunWith(AndroidJUnit4::class)
class NativeMediaCatalogSecurityInstrumentedTest {

    @Test
    fun bundledOfflineCatalogsRemainAvailableWithoutNetworkAccess() {
        val reciters = NativeMediaCatalog.offlineReciters()
        assertTrue("Offline Quran reader catalogue must not be empty", reciters.isNotEmpty())
        assertTrue("Offline Quran reader catalogue must cover all surahs",
            reciters.all { it.availableSurahs == (1..114).toList() })
        assertTrue("Offline reader endpoints must remain HTTPS",
            reciters.all { it.serverUrl.startsWith("https://") })

        val stations = NativeMediaCatalog.offlineStations()
        assertTrue("Offline radio catalogue must retain a visible station", stations.isNotEmpty())
        assertTrue("Offline station URL must remain inside the approved HTTPS boundary",
            stations.all { NativeMediaCatalog.isAllowedMediaUrl(it.url) })
    }

    @Test
    fun approvedNativeAudioProvidersRemainPlayable() {
        val approved = listOf(
            "https://server8.mp3quran.net/afs/001.mp3",
            "https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/001.mp3",
            "https://server11.mp3quran.net/koshi/001.mp3",
            "https://server9.mp3quran.net/omar_warsh/001.mp3",
            "https://server6.mp3quran.net/bl3/Rewayat-Warsh-A-n-Nafi/001.mp3",
            "https://media.way2quran.com/abdel-rahman-benmoussa/warsh-an-nafi/001.mp3",
            "https://asmaki.ma:8000/radio.mp3",
            "https://d1.islamhouse.com/data/ar/ih_sounds/lesson.mp3",
            "https://archive.org/download/Sharh_Wasitiya_1432H/01.mp3",
            "https://sabil-alrashad.com/Home/DownloadAudioFile/36",
            "https://mail.al-badr.net/download/esound/lesson.mp3"
        )

        approved.forEach { url ->
            assertTrue("Expected approved audio URL: $url", NativeMediaCatalog.isAllowedMediaUrl(url))
        }
    }

    @Test
    fun offlineQuranDownloadsAreRestrictedToMp3QuranOwnedHosts() {
        val approved = listOf(
            "https://server8.mp3quran.net/afs/001.mp3",
            "https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/001.mp3",
            "https://server11.mp3quran.net/koshi/001.mp3",
            "https://server9.mp3quran.net/omar_warsh/001.mp3",
            "https://server6.mp3quran.net/bl3/Rewayat-Warsh-A-n-Nafi/001.mp3"
        )
        approved.forEach { url ->
            assertTrue("Expected MP3Quran download host: $url",
                NativeQuranDownloadManager.isDownloadAllowed(url))
        }

        val rejected = listOf(
            "http://server8.mp3quran.net/afs/001.mp3",
            "https://media.way2quran.com/abdel-rahman-benmoussa/warsh-an-nafi/001.mp3",
            "https://mp3quran.net.evil.example/001.mp3",
            "https://evil.example/audio.mp3",
            "https://user@server8.mp3quran.net/afs/001.mp3"
        )
        rejected.forEach { url ->
            assertFalse("Unexpected offline download permission: $url",
                NativeQuranDownloadManager.isDownloadAllowed(url))
        }
    }

    @Test
    fun untrustedHostsAndUnsafeUriFormsAreRejected() {
        val rejected = listOf(
            "http://server8.mp3quran.net/afs/001.mp3",
            "https://evil.example/audio.mp3",
            "https://mp3quran.net.evil.example/audio.mp3",
            "https://archive.org.evil.example/audio.mp3",
            "https://user@server8.mp3quran.net/afs/001.mp3",
            "https://asmaki.ma:8443/radio.mp3",
            "https://server8.mp3quran.net/afs/001.mp3#external-fragment"
        )

        rejected.forEach { url ->
            assertFalse("Expected rejected audio URL: $url", NativeMediaCatalog.isAllowedMediaUrl(url))
        }
    }


    @Test
    fun eachRedirectHopMustRemainInsideTheApprovedHttpsMediaBoundary() {
        val source = URL("https://server8.mp3quran.net/afs/001.mp3")

        val relative = NativeMediaRedirectPolicy.resolveRedirect(source, "../afs/002.mp3")
        assertEquals("https://server8.mp3quran.net/afs/002.mp3", relative?.toString())

        val approvedProvider = NativeMediaRedirectPolicy.resolveRedirect(
            source,
            "https://archive.org/download/recitation/002.mp3"
        )
        assertEquals("https://archive.org/download/recitation/002.mp3", approvedProvider?.toString())

        val rejected = listOf(
            "https://evil.example/audio.mp3",
            "https://mp3quran.net.evil.example/audio.mp3",
            "http://server8.mp3quran.net/afs/002.mp3",
            "ftp://server8.mp3quran.net/afs/002.mp3",
            "https://user@server8.mp3quran.net/afs/002.mp3",
            "https://server8.mp3quran.net/afs/002.mp3#fragment",
            "//evil.example/audio.mp3"
        )
        rejected.forEach { location ->
            assertNull(
                "Redirect target must be rejected: $location",
                NativeMediaRedirectPolicy.resolveRedirect(source, location)
            )
        }

        assertNull(
            "A redirect without Location must be rejected",
            NativeMediaRedirectPolicy.resolveRedirect(source, null)
        )
    }
    @Test
    fun bundledQuranCatalogueStartsWithMoroccanRecitersAndIsRightsGated() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val reciters = OfflineQuranCatalog.load(context)
        assertEquals("abdelrahman-benmoussa", reciters.first().id)
        assertEquals("MA", reciters.first().countryCode)
        assertEquals("tayeb-kahl-aloyoun", reciters[1].id)
        assertTrue(reciters.all { it.tracks.isEmpty() })
        assertTrue(reciters.all { it.rightsEvidence.isBlank() })
    }

    @Test
    fun localPlaybackIsRestrictedToThePrivateQuranLibraryDirectory() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val library = File(context.filesDir, "quran-library/test")
        assertTrue(library.mkdirs() || library.isDirectory)
        val localTrack = File(library, "sample.mp3").apply { writeBytes(byteArrayOf(1, 2, 3)) }
        val outsideTrack = File(context.filesDir, "not-quran/sample.mp3").apply {
            parentFile?.mkdirs()
            writeBytes(byteArrayOf(1, 2, 3))
        }
        try {
            assertTrue(OfflineQuranPlaybackPolicy.isAllowed(localTrack.toURI().toString(), context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed(outsideTrack.toURI().toString(), context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed("file:///etc/passwd", context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed("content://com.example.provider/audio", context))
        } finally {
            localTrack.delete()
            outsideTrack.delete()
        }
    }
}
