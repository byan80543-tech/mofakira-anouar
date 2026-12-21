package com.anwar.mofakira

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Archive
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LibraryBooks
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Spa
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val HomeGold = AnwarPalette.Tertiary

private fun formatWritingCardDate(timestamp: Long): String =
    java.text.SimpleDateFormat("dd/MM/yyyy · HH:mm", java.util.Locale("ar"))
        .format(java.util.Date(timestamp))

@OptIn(ExperimentalMaterial3Api::class)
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

    val homeColors = if (darkMode) {
        darkColorScheme(
            primary = Color(AnwarAndroidPalette.DarkPrimary),
            onPrimary = Color(AnwarAndroidPalette.DarkBackground),
            secondary = Color(AnwarAndroidPalette.Secondary),
            onSecondary = Color.White,
            tertiary = Color(AnwarAndroidPalette.Tertiary),
            background = Color(AnwarAndroidPalette.DarkBackground),
            onBackground = Color(AnwarAndroidPalette.DarkOnSurface),
            surface = Color(AnwarAndroidPalette.DarkSurface),
            onSurface = Color(AnwarAndroidPalette.DarkOnSurface),
            surfaceVariant = Color(AnwarAndroidPalette.DarkSurfaceVariant),
            onSurfaceVariant = Color(AnwarAndroidPalette.DarkMuted),
            outline = Color(AnwarAndroidPalette.DarkOutline)
        )
    } else {
        lightColorScheme(
            primary = AnwarPalette.Primary,
            onPrimary = Color.White,
            secondary = AnwarPalette.Secondary,
            onSecondary = Color.White,
            tertiary = AnwarPalette.Tertiary,
            background = AnwarPalette.Background,
            onBackground = AnwarPalette.Ink,
            surface = AnwarPalette.Surface,
            onSurface = AnwarPalette.Ink,
            surfaceVariant = AnwarPalette.SurfaceVariant,
            onSurfaceVariant = AnwarPalette.Muted,
            outline = AnwarPalette.Border
        )
    }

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

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        MaterialTheme(colorScheme = homeColors) {
            Scaffold(
                containerColor = homeColors.background,
                topBar = {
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
                },
                bottomBar = {
                    Surface(
                        color = homeColors.surface,
                        tonalElevation = 3.dp
                    ) {
                        Button(
                            onClick = onOpenNativeWriting,
                            enabled = writingStorageError == null,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 10.dp)
                                .height(52.dp),
                            shape = MaterialTheme.shapes.large,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = homeColors.primary,
                                contentColor = homeColors.onPrimary
                            ),
                            elevation = ButtonDefaults.buttonElevation(
                                defaultElevation = 0.dp,
                                pressedElevation = 2.dp
                            )
                        ) {
                            Icon(Icons.Filled.Add, contentDescription = null)
                            Spacer(Modifier.size(8.dp))
                            Text(
                                text = "عمل جديد",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            ) { innerPadding ->
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding)
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    HomeSearchField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        background = homeColors.surface,
                        border = homeColors.outline,
                        textColor = homeColors.onSurface,
                        hintColor = homeColors.onSurfaceVariant,
                        accent = homeColors.primary
                    )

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
                                accent = homeColors.primary,
                                border = homeColors.outline,
                                textColor = homeColors.onSurface,
                                onClick = { selectedCategory = category }
                            )
                        }
                    }

                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                        contentPadding = PaddingValues(bottom = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        when {
                            writingSpaceLocked -> {
                                val placeholders = writingCards.take(12)
                                if (placeholders.isEmpty()) {
                                    item {
                                        HomeLockedWritingCard(onClick = onUnlockWritingSpace)
                                    }
                                } else {
                                    items(placeholders, key = { it.id }) {
                                        HomeLockedWritingCard(
                                            onClick = { onOpenWritingWork(it.id) }
                                        )
                                    }
                                }
                            }

                            writingStorageError != null -> {
                                item {
                                    HomeStatusCard(
                                        message = "توقف عرض الأعمال حمايةً للنسخة المحفوظة. أعد فتح المفكرة بعد التحقق من التخزين.",
                                        isError = true
                                    )
                                }
                            }

                            writingCardsLoading && writingCards.isEmpty() -> {
                                item {
                                    HomeStatusCard(
                                        message = "جارٍ التحقق من الأعمال المحفوظة…",
                                        isError = false
                                    )
                                }
                            }

                            visibleWritingCards.isEmpty() -> {
                                val emptyMessage = when {
                                    searchQuery.isNotBlank() -> "لا توجد نتيجة مطابقة للبحث"
                                    selectedCategory != "الكل" -> "لا توجد أعمال في هذا التصنيف بعد"
                                    else -> "لا شيء هنا بعد"
                                }
                                item {
                                    HomeStatusCard(message = emptyMessage, isError = false)
                                }
                            }

                            else -> {
                                items(visibleWritingCards, key = { it.id }) { card ->
                                    HomeWritingCard(
                                        card = card,
                                        onOpen = { onOpenWritingWork(card.id) },
                                        onHide = { onMoveWorkToPrivateVault(card.id) }
                                    )
                                }
                            }
                        }
                    }
                }
            }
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
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.SemiBold
            )
        },
        navigationIcon = {
            HomeHeaderAction(
                icon = Icons.Filled.Lock,
                label = "قفل الكتابة",
                onClick = onLockApp
            )
        },
        actions = {
            HomeHeaderAction(
                icon = Icons.Filled.Radio,
                label = "القرآن الكريم والإذاعات",
                onClick = onOpenAudio
            )
            HomeHeaderAction(
                icon = Icons.Filled.Spa,
                label = "جدار السبحة والخدمات الدينية",
                onClick = onOpenReligiousGate
            )
            Box {
                HomeHeaderAction(
                    icon = Icons.Filled.MoreVert,
                    label = "المزيد",
                    onClick = onToggleServices
                )
                DropdownMenu(
                    expanded = servicesExpanded,
                    onDismissRequest = onDismissServices
                ) {
                    HomeServiceItem("مكتبة AnouarX", Icons.Filled.FolderOpen) {
                        onDismissServices()
                        onOpenArchive()
                    }
                    HomeServiceItem("مكتبة أنوار الأصلية", Icons.Filled.LibraryBooks) {
                        onDismissServices()
                        onOpenLibrary()
                    }
                    HomeServiceItem("رسالة المشروع والدعم", Icons.Filled.Info) {
                        onDismissServices()
                        onOpenProjectInfo()
                    }
                    if (showUpdateOption) {
                        HomeServiceItem("تحديث مفكرة أنوار", Icons.Filled.SystemUpdate) {
                            onDismissServices()
                            onOpenUpdates()
                        }
                    }
                    HomeServiceItem(
                        if (darkMode) "الوضع النهاري" else "الوضع الليلي",
                        if (darkMode) Icons.Filled.LightMode else Icons.Filled.DarkMode
                    ) {
                        onDismissServices()
                        onToggleDarkMode()
                    }
                }
            }
        },
        colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
            containerColor = if (darkMode) Color(AnwarAndroidPalette.DarkSurface)
            else Color(AnwarAndroidPalette.PrimaryDark),
            titleContentColor = Color.White,
            navigationIconContentColor = Color.White,
            actionIconContentColor = Color.White
        )
    )
}

@Composable
private fun HomeHeaderAction(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit
) {
    IconButton(
        onClick = onClick,
        modifier = Modifier.semantics { contentDescription = label }
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null
        )
    }
}

@Composable
private fun HomeServiceItem(
    label: String,
    icon: ImageVector,
    onClick: () -> Unit
) {
    DropdownMenuItem(
        text = { Text(label) },
        leadingIcon = {
            Icon(imageVector = icon, contentDescription = null)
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
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = Modifier.fillMaxWidth(),
        singleLine = true,
        shape = MaterialTheme.shapes.extraLarge,
        textStyle = MaterialTheme.typography.bodyLarge.copy(color = textColor),
        placeholder = { Text("ابحث في أعمالك", color = hintColor) },
        leadingIcon = {
            Icon(Icons.Filled.Search, contentDescription = null)
        },
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = textColor,
            unfocusedTextColor = textColor,
            focusedBorderColor = accent,
            unfocusedBorderColor = border,
            focusedContainerColor = background,
            unfocusedContainerColor = background,
            focusedPlaceholderColor = hintColor,
            unfocusedPlaceholderColor = hintColor,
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
                style = MaterialTheme.typography.labelLarge,
                maxLines = 1
            )
        },
        shape = MaterialTheme.shapes.large,
        colors = FilterChipDefaults.filterChipColors(
            containerColor = Color.Transparent,
            labelColor = textColor,
            selectedContainerColor = accent,
            selectedLabelColor = Color.White
        ),
        border = BorderStroke(1.dp, if (selected) accent else border)
    )
}

@Composable
private fun HomeLockedWritingCard(
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = Modifier
            .fillMaxWidth()
            .height(76.dp)
            .semantics { contentDescription = "عمل مقفل" },
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {}
}

@Composable
private fun HomeStatusCard(
    message: String,
    isError: Boolean
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = if (isError) {
                MaterialTheme.colorScheme.errorContainer
            } else {
                MaterialTheme.colorScheme.surfaceVariant
            }
        )
    ) {
        Text(
            text = message,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 20.dp),
            color = if (isError) MaterialTheme.colorScheme.onErrorContainer
            else MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodyMedium,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
private fun HomeWritingCard(
    card: NativeWritingCard,
    onOpen: () -> Unit,
    onHide: () -> Unit
) {
    val kindLabel = when (card.kind) {
        NativeWritingKind.POEM -> "قصيدة"
        NativeWritingKind.PROSE -> "نص"
        NativeWritingKind.IDEA -> "فكرة"
        NativeWritingKind.LIST -> "قائمة"
        NativeWritingKind.FREE -> "كتابة"
    }

    Card(
        onClick = onOpen,
        modifier = Modifier
            .fillMaxWidth()
            .semantics { contentDescription = "فتح العمل \${card.title}" },
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = card.title,
                    modifier = Modifier.weight(1f),
                    color = MaterialTheme.colorScheme.onSurface,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = kindLabel,
                    color = MaterialTheme.colorScheme.primary,
                    style = MaterialTheme.typography.labelMedium
                )
                IconButton(
                    onClick = onHide,
                    modifier = Modifier
                        .size(40.dp)
                        .semantics {
                            contentDescription = "إخفاء \${card.title}"
                        }
                ) {
                    Icon(
                        imageVector = Icons.Filled.VisibilityOff,
                        contentDescription = null
                    )
                }
            }
            Text(
                text = card.preview,
                color = MaterialTheme.colorScheme.onSurface,
                style = MaterialTheme.typography.bodyMedium,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = formatWritingCardDate(card.updatedAt),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.labelSmall
            )
        }
    }
}
