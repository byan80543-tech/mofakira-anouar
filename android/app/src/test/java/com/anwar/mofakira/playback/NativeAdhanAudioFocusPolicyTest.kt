package com.anwar.mofakira.playback

import android.media.AudioManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeAdhanAudioFocusPolicyTest {
    @Test
    fun focusGainRestoresPlayback() {
        assertEquals(
            NativeAdhanAudioFocusAction.GAIN,
            NativeAdhanAudioFocusPolicy.action(AudioManager.AUDIOFOCUS_GAIN)
        )
    }

    @Test
    fun transientLossPausesPlayback() {
        assertEquals(
            NativeAdhanAudioFocusAction.PAUSE,
            NativeAdhanAudioFocusPolicy.action(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT)
        )
    }

    @Test
    fun duckRequestLowersPlaybackVolume() {
        assertEquals(
            NativeAdhanAudioFocusAction.DUCK,
            NativeAdhanAudioFocusPolicy.action(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK)
        )
    }

    @Test
    fun permanentLossStopsPlayback() {
        assertEquals(
            NativeAdhanAudioFocusAction.STOP,
            NativeAdhanAudioFocusPolicy.action(AudioManager.AUDIOFOCUS_LOSS)
        )
    }

    @Test
    fun unknownFocusEventsAreIgnored() {
        assertEquals(NativeAdhanAudioFocusAction.IGNORE, NativeAdhanAudioFocusPolicy.action(0))
    }

    @Test
    fun playbackStartsOnlyWhenAndroidGrantsFocus() {
        assertTrue(
            NativeAdhanAudioFocusPolicy.isGranted(AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
        )
        assertFalse(
            NativeAdhanAudioFocusPolicy.isGranted(AudioManager.AUDIOFOCUS_REQUEST_FAILED)
        )
    }
}
