package com.anwar.mofakira

import android.graphics.Color

/**
 * One Android-only design language shared by native app screens.
 * Kept intentionally separate from the website palette.
 * Native chrome must use this shared contract; document styling remains user-controlled.
 */
internal object AnwarAndroidPalette {
    val Primary = Color.rgb(48, 91, 108)             // #305B6C
    val PrimaryDark = Color.rgb(35, 67, 79)          // #23434F
    val Secondary = Color.rgb(87, 127, 127)          // #577F7F
    val Tertiary = Color.rgb(109, 134, 153)          // #6D8699
    val Background = Color.rgb(244, 247, 248)        // #F4F7F8
    val Surface = Color.WHITE
    val SurfaceVariant = Color.rgb(231, 238, 241)    // #E7EEF1
    val PrimaryContainer = Color.rgb(218, 233, 237)  // #DAE9ED
    val OnSurface = Color.rgb(31, 43, 49)            // #1F2B31
    val Muted = Color.rgb(100, 116, 125)             // #64747D
    val Outline = Color.rgb(210, 222, 226)           // #D2DEE2
    val Error = Color.rgb(181, 75, 82)               // #B54B52
    val ErrorContainer = Color.rgb(249, 232, 233)    // #F9E8E9
    val Success = Color.rgb(64, 121, 100)            // #407964

    val DarkBackground = Color.rgb(17, 26, 31)       // #111A1F
    val DarkSurface = Color.rgb(27, 39, 45)           // #1B272D
    val DarkSurfaceVariant = Color.rgb(39, 56, 64)    // #273840
    val DarkOnSurface = Color.rgb(229, 238, 241)      // #E5EEF1
    val DarkMuted = Color.rgb(167, 184, 190)          // #A7B8BE
    val DarkOutline = Color.rgb(67, 87, 96)           // #435760
    val DarkPrimary = Color.rgb(158, 195, 207)        // #9EC3CF
}

internal object AnwarUiPreferences {
    const val PREFERENCES_NAME = "anwar_native_notebook_v1"
    const val NIGHT_MODE = "night_mode"
}
