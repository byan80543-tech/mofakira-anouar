package com.anwar.mofakira

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.TextButton
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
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
    onOpenPrayer: () -> Unit,
    onOpenRadio: () -> Unit,
    onOpenUpdates: () -> Unit,
    showUpdateOption: Boolean,
    onOpenTasbih: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenPdfLibrary: () -> Unit,
    onOpenProsodyClock: () -> Unit,
    onOpenNativeWriting: () -> Unit,
    onOpenNotebook: () -> Unit,
    onOpenWritingTools: () -> Unit,
    onOpenQrGenerator: () -> Unit,
    onOpenPersonalKnowledge: () -> Unit,
    onOpenPersonalBackup: () -> Unit,
    onOpenPersonalSync: () -> Unit,
    onOpenPersonalAutomation: () -> Unit,
    onOpenPersonalPublishing: () -> Unit,
    onLockApp: () -> Unit
) {
    var drawerOpen by rememberSaveable { mutableStateOf(false) }
    var darkMode by rememberSaveable { mutableStateOf(false) }
    var supportDialogOpen by rememberSaveable { mutableStateOf(false) }
    var ownershipDialogOpen by rememberSaveable { mutableStateOf(false) }
    val context = LocalContext.current

    val accent = if (darkMode) AnwarPalette.Primary else HomeGold
    val pageBackground = if (darkMode) Color(AnwarAndroidPalette.DarkBackground) else Color.White
    val mainText = if (darkMode) Color(AnwarAndroidPalette.DarkOnSurface) else AnwarPalette.Ink
    val mutedText = if (darkMode) Color(AnwarAndroidPalette.DarkMuted) else HomeHint
    val panelBackground = if (darkMode) Color(AnwarAndroidPalette.DarkSurfaceVariant) else Color.White
    val panelBorder = if (darkMode) Color(AnwarAndroidPalette.DarkOutline) else Color(0xFFE8D8B4)

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(pageBackground)
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(58.dp)
                        .background(if (darkMode) HomeNavy else Color.White)
                        .padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Surface(
                        modifier = Modifier
                            .size(44.dp)
                            .semantics { contentDescription = "فتح قوائم المفكرة" }
                            .clip(CircleShape)
                            .clickable { drawerOpen = true },
                        color = if (darkMode) Color.White.copy(alpha = 0.10f) else HomeGold.copy(alpha = 0.10f),
                        shape = CircleShape,
                        border = BorderStroke(1.dp, if (darkMode) Color.White.copy(alpha = 0.18f) else HomeGold.copy(alpha = 0.28f))
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            HomeGlyphIcon(
                                HomeGlyph.MENU,
                                if (darkMode) Color.White else HomeGold,
                                Modifier.size(23.dp)
                            )
                        }
                    }
                    Text(
                        "مفكرة أنوار",
                        color = if (darkMode) Color.White else HomeNavy,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(Modifier.weight(1f))
                    HomeHeaderAction(
                        glyph = HomeGlyph.LOCK,
                        label = "قفل المفكرة",
                        onClick = onLockApp,
                        iconTint = HomeGold,
                        containerColor = if (darkMode) Color.White.copy(alpha = 0.10f) else HomeGold.copy(alpha = 0.10f),
                        borderColor = if (darkMode) Color.White.copy(alpha = 0.18f) else HomeGold.copy(alpha = 0.28f)
                    )
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(horizontal = 18.dp)
                        .verticalScroll(rememberScrollState()),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Spacer(Modifier.height(16.dp))
                    Text(
                        text = "ابدأ الكتابة",
                        color = mainText,
                        fontSize = 23.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center
                    )
                    Spacer(Modifier.height(18.dp))

                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(24.dp))
                            .clickable(onClick = onOpenNativeWriting),
                        color = panelBackground,
                        shape = RoundedCornerShape(24.dp),
                        border = BorderStroke(1.dp, panelBorder)
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 18.dp, vertical = 18.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Surface(
                                modifier = Modifier
                                    .size(78.dp)
                                    .clip(CircleShape)
                                    .clickable(onClick = onOpenNativeWriting),
                                color = accent,
                                shape = CircleShape
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    HomeGlyphIcon(HomeGlyph.PLUS, Color.White, Modifier.size(34.dp))
                                }
                            }
                            Spacer(Modifier.height(12.dp))
                            Text(
                                "صفحة كتابة جديدة",
                                color = mainText,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Spacer(Modifier.height(5.dp))
                            Text(
                                "مساحة هادئة لكتاباتك وأفكارك",
                                color = mutedText,
                                fontSize = 12.sp
                            )
                        }
                    }


                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .clickable(onClick = onOpenWritingTools),
                        color = panelBackground,
                        shape = RoundedCornerShape(18.dp),
                        border = BorderStroke(1.dp, panelBorder)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 17.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            HomeGlyphIcon(HomeGlyph.TOOLS, accent, Modifier.size(25.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text("أدوات الكتابة", color = mainText, fontSize = 16.sp, fontWeight = FontWeight.Medium)
                            }
                            Text("‹", color = mutedText, fontSize = 27.sp)
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .clickable(onClick = onOpenQrGenerator),
                        color = panelBackground,
                        shape = RoundedCornerShape(18.dp),
                        border = BorderStroke(1.dp, panelBorder)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 15.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            HomeGlyphIcon(HomeGlyph.QR, accent, Modifier.size(25.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text("مولد الباركود", color = mainText, fontSize = 16.sp, fontWeight = FontWeight.Medium)
                                Text("أنشئ رمز QR لموقعك بلا علامة مائية", color = mutedText, fontSize = 12.sp)
                            }
                            Text("‹", color = mutedText, fontSize = 27.sp)
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .clickable(onClick = onOpenNotebook),
                        color = panelBackground,
                        shape = RoundedCornerShape(18.dp),
                        border = BorderStroke(1.dp, panelBorder)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 15.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            HomeGlyphIcon(HomeGlyph.ARCHIVE, accent, Modifier.size(24.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text("كتاباتي المحفوظة", color = mainText, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                            }
                            Text("‹", color = mutedText, fontSize = 27.sp)
                        }
                    }
                    Spacer(Modifier.weight(1f))
                }
            }

            if (drawerOpen) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.38f))
                        .clickable { drawerOpen = false }
                )
                Column(
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .fillMaxHeight()
                        .width(304.dp)
                        .background(pageBackground)
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 18.dp, vertical = 18.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("القائمة", color = mainText, fontSize = 19.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        Text(
                            "×",
                            color = mutedText,
                            fontSize = 27.sp,
                            modifier = Modifier.clickable { drawerOpen = false }.padding(horizontal = 8.dp)
                        )
                    }
                    Spacer(Modifier.height(16.dp))
                    HomeDrawerRow("صفحة كتابة جديدة", mainText, HomeGlyph.TOOLS) { drawerOpen = false; onOpenNativeWriting() }
                    HomeDrawerRow("كتاباتي المحفوظة", mainText, HomeGlyph.ARCHIVE) { drawerOpen = false; onOpenNotebook() }
                    HomeDrawerRow("مركز أدوات الكتابة", mainText, HomeGlyph.TOOLS) { drawerOpen = false; onOpenWritingTools() }
                    Spacer(Modifier.height(10.dp))
                    Text("مساحة العمل الشخصية", color = accent, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 8.dp))
                    HomeDrawerRow("العقل الثاني والبحث", mainText, HomeGlyph.BOOK) { drawerOpen = false; onOpenPersonalKnowledge() }
                    HomeDrawerRow("الحماية والنسخ المشفر", mainText, HomeGlyph.LOCK) { drawerOpen = false; onOpenPersonalBackup() }
                    HomeDrawerRow("النقل المشفر بين الأجهزة", mainText, HomeGlyph.RADIO) { drawerOpen = false; onOpenPersonalSync() }
                    HomeDrawerRow("الأتمتة والمهام المحلية", mainText, HomeGlyph.CLOCK) { drawerOpen = false; onOpenPersonalAutomation() }
                    HomeDrawerRow("التصدير والنشر", mainText, HomeGlyph.ARCHIVE) { drawerOpen = false; onOpenPersonalPublishing() }
                    Spacer(Modifier.height(10.dp))
                    Text("الأدوات والخدمات", color = accent, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 8.dp))
                    HomeDrawerRow("إذاعة أنوار المحلية للقرآن الكريم", mainText, HomeGlyph.RADIO) { drawerOpen = false; onOpenRadio() }
                    HomeDrawerRow("مواقيت الصلاة والأذان", mainText, HomeGlyph.SUN) { drawerOpen = false; onOpenPrayer() }
                    HomeDrawerRow("السبحة", mainText, HomeGlyph.CLOCK) { drawerOpen = false; onOpenTasbih() }
                    HomeDrawerRow("الأذكار", mainText, HomeGlyph.BOOK) { drawerOpen = false; onOpenAdhkar() }
                    HomeDrawerRow("مكتبة أنوار", mainText, HomeGlyph.ARCHIVE) { drawerOpen = false; onOpenPdfLibrary() }
                    HomeDrawerRow("ساعة العقارب العروضية", mainText, HomeGlyph.CLOCK) { drawerOpen = false; onOpenProsodyClock() }
                    if (showUpdateOption) {
                        HomeDrawerRow("تحديث مفكرة أنوار", mainText, HomeGlyph.TOOLS) { drawerOpen = false; onOpenUpdates() }
                    }
                    Spacer(Modifier.height(10.dp))
                    Text("التطبيق", color = accent, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 8.dp))
                    HomeDrawerRow(if (darkMode) "تفعيل الوضع النهاري" else "تفعيل الوضع الليلي", mainText, if (darkMode) HomeGlyph.SUN else HomeGlyph.MOON) {
                        darkMode = !darkMode
                        drawerOpen = false
                    }
                    HomeDrawerRow("قفل المفكرة", mainText, HomeGlyph.LOCK) { drawerOpen = false; onLockApp() }
                    Spacer(Modifier.height(10.dp))
                    Text("حول المفكرة", color = accent, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 8.dp))
                    HomeDrawerRow("الدعم", mainText, HomeGlyph.SUPPORT) {
                        drawerOpen = false
                        supportDialogOpen = true
                    }
                    HomeDrawerRow("الملكية الفكرية", mainText, HomeGlyph.OWNERSHIP) {
                        drawerOpen = false
                        ownershipDialogOpen = true
                    }
                }
            }

            if (supportDialogOpen) {
                AlertDialog(
                    onDismissRequest = { supportDialogOpen = false },
                    title = { Text("دعم مفكرة أنوار", fontWeight = FontWeight.SemiBold) },
                    text = {
                        Column(
                            modifier = Modifier
                                .heightIn(max = 380.dp)
                                .verticalScroll(rememberScrollState()),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                "دعمكم يشجع استمرار التطوير",
                                color = accent,
                                fontSize = 17.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                "نسعد باستقبال ملاحظاتكم واستفساراتكم ومقترحاتكم، ونرحب بدعمكم المادي التشجيعي الذي يسهم في مواصلة تطوير مفكرة أنوار وتحسين أدواتها وإضافة ميزات جديدة وتعزيز العناية بالحماية والخصوصية."
                            )
                            Text("رقم التواصل", fontWeight = FontWeight.SemiBold)
                            Text("+212 705 094 082", color = mainText, fontSize = 16.sp)
                            Text(
                                "المساعدة المادية",
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                "مساهمتكم، مهما كان قدرها، دعم تشجيعي يساعد على استمرار المشروع وتطويره. للتنسيق بشأن الدعم المادي، يرجى التواصل عبر WhatsApp."
                            )
                            Text(
                                "التواصل مخصص للدعم الفني والمادي، واستقبال الملاحظات والمقترحات المتعلقة بالتطبيق."
                            )
                        }
                    },
                    confirmButton = {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ContactActionButton(
                                    label = "اتصال هاتفي",
                                    glyph = HomeGlyph.PHONE,
                                    containerColor = Color(0xFF305B6C),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    supportDialogOpen = false
                                    runCatching {
                                        context.startActivity(
                                            Intent(
                                                Intent.ACTION_DIAL,
                                                Uri.parse("tel:+212705094082")
                                            )
                                        )
                                    }
                                }
                                ContactActionButton(
                                    label = "WhatsApp",
                                    glyph = HomeGlyph.WHATSAPP,
                                    containerColor = Color(0xFF128C7E),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    supportDialogOpen = false
                                    runCatching {
                                        context.startActivity(
                                            Intent(
                                                Intent.ACTION_VIEW,
                                                Uri.parse("https://wa.me/212705094082")
                                            )
                                        )
                                    }
                                }
                            }
                            Text("أنوار أومليلي – تواصل ومتابعة", fontSize = 13.sp, color = mutedText)
                            ContactActionButton(
                                label = "صفحة المطوّر على Facebook",
                                glyph = HomeGlyph.FACEBOOK,
                                containerColor = Color(0xFF1877F2),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                supportDialogOpen = false
                                runCatching {
                                    context.startActivity(
                                        Intent(
                                            Intent.ACTION_VIEW,
                                            Uri.parse("https://www.facebook.com/share/19kXoPHSL/")
                                        )
                                    )
                                }
                            }
                            TextButton(
                                onClick = { supportDialogOpen = false },
                                modifier = Modifier.align(Alignment.End)
                            ) { Text("إغلاق") }
                        }
                    }
                )
            }

            if (ownershipDialogOpen) {
                AlertDialog(
                    onDismissRequest = { ownershipDialogOpen = false },
                    title = { Text("الملكية الفكرية وهوية المطوّر", fontWeight = FontWeight.SemiBold) },
                    text = {
                        Column(
                            modifier = Modifier
                                .heightIn(max = 420.dp)
                                .verticalScroll(rememberScrollState()),
                            verticalArrangement = Arrangement.spacedBy(9.dp)
                        ) {
                            Text(
                                "مفكرة أنوار — ابتكار وتطوير",
                                color = accent,
                                fontSize = 19.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                "تطبيق أصلي من ابتكار وتطوير:\nأنوار أومليلي\nمطور تطبيق مفكرة أنوار\nالحسيمة – المملكة المغربية",
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                "مفكرة أنوار مشروع تقني وإبداعي يهدف إلى تقديم تجربة كتابة عربية متكاملة، تجمع بين الابتكار وسهولة الاستخدام، مع عناية خاصة بأمن البيانات والخصوصية."
                            )
                            Text(
                                "يرتكز المشروع على مجموعة من المبادئ والتقنيات، من أبرزها:",
                                fontWeight = FontWeight.SemiBold
                            )
                            Text("• الابتكار والتطوير المستمر: ابتكار أدوات وخصائص تخدم الكتابة وتنظم المحتوى وتثري تجربة المستخدم.")
                            Text("• الحماية الأمنية: اعتماد إجراءات حماية متعددة، والتحقق من سلامة البيانات، والحد من فرص الوصول غير المصرح به.")
                            Text("• الخصوصية: إعطاء المستخدم الأولوية في التحكم بكتاباته وبياناته.")
                            Text("• التشفير وحماية المحتوى: توفير آليات تشفير للبيانات والنسخ المحمية، بما يعزز سرية المحتوى وسلامته.")
                            Text("• التصميم المحلي: تنفيذ وظائف الكتابة والتخزين الأساسية على الجهاز، مع تقليل الاعتماد على الخدمات الخارجية حيثما أمكن.")
                            Text(
                                "مفكرة أنوار ثمرة ابتكار وتطوير متواصل، وهدفها أن تكون مساحة كتابة موثوقة تجمع بين الإبداع والأمان واحترام الخصوصية."
                            )
                            Text(
                                "جميع الحقوق محفوظة © 2026، مع مراعاة تراخيص المكونات والمكتبات الخارجية المستخدمة في المشروع.",
                                fontWeight = FontWeight.Medium
                            )
                        }
                    },
                    confirmButton = {
                        TextButton(onClick = { ownershipDialogOpen = false }) { Text("تم") }
                    }
                )
            }
        }
    }
}


@Composable
private fun ContactActionButton(
    label: String,
    glyph: HomeGlyph,
    containerColor: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        modifier = modifier
            .heightIn(min = 46.dp)
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(12.dp),
        color = containerColor,
        border = BorderStroke(1.dp, containerColor.copy(alpha = 0.75f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 9.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            when (glyph) {
                HomeGlyph.WHATSAPP -> Image(
                    painter = painterResource(R.drawable.ic_brand_whatsapp),
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                    colorFilter = ColorFilter.tint(Color.White)
                )
                HomeGlyph.FACEBOOK -> Image(
                    painter = painterResource(R.drawable.ic_brand_facebook),
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                    colorFilter = ColorFilter.tint(Color.White)
                )
                else -> HomeGlyphIcon(glyph, Color.White, Modifier.size(18.dp))
            }
            Spacer(Modifier.width(7.dp))
            Text(
                label,
                color = Color.White,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun HomeDrawerRow(
    label: String,
    textColor: Color,
    glyph: HomeGlyph? = null,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        glyph?.let {
            HomeGlyphIcon(it, textColor.copy(alpha = 0.76f), Modifier.size(20.dp))
            Spacer(Modifier.width(12.dp))
        }
        Text(label, color = textColor, fontSize = 15.sp)
    }
}

@Composable
private fun NativeMemoTopBar(
    darkMode: Boolean,
    onToggleDarkMode: () -> Unit,
    onOpenRadio: () -> Unit,
    onOpenArchive: () -> Unit,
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
                    glyph = HomeGlyph.LOCK,
                    label = "قفل المفكرة",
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
                            HomeServiceItem("إذاعة أنوار المحلية للقرآن الكريم") { onDismissServices(); onOpenRadio() }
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
                    label = "الأرشيف",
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
    PALETTE, SUN, MOON, RADIO, ARCHIVE, LOCK, TOOLS, MENU, PLUS, BOOK, CLOCK, QR, SUPPORT, OWNERSHIP, PHONE, WHATSAPP, FACEBOOK
}

@Composable
private fun HomeHeaderAction(
    glyph: HomeGlyph,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    iconTint: Color = Color.White,
    containerColor: Color = Color.White.copy(alpha = 0.10f),
    borderColor: Color = Color.White.copy(alpha = 0.18f)
) {
    Surface(
        modifier = modifier
            .size(width = 48.dp, height = 48.dp)
            .semantics { contentDescription = label }
            .clip(CircleShape)
            .clickable(onClick = onClick),
        shape = CircleShape,
        color = containerColor,
        border = BorderStroke(1.dp, borderColor)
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
                HomeGlyph.QR -> {
                    outline {
                        moveTo(3f, 3f); lineTo(10f, 3f); lineTo(10f, 10f); lineTo(3f, 10f); close()
                        moveTo(5f, 5f); lineTo(8f, 5f); lineTo(8f, 8f); lineTo(5f, 8f); close()
                        moveTo(14f, 3f); lineTo(21f, 3f); lineTo(21f, 10f); lineTo(14f, 10f); close()
                        moveTo(16f, 5f); lineTo(19f, 5f); lineTo(19f, 8f); lineTo(16f, 8f); close()
                        moveTo(3f, 14f); lineTo(10f, 14f); lineTo(10f, 21f); lineTo(3f, 21f); close()
                        moveTo(5f, 16f); lineTo(8f, 16f); lineTo(8f, 19f); lineTo(5f, 19f); close()
                    }
                    drawDot(14f, 14f, 1f, true)
                    drawDot(18f, 14f, 1f, true)
                    drawSegment(14f, 18f, 21f, 18f)
                    drawSegment(18f, 18f, 18f, 21f)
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
                HomeGlyph.TOOLS -> {
                    drawSegment(3.5f, 6f, 20.5f, 6f)
                    drawSegment(3.5f, 12f, 20.5f, 12f)
                    drawSegment(3.5f, 18f, 20.5f, 18f)
                    drawDot(8f, 6f, 2f, true)
                    drawDot(15.5f, 12f, 2f, true)
                    drawDot(10.5f, 18f, 2f, true)
                }
                HomeGlyph.MENU -> {
                    drawSegment(3f, 8f, 21f, 8f)
                    drawSegment(3f, 16f, 18f, 16f)
                }
                HomeGlyph.PLUS -> {
                    drawSegment(12f, 4f, 12f, 20f)
                    drawSegment(4f, 12f, 20f, 12f)
                }
                HomeGlyph.BOOK -> outline {
                    moveTo(3f, 5f)
                    cubicTo(6f, 3.5f, 9.1f, 4f, 12f, 6f)
                    lineTo(12f, 20f)
                    cubicTo(9f, 18f, 6f, 17.5f, 3f, 19f)
                    close()
                    moveTo(12f, 6f)
                    cubicTo(15f, 4f, 18f, 3.5f, 21f, 5f)
                    lineTo(21f, 19f)
                    cubicTo(18f, 17.5f, 15f, 18f, 12f, 20f)
                }
                HomeGlyph.CLOCK -> {
                    drawDot(12f, 12f, 9f)
                    drawSegment(12f, 6f, 12f, 12f)
                    drawSegment(12f, 12f, 16f, 14f)
                }
                HomeGlyph.SUPPORT -> {
                    outline {
                        moveTo(4f, 13f)
                        lineTo(4f, 11f)
                        cubicTo(4f, 6f, 7.5f, 3f, 12f, 3f)
                        cubicTo(16.5f, 3f, 20f, 6f, 20f, 11f)
                        lineTo(20f, 13f)
                        moveTo(4f, 12f)
                        lineTo(4f, 17f)
                        cubicTo(4f, 18.5f, 5f, 19.5f, 6.5f, 19.5f)
                        lineTo(8f, 19.5f)
                        lineTo(8f, 14f)
                        lineTo(5f, 14f)
                        moveTo(20f, 12f)
                        lineTo(20f, 17f)
                        cubicTo(20f, 18.5f, 19f, 19.5f, 17.5f, 19.5f)
                        lineTo(16f, 19.5f)
                        lineTo(16f, 14f)
                        lineTo(19f, 14f)
                    }
                }
                HomeGlyph.OWNERSHIP -> {
                    outline {
                        moveTo(6f, 3f)
                        lineTo(16f, 3f)
                        lineTo(20f, 7f)
                        lineTo(20f, 21f)
                        lineTo(6f, 21f)
                        close()
                        moveTo(16f, 3f)
                        lineTo(16f, 7f)
                        lineTo(20f, 7f)
                    }
                    drawSegment(9f, 12f, 12f, 15f)
                    drawSegment(12f, 15f, 17f, 10f)
                }
                HomeGlyph.PHONE -> {
                    outline {
                        moveTo(6.5f, 3.5f)
                        cubicTo(5.2f, 2.8f, 3.5f, 4.1f, 3.8f, 6f)
                        cubicTo(5.5f, 14.2f, 9.8f, 18.5f, 18f, 20.2f)
                        cubicTo(19.9f, 20.5f, 21.2f, 18.8f, 20.5f, 17.5f)
                        lineTo(17.2f, 14.2f)
                        cubicTo(16.6f, 13.6f, 15.7f, 13.6f, 15.1f, 14.2f)
                        lineTo(13.6f, 15.7f)
                        cubicTo(10.9f, 14.3f, 9.7f, 13.1f, 8.3f, 10.4f)
                        lineTo(9.8f, 8.9f)
                        cubicTo(10.4f, 8.3f, 10.4f, 7.4f, 9.8f, 6.8f)
                        close()
                    }
                }
                HomeGlyph.WHATSAPP -> {
                    outline {
                        moveTo(12f, 2.8f)
                        cubicTo(6.8f, 2.8f, 2.7f, 6.9f, 2.7f, 12f)
                        cubicTo(2.7f, 14f, 3.3f, 15.8f, 4.3f, 17.3f)
                        lineTo(3.1f, 21f)
                        lineTo(7f, 19.9f)
                        cubicTo(8.5f, 20.8f, 10.2f, 21.2f, 12f, 21.2f)
                        cubicTo(17.1f, 21.2f, 21.3f, 17.1f, 21.3f, 12f)
                        cubicTo(21.3f, 6.9f, 17.1f, 2.8f, 12f, 2.8f)
                        close()
                    }
                    outline {
                        moveTo(8.2f, 7.2f)
                        cubicTo(7.5f, 7.3f, 7f, 8f, 7.2f, 9f)
                        cubicTo(8.1f, 12.4f, 10.4f, 15f, 13.6f, 16.6f)
                        cubicTo(14.7f, 17.1f, 15.9f, 16.7f, 16.5f, 15.8f)
                        lineTo(16.9f, 14.8f)
                        lineTo(14.4f, 13.5f)
                        lineTo(13.5f, 14.5f)
                        cubicTo(12.1f, 13.8f, 11.1f, 12.8f, 10.4f, 11.4f)
                        lineTo(11.1f, 10.4f)
                        lineTo(9.9f, 7.9f)
                        close()
                    }
                }
                HomeGlyph.FACEBOOK -> outline {
                    moveTo(14f, 21f)
                    lineTo(14f, 13f)
                    lineTo(17f, 13f)
                    lineTo(17.5f, 9.5f)
                    lineTo(14f, 9.5f)
                    lineTo(14f, 7.5f)
                    cubicTo(14f, 6.5f, 14.5f, 6f, 15.8f, 6f)
                    lineTo(17.7f, 6f)
                    lineTo(17.7f, 3f)
                    lineTo(14.8f, 3f)
                    cubicTo(11.5f, 3f, 10f, 5f, 10f, 8f)
                    lineTo(10f, 9.5f)
                    lineTo(7.2f, 9.5f)
                    lineTo(7.2f, 13f)
                    lineTo(10f, 13f)
                    lineTo(10f, 21f)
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
    BasicTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .clip(RoundedCornerShape(11.dp))
            .background(background)
            .border(1.dp, border, RoundedCornerShape(11.dp))
            .padding(horizontal = 14.dp)
            .semantics { contentDescription = "البحث في المفكرة" },
        readOnly = false,
        singleLine = true,
        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(
            imeAction = androidx.compose.ui.text.input.ImeAction.Search
        ),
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
            .heightIn(min = 48.dp)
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
