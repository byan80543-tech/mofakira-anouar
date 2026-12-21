package com.anwar.mofakira

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Surface
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class NativeProjectInfoActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        setContent {
            AnwarNativeTheme {
                NativeProjectInfoScreen(
                    fingerprint = NativeBuildFingerprintReader.read(this),
                    onBack = { finish() },
                    onCopy = { label, text -> copyText(label, text) },
                    onWhatsApp = { openExternal(NativeProjectInfoContent.WHATSAPP_URL) },
                    onDial = { dialNumber() },
                    onOpenLink = { openExternal(it) }
                )
            }
        }
    }

    private fun copyText(label: String, text: String) {
        runCatching {
            val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText(label, text))
            Toast.makeText(this, "نُسخ النص بنجاح.", Toast.LENGTH_SHORT).show()
        }.onFailure {
            Toast.makeText(this, "تعذّر نسخ النص على هذا الجهاز.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun openExternal(url: String) {
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }.onFailure {
            Toast.makeText(this, "لا يتوفر تطبيق لفتح هذا الرابط.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun dialNumber() {
        runCatching {
            startActivity(Intent(Intent.ACTION_DIAL, Uri.parse(NativeProjectInfoContent.DIAL_URI)))
        }.onFailure {
            Toast.makeText(this, "تعذّر فتح تطبيق الاتصال.", Toast.LENGTH_SHORT).show()
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun NativeProjectInfoScreen(
    fingerprint: NativeBuildFingerprint?,
    onBack: () -> Unit,
    onCopy: (String, String) -> Unit,
    onWhatsApp: () -> Unit,
    onDial: () -> Unit,
    onOpenLink: (String) -> Unit
) {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Scaffold(
            containerColor = AnwarPalette.Background,
            topBar = {
                CenterAlignedTopAppBar(
                    title = {
                        Text(
                            text = "رسالة المشروع والدعم",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.SemiBold
                        )
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "رجوع"
                            )
                        }
                    },
                    colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                        containerColor = AnwarPalette.PrimaryDark,
                        titleContentColor = Color.White,
                        navigationIconContentColor = Color.White
                    )
                )
            }
        ) { innerPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(AnwarPalette.Background)
                    .padding(innerPadding)
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                ProjectInfoIdentityCard()
                ProjectInfoMessageCard(
                    title = "النص العربي",
                    message = NativeProjectInfoContent.arabicMessage,
                    direction = LayoutDirection.Rtl,
                    copyLabel = "نسخ النص العربي",
                    onCopy = { onCopy("رسالة مفكرة أنوار - العربية", NativeProjectInfoContent.arabicMessage) }
                )
                ProjectInfoMessageCard(
                    title = "English version",
                    message = NativeProjectInfoContent.englishMessage,
                    direction = LayoutDirection.Ltr,
                    copyLabel = "Copy English text",
                    onCopy = { onCopy("Mofakira Anouar support message - English", NativeProjectInfoContent.englishMessage) }
                )
                ProjectInfoContactCard(onWhatsApp = onWhatsApp, onDial = onDial)
                ProjectInfoEvidenceCard(onOpenLink = onOpenLink)
                NativeBuildFingerprintCard(
                    fingerprint = fingerprint,
                    onCopy = onCopy,
                    onOpenLink = onOpenLink
                )
            }
        }
    }
}

@Composable
private fun ProjectInfoIdentityCard() {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = AnwarPalette.PrimaryDark),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 15.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Image(
                painter = painterResource(R.drawable.ic_project_info),
                contentDescription = "كتاب مفتوح تعلوه نجمة مغربية",
                modifier = Modifier.size(58.dp)
            )
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text("مفكرة أنوار", color = Color.White, style = MaterialTheme.typography.titleLarge)
                Text(
                    "أنوار أومليلي · الحسيمة، المملكة المغربية",
                    color = Color.White.copy(alpha = 0.88f),
                    style = MaterialTheme.typography.bodySmall
                )
                Text(
                    "صاحب المشروع ومطوّره",
                    color = Color(0xFFD5AF61),
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
private fun ProjectInfoMessageCard(
    title: String,
    message: String,
    direction: LayoutDirection,
    copyLabel: String,
    onCopy: () -> Unit
) {
    CompositionLocalProvider(LocalLayoutDirection provides direction) {
        ProjectInfoCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = title,
                    color = AnwarPalette.PrimaryDark,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.weight(1f))
                ProjectInfoAction(
                    label = copyLabel,
                    onClick = onCopy,
                    emphasized = true
                )
            }
            Text(
                text = message,
                modifier = Modifier.fillMaxWidth(),
                style = TextStyle(
                    color = AnwarPalette.Ink,
                    fontSize = 14.sp,
                    lineHeight = 25.sp,
                    textDirection = if (direction == LayoutDirection.Rtl) {
                        TextDirection.ContentOrRtl
                    } else {
                        TextDirection.ContentOrLtr
                    }
                ),
                textAlign = TextAlign.Start
            )
        }
    }
}

@Composable
private fun ProjectInfoContactCard(
    onWhatsApp: () -> Unit,
    onDial: () -> Unit
) {
    ProjectInfoCard {
        Text(
            text = "للاستفسار أو التواصل أو تقديم الدعم",
            color = AnwarPalette.PrimaryDark,
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = NativeProjectInfoContent.PHONE_NUMBER,
            color = AnwarPalette.Ink,
            fontSize = 18.sp,
            fontWeight = FontWeight.SemiBold
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ProjectInfoAction("واتساب", onWhatsApp, emphasized = true)
            ProjectInfoAction("اتصال", onDial)
        }
        Text(
            text = "التواصل اختياري، ويفتح تطبيقًا خارجيًا عند اختيارك. لا تحتاج إلى إرسال عبارة المرور أو مفاتيح التشفير أو ملفاتك الخاصة.",
            color = AnwarPalette.Muted,
            fontSize = 12.sp,
            lineHeight = 20.sp
        )
    }
}

@Composable
private fun ProjectInfoEvidenceCard(
    onOpenLink: (String) -> Unit
) {
    ProjectInfoCard {
        Text(
            text = "الخصوصية والتوثيق في تطبيق Android الأصلي",
            color = AnwarPalette.PrimaryDark,
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "الأدلة التالية تخص التطبيق الأصلي وشفرة Android واختباراته:",
            color = AnwarPalette.Muted,
            fontSize = 12.sp,
            lineHeight = 19.sp
        )
        NativeProjectInfoContent.androidEvidence.forEach { item ->
            Text(
                text = "•  $item",
                color = AnwarPalette.Ink,
                fontSize = 13.sp,
                lineHeight = 22.sp
            )
        }
        Text(
            text = "تُعرض نتائج الويب في توثيق الويب بصورة مستقلة؛ ولا تُنسب اختبارات الويب إلى تطبيق Android.",
            color = AnwarPalette.Muted,
            fontSize = 12.sp,
            lineHeight = 20.sp
        )
        Text(
            text = "مراجع المصدر والاختبارات",
            color = AnwarPalette.PrimaryDark,
            fontSize = 14.sp,
            fontWeight = FontWeight.Bold
        )
        NativeProjectInfoContent.links.forEach { link ->
            Text(
                text = "↗  " + link.label,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .clickable { onOpenLink(link.url) }
                    .padding(vertical = 7.dp)
                    .semantics { contentDescription = link.label },
                color = AnwarPalette.Primary,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}

@Composable
private fun ProjectInfoCard(
    content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = AnwarPalette.Surface),
        border = androidx.compose.foundation.BorderStroke(1.dp, AnwarPalette.Border),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            content = content
        )
    }
}

@Composable
internal fun ProjectInfoAction(
    label: String,
    onClick: () -> Unit,
    emphasized: Boolean = false
) {
    if (emphasized) {
        Button(
            onClick = onClick,
            contentPadding = androidx.compose.foundation.layout.PaddingValues(
                horizontal = 16.dp,
                vertical = 8.dp
            ),
            shape = MaterialTheme.shapes.large,
            colors = ButtonDefaults.buttonColors(
                containerColor = AnwarPalette.Primary,
                contentColor = Color.White
            ),
            modifier = Modifier.semantics { contentDescription = label }
        ) {
            Text(label, style = MaterialTheme.typography.labelLarge)
        }
    } else {
        OutlinedButton(
            onClick = onClick,
            contentPadding = androidx.compose.foundation.layout.PaddingValues(
                horizontal = 16.dp,
                vertical = 8.dp
            ),
            shape = MaterialTheme.shapes.large,
            modifier = Modifier.semantics { contentDescription = label }
        ) {
            Text(label, style = MaterialTheme.typography.labelLarge)
        }
    }
}
