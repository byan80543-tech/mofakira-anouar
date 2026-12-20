package com.anwar.mofakira

import android.graphics.Color

/**
 * One Android-only design language shared by native app screens.
 * Kept intentionally separate from the website palette.
 * Native chrome must use this shared contract; document styling remains user-controlled.
 */
internal object AnwarAndroidPalette {
    val Primary = Color.rgb(40, 90, 80)                  // #285A50
    val PrimaryDark = Color.rgb(29, 68, 60)              // #1D443C
    val Secondary = Color.rgb(63, 118, 104)             // #3F7668
    val Tertiary = Color.rgb(184, 137, 53)              // #B88935
    val Background = Color.rgb(244, 247, 244)           // #F4F7F4
    val Surface = Color.WHITE
    val SurfaceVariant = Color.rgb(225, 238, 232)      // #E1EEE8
    val PrimaryContainer = Color.rgb(212, 231, 222)    // #D4E7DE
    val OnSurface = Color.rgb(32, 37, 33)              // #202521
    val Muted = Color.rgb(92, 110, 101)               // #5C6E65
    val Outline = Color.rgb(211, 224, 216)             // #D3E0D8
    val Error = Color.rgb(165, 66, 66)                // #A54242
    val ErrorContainer = Color.rgb(249, 233, 231)      // #F9E9E7
    val Success = Color.rgb(53, 116, 87)              // #357457

    val DarkBackground = Color.rgb(17, 25, 22)         // #111916
    val DarkSurface = Color.rgb(27, 37, 32)            // #1B2520
    val DarkSurfaceVariant = Color.rgb(39, 59, 50)     // #273B32
    val DarkOnSurface = Color.rgb(242, 245, 241)       // #F2F5F1
    val DarkMuted = Color.rgb(175, 192, 181)          // #AFC0B5
    val DarkOutline = Color.rgb(70, 91, 79)             // #465B4F
    val DarkPrimary = Color.rgb(168, 201, 185)         // #A8C9B9
}

internal object AnwarUiPreferences {
    const val PREFERENCES_NAME = "anwar_native_notebook_v1"
    const val NIGHT_MODE = "night_mode"
}
