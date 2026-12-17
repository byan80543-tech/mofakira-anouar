package com.anwar.mofakira

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

internal object AnwarPalette {
    val Navy = Color(0xFF09264D)
    val Green = Color(0xFF0D3B32)
    val Gold = Color(0xFFC9A96A)
    val Paper = Color(0xFFF7F3EA)
    val Ink = Color(0xFF23303A)
    val Muted = Color(0xFF657078)
    val Border = Color(0xFFE0D8C8)
    val SoftSurface = Color(0xFFFCFAF6)
}

@Composable
fun AnwarNativeTheme(content: @Composable () -> Unit) {
    val colors = lightColorScheme(
        primary = AnwarPalette.Navy,
        onPrimary = Color.White,
        secondary = AnwarPalette.Green,
        onSecondary = Color.White,
        tertiary = AnwarPalette.Gold,
        onTertiary = AnwarPalette.Navy,
        background = AnwarPalette.Paper,
        onBackground = AnwarPalette.Ink,
        surface = Color.White,
        onSurface = AnwarPalette.Ink,
        surfaceVariant = AnwarPalette.SoftSurface,
        onSurfaceVariant = AnwarPalette.Muted,
        outline = AnwarPalette.Border
    )

    MaterialTheme(
        colorScheme = colors,
        content = content
    )
}
