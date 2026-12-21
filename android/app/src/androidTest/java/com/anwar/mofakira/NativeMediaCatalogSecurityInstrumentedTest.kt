package com.anwar.mofakira

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.NativeMediaRedirectPolicy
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
    fun approvedNativeAudioProvidersRemainPlayable() {
        val approved = listOf(
            "https://server8.mp3quran.net/afs/001.mp3",
            "https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/001.mp3",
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
}
