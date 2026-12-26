package com.anwar.mofakira

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.Divider
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

internal data class NativePrayerCountryOption(
    val api: String,
    val label: String,
    val defaultCity: String,
    val method: String,
    val timeZone: String
)

internal data class NativePrayerTimeRow(
    val key: String,
    val name: String,
    val time: String,
    val isNext: Boolean = false
)

internal data class NativePrayerScreenState(
    val country: String = "Morocco",
    val countryLabel: String = "المغرب",
    val city: String = "Meknes",
    val cityLabel: String = "مكناس",
    val todayLabel: String = "",
    val prayerTimes: List<NativePrayerTimeRow> = emptyList(),
    val nextPrayerName: String = "بانتظار المواقيت",
    val nextPrayerTime: String = "--:--",
    val countdown: String = "--:--:--",
    val volume: Float = 0.9f,
    val adhanEnabled: Boolean = false,
    val status: String = "تُحفظ الإعدادات على هذا الجهاز.",
    val refreshing: Boolean = false
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun NativePrayerScreen(
    state: NativePrayerScreenState,
    countries: List<NativePrayerCountryOption>,
    cities: List<Pair<String, String>>,
    onBack: () -> Unit,
    onCountrySelected: (String) -> Unit,
    onCitySelected: (String) -> Unit,
    onVolumeChanged: (Float) -> Unit,
    onAdhanEnabledChanged: (Boolean) -> Unit,
    onSaveAndRefresh: () -> Unit,
    onTestAudio: () -> Unit,
    onRequestBackgroundAccess: () -> Unit,
    onOpenServices: () -> Unit
) {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Scaffold(
            containerColor = AnwarPalette.Background,
            topBar = {
                CenterAlignedTopAppBar(
                    title = {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("مواقيت الصلاة", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                            Text("مواعيد محلية وجدولة أذان دقيقة", color = AnwarPalette.Muted, fontSize = 11.sp)
                        }
                    },
                    navigationIcon = { TextButtonBack(onBack) },
                    colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                        containerColor = AnwarPalette.Background,
                        titleContentColor = AnwarPalette.Ink
                    )
                )
            }
        ) { insets ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(insets)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(state.cityLabel, color = AnwarPalette.Ink, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                        Text(state.todayLabel, color = AnwarPalette.Muted, fontSize = 12.sp)
                    }
                    Surface(shape = CircleShape, color = AnwarPalette.PrimaryContainer) {
                        Text(
                            if (state.country == "Morocco") "GMT · UTC" else "توقيت المدينة",
                            color = AnwarPalette.PrimaryDark,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                        )
                    }
                }

                NextPrayerHero(state.nextPrayerName, state.nextPrayerTime, state.countdown)

                SectionTitle("مواقيت اليوم", "المواعيد محسوبة حسب المدينة وطريقة الحساب المحددة")
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(22.dp),
                    colors = CardDefaults.cardColors(containerColor = AnwarPalette.Surface),
                    elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                ) {
                    if (state.prayerTimes.isEmpty()) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(20.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text("لا توجد مواقيت محمّلة لهذا اليوم بعد.", color = AnwarPalette.Muted, fontSize = 13.sp)
                            Spacer(Modifier.height(8.dp))
                            Text(
                                "استخدم زر حفظ وتحديث المواقيت لإعادة الحساب محلياً.",
                                color = AnwarPalette.Muted,
                                fontSize = 11.sp,
                                textAlign = TextAlign.Center
                            )
                        }
                    } else {
                        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 5.dp)) {
                            state.prayerTimes.forEachIndexed { index, item ->
                                PrayerTimeLine(item)
                                if (index != state.prayerTimes.lastIndex) Divider(color = AnwarPalette.Border.copy(alpha = 0.75f))
                            }
                        }
                    }
                }

                SectionTitle("الموقع", "اختر الدولة والمدينة من قائمة المدن المدعومة")
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(22.dp),
                    colors = CardDefaults.cardColors(containerColor = AnwarPalette.Surface)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        PrayerDropdown(
                            label = "الدولة",
                            value = state.countryLabel,
                            options = countries.map { it.api to it.label },
                            onSelected = onCountrySelected
                        )
                        PrayerDropdown(
                            label = "المدينة",
                            value = state.cityLabel,
                            options = cities,
                            onSelected = onCitySelected
                        )
                        Text(
                            text = if (state.country == "Morocco") {
                                "تُستخدم ساعة المغرب الرسمية GMT دون الاعتماد على بيانات المنطقة الزمنية القديمة في الهاتف."
                            } else {
                                "تُستخدم إحداثيات المدينة والمنطقة الزمنية المرتبطة بها في الحساب المحلي."
                            },
                            color = AnwarPalette.Muted,
                            fontSize = 11.sp,
                            lineHeight = 17.sp
                        )
                    }
                }

                SectionTitle("صوت الأذان", "تسجيل كامل محفوظ داخل التطبيق")
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(22.dp),
                    colors = CardDefaults.cardColors(containerColor = AnwarPalette.Surface)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(46.dp)
                                    .clip(RoundedCornerShape(15.dp))
                                    .background(AnwarPalette.PrimaryContainer),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("♫", color = AnwarPalette.PrimaryDark, fontSize = 22.sp)
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text("الأذان المسجّل", color = AnwarPalette.Ink, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                Text("صوت محلي كامل · يعمل دون إنترنت", color = AnwarPalette.Muted, fontSize = 11.sp)
                            }
                            Surface(shape = RoundedCornerShape(10.dp), color = AnwarPalette.PrimaryContainer) {
                                Text(
                                    "2:34",
                                    color = AnwarPalette.PrimaryDark,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 11.sp,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp)
                                )
                            }
                        }
                        Divider(color = AnwarPalette.Border)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("مستوى الصوت", modifier = Modifier.weight(1f), color = AnwarPalette.Ink, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                            Text((state.volume * 100).toInt().toString() + "٪", color = AnwarPalette.Primary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                        Slider(
                            value = state.volume.coerceIn(0f, 1f),
                            onValueChange = onVolumeChanged,
                            valueRange = 0f..1f
                        )
                        FilledTonalButton(
                            onClick = onTestAudio,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp),
                            colors = ButtonDefaults.filledTonalButtonColors(
                                containerColor = AnwarPalette.PrimaryContainer,
                                contentColor = AnwarPalette.PrimaryDark
                            )
                        ) {
                            Text("تجربة صوت الأذان")
                        }
                    }
                }

                SectionTitle("التشغيل التلقائي", "يعمل الأذان من خدمة Android حتى عند إغلاق الشاشة")
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(22.dp),
                    colors = CardDefaults.cardColors(containerColor = AnwarPalette.Surface)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("تشغيل الأذان في وقته", color = AnwarPalette.Ink, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                Text("جدولة دقيقة عبر منبّه Android", color = AnwarPalette.Muted, fontSize = 11.sp)
                            }
                            Switch(checked = state.adhanEnabled, onCheckedChange = onAdhanEnabledChanged)
                        }
                        Divider(color = AnwarPalette.Border)
                        Text(
                            "يتطلب التشغيل الدقيق إذن «المنبهات والتذكيرات». تُحفظ الإعدادات مشفّرة ويجري الحساب على الجهاز دون إرسال الموقع.",
                            color = AnwarPalette.Muted,
                            fontSize = 11.sp,
                            lineHeight = 17.sp
                        )
                        OutlinedButton(
                            onClick = onRequestBackgroundAccess,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
                        ) {
                            Text("إعداد أذان الخلفية")
                        }
                    }
                }

                Button(
                    onClick = onSaveAndRefresh,
                    enabled = !state.refreshing,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 54.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AnwarPalette.Primary,
                        contentColor = Color.White
                    ),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Text(
                        if (state.refreshing) "يجري تحديث المواقيت..." else "حفظ وتحديث المواقيت",
                        fontWeight = FontWeight.SemiBold
                    )
                }

                if (state.refreshing) {
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth(),
                        color = AnwarPalette.Primary
                    )
                }
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(15.dp),
                    color = AnwarPalette.SurfaceVariant
                ) {
                    Text(
                        state.status,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                        color = AnwarPalette.Muted,
                        fontSize = 11.sp,
                        lineHeight = 17.sp
                    )
                }
                OutlinedButton(
                    onClick = onOpenServices,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
                ) {
                    Text("الخدمات القرآنية والدينية")
                }
                Spacer(Modifier.height(8.dp))
            }
        }
    }
}

@Composable
private fun TextButtonBack(onBack: () -> Unit) {
    IconButton(onClick = onBack) {
        Text("رجوع", color = AnwarPalette.Primary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun NextPrayerHero(prayerName: String, time: String, countdown: String) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(
                Brush.linearGradient(
                    listOf(AnwarPalette.PrimaryDark, AnwarPalette.Primary, AnwarPalette.Secondary)
                )
            )
            .padding(horizontal = 20.dp, vertical = 22.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            Surface(shape = CircleShape, color = Color.White.copy(alpha = 0.13f)) {
                Text(
                    "الصلاة القادمة",
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
                    color = Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
            }
            Text(prayerName, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 21.sp)
            Text(time, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 34.sp)
            Text("متبقي $countdown", color = Color.White.copy(alpha = 0.82f), fontSize = 12.sp)
        }
    }
}

@Composable
private fun SectionTitle(title: String, subtitle: String) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(title, color = AnwarPalette.Ink, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        Text(subtitle, color = AnwarPalette.Muted, fontSize = 11.sp)
    }
}

@Composable
private fun PrayerTimeLine(item: NativePrayerTimeRow) {
    val active = item.isNext
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Surface(
            shape = CircleShape,
            color = if (active) AnwarPalette.PrimaryContainer else AnwarPalette.SurfaceVariant,
            modifier = Modifier.size(38.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Text(
                    item.name.take(1),
                    color = if (active) AnwarPalette.PrimaryDark else AnwarPalette.Muted,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp
                )
            }
        }
        Spacer(Modifier.width(12.dp))
        Text(
            item.name,
            modifier = Modifier.weight(1f),
            color = if (active) AnwarPalette.PrimaryDark else AnwarPalette.Ink,
            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
            fontSize = 14.sp
        )
        Text(
            item.time,
            color = if (active) AnwarPalette.Primary else AnwarPalette.Ink,
            fontWeight = FontWeight.Bold,
            fontSize = 16.sp
        )
    }
}

@Composable
private fun PrayerDropdown(
    label: String,
    value: String,
    options: List<Pair<String, String>>,
    onSelected: (String) -> Unit
) {
    var expanded by remember(value, options) { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(label, color = AnwarPalette.Muted, fontSize = 12.sp, fontWeight = FontWeight.Medium)
        Box {
            OutlinedButton(
                onClick = { expanded = true },
                modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(
                    value,
                    modifier = Modifier.weight(1f),
                    textAlign = TextAlign.Start,
                    color = AnwarPalette.Ink
                )
                Text("⌄", color = AnwarPalette.Primary, fontSize = 18.sp)
            }
            DropdownMenu(
                expanded = expanded,
                onDismissRequest = { expanded = false },
                modifier = Modifier.heightIn(max = 340.dp)
            ) {
                options.forEach { option ->
                    DropdownMenuItem(
                        text = { Text(option.second, color = AnwarPalette.Ink) },
                        onClick = {
                            expanded = false
                            onSelected(option.first)
                        }
                    )
                }
            }
        }
    }
}
