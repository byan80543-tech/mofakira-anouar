package com.anwar.mofakira

import android.media.AudioAttributes
import android.media.MediaPlayer
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.anwar.mofakira.playback.VoiceCache
import com.anwar.mofakira.playback.VoiceCatalog
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeAdhanAudioInstrumentedTest {
    @Test
    fun apkContainsAndCanPlayTheFullRecordedAdhan() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val recording = requireNotNull(
            VoiceCache.cachedFile(context, VoiceCatalog.LOCAL_VOICE_KEY)
        ) { "The verified local adhan recording must be present in APK assets." }

        assertEquals("The original full recording must be bundled unchanged.", 1_229_032L, recording.length())

        val player = MediaPlayer()
        try {
            player.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            player.setVolume(0f, 0f)
            player.setDataSource(recording.absolutePath)
            player.prepare()

            assertTrue(
                "The bundled recording should decode to its full approximately 2:34 duration.",
                player.duration in 150_000..160_000
            )

            player.start()
            assertTrue("MediaPlayer must enter real playback, not just post a notification.", player.isPlaying)
        } finally {
            runCatching { if (player.isPlaying) player.stop() }
            player.release()
        }
    }
}
