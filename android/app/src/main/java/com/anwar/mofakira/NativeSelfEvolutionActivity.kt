package com.anwar.mofakira

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class NativeSelfEvolutionActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        setContent {
            AnwarNativeTheme {
                SelfEvolutionScreen(
                    appVersion = BuildConfig.VERSION_NAME,
                    onBack = { finish() }
                )
            }
        }
    }
}

@Composable
private fun SelfEvolutionScreen(
    appVersion: String,
    onBack: () -> Unit
) {
    var cycleNumber by remember { mutableStateOf(0) }
    var report by remember { mutableStateOf<SelfEvolutionEngine.CycleReport?>(null) }
    var proposalText by remember { mutableStateOf("") }
    var isRunning by remember { mutableStateOf(false) }
    var usageSnapshot by remember { mutableStateOf<NativeScreenUsageLedger.Snapshot?>(null) }
    var auditReport by remember { mutableStateOf(NativeExperienceAuditor.audit(emptyList())) }
    val context = LocalContext.current
    val appContext = context.applicationContext
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        val snapshot = withContext(Dispatchers.IO) {
            NativeScreenUsageLedger.snapshotDetailed(appContext)
        }
        usageSnapshot = snapshot
        auditReport = NativeExperienceAuditor.audit(snapshot.signals)
    }

    val background = Color(AnwarAndroidPalette.Background)
    val ink = Color(AnwarAndroidPalette.OnSurface)
    val muted = Color(AnwarAndroidPalette.Muted)
    val primary = Color(AnwarAndroidPalette.Primary)
    val secondary = Color(AnwarAndroidPalette.Secondary)
    val outline = Color(AnwarAndroidPalette.Outline)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(background)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "محرك البناء الذاتي",
                    color = ink,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "مختبر التجربة والتطوير داخل مفكرة أنوار",
                    color = muted,
                    fontSize = 12.sp
                )
            }
            OutlinedButton(onClick = onBack) {
                Text("رجوع")
            }
        }

        Spacer(Modifier.height(14.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color(AnwarAndroidPalette.PrimaryDark))
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(18.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                BreathingCore()
                Spacer(Modifier.height(12.dp))
                Text(
                    text = "نواة المفكرة",
                    color = Color.White,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (report == null) "العقلان مستعدان للتخطيط والتجربة دون موافقة يدوية" else "اكتملت دورة التحليل والتفاوض",
                    color = Color(0xFFD7E7EA),
                    fontSize = 13.sp,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatusPill("محلي", Color(0xFFDAE9ED), Color(0xFF23434F))
                    StatusPill("معزول", Color(0xFFE6EFE9), Color(0xFF315B49))
                    StatusPill("الإصدار $appVersion", Color(0xFFE9EAF3), Color(0xFF39445D))
                }
            }
        }

        Spacer(Modifier.height(14.dp))
        ExperienceAuditCard(
            report = auditReport,
            encryptedStorageAvailable = usageSnapshot?.encryptedStorageAvailable
        )

        Spacer(Modifier.height(16.dp))

        Text(
            modifier = Modifier.fillMaxWidth(),
            text = "العقلان المستقلان",
            color = ink,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold,
            textAlign = TextAlign.Start
        )
        Spacer(Modifier.height(8.dp))

        val builderNote = report?.builderDraft
        val criticNote = report?.criticReview
        AgentCard(
            name = "المهندس البنّاء",
            role = "يبحث عن أكبر أثر وفرصة ابتكار",
            color = primary,
            note = builderNote,
            emptyMessage = "ينتظر فحص فرص التطوير وترتيبها."
        )
        Spacer(Modifier.height(9.dp))
        AgentCard(
            name = "الناقد الحارس",
            role = "يبحث عن المخاطر والأدلة ونطاق التغيير",
            color = secondary,
            note = criticNote,
            emptyMessage = "ينتظر مراجعة المقترحات والاعتراض عند الحاجة."
        )

        Spacer(Modifier.height(14.dp))
        OutlinedTextField(
            value = proposalText,
            onValueChange = { proposalText = it },
            modifier = Modifier.fillMaxWidth(),
            label = { Text("فكرة أو تحسين تريد تجربته") },
            placeholder = { Text("مثال: حسّن شكل نافذة المكتبة واجعلها Android أصلية") },
            minLines = 2,
            maxLines = 4,
            shape = RoundedCornerShape(16.dp)
        )

        Spacer(Modifier.height(8.dp))

        Button(
            onClick = {
                cycleNumber += 1
                val currentCycle = cycleNumber
                val proposal = proposalText.trim().takeIf { it.isNotEmpty() }
                    ?.let { SelfEvolutionEngine.proposalFromText(it) }
                isRunning = true
                scope.launch {
                    try {
                        val snapshot = withContext(Dispatchers.IO) {
                            NativeScreenUsageLedger.snapshotDetailed(appContext)
                        }
                        usageSnapshot = snapshot
                        auditReport = NativeExperienceAuditor.audit(snapshot.signals)
                        report = withContext(Dispatchers.Default) {
                            SelfEvolutionEngine.runCycle(currentCycle, proposal, snapshot.signals)
                        }
                    } finally {
                        isRunning = false
                    }
                }
            },
            enabled = !isRunning,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            shape = RoundedCornerShape(16.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = primary,
                contentColor = Color.White
            )
        ) {
            Text(
                text = when {
                    isRunning -> "يحلل النوافذ ويجرب الخطة…"
                    proposalText.isBlank() -> if (report == null) "ابدأ دورة البناء الذاتي" else "ابدأ دورة جديدة"
                    else -> "جرّب الفكرة تلقائيًا"
                },
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold
            )
        }

        if (report != null) {
            Spacer(Modifier.height(16.dp))
            CycleResultCard(report = report!!, outline = outline, ink = ink, muted = muted)
        } else {
            Spacer(Modifier.height(12.dp))
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = androidx.compose.foundation.BorderStroke(1.dp, outline)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "كيف تتنفس النواة؟",
                        color = ink,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(Modifier.height(5.dp))
                    Text(
                        text = "يعمل العقلان دون موافقة يدوية. يختبر البنّاء المقترح، ويقيّد الناقد الإجراء الخطر وحده، ثم يعيد البنّاء تشكيل الخطة ويجربها ويغير قراره وفق النتيجة.",
                        color = muted,
                        fontSize = 13.sp,
                        lineHeight = 20.sp
                    )
                }
            }
        }

        Spacer(Modifier.height(14.dp))
        KnowledgeShelfCard(
            context = context,
            expandedByDefault = false
        )

        Spacer(Modifier.height(14.dp))
        Text(
            text = "المختبر يرتب الأولويات ويفحص قواعد التصميم والأمان والوقت محليًا. مرجعيات البرامج هنا منهج تعلم وروابط رسمية وليست برامج سطح مكتب مثبتة داخل APK. توليد رقع Kotlin وبناء APK من داخل الهاتف يحتاج عامل تنفيذ منفصلًا متوافقًا مع الجهاز.",
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp),
            color = muted,
            fontSize = 11.sp,
            lineHeight = 17.sp,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(18.dp))
    }
}

@Composable
private fun ExperienceAuditCard(
    report: NativeExperienceAuditor.Report,
    encryptedStorageAvailable: Boolean?
) {
    val ink = Color(AnwarAndroidPalette.OnSurface)
    val muted = Color(AnwarAndroidPalette.Muted)
    val outline = Color(AnwarAndroidPalette.Outline)

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = androidx.compose.foundation.BorderStroke(1.dp, outline)
    ) {
        Column(modifier = Modifier.padding(15.dp)) {
            Text("جرد النوافذ وجودة التجربة", color = ink, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(5.dp))
            Text(
                "كتالوج من ${report.totalKnownSurfaces} نافذة، سُجل نشاط ${report.observedSurfaceCount} منها.",
                color = muted,
                fontSize = 12.sp
            )
            Text(
                "تغطية تسجيل الزيارات ${report.observationCoveragePercent}% — هذا مؤشر تغطية لا درجة جودة ولا دليلًا على وجود عيب.",
                color = Color(0xFF315B49),
                fontSize = 11.sp,
                lineHeight = 17.sp
            )
            Spacer(Modifier.height(7.dp))
            Text(
                text = when (encryptedStorageAvailable) {
                    true -> "سجل الزيارات: محفوظ بتشفير AES-GCM عبر Android Keystore."
                    false -> "سجل الزيارات غير متاح حاليًا؛ أوقفنا القراءة بدل الرجوع إلى نسخة نصية."
                    null -> "يجري التحقق من التخزين المشفر…"
                },
                color = if (encryptedStorageAvailable == false) Color(0xFF9A3C45) else muted,
                fontSize = 11.sp,
                lineHeight = 17.sp
            )
            Spacer(Modifier.height(9.dp))
            Text("مناطق التفاعل المفهرسة في كتالوج Android: ${report.knownActionCount}", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            report.actionsBySurface.forEach { (activityName, count) ->
                val name = NativeExperienceAuditor.surfaces.firstOrNull { it.activityName == activityName }?.title ?: activityName
                Text("• " + name + ": " + count + " منطقة مفهرسة", color = muted, fontSize = 10.sp)
            }
            Spacer(Modifier.height(9.dp))
            Text("هذا جرد مرجعي لأنشطة Android ومناطق التفاعل المتوقعة؛ لا يدّعي فحص كل عقدة Compose أو إثبات استجابة كل زر دون اختبار واجهة مباشر.", color = muted, fontSize = 10.sp, lineHeight = 16.sp)\n            Spacer(Modifier.height(9.dp))\n            Text("النوافذ الأعلى استخدامًا", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            if (report.mostUsedSurfaces.isEmpty()) {
                Text("لم تتوفر بعد بيانات زيارات كافية؛ يمكنك بدء فحص شامل دون انتظارها.", color = muted, fontSize = 11.sp)
            } else {
                report.mostUsedSurfaces.forEachIndexed { index, item ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "${index + 1}. ${item.profile.title}",
                            color = ink,
                            fontSize = 11.sp,
                            modifier = Modifier.weight(1f)
                        )
                        Text("${item.visits} زيارة", color = muted, fontSize = 11.sp)
                    }
                }
            }
            if (report.unregisteredActivityNames.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                Text("أنشطة تحتاج إلى إدراج", color = Color(0xFF9A6535), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                report.unregisteredActivityNames.forEach {
                    Text("• $it", color = muted, fontSize = 11.sp)
                }
            }
            Spacer(Modifier.height(9.dp))
            Text("أولويات التدقيق المقترحة", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            report.nextActions.take(5).forEach { action ->
                Spacer(Modifier.height(4.dp))
                Text("• ${action.title}", color = Color(AnwarAndroidPalette.Primary), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(action.reason, color = muted, fontSize = 10.sp, lineHeight = 16.sp)
            }
        }
    }
}

@Composable
private fun KnowledgeShelfCard(
    context: android.content.Context,
    expandedByDefault: Boolean
) {
    var expanded by remember { mutableStateOf(expandedByDefault) }
    val refs = if (expanded) NativeEvolutionKnowledgeBase.software
        else NativeEvolutionKnowledgeBase.software.take(4)
    val ink = Color(AnwarAndroidPalette.OnSurface)
    val muted = Color(AnwarAndroidPalette.Muted)
    val outline = Color(AnwarAndroidPalette.Outline)

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = androidx.compose.foundation.BorderStroke(1.dp, outline)
    ) {
        Column(modifier = Modifier.padding(15.dp)) {
            Text("مكتبة المعرفة التصميمية والهندسية", color = ink, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(
                "مراجع رسمية يتعلم منها المحرك مبادئ التصميم والنمذجة والهندسة والفيزياء؛ ليست حزمًا تنفيذية مضمنة داخل التطبيق.",
                color = muted,
                fontSize = 11.sp,
                lineHeight = 17.sp
            )
            refs.forEach { ref ->
                Spacer(Modifier.height(10.dp))
                Text(ref.name, color = Color(AnwarAndroidPalette.Primary), fontSize = 13.sp, fontWeight = FontWeight.Bold)
                Text(ref.field, color = ink, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                Text(ref.lesson, color = muted, fontSize = 11.sp, lineHeight = 17.sp)
                Text("تطبيقه في المفكرة: ${ref.transferToAnouar}", color = muted, fontSize = 10.sp, lineHeight = 16.sp)
                OutlinedButton(
                    onClick = {
                        runCatching {
                            val uri = Uri.parse(ref.officialUrl)
                            require(uri.scheme == "https" && !uri.host.isNullOrBlank())
                            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                        }
                    },
                    modifier = Modifier.height(40.dp)
                ) {
                    Text("فتح المرجع الرسمي", fontSize = 11.sp)
                }
            }
            OutlinedButton(
                onClick = { expanded = !expanded },
                modifier = Modifier.fillMaxWidth().height(44.dp)
            ) {
                Text(if (expanded) "عرض مراجع أقل" else "عرض جميع المراجع (${NativeEvolutionKnowledgeBase.software.size})")
            }
            Spacer(Modifier.height(8.dp))
            Text("مسارات التعلم", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            NativeEvolutionKnowledgeBase.learningPaths.forEach { path ->
                Spacer(Modifier.height(6.dp))
                Text(path.title, color = Color(AnwarAndroidPalette.Primary), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(path.sequence.joinToString(" ← "), color = muted, fontSize = 10.sp, lineHeight = 16.sp)
                Text(path.outcome, color = muted, fontSize = 10.sp, lineHeight = 16.sp)
            }
            Spacer(Modifier.height(8.dp))
            Text("معايير مراجعة أساسية", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            NativeEvolutionKnowledgeBase.principles
                .filter { it.area == "Security" || it.area == "Clocks" }
                .take(6)
                .forEach { principle ->
                    Text("• ${principle.title}: ${principle.rule}", color = muted, fontSize = 10.sp, lineHeight = 16.sp)
                }
        }
    }
}

@Composable
private fun BreathingCore() {
    val transition = rememberInfiniteTransition(label = "anouar-self-evolution")
    val breath by transition.animateFloat(
        initialValue = 0.93f,
        targetValue = 1.07f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500),
            repeatMode = RepeatMode.Reverse
        ),
        label = "core-breath"
    )

    Box(
        modifier = Modifier.size(112.dp),
        contentAlignment = Alignment.Center
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    scaleX = breath
                    scaleY = breath
                }
        ) {
            val center = androidx.compose.ui.geometry.Offset(size.width / 2f, size.height / 2f)
            drawCircle(
                color = Color(0xFF9FC6CB).copy(alpha = 0.45f),
                radius = size.minDimension * 0.47f,
                center = center,
                style = Stroke(width = 2.dp.toPx())
            )
            drawCircle(
                color = Color(0xFFDAE9ED).copy(alpha = 0.85f),
                radius = size.minDimension * 0.34f,
                center = center,
                style = Stroke(width = 2.dp.toPx())
            )
            drawCircle(
                color = Color(0xFF6C9AA1),
                radius = size.minDimension * 0.23f,
                center = center
            )
            drawCircle(
                color = Color.White,
                radius = size.minDimension * 0.105f,
                center = center
            )
        }
    }
}

@Composable
private fun StatusPill(label: String, background: Color, foreground: Color) {
    Surface(
        color = background,
        contentColor = foreground,
        shape = CircleShape
    ) {
        Text(
            text = label,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
            fontSize = 10.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
private fun AgentCard(
    name: String,
    role: String,
    color: Color,
    note: SelfEvolutionEngine.AgentNote?,
    emptyMessage: String
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(AnwarAndroidPalette.Outline))
    ) {
        Column(modifier = Modifier.padding(15.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(11.dp)
                        .clip(CircleShape)
                        .background(color)
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(name, color = Color(AnwarAndroidPalette.OnSurface), fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Text(role, color = Color(AnwarAndroidPalette.Muted), fontSize = 11.sp)
                }
                Text(
                    text = note?.position ?: "جاهز",
                    color = color,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(Modifier.height(9.dp))
            Text(
                text = note?.message ?: emptyMessage,
                color = Color(AnwarAndroidPalette.OnSurface),
                fontSize = 13.sp,
                lineHeight = 20.sp
            )
            if (note != null) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "مؤشر القرار: ${note.score}",
                    color = color,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
private fun CycleResultCard(
    report: SelfEvolutionEngine.CycleReport,
    outline: Color,
    ink: Color,
    muted: Color
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = androidx.compose.foundation.BorderStroke(1.dp, outline)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("نتيجة الدورة ${report.cycleNumber}", color = ink, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                StatusPill(
                    label = if (report.consensusReached) "خطة تجريب جاهزة" else "إعادة ضبط تلقائية",
                    background = if (report.consensusReached) Color(0xFFE6F1E9) else Color(0xFFF8E7E8),
                    foreground = if (report.consensusReached) Color(0xFF315B49) else Color(0xFF9A3C45)
                )
            }
            Spacer(Modifier.height(8.dp))
            Text(report.consensusReason, color = muted, fontSize = 12.sp, lineHeight = 19.sp)

            Spacer(Modifier.height(13.dp))
            Text("ردّ المهندس بعد المراجعة", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(report.builderRevision.message, color = muted, fontSize = 12.sp, lineHeight = 19.sp)

            val assessment = report.criticAssessment
            Spacer(Modifier.height(12.dp))
            Text("مراجعة الناقد: ما الخطأ الحقيقي؟", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            if (assessment.hardBlockers.isEmpty()) {
                Text(
                    text = "لا يملك الناقد صلاحية إلغاء الفكرة. يقيّد الفعل الخطر وحده ويحوّل الملاحظات إلى خطوات اختبار.",
                    color = Color(0xFF315B49),
                    fontSize = 12.sp,
                    lineHeight = 19.sp
                )
            } else {
                assessment.hardBlockers.forEach { blocker ->
                    Text("• $blocker", color = Color(0xFF9A3C45), fontSize = 12.sp, lineHeight = 19.sp)
                }
            }
            assessment.restrictedActions.forEach { action ->
                Text("إجراء مقيّد فقط: $action", color = Color(0xFF9A6535), fontSize = 12.sp, lineHeight = 19.sp)
            }
            assessment.observations.forEach { observation ->
                Text("• $observation", color = muted, fontSize = 12.sp, lineHeight = 19.sp)
            }

            Spacer(Modifier.height(9.dp))
            Text("كيف نحمي الفكرة دون تصغيرها؟", color = ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            assessment.safeguards.forEach { safeguard ->
                Text("✓ $safeguard", color = muted, fontSize = 11.sp, lineHeight = 18.sp)
            }

            if (report.observedWindows.isNotEmpty()) {
                Spacer(Modifier.height(12.dp))
                Text("النوافذ التي لاحظها محليًا", color = ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                report.observedWindows.forEach { window ->
                    Text(
                        "• " + window.screenId + " — " + window.visits + " زيارة، " +
                            (window.foregroundMillis / 1000L) + " ثانية في الواجهة",
                        color = muted,
                        fontSize = 11.sp,
                        lineHeight = 17.sp
                    )
                }
            }

            val plan = report.plan
            if (plan != null) {
                Spacer(Modifier.height(13.dp))
                Text("خطة العمل التي اتفقا عليها", color = ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(6.dp))
                Text(plan.title, color = Color(AnwarAndroidPalette.Primary), fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text(
                    "مسار التخصص: " + when (plan.workstream) {
                        "security" -> "الأمن والتشفير"
                        "clocks" -> "الساعات والهندسة الزمنية"
                        "design" -> "التصميم وتجربة Android"
                        "engineering" -> "الهندسة والفيزياء والابتكار"
                        "surface-audit" -> "جرد النوافذ والأفعال"
                        else -> "تطوير عام"
                    },
                    color = Color(AnwarAndroidPalette.Secondary),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(plan.purpose, color = muted, fontSize = 12.sp, lineHeight = 19.sp)

                Spacer(Modifier.height(9.dp))
                Text("خطوات الخطة", color = ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                plan.steps.forEachIndexed { index, step ->
                    Text("${index + 1}. $step", color = muted, fontSize = 12.sp, lineHeight = 19.sp)
                }

                Spacer(Modifier.height(9.dp))
                Text("معايير القبول", color = ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                plan.acceptanceChecks.forEach { check ->
                    Text("• $check", color = muted, fontSize = 12.sp, lineHeight = 19.sp)
                }
            }

            Spacer(Modifier.height(13.dp))
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = if (report.sandbox.passed) Color(0xFFEAF2EE) else Color(0xFFF8E7E8),
                shape = RoundedCornerShape(14.dp)
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(
                        text = if (report.sandbox.passed) "ضوابط المختبر: اجتازت الخطة" else "المختبر: يعاد ضبط الخطة",
                        color = if (report.sandbox.passed) Color(0xFF315B49) else Color(0xFF9A3C45),
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(report.sandbox.summary, color = ink, fontSize = 12.sp, lineHeight = 19.sp)
                    report.sandbox.checks.forEach { check ->
                        Text("✓ $check", color = muted, fontSize = 11.sp, lineHeight = 18.sp)
                    }
                }
            }
            if (report.planRevisionCount > 0) {
                Spacer(Modifier.height(8.dp))
                Text("تصحيحات الخطة التلقائية: ${report.planRevisionCount}", color = ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(8.dp))
            Text("سجل قرارات الدورة", color = ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            report.decisionHistory.forEach { decision ->
                Text("• $decision", color = muted, fontSize = 11.sp, lineHeight = 17.sp)
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = "حماية الذهبية: المصدر الإنتاجي ${if (report.sandbox.productionSourceChanged) "تغيّر" else "لم يتغير"}، ومفتاح التوقيع ${if (report.sandbox.releaseSigningTouched) "تم لمسه" else "لم يُلمس"}.",
                color = muted,
                fontSize = 10.sp,
                lineHeight = 16.sp
            )
        }
    }
}
