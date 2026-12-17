package com.anwar.mofakira

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

internal object AnwarPalette {
    val Primary = Color(AnwarAndroidPalette.Primary)
    val PrimaryDark = Color(AnwarAndroidPalette.PrimaryDark)
    val Secondary = Color(AnwarAndroidPalette.Secondary)
    val Tertiary = Color(AnwarAndroidPalette.Tertiary)
    val Background = Color(AnwarAndroidPalette.Background)
    val Surface = Color(AnwarAndroidPalette.Surface)
    val SurfaceVariant = Color(AnwarAndroidPalette.SurfaceVariant)
    val PrimaryContainer = Color(AnwarAndroidPalette.PrimaryContainer)
    val Ink = Color(AnwarAndroidPalette.OnSurface)
    val Muted = Color(AnwarAndroidPalette.Muted)
    val Border = Color(AnwarAndroidPalette.Outline)
    val SoftSurface = Color(AnwarAndroidPalette.SurfaceVariant)
}

@Composable
fun AnwarNativeTheme(content: @Composable () -> Unit) {
    val colors = lightColorScheme(
        primary = AnwarPalette.Primary,
        onPrimary = Color.White,
        primaryContainer = AnwarPalette.PrimaryContainer,
        onPrimaryContainer = AnwarPalette.PrimaryDark,
        secondary = AnwarPalette.Secondary,
        onSecondary = Color.White,
        tertiary = AnwarPalette.Tertiary,
        onTertiary = Color.White,
        background = AnwarPalette.Background,
        onBackground = AnwarPalette.Ink,
        surface = AnwarPalette.Surface,
        onSurface = AnwarPalette.Ink,
        surfaceVariant = AnwarPalette.SurfaceVariant,
        onSurfaceVariant = AnwarPalette.Muted,
        outline = AnwarPalette.Border,
        error = Color(AnwarAndroidPalette.Error),
        errorContainer = Color(AnwarAndroidPalette.ErrorContainer)
    )

    MaterialTheme(
        colorScheme = colors,
        content = content
    )
}
