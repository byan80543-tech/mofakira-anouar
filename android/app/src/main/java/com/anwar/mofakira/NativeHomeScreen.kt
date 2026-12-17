package com.anwar.mofakira

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val HomeNavy = AnwarPalette.Primary
private val HomeBlue = AnwarPalette.Primary
private val HomeGold = AnwarPalette.Tertiary
private val HomeBorder = AnwarPalette.Border
private val HomeSearch = AnwarPalette.SurfaceVariant
private val HomeHint = AnwarPalette.Muted

@Composable
fun NativeHomeScreen(
    onOpenNotebook: () -> Unit,
    onOpenPrayer: () -> Unit,
    onOpenRadio: () -> Unit,
    onOpenQuran: () -> Unit,
    onOpenLessons: () -> Unit,
    onOpenTasbih: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenPdfLibrary: () -> Unit,
    onOpenProsodyClock: () -> Unit,
    onOpenNativeWriting: () -> Unit,
    onOpenToolCenter: () -> Unit
) {
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var selectedCategory by rememberSaveable { mutableStateOf("الكل") }
    var servicesExpanded by rememberSaveable { mutableStateOf(false) }
    var darkMode by rememberSaveable { mutableStateOf(false) }

    val accent = AnwarPalette.Primary
    val pageBackground = if (darkMode) Color(AnwarAndroidPalette.DarkBackground) else AnwarPalette.Background
    val mainText = if (darkMode) Color(AnwarAndroidPalette.DarkOnSurface) else AnwarPalette.Ink
    val mutedText = if (darkMode) Color(AnwarAndroidPalette.DarkMuted) else HomeHint
    val searchBackground = if (darkMode) Color(AnwarAndroidPalette.DarkSurfaceVariant) else HomeSearch
    val controlBorder = if (darkMode) Color(AnwarAndroidPalette.DarkOutline) else HomeBorder
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(pageBackground)
        ) {
            NativeMemoTopBar(
                darkMode = darkMode,
                onToggleDarkMode = { darkMode = !darkMode },
                onOpenRadio = onOpenRadio,
                onOpenArchive = onOpenPdfLibrary,
                servicesExpanded = servicesExpanded,
                onToggleServices = { servicesExpanded = !servicesExpanded },
                onDismissServices = { servicesExpanded = false },
                onOpenPrayer = onOpenPrayer,
                onOpenQuran = onOpenQuran,
                onOpenLessons = onOpenLessons,
                onOpenTasbih = onOpenTasbih,
                onOpenAdhkar = onOpenAdhkar,
                onOpenPdfLibrary = onOpenPdfLibrary,
                onOpenProsodyClock = onOpenProsodyClock,
                onOpenNotebook = onOpenNotebook,
                onOpenToolCenter = onOpenToolCenter
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(horizontal = 16.dp)
            ) {
                Spacer(Modifier.height(3.dp))

                Spacer(Modifier.height(4.dp))

                HomeSearchField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    background = searchBackground,
                    border = controlBorder,
                    textColor = mainText,
                    hintColor = mutedText,
                    accent = accent
                )

                Spacer(Modifier.height(9.dp))

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    listOf("الكل", "قصائد", "نصوص", "أفكار", "المثبتة").forEach { category ->
                        HomeCategoryChip(
                            label = category,
                            selected = selectedCategory == category,
                            accent = accent,
                            border = controlBorder,
                            textColor = mainText,
                            onClick = { selectedCategory = category }
                        )
                    }
                }

                Spacer(Modifier.height(9.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(bottom = 8.dp),
                    contentAlignment = Alignment.TopCenter
                ) {
                    val emptyMessage = when {
                        searchQuery.isNotBlank() -> "لا توجد نتيجة مطابقة للبحث"
                        selectedCategory != "الكل" -> "لا توجد أعمال في هذا التصنيف بعد"
                        else -> "لا شيء هنا بعد"
                    }
                    Text(
                        modifier = Modifier.padding(top = 32.dp),
                        text = emptyMessage,
                        color = mutedText,
                        fontSize = 19.sp,
                        fontWeight = FontWeight.Normal,
                        textAlign = TextAlign.Center
                    )
                }
            }

            Button(
                onClick = onOpenNativeWriting,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .height(42.dp),
                shape = RoundedCornerShape(13.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = accent,
                    contentColor = Color.White
                ),
                elevation = ButtonDefaults.buttonElevation(
                    defaultElevation = 0.dp,
                    pressedElevation = 2.dp
                )
            ) {
                Text(
                    text = "+ عمل جديد",
                    fontSize = 19.sp,
                    fontWeight = FontWeight.Medium
                )
            }

            Spacer(Modifier.height(10.dp))
        }
    }
}

@Composable
private fun NativeMemoTopBar(
    darkMode: Boolean,
    onToggleDarkMode: () -> Unit,
    onOpenRadio: () -> Unit,
    onOpenArchive: () -> Unit,
    servicesExpanded: Boolean,
    onToggleServices: () -> Unit,
    onDismissServices: () -> Unit,
    onOpenPrayer: () -> Unit,
    onOpenQuran: () -> Unit,
    onOpenLessons: () -> Unit,
    onOpenTasbih: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenPdfLibrary: () -> Unit,
    onOpenProsodyClock: () -> Unit,
    onOpenNotebook: () -> Unit,
    onOpenToolCenter: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(54.dp)
            .background(HomeNavy)
    ) {
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    HomeHeaderAction(
                        glyph = if (darkMode) HomeGlyph.MOON else HomeGlyph.SUN,
                        label = if (darkMode) "الوضع النهاري" else "الوضع الليلي",
                        onClick = onToggleDarkMode
                    )
                    HomeHeaderAction(
                        glyph = HomeGlyph.RADIO,
                        label = "تشغيل الإذاعة مباشرة",
                        onClick = onOpenRadio
                    )
                    HomeHeaderAction(
                        glyph = HomeGlyph.ARCHIVE,
                        label = "مكتبة الأرشيف",
                        onClick = onOpenArchive
                    )
                    Box {
                        HomeHeaderAction(
                            glyph = HomeGlyph.TOOLS,
                            label = "الخدمات والأدوات",
                            onClick = onToggleServices
                        )
                        DropdownMenu(
                            expanded = servicesExpanded,
                            onDismissRequest = onDismissServices
                        ) {
                            HomeServiceItem("مواقيت الصلاة والأذان") {
                                onDismissServices()
                                onOpenPrayer()
                            }
                            HomeServiceItem("القرآن الكريم") {
                                onDismissServices()
                                onOpenQuran()
                            }
                            HomeServiceItem("الإذاعات المباشرة") {
                                onDismissServices()
                                onOpenRadio()
                            }
                            HomeServiceItem("الدروس والمحاضرات") {
                                onDismissServices()
                                onOpenLessons()
                            }
                            HomeServiceItem("السبحة") {
                                onDismissServices()
                                onOpenTasbih()
                            }
                            HomeServiceItem("أذكار التحصين") {
                                onDismissServices()
                                onOpenAdhkar()
                            }
                            HomeServiceItem("مكتبة أنوار الأصلية") {
                                onDismissServices()
                                onOpenPdfLibrary()
                            }
                            HomeServiceItem("ساعة العقارب العروضية") {
                                onDismissServices()
                                onOpenProsodyClock()
                            }
                            HomeServiceItem("الخزنة المحلية") {
                                onDismissServices()
                                onOpenNotebook()
                            }
                            HomeServiceItem("مركز أدوات أنوار") {
                                onDismissServices()
                                onOpenToolCenter()
                            }
                        }
                    }
                }

                Spacer(Modifier.weight(1f))

                Surface(
                    shape = RoundedCornerShape(17.dp),
                    color = Color.White.copy(alpha = 0.08f),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.14f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp)
                    ) {
                        Surface(
                            modifier = Modifier.size(29.dp),
                            shape = CircleShape,
                            color = Color.White.copy(alpha = 0.12f)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                HomeGlyphIcon(
                                    glyph = HomeGlyph.PEN,
                                    tint = HomeGold,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                        Text(
                            text = "مفكرة أنوار",
                            color = Color.White,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1
                        )
                    }
                }

                Spacer(Modifier.weight(1f))

                HomeHeaderAction(
                    glyph = HomeGlyph.LOCK,
                    label = "الخزنة المحلية",
                    onClick = onOpenNotebook
                )
            }
        }
    }
}

@Composable
private fun HomeHeaderAction(
    glyph: HomeGlyph,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .size(36.dp)
            .semantics { contentDescription = label }
            .clickable(onClick = onClick),
        shape = CircleShape,
        color = Color.White.copy(alpha = 0.10f),
        border = BorderStroke(0.8.dp, Color.White.copy(alpha = 0.18f))
    ) {
        Box(contentAlignment = Alignment.Center) {
            HomeGlyphIcon(glyph, Color.White, Modifier.size(20.dp))
        }
    }
}

private enum class HomeGlyph {
    PALETTE, SUN, MOON, RADIO, ARCHIVE, LOCK, FLOWER, PEN, TOOLS
}

@Composable
private fun HomeHeaderAction(
    glyph: HomeGlyph,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .size(width = 39.dp, height = 39.dp)
            .semantics { contentDescription = label }
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(11.dp),
        color = Color.White.copy(alpha = 0.10f),
        border = BorderStroke(1.dp, HomeGold.copy(alpha = 0.78f))
    ) {
        Box(contentAlignment = Alignment.Center) {
            HomeGlyphIcon(glyph, Color.White, Modifier.size(23.dp))
        }
    }
}

@Composable
private fun HomeGlyphIcon(
    glyph: HomeGlyph,
    tint: Color,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val sx = size.width / 24f
        val sy = size.height / 24f
        withTransform({
            scale(sx, sy, pivot = Offset.Zero)
        }) {
            val stroke = Stroke(width = 1.8f)
            fun point(x: Float, y: Float) = Offset(x, y)
            fun drawSegment(x1: Float, y1: Float, x2: Float, y2: Float) {
                drawLine(tint, point(x1, y1), point(x2, y2), strokeWidth = 1.8f)
            }
            fun drawDot(x: Float, y: Float, radius: Float, filled: Boolean = false) {
                drawCircle(
                    color = tint,
                    radius = radius,
                    center = point(x, y),
                    style = if (filled) androidx.compose.ui.graphics.drawscope.Fill else stroke
                )
            }
            fun outline(block: Path.() -> Unit) {
                drawPath(Path().apply(block), tint, style = stroke)
            }

            when (glyph) {
                HomeGlyph.PALETTE -> {
                    outline {
                        moveTo(12f, 3f)
                        cubicTo(6f, 3f, 2.5f, 7.2f, 2.5f, 12f)
                        cubicTo(2.5f, 17.5f, 6.5f, 21f, 12f, 21f)
                        lineTo(14f, 21f)
                        cubicTo(16.2f, 21f, 17.2f, 18.2f, 15.5f, 16.7f)
                        cubicTo(14f, 15.4f, 15f, 13.6f, 17f, 13.6f)
                        lineTo(19f, 13.6f)
                        cubicTo(21f, 13.6f, 22f, 12.1f, 21.6f, 10.2f)
                        cubicTo(20.8f, 5.8f, 16.8f, 3f, 12f, 3f)
                        close()
                    }
                    drawDot(7.5f, 10f, 1f, true)
                    drawDot(10.6f, 6.9f, 1f, true)
                    drawDot(15f, 7f, 1f, true)
                    drawDot(18f, 10.2f, 1f, true)
                }
                HomeGlyph.SUN -> {
                    drawDot(12f, 12f, 4.2f)
                    drawSegment(12f, 1.8f, 12f, 4.2f)
                    drawSegment(12f, 19.8f, 12f, 22.2f)
                    drawSegment(1.8f, 12f, 4.2f, 12f)
                    drawSegment(19.8f, 12f, 22.2f, 12f)
                    drawSegment(4.7f, 4.7f, 6.4f, 6.4f)
                    drawSegment(17.6f, 17.6f, 19.3f, 19.3f)
                    drawSegment(17.6f, 6.4f, 19.3f, 4.7f)
                    drawSegment(4.7f, 19.3f, 6.4f, 17.6f)
                }
                HomeGlyph.MOON -> outline {
                    moveTo(19.8f, 15.1f)
                    cubicTo(16.1f, 16f, 11.9f, 14.2f, 10.4f, 10.6f)
                    cubicTo(9.4f, 8.2f, 10f, 5.8f, 11.3f, 4.1f)
                    cubicTo(6.5f, 4.2f, 3f, 8f, 3f, 12.4f)
                    cubicTo(3f, 17.2f, 6.8f, 21f, 11.6f, 21f)
                    cubicTo(15.2f, 21f, 18.3f, 18.8f, 19.8f, 15.1f)
                    close()
                }
                HomeGlyph.RADIO -> {
                    outline {
                        moveTo(5f, 8.5f)
                        lineTo(19f, 8.5f)
                        cubicTo(20.4f, 8.5f, 21.5f, 9.6f, 21.5f, 11f)
                        lineTo(21.5f, 18.5f)
                        cubicTo(21.5f, 19.9f, 20.4f, 21f, 19f, 21f)
                        lineTo(5f, 21f)
                        cubicTo(3.6f, 21f, 2.5f, 19.9f, 2.5f, 18.5f)
                        lineTo(2.5f, 11f)
                        cubicTo(2.5f, 9.6f, 3.6f, 8.5f, 5f, 8.5f)
                        close()
                        moveTo(5f, 5.5f)
                        lineTo(18f, 2.5f)
                    }
                    drawSegment(5f, 12f, 10f, 12f)
                    drawDot(16.5f, 15.2f, 3f)
                }
                HomeGlyph.ARCHIVE -> outline {
                    moveTo(3f, 5f)
                    lineTo(21f, 5f)
                    lineTo(21f, 9f)
                    lineTo(3f, 9f)
                    close()
                    moveTo(5f, 9.5f)
                    lineTo(5f, 20f)
                    lineTo(19f, 20f)
                    lineTo(19f, 9.5f)
                    moveTo(9f, 13f)
                    lineTo(15f, 13f)
                    moveTo(9f, 16.5f)
                    lineTo(15f, 16.5f)
                }
                HomeGlyph.LOCK -> {
                    outline {
                        moveTo(5f, 10f)
                        lineTo(19f, 10f)
                        lineTo(19f, 20.5f)
                        lineTo(5f, 20.5f)
                        close()
                        moveTo(8f, 10f)
                        lineTo(8f, 7f)
                        cubicTo(8f, 1.8f, 16f, 1.8f, 16f, 7f)
                        lineTo(16f, 10f)
                    }
                    drawDot(12f, 14.5f, 1f, true)
                    drawSegment(12f, 15.5f, 12f, 17.5f)
                }
                HomeGlyph.FLOWER -> {
                    drawDot(12f, 12f, 2f)
                    drawDot(12f, 5.5f, 3.1f)
                    drawDot(17.7f, 9.3f, 3.1f)
                    drawDot(15.5f, 16.4f, 3.1f)
                    drawDot(8.5f, 16.4f, 3.1f)
                    drawDot(6.3f, 9.3f, 3.1f)
                    drawSegment(12f, 18.6f, 12f, 23f)
                }
                HomeGlyph.PEN -> outline {
                    moveTo(4f, 17.5f)
                    lineTo(16.8f, 4.7f)
                    cubicTo(17.7f, 3.8f, 19.2f, 3.8f, 20.1f, 4.7f)
                    cubicTo(21f, 5.6f, 21f, 7.1f, 20.1f, 8f)
                    lineTo(7.3f, 20.8f)
                    lineTo(3f, 22f)
                    close()
                    moveTo(14.8f, 6.7f)
                    lineTo(18.2f, 10.1f)
                }
                HomeGlyph.TOOLS -> outline {
                    moveTo(4f, 4f)
                    lineTo(10f, 4f)
                    lineTo(10f, 10f)
                    lineTo(4f, 10f)
                    close()
                    moveTo(14f, 4f)
                    lineTo(20f, 4f)
                    lineTo(20f, 10f)
                    lineTo(14f, 10f)
                    close()
                    moveTo(4f, 14f)
                    lineTo(10f, 14f)
                    lineTo(10f, 20f)
                    lineTo(4f, 20f)
                    close()
                    moveTo(14f, 14f)
                    lineTo(20f, 14f)
                    lineTo(20f, 20f)
                    lineTo(14f, 20f)
                    close()
                }
            }
        }
    }
}

@Composable
private fun HomeSearchField(
    value: String,
    onValueChange: (String) -> Unit,
    background: Color,
    border: Color,
    textColor: Color,
    hintColor: Color,
    accent: Color
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(34.dp)
            .clip(RoundedCornerShape(11.dp))
            .background(background)
            .border(1.dp, border, RoundedCornerShape(11.dp))
            .padding(horizontal = 14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier
                .fillMaxWidth()
                .semantics { contentDescription = "البحث في المفكرة" },
            singleLine = true,
            textStyle = TextStyle(
                color = textColor,
                fontSize = 16.sp,
                textAlign = TextAlign.End
            ),
            cursorBrush = SolidColor(accent),
            decorationBox = { innerTextField ->
                Box(
                    modifier = Modifier.fillMaxWidth(),
                    contentAlignment = Alignment.CenterEnd
                ) {
                    if (value.isEmpty()) {
                        Text(
                            text = "ابحث...",
                            color = hintColor,
                            fontSize = 16.sp,
                            textAlign = TextAlign.End
                        )
                    }
                    innerTextField()
                }
            }
        )
    }
}

@Composable
private fun HomeCategoryChip(
    label: String,
    selected: Boolean,
    accent: Color,
    border: Color,
    textColor: Color,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .clip(CircleShape)
            .clickable(onClick = onClick),
        shape = CircleShape,
        color = if (selected) accent else Color.Transparent,
        border = BorderStroke(1.dp, if (selected) accent else border)
    ) {
        Text(
            text = label,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 4.dp),
            color = if (selected) Color.White else textColor,
            fontSize = 14.sp,
            fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
            maxLines = 1
        )
    }
}

@Composable
private fun HomeServiceItem(
    label: String,
    onClick: () -> Unit
) {
    DropdownMenuItem(
        text = {
            Text(
                text = label,
                color = MaterialTheme.colorScheme.onSurface,
                fontSize = 14.sp
            )
        },
        onClick = onClick
    )
}
