package com.anwar.mofakira

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Spa
import androidx.compose.material.icons.filled.WbSunny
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
                                    Card(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(78.dp)
                                            .clickable(onClick = onUnlockWritingSpace),
                                        shape = RoundedCornerShape(14.dp),
                                        colors = CardDefaults.cardColors(containerColor = Color.White),
                                        border = BorderStroke(1.dp, controlBorder),
                                        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                                    ) {}
                                } else {
                                    placeholders.forEach { card ->
                                        Card(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(78.dp)
                                                .clickable { onOpenWritingWork(card.id) },
                                            shape = RoundedCornerShape(14.dp),
                                            colors = CardDefaults.cardColors(containerColor = Color.White),
                                            border = BorderStroke(1.dp, controlBorder),
                                            elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                                        ) {}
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
                                Card(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { onOpenWritingWork(card.id) }
                                        .semantics {
                                            contentDescription = "فتح العمل ${card.title}"
                                        },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = CardDefaults.cardColors(
                                        containerColor = if (darkMode) Color(AnwarAndroidPalette.DarkSurfaceVariant) else Color.White
                                    ),
                                    border = BorderStroke(1.dp, controlBorder),
                                    elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                                ) {
                                    Column(
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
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

@OptIn(ExperimentalMaterial3Api::class)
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
    CenterAlignedTopAppBar(
        title = {
            Text(
                text = "مفكرة أنوار",
                color = Color.White,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1
            )
        },
        navigationIcon = {
            HomeHeaderAction(
                icon = Icons.Filled.Lock,
                label = "قفل الكتابة",
                onClick = onLockApp,
                iconTint = HomeGold
            )
        },
        actions = {
            HomeHeaderAction(
                icon = Icons.Filled.Radio,
                label = "القرآن الكريم والإذاعات",
                onClick = onOpenAudio
            )
            HomeHeaderAction(
                icon = Icons.Filled.FolderOpen,
                label = "مكتبة AnouarX",
                onClick = onOpenArchive
            )
            HomeHeaderAction(
                icon = if (darkMode) Icons.Filled.WbSunny else Icons.Filled.DarkMode,
                label = if (darkMode) "الوضع النهاري" else "الوضع الليلي",
                onClick = onToggleDarkMode
            )
            Box {
                HomeHeaderAction(
                    icon = Icons.Filled.MoreVert,
                    label = "الخدمات والمكتبات",
                    onClick = onToggleServices
                )
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    DropdownMenu(
                        expanded = servicesExpanded,
                        onDismissRequest = onDismissServices
                    ) {
                        HomeServiceItem("مكتبة أنوار الأصلية", Icons.Filled.FolderOpen) {
                            onDismissServices()
                            onOpenLibrary()
                        }
                        HomeServiceItem("مكتبة AnouarX", Icons.Filled.FolderOpen) {
                            onDismissServices()
                            onOpenArchive()
                        }
                        HomeServiceItem(
                            label = "جدار السبحة والخدمات الدينية",
                            icon = Icons.Filled.Spa
                        ) {
                            onDismissServices()
                            onOpenReligiousGate()
                        }
                        HomeServiceItem("رسالة المشروع والدعم", Icons.Filled.Info) {
                            onDismissServices()
                            onOpenProjectInfo()
                        }
                        if (showUpdateOption) {
                            HomeServiceItem("تحديث مفكرة أنوار", Icons.Filled.Refresh) {
                                onDismissServices()
                                onOpenUpdates()
                            }
                        }
                    }
                }
            }
        },
        colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
            containerColor = HomeNavy,
            titleContentColor = Color.White,
            navigationIconContentColor = Color.White,
            actionIconContentColor = Color.White
        )
    )
}

@Composable
private fun HomeHeaderAction(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    onClick: () -> Unit,
    iconTint: Color = Color.White
) {
    IconButton(
        onClick = onClick,
        modifier = Modifier.semantics { contentDescription = label }
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = iconTint
        )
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
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = Modifier
            .fillMaxWidth()
            .height(54.dp)
            .semantics { contentDescription = "البحث في المفكرة" },
        singleLine = true,
        shape = RoundedCornerShape(12.dp),
        textStyle = TextStyle(
            color = textColor,
            fontSize = 16.sp,
            textAlign = TextAlign.End,
            textDirection = androidx.compose.ui.text.style.TextDirection.ContentOrRtl
        ),
        placeholder = {
            Text(
                text = "ابحث...",
                color = hintColor,
                fontSize = 16.sp
            )
        },
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = textColor,
            unfocusedTextColor = textColor,
            focusedContainerColor = background,
            unfocusedContainerColor = background,
            focusedBorderColor = accent,
            unfocusedBorderColor = border,
            cursorColor = accent
        )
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
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = {
            Text(
                text = label,
                color = if (selected) Color.White else textColor,
                fontSize = 14.sp,
                fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                maxLines = 1
            )
        },
        modifier = Modifier.heightIn(min = 48.dp),
        shape = CircleShape,
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = accent,
            selectedLabelColor = Color.White,
            containerColor = Color.Transparent,
            labelColor = textColor
        ),
        border = FilterChipDefaults.filterChipBorder(
            enabled = true,
            selected = selected,
            borderColor = border,
            selectedBorderColor = accent
        )
    )
}

@Composable
private fun HomeServiceItem(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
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
        leadingIcon = {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant
            )
        },
        onClick = onClick
    )
}
