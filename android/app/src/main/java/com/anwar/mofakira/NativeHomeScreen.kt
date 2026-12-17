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
    onOpenAnouarX: () -> Unit,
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
                    .padding(horizontal = 18.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                NativeWelcomeHeader()

                Card(
                    onClick = onOpenNotebook,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(22.dp),
                    colors = CardDefaults.cardColors(containerColor = AnwarPalette.Green),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 20.dp, vertical = 19.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Text(
                                text = "مفكرة أنوار",
                                color = androidx.compose.ui.graphics.Color.White,
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "القصائد والنصوص والأفكار في مساحة كتابة Android الأصلية",
                                color = androidx.compose.ui.graphics.Color.White.copy(alpha = 0.88f),
                                style = MaterialTheme.typography.bodyMedium
                            )
                        }
                        Text(
                            text = "فتح المفكرة",
                            color = AnwarPalette.Gold,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )
                    }
                }

                Text(
                    text = "خدمات أندرويد الأصلية",
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )

                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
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

                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    NativeServiceCard(
                        title = "السبحة",
                        description = "الأذكار والعدّ المحلي",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenTasbih
                    )
                    NativeServiceCard(
                        title = "أذكار التحصين",
                        description = "إدارة الأذكار الشخصية",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenAdhkar
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    NativeServiceCard(
                        title = "مكتبة PDF",
                        description = "فتح الكتب المحلية",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenPdfLibrary
                    )
                    NativeServiceCard(
                        title = "مكتبة AnouarX",
                        description = "قراءة الأعمال والوثائق المحلية",
                        modifier = Modifier.weight(1f),
                        onClick = onOpenAnouarX
                    )
                }

                NativeServiceCard(
                    title = "ميزان أنوار",
                    description = "محرر شعري وتحليل الوزن والقافية بالمحرك المشترك",
                    modifier = Modifier.fillMaxWidth(),
                    onClick = onOpenNativeWriting
                )

                NativeServiceCard(
                    title = "ساعة العقارب العروضية",
                    description = "قرص أصلي تفاعلي لتتبّع المتحرك والساكن في البحور الستة عشر",
                    modifier = Modifier.fillMaxWidth(),
                    onClick = onOpenProsodyClock
                )

                Text(
                    text = "مسار التوافق",
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )

                Card(
                    onClick = onOpenFullExperience,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = androidx.compose.ui.graphics.Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "التجربة الكاملة المضمّنة",
                            color = AnwarPalette.Navy,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "للوصول إلى الأدوات والوظائف التي لم تنتقل بعد إلى شاشات Android الأصلية.",
                            color = AnwarPalette.Muted,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }

                Spacer(modifier = Modifier.height(4.dp))
            }
        }
    }
}

@Composable
private fun NativeWelcomeHeader() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(AnwarPalette.Navy, RoundedCornerShape(24.dp))
            .padding(horizontal = 22.dp, vertical = 22.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Surface(
            color = AnwarPalette.Gold.copy(alpha = 0.16f),
            shape = RoundedCornerShape(50)
        ) {
            Text(
                text = "تطبيق Android الأصلي",
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                color = AnwarPalette.Gold,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
        Text(
            text = "مفكرة أنوار",
            color = androidx.compose.ui.graphics.Color.White,
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "مساحة عربية للكتابة والمعرفة والخدمات المحلية، بواجهات Android أصلية.",
            color = androidx.compose.ui.graphics.Color.White.copy(alpha = 0.9f),
            style = MaterialTheme.typography.bodyMedium
        )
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
        modifier = modifier.heightIn(min = 132.dp),
        shape = RoundedCornerShape(19.dp),
        colors = CardDefaults.cardColors(containerColor = androidx.compose.ui.graphics.Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(15.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Text(
                    text = title,
                    color = AnwarPalette.Navy,
                    style = MaterialTheme.typography.titleMedium,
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
