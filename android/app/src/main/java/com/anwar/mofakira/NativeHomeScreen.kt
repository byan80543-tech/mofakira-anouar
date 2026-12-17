package com.anwar.mofakira

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun NativeHomeScreen(
    onOpenNotebook: () -> Unit,
    onOpenPrayer: () -> Unit,
    onOpenAudio: () -> Unit,
    onOpenTasbih: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenPdfLibrary: () -> Unit,
    onOpenNativeWriting: () -> Unit,
    onOpenProsodyClock: () -> Unit,
    onOpenFullExperience: () -> Unit
) {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Scaffold(containerColor = AnwarPalette.Paper) { contentPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(contentPadding)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(15.dp)
            ) {
                NativeWelcomeHeader()

                Text(
                    text = "الكتابة والعَروض",
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    NativePrimaryCard(
                        title = "مساحة الكتابة",
                        description = "اكتب قصيدتك واحفظ مسودتك محليًا",
                        mark = "✎",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenNativeWriting
                    )
                    NativePrimaryCard(
                        title = "ساعة العقارب العروضية",
                        description = "تتبّع الحروف والبحور الستة عشر",
                        mark = "◷",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenProsodyClock
                    )
                }

                Card(
                    onClick = onOpenFullExperience,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = AnwarPalette.Green),
                    elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 17.dp, vertical = 15.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(13.dp)
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = "ميزان أنوار والمفكرة الكاملة",
                                color = Color.White,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "المحرر الكامل، تحليل الأبيات والقافية، والأدوات التعليمية",
                                color = Color.White.copy(alpha = 0.88f),
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                        Text(
                            text = "فتح",
                            color = AnwarPalette.Gold,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }
                }

                Text(
                    text = "مكتبتك وأدواتك",
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    NativeServiceCard(
                        title = "مكتبة PDF",
                        description = "الكتب والوثائق المحلية",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenPdfLibrary
                    )
                    NativeServiceCard(
                        title = "الدفتر المحلي",
                        description = "أعمالك الشخصية المشفّرة",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenNotebook
                    )
                }

                Text(
                    text = "الخدمات",
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    NativeServiceCard(
                        title = "مواقيت الصلاة",
                        description = "المواقيت وإعدادات الأذان",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenPrayer
                    )
                    NativeServiceCard(
                        title = "الصوتيات",
                        description = "القرآن والإذاعات والدروس",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenAudio
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    NativeServiceCard(
                        title = "السبحة",
                        description = "الأذكار والعدّ المحلي",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenTasbih
                    )
                    NativeServiceCard(
                        title = "أذكار التحصين",
                        description = "الأذكار اليومية وإدارتها",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenAdhkar
                    )
                }

                Spacer(modifier = Modifier.height(5.dp))
            }
        }
    }
}

@Composable
private fun NativeWelcomeHeader() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(AnwarPalette.Navy, RoundedCornerShape(22.dp))
            .padding(horizontal = 20.dp, vertical = 19.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = "أنوار — حارس الكلمة",
            color = AnwarPalette.Gold,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold
        )
        Text(
            text = "مفكرة أنوار",
            color = Color.White,
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "الكتابة وأدوات الكاتب وميزان العَروض",
            color = Color.White.copy(alpha = 0.9f),
            style = MaterialTheme.typography.bodyMedium
        )
    }
}

@Composable
private fun NativePrimaryCard(
    title: String,
    description: String,
    mark: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = modifier.heightIn(min = 142.dp),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(13.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Surface(
                color = AnwarPalette.Paper,
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = mark,
                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp),
                    color = AnwarPalette.Green,
                    fontSize = 23.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(
                    text = title,
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = description,
                    color = AnwarPalette.Muted,
                    style = MaterialTheme.typography.bodySmall
                )
            }
            Text(
                text = "فتح",
                color = AnwarPalette.Green,
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp
            )
        }
    }
}

@Composable
private fun NativeServiceCard(
    title: String,
    description: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = modifier.heightIn(min = 104.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(13.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = title,
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = description,
                    color = AnwarPalette.Muted,
                    style = MaterialTheme.typography.bodySmall
                )
            }
            Text(
                text = "فتح",
                color = AnwarPalette.Green,
                fontWeight = FontWeight.Bold,
                fontSize = 11.sp
            )
        }
    }
}
