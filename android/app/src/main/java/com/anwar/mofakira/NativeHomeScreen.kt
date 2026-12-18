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
import androidx.compose.foundation.verticalScroll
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

private fun formatWritingCardDate(timestamp: Long): String =
    java.text.SimpleDateFormat("dd/MM/yyyy · HH:mm", java.util.Locale("ar"))
        .format(java.util.Date(timestamp))

@Composable
internal fun NativeHomeScreen(
    onOpenPrayer: () -> Unit,
    onOpenAudio: () -> Unit,
    onOpenRadio: () -> Unit,
    onOpenLessons: () -> Unit,
    onOpenUpdates: () -> Unit,
    showUpdateOption: Boolean,
    onOpenTasbih: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenAnouarX: () -> Unit,
    onOpenPrivateVault: () -> Unit,
    onOpenPdfLibrary: () -> Unit,
    onOpenProsodyClock: () -> Unit,
    onOpenNativeWriting: () -> Unit,
    writingCards: List<NativeWritingCard>,
    writingStorageError: String?,
    writingCardsLoading: Boolean,
    onOpenWritingWork: (String) -> Unit,
    onMoveWorkToPrivateVault: (String) -> Unit,
    onOpenWritingTools: () -> Unit,
    onLockApp: () -> Unit
) {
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
                onOpenArchive = onOpenAnouarX,
                onOpenPrivateVault = onOpenPrivateVault,
                onOpenQuran = onOpenAudio,
                onOpenLessons = onOpenLessons,
                onOpenWritingTools = onOpenWritingTools,
                onOpenUpdates = onOpenUpdates,
                showUpdateOption = showUpdateOption,
                onOpenPrayer = onOpenPrayer,
                onOpenTasbih = onOpenTasbih,
                onOpenAdhkar = onOpenAdhkar,
                onOpenLibrary = onOpenPdfLibrary,
                onOpenProsodyClock = onOpenProsodyClock,
                servicesExpanded = servicesExpanded,
                onToggleServices = { servicesExpanded = !servicesExpanded },
                onDismissServices = { servicesExpanded = false },
                onLockApp = onLockApp
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(horizontal = 16.dp)
            ) {
                Spacer(Modifier.height(12.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(bottom = 8.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        when {
                            writingStorageError != null -> {
                                Text(
                                    text = "توقّف عرض بطاقات الكتابة حمايةً للنسخة المشفّرة. لم نعرض أي محتوى.",
                                    modifier = Modifier.fillMaxWidth().padding(top = 28.dp),
                                    color = mutedText,
                                    fontSize = 15.sp,
                                    textAlign = TextAlign.Center
                                )
                            }
                            writingCardsLoading && writingCards.isEmpty() -> {
                                Text(
                                    text = "جارٍ التحقق من بطاقات الكتابة المشفّرة…",
                                    modifier = Modifier.fillMaxWidth().padding(top = 28.dp),
                                    color = mutedText,
                                    fontSize = 15.sp,
                                    textAlign = TextAlign.Center
                                )
                            }
                            writingCards.isEmpty() -> {
                                Text(
                                    text = "مساحة الكتابة مقفلة. افتحها بالنمط لبدء عمل جديد.",
                                    modifier = Modifier.fillMaxWidth().padding(top = 32.dp),
                                    color = mutedText,
                                    fontSize = 16.sp,
                                    textAlign = TextAlign.Center
                                )
                            }
                            else -> writingCards.forEachIndexed { index, card ->
                                Surface(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(76.dp)
                                        .semantics {
                                            contentDescription = "بطاقة كتابة مشفّرة رقم ${index + 1}"
                                        }
                                        .clickable { onOpenWritingWork(card.id) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = Color.White,
                                    border = BorderStroke(1.dp, Color(0xffe2e8eb))
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .padding(horizontal = 18.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        HomeGlyphIcon(
                                            HomeGlyph.SHIELD,
                                            Color(0xff8297a0),
                                            Modifier.size(25.dp)
                                        )
                                        Spacer(Modifier.width(12.dp))
                                        Text(
                                            text = "عمل مشفّر",
                                            color = Color(0xff687b82),
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.Medium
                                        )
                                        Spacer(Modifier.weight(1f))
                                        Text(
                                            text = (index + 1).toString(),
                                            color = Color(0xff8297a0),
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

            }

            Button(
                onClick = onOpenNativeWriting,
                enabled = writingStorageError == null,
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
    onOpenPrivateVault: () -> Unit,
    onOpenQuran: () -> Unit,
    onOpenLessons: () -> Unit,
    onOpenWritingTools: () -> Unit,
    onOpenUpdates: () -> Unit,
    showUpdateOption: Boolean,
    onOpenPrayer: () -> Unit,
    onOpenTasbih: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenLibrary: () -> Unit,
    onOpenProsodyClock: () -> Unit,
    servicesExpanded: Boolean,
    onToggleServices: () -> Unit,
    onDismissServices: () -> Unit,
    onLockApp: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(54.dp)
            .background(HomeNavy)
    ) {
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
            Row(
                modifier = Modifier
                    .align(Alignment.Center)
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                HomeHeaderAction(
                    glyph = HomeGlyph.SHIELD,
                    label = "قفل مكان الكتابة",
                    onClick = onLockApp,
                    iconTint = HomeGold
                )
                Box {
                    HomeHeaderAction(
                        glyph = HomeGlyph.TOOLS,
                        label = "الخدمات والأدوات",
                        onClick = onToggleServices
                    )
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                        DropdownMenu(
                            expanded = servicesExpanded,
                            onDismissRequest = onDismissServices
                        ) {
                            HomeServiceItem("مركز أدوات أنوار") { onDismissServices(); onOpenWritingTools() }
                            HomeServiceItem("الخزنة الخاصة") { onDismissServices(); onOpenPrivateVault() }
                            HomeServiceItem("القرآن الكريم") { onDismissServices(); onOpenQuran() }
                            HomeServiceItem("الإذاعات المباشرة") { onDismissServices(); onOpenRadio() }
                            HomeServiceItem("الدروس والمحاضرات") { onDismissServices(); onOpenLessons() }
                            if (showUpdateOption) {
                                HomeServiceItem("تحديث مفكرة أنوار") { onDismissServices(); onOpenUpdates() }
                            }
                            HomeServiceItem("مواقيت الصلاة والأذان") { onDismissServices(); onOpenPrayer() }
                            HomeServiceItem("السبحة") { onDismissServices(); onOpenTasbih() }
                            HomeServiceItem("أذكار التحصين") { onDismissServices(); onOpenAdhkar() }
                            HomeServiceItem("مكتبة أنوار الأصلية") { onDismissServices(); onOpenLibrary() }
                            HomeServiceItem("ساعة العقارب العروضية") { onDismissServices(); onOpenProsodyClock() }
                        }
                    }
                }
                HomeHeaderAction(
                    glyph = HomeGlyph.ARCHIVE,
                    label = "مكتبة AnouarX",
                    onClick = onOpenArchive
                )
                HomeHeaderAction(
                    glyph = HomeGlyph.RADIO,
                    label = "تشغيل الإذاعة مباشرة",
                    onClick = onOpenRadio
                )
                HomeHeaderAction(
                    glyph = if (darkMode) HomeGlyph.MOON else HomeGlyph.SUN,
                    label = if (darkMode) "الوضع النهاري" else "الوضع الليلي",
                    onClick = onToggleDarkMode
                )
            }
        }
    }
}

private enum class HomeGlyph {
    PALETTE, SUN, MOON, RADIO, ARCHIVE, SHIELD, TOOLS
}

@Composable
private fun HomeHeaderAction(
    glyph: HomeGlyph,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    iconTint: Color = Color.White
) {
    Surface(
        modifier = modifier
            .size(width = 32.dp, height = 32.dp)
            .semantics { contentDescription = label }
            .clip(CircleShape)
            .clickable(onClick = onClick),
        shape = CircleShape,
        color = Color.White.copy(alpha = 0.10f),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.18f))
    ) {
        Box(contentAlignment = Alignment.Center) {
            HomeGlyphIcon(glyph, iconTint, Modifier.size(21.dp))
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
                HomeGlyph.SHIELD -> {
                    outline {
                        moveTo(12f, 2.5f)
                        lineTo(20f, 5.8f)
                        lineTo(19f, 13.2f)
                        cubicTo(18.4f, 16.8f, 15.4f, 19.5f, 12f, 21.5f)
                        cubicTo(8.6f, 19.5f, 5.6f, 16.8f, 5f, 13.2f)
                        lineTo(4f, 5.8f)
                        close()
                    }
                    path {
                        moveTo(12f, 7f)
                        lineTo(12f, 15.5f)
                    }
                    drawDot(12f, 17.7f, 1f, true)
                }
                HomeGlyph.TOOLS -> {
                    drawSegment(3.5f, 6f, 20.5f, 6f)
                    drawSegment(3.5f, 12f, 20.5f, 12f)
                    drawSegment(3.5f, 18f, 20.5f, 18f)
                    drawDot(8f, 6f, 2f, true)
                    drawDot(15.5f, 12f, 2f, true)
                    drawDot(10.5f, 18f, 2f, true)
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
                textAlign = TextAlign.End,
                textDirection = androidx.compose.ui.text.style.TextDirection.ContentOrRtl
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
                            fontSize = 16.sp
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
