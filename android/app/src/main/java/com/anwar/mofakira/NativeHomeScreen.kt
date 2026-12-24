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
import androidx.compose.runtime.remember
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
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.input.TextRange
import androidx.compose.runtime.LaunchedEffect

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
    onOpenAudio: () -> Unit,
    onOpenUpdates: () -> Unit,
    showUpdateOption: Boolean,
    onOpenReligiousGate: () -> Unit,
    onOpenAnouarX: () -> Unit,
    onOpenProjectInfo: () -> Unit,
    onOpenPdfLibrary: () -> Unit,
    onOpenNativeWriting: () -> Unit,
    writingCards: List<NativeWritingCard>,
    writingStorageError: String?,
    writingCardsLoading: Boolean,
    writingSpaceLocked: Boolean,
    onOpenWritingWork: (String) -> Unit,
    onUnlockWritingSpace: () -> Unit,
    onMoveWorkToPrivateVault: (String) -> Unit,
    onLockApp: () -> Unit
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
                onOpenAudio = onOpenAudio,
                onOpenArchive = onOpenAnouarX,
                onOpenProjectInfo = onOpenProjectInfo,
                onOpenUpdates = onOpenUpdates,
                showUpdateOption = showUpdateOption,
                onOpenReligiousGate = onOpenReligiousGate,
                onOpenLibrary = onOpenPdfLibrary,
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
                Spacer(Modifier.height(2.dp))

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


                val visibleWritingCards = writingCards.filter { card ->
                    val query = searchQuery.trim()
                    val queryMatches = query.isBlank() ||
                        card.title.contains(query, ignoreCase = true) ||
                        card.preview.contains(query, ignoreCase = true)
                    val categoryMatches = when (selectedCategory) {
                        "قصائد" -> card.kind == NativeWritingKind.POEM
                        "نصوص" -> card.kind == NativeWritingKind.PROSE ||
                            card.kind == NativeWritingKind.FREE || card.kind == NativeWritingKind.LIST
                        "أفكار" -> card.kind == NativeWritingKind.IDEA
                        "المثبتة" -> false
                        else -> true
                    }
                    queryMatches && categoryMatches
                }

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
                        verticalArrangement = Arrangement.spacedBy(9.dp)
                    ) {
                        when {
                            writingSpaceLocked -> {
                                val placeholders = writingCards.take(12)
                                if (placeholders.isEmpty()) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(78.dp)
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(Color.White)
                                            .border(BorderStroke(1.dp, controlBorder), RoundedCornerShape(14.dp))
                                            .clickable(onClick = onUnlockWritingSpace)
                                    )
                                } else {
                                    placeholders.forEach { card ->
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(78.dp)
                                                .clip(RoundedCornerShape(14.dp))
                                                .background(Color.White)
                                                .border(BorderStroke(1.dp, controlBorder), RoundedCornerShape(14.dp))
                                                .clickable { onOpenWritingWork(card.id) }
                                        )
                                    }
                                }
                            }
                            writingStorageError != null -> {
                                Text(
                                    text = "توقف عرض الأعمال حمايةً للنسخة المحفوظة. أعد فتح المفكرة بعد التحقق من التخزين.",
                                    modifier = Modifier.fillMaxWidth().padding(top = 28.dp),
                                    color = if (darkMode) Color(AnwarAndroidPalette.DarkMuted) else mutedText,
                                    fontSize = 15.sp,
                                    textAlign = TextAlign.Center
                                )
                            }
                            writingCardsLoading && writingCards.isEmpty() -> {
                                Text(
                                    text = "جارٍ التحقق من الأعمال المحفوظة…",
                                    modifier = Modifier.fillMaxWidth().padding(top = 28.dp),
                                    color = mutedText,
                                    fontSize = 15.sp,
                                    textAlign = TextAlign.Center
                                )
                            }
                            visibleWritingCards.isEmpty() -> {
                                val emptyMessage = when {
                                    searchQuery.isNotBlank() -> "لا توجد نتيجة مطابقة للبحث"
                                    selectedCategory != "الكل" -> "لا توجد أعمال في هذا التصنيف بعد"
                                    else -> "لا شيء هنا بعد"
                                }
                                Text(
                                    text = emptyMessage,
                                    modifier = Modifier.fillMaxWidth().padding(top = 32.dp),
                                    color = mutedText,
                                    fontSize = 19.sp,
                                    fontWeight = FontWeight.Normal,
                                    textAlign = TextAlign.Center
                                )
                            }
                            else -> visibleWritingCards.forEach { card ->
                                val kindLabel = when (card.kind) {
                                    NativeWritingKind.POEM -> "قصيدة"
                                    NativeWritingKind.PROSE -> "نص"
                                    NativeWritingKind.IDEA -> "فكرة"
                                    NativeWritingKind.LIST -> "قائمة"
                                    NativeWritingKind.FREE -> "كتابة"
                                }
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (darkMode) Color(AnwarAndroidPalette.DarkSurfaceVariant) else Color.White)
                                        .border(
                                            BorderStroke(1.dp, controlBorder),
                                            RoundedCornerShape(14.dp)
                                        )
                                        .clickable { onOpenWritingWork(card.id) }
                                        .padding(horizontal = 14.dp, vertical = 12.dp)
                                        .semantics {
                                            contentDescription = "فتح العمل ${card.title}"
                                        }
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = card.title,
                                            color = mainText,
                                            fontSize = 16.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1
                                        )
                                        Spacer(Modifier.weight(1f))
                                        Text(
                                            text = kindLabel,
                                            color = mutedText,
                                            fontSize = 11.sp
                                        )
                                        Text(
                                            text = "إخفاء",
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(8.dp))
                                                .clickable { onMoveWorkToPrivateVault(card.id) }
                                                .semantics {
                                                    contentDescription = "نقل ${card.title} إلى الخزنة الخاصة"
                                                }
                                                .padding(start = 10.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                                            color = HomeGold,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Medium
                                        )
                                    }
                                    Text(
                                        text = card.preview,
                                        modifier = Modifier.fillMaxWidth().padding(top = 7.dp),
                                        color = mainText,
                                        fontSize = 13.sp,
                                        maxLines = 3
                                    )
                                    Text(
                                        text = formatWritingCardDate(card.updatedAt),
                                        modifier = Modifier.padding(top = 8.dp),
                                        color = mutedText,
                                        fontSize = 10.sp
                                    )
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
    onOpenArchive: () -> Unit,
    onOpenProjectInfo: () -> Unit,
    onOpenAudio: () -> Unit,
    onOpenUpdates: () -> Unit,
    showUpdateOption: Boolean,
    onOpenReligiousGate: () -> Unit,
    onOpenLibrary: () -> Unit,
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
                    label = "قفل الكتابة",
                    onClick = onLockApp,
                    iconTint = HomeGold
                )
                HomeHeaderAction(
                    glyph = HomeGlyph.PROJECT_INFO,
                    label = "رسالة المشروع والدعم",
                    onClick = onOpenProjectInfo,
                    iconTint = HomeGold
                )
                HomeHeaderAction(
                    glyph = HomeGlyph.TASBIH,
                    label = "جدار السبحة والخدمات الدينية",
                    onClick = onOpenReligiousGate
                )
                Box {
                    HomeHeaderAction(
                        glyph = HomeGlyph.TOOLS,
                        label = "المكتبة والتحديثات",
                        onClick = onToggleServices
                    )
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                        DropdownMenu(
                            expanded = servicesExpanded,
                            onDismissRequest = onDismissServices
                        ) {
                            HomeServiceItem("مكتبة أنوار الأصلية") { onDismissServices(); onOpenLibrary() }
                            if (showUpdateOption) {
                                HomeServiceItem("تحديث مفكرة أنوار") { onDismissServices(); onOpenUpdates() }
                            }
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
                    label = "القرآن الكريم والإذاعات",
                    onClick = onOpenAudio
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
    PALETTE, SUN, MOON, RADIO, ARCHIVE, LOCK, SHIELD, TOOLS, TASBIH, PROJECT_INFO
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
                HomeGlyph.SHIELD -> {
                    outline {
                        moveTo(12f, 2.5f)
                        lineTo(20f, 5.5f)
                        lineTo(19f, 12.2f)
                        cubicTo(18.5f, 16.1f, 15.7f, 19.3f, 12f, 21.5f)
                        cubicTo(8.3f, 19.3f, 5.5f, 16.1f, 5f, 12.2f)
                        lineTo(4f, 5.5f)
                        close()
                    }
                    drawSegment(8.3f, 11.8f, 11f, 14.5f)
                    drawSegment(11f, 14.5f, 16f, 9.2f)
                }
                HomeGlyph.TOOLS -> {
                    drawSegment(3.5f, 6f, 20.5f, 6f)
                    drawSegment(3.5f, 12f, 20.5f, 12f)
                    drawSegment(3.5f, 18f, 20.5f, 18f)
                    drawDot(8f, 6f, 2f, true)
                    drawDot(15.5f, 12f, 2f, true)
                    drawDot(10.5f, 18f, 2f, true)
                }
                HomeGlyph.TASBIH -> {
                    // A recognizable native prayer-bead strand: individual
                    // beads, a larger separator bead and a short tassel.
                    val beads = listOf(
                        point(7.0f, 4.7f), point(10.0f, 3.2f), point(13.4f, 3.2f),
                        point(16.8f, 4.7f), point(19.0f, 7.7f), point(20.0f, 11.2f),
                        point(19.0f, 14.6f), point(16.8f, 17.3f), point(13.7f, 18.5f),
                        point(10.3f, 18.5f), point(7.2f, 17.3f), point(5.0f, 14.5f),
                        point(4.0f, 11.2f), point(5.0f, 7.7f)
                    )
                    beads.forEachIndexed { index, bead ->
                        drawCircle(tint.copy(alpha = if (index % 2 == 0) 0.95f else 0.72f),
                            1.08f, bead, style = androidx.compose.ui.graphics.drawscope.Fill)
                        drawCircle(tint, 1.08f, bead, style = Stroke(width = 0.7f))
                    }
                    drawDot(12f, 19.2f, 1.65f, true)
                    drawSegment(12f, 20.5f, 12f, 22.1f)
                    drawSegment(11.1f, 20.6f, 10.1f, 21.8f)
                    drawSegment(12.9f, 20.6f, 13.9f, 21.8f)
                }
                HomeGlyph.PROJECT_INFO -> {
                    // Open book topped by the Moroccan five-point star.
                    val green = Color(0xFF006233)
                    val gold = Color(0xFFD5AF61)
                    drawPath(
                        Path().apply {
                            moveTo(12f, 2.2f)
                            lineTo(13.4f, 6.0f)
                            lineTo(17.5f, 6.0f)
                            lineTo(14.2f, 8.4f)
                            lineTo(15.5f, 12.2f)
                            lineTo(12f, 9.9f)
                            lineTo(8.5f, 12.2f)
                            lineTo(9.8f, 8.4f)
                            lineTo(6.5f, 6.0f)
                            lineTo(10.6f, 6.0f)
                            close()
                        },
                        green,
                        style = Stroke(width = 1.5f)
                    )
                    drawPath(
                        Path().apply {
                            moveTo(12f, 21.7f)
                            cubicTo(9.2f, 19.5f, 6.1f, 18.8f, 3.1f, 19.3f)
                            lineTo(3.1f, 13.6f)
                            cubicTo(6.5f, 12.8f, 9.5f, 13.7f, 12f, 15.5f)
                            cubicTo(14.5f, 13.7f, 17.5f, 12.8f, 20.9f, 13.6f)
                            lineTo(20.9f, 19.3f)
                            cubicTo(17.9f, 18.8f, 14.8f, 19.5f, 12f, 21.7f)
                            close()
                        },
                        gold,
                        style = Stroke(width = 1.65f)
                    )
                    drawLine(gold, point(12f, 15.5f), point(12f, 21.4f), strokeWidth = 1.4f)
                    drawLine(gold, point(5.5f, 15.3f), point(9.3f, 16.4f), strokeWidth = 1.15f)
                    drawLine(gold, point(18.5f, 15.3f), point(14.7f, 16.4f), strokeWidth = 1.15f)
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
    val activity = LocalContext.current as? Activity
    val keyboard = remember(activity) { activity?.let { AnwarInAppKeyboard(it) } }
    val latestOnValueChange by rememberUpdatedState(onValueChange)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(40.dp)
            .clip(RoundedCornerShape(11.dp))
            .background(background)
            .border(1.dp, border, RoundedCornerShape(11.dp))
            .padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        AndroidView(
            modifier = Modifier
                .fillMaxWidth()
                .semantics { contentDescription = "البحث في المفكرة" },
            factory = { context ->
                EditText(context).apply {
                    hint = "ابحث..."
                    setSingleLine(true)
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                    gravity = Gravity.CENTER_VERTICAL or Gravity.END
                    textAlignment = View.TEXT_ALIGNMENT_VIEW_END
                    layoutDirection = View.LAYOUT_DIRECTION_RTL
                    textDirection = View.TEXT_DIRECTION_RTL
                    textSize = 16f
                    setTextColor(textColor.toArgb())
                    setHintTextColor(hintColor.toArgb())
                    background = null
                    setPadding(0, 0, 0, 0)
                    addTextChangedListener(object : TextWatcher {
                        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                            latestOnValueChange(s?.toString().orEmpty())
                        }
                        override fun afterTextChanged(s: Editable?) = Unit
                    })
                    keyboard?.attach(this)
                }
            },
            update = { field ->
                if (field.text?.toString() != value) {
                    val cursor = field.selectionStart.coerceAtLeast(0)
                    field.setText(value)
                    field.setSelection(cursor.coerceIn(0, value.length))
                }
                field.setTextColor(textColor.toArgb())
                field.setHintTextColor(hintColor.toArgb())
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
    var keyboardVisible by remember { mutableStateOf(false) }
    var englishKeyboard by rememberSaveable { mutableStateOf(false) }
    var numericKeyboard by rememberSaveable { mutableStateOf(false) }
    var fieldValue by remember { mutableStateOf(TextFieldValue(value, TextRange(value.length))) }

    LaunchedEffect(value) {
        if (fieldValue.text != value) {
            fieldValue = TextFieldValue(value, TextRange(value.length))
        }
    }

    fun insertKey(key: String) {
        val text = fieldValue.text
        val start = fieldValue.selection.min.coerceIn(0, text.length)
        val end = fieldValue.selection.max.coerceIn(start, text.length)
        val updated = text.replaceRange(start, end, key)
        fieldValue = TextFieldValue(updated, TextRange(start + key.length))
        onValueChange(updated)
    }

    fun deleteKey() {
        val text = fieldValue.text
        val start = fieldValue.selection.min.coerceIn(0, text.length)
        val end = fieldValue.selection.max.coerceIn(start, text.length)
        if (start != end) {
            val updated = text.removeRange(start, end)
            fieldValue = TextFieldValue(updated, TextRange(start))
            onValueChange(updated)
        } else if (start > 0) {
            val previous = Character.offsetByCodePoints(text, start, -1)
            val updated = text.removeRange(previous, start)
            fieldValue = TextFieldValue(updated, TextRange(previous))
            onValueChange(updated)
        }
    }

    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(40.dp)
                .clip(RoundedCornerShape(11.dp))
                .background(background)
                .border(1.dp, border, RoundedCornerShape(11.dp))
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            BasicTextField(
                value = fieldValue,
                onValueChange = {
                    fieldValue = it
                    onValueChange(it.text)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .onFocusChanged { keyboardVisible = it.isFocused }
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
                        if (fieldValue.text.isEmpty()) {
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

        if (keyboardVisible) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFFEFF2F6))
                    .padding(5.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    HomeKeyboardKey(
                        label = if (englishKeyboard) "English" else "العربية",
                        modifier = Modifier.weight(1f),
                        onClick = { englishKeyboard = !englishKeyboard }
                    )
                    HomeKeyboardKey(if (numericKeyboard) "أبجدية" else "١٢٣", Modifier.weight(0.7f), onClick = { numericKeyboard = !numericKeyboard })
                    HomeKeyboardKey("إخفاء", Modifier.weight(0.7f), onClick = { keyboardVisible = false })
                }
                if (!numericKeyboard) {
                    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                        AnwarKeyboardLayout.arabicDiacritics.forEach { key ->
                            HomeKeyboardKey(key, Modifier.weight(1f), onClick = { insertKey(key) })
                        }
                    }
                }
                val rows = when {
                    numericKeyboard -> listOf(
                        AnwarKeyboardLayout.arabicNumberRow,
                        AnwarKeyboardLayout.latinNumberRow,
                        AnwarKeyboardLayout.punctuationRow
                    )
                    englishKeyboard -> AnwarKeyboardLayout.englishRows
                    else -> AnwarKeyboardLayout.arabicRows
                }
                CompositionLocalProvider(LocalLayoutDirection provides if (englishKeyboard && !numericKeyboard) LayoutDirection.Ltr else LayoutDirection.Rtl) {
                    rows.forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                            row.forEach { key ->
                                HomeKeyboardKey(key, Modifier.weight(1f), onClick = { insertKey(key) })
                            }
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    HomeKeyboardKey("،", Modifier.weight(0.65f), onClick = { insertKey("،") })
                    HomeKeyboardKey("؟", Modifier.weight(0.65f), onClick = { insertKey("؟") })
                    HomeKeyboardKey("مسافة", Modifier.weight(2.4f), onClick = { insertKey(" ") })
                    HomeKeyboardKey("⌫", Modifier.weight(0.8f), onClick = { deleteKey() })
                }
            }
        }
    }
}

@Composable
private fun HomeKeyboardKey(
    label: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Text(
        text = label,
        modifier = modifier
            .clip(RoundedCornerShape(7.dp))
            .background(Color.White)
            .clickable(onClick = onClick)
            .padding(vertical = 7.dp, horizontal = 2.dp),
        color = Color(0xFF1E2A37),
        fontSize = if (label.length > 2) 11.sp else 15.sp,
        textAlign = TextAlign.Center,
        maxLines = 1
    )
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
