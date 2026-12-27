package com.anwar.mofakira.playback

import android.media.AudioManager

internal enum class NativeAdhanAudioFocusAction {
    GAIN,
    PAUSE,
    DUCK,
    STOP,
    IGNORE
}

/** Maps Android audio-focus callbacks to the playback action required by the adhan service. */
internal object NativeAdhanAudioFocusPolicy {
    fun action(change: Int): NativeAdhanAudioFocusAction = when (change) {
        AudioManager.AUDIOFOCUS_GAIN -> NativeAdhanAudioFocusAction.GAIN
        AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> NativeAdhanAudioFocusAction.PAUSE
        AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> NativeAdhanAudioFocusAction.DUCK
        AudioManager.AUDIOFOCUS_LOSS -> NativeAdhanAudioFocusAction.STOP
        else -> NativeAdhanAudioFocusAction.IGNORE
    }

    fun isGranted(result: Int): Boolean =
        result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
}
