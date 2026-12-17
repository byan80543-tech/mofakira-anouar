package com.anwar.mofakira

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private object NativeClockColors {
    val background = Color(0xFF0B1110)
    val low = Color(0xFF101816)
    val panel = Color(0xFF17221F)
    val panelRaised = Color(0xFF1D2B27)
    val line = Color(0xFF344A43)
    val ink = Color(0xFFEEF6F2)
    val muted = Color(0xFFA5B8B0)
    val teal = Color(0xFF4ADE80)
    val tealLight = Color(0xFFBBF7D0)
    val gold = Color(0xFFFBBF24)
    val goldLight = Color(0xFFFFE9A6)
    val darkGold = Color(0xFF704D1E)
}

@Composable
internal fun NativeProsodyClockScreen(
    isHostActive: Boolean,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val catalog = remember { runCatching { NativeProsodyClockCatalog.load(context) }.getOrNull() }
    BackHandler(onBack = onBack)

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        if (catalog == null) {
            Scaffold(containerColor = NativeClockColors.background) { padding ->
                Column(
                    modifier = Modifier.fillMaxSize().padding(padding).padding(22.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Text("ساعة العقارب العروضية", color = NativeClockColors.ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text(
                        "تعذر قراءة سجل الساعة المضمّن في التطبيق. أعد تثبيت النسخة بعد اكتمال بنائها.",
                        color = NativeClockColors.muted
                    )
                    ClockControlButton("رجوع", onClick = onBack, primary = true)
                }
            }
        } else {
            NativeProsodyClockContent(catalog = catalog, context = context, isHostActive = isHostActive, onBack = onBack)
        }
    }
}

@Composable
private fun NativeProsodyClockContent(
    catalog: NativeProsodyClockCatalog,
    context: Context,
    isHostActive: Boolean,
    onBack: () -> Unit
) {
    val preferences = remember(context) {
        context.getSharedPreferences("anwar_prosody_clock_preferences_v3", Context.MODE_PRIVATE)
    }
    val initialState = remember(catalog, preferences) {
        val firstMeter = catalog.meters.first()
        val savedKey = preferences.getString("meterKey", firstMeter.key) ?: firstMeter.key
        val range = catalog.ranges[savedKey] ?: catalog.ranges.getValue(firstMeter.key)
        val savedOffset = preferences.getInt("stepOffset", 0).coerceIn(0, range.end - range.start)
        Triple(
            range.start + savedOffset,
            preferences.getInt("completedCycles", 0).coerceAtLeast(0),
            preferences.getInt("stepPauseMs", catalog.intervalMs.toInt()).takeIf { it in VALID_PAUSES } ?: catalog.intervalMs.toInt()
        )
    }

    var currentIndex by remember(catalog) { mutableStateOf(initialState.first) }
    var motionStep by remember(catalog) { mutableStateOf(0) }
    var completedCycles by remember(catalog) { mutableStateOf(initialState.second) }
    var stepPauseMs by remember(catalog) { mutableStateOf(initialState.third) }
    var autoJumpMeters by remember(catalog) { mutableStateOf(preferences.getBoolean("autoJumpMeters", true)) }
    var wantsToRun by remember(catalog) { mutableStateOf(true) }
    var toastMessage by remember { mutableStateOf("") }
    var pulseKey by remember { mutableStateOf(0) }
    var pulse by remember { mutableStateOf(false) }

    val currentTick = catalog.tick(currentIndex)
    val currentMeter = catalog.meters[currentTick.meterIndex]
    val currentFoot = currentMeter.feet[currentTick.footIndex]
    val activeSlot = NativeClockMotion.stationForStep(motionStep, catalog.stationCount)
    val visibleStations = remember(currentIndex, motionStep, autoJumpMeters) {
        catalog.window(currentIndex, activeSlot, autoJumpMeters)
    }
    val handRotation by animateFloatAsState(
        // Keep an unwrapped angle. Modulo here makes 330° -> 0° animate
        // backwards through almost a full revolution at the station boundary.
        targetValue = NativeClockMotion.angleForStep(motionStep),
        animationSpec = tween(durationMillis = 320, easing = FastOutSlowInEasing),
        label = "native-clock-hand"
    )
    val specimenScale by animateFloatAsState(
        targetValue = if (pulse) 1.025f else 1f,
        animationSpec = tween(durationMillis = if (pulse) 100 else 180, easing = FastOutSlowInEasing),
        label = "native-clock-specimen"
    )

    fun persist() {
        val tick = catalog.tick(currentIndex)
        val range = catalog.ranges.getValue(tick.meterKey)
        preferences.edit()
            .putString("meterKey", tick.meterKey)
            .putInt("stepOffset", currentIndex - range.start)
            .putInt("completedCycles", completedCycles)
            .putInt("stepPauseMs", stepPauseMs)
            .putBoolean("autoJumpMeters", autoJumpMeters)
            .apply()
    }

    fun pulseSpecimen() {
        pulseKey += 1
    }

    fun flashJump(meterName: String) {
        toastMessage = "انتقال فجائي إلى: بحر " + meterName
    }

    fun alignHandToTop() {
        motionStep = NativeClockMotion.alignToStation(motionStep, 0, catalog.stationCount)
    }

    fun advanceStep() {
        val tick = catalog.tick(currentIndex)
        val range = catalog.ranges.getValue(tick.meterKey)
        if (currentIndex >= range.end) {
            completedCycles += 1
            if (autoJumpMeters) {
                val nextMeter = catalog.meters[(tick.meterIndex + 1) % catalog.meters.size]
                currentIndex = catalog.ranges.getValue(nextMeter.key).start
                flashJump(nextMeter.name)
            } else {
                currentIndex = range.start
            }
        } else {
            currentIndex += 1
        }
        motionStep += 1
        persist()
        pulseSpecimen()
    }

    fun stepBackward() {
        val tick = catalog.tick(currentIndex)
        val range = catalog.ranges.getValue(tick.meterKey)
        if (currentIndex <= range.start) {
            if (autoJumpMeters) {
                val previousMeter = catalog.meters[(tick.meterIndex - 1 + catalog.meters.size) % catalog.meters.size]
                currentIndex = catalog.ranges.getValue(previousMeter.key).end
            } else {
                currentIndex = range.end
            }
        } else {
            currentIndex -= 1
        }
        motionStep -= 1
        persist()
        pulseSpecimen()
    }

    fun jumpToNextMeter() {
        val nextMeter = catalog.meters[(currentTick.meterIndex + 1) % catalog.meters.size]
        currentIndex = catalog.ranges.getValue(nextMeter.key).start
        alignHandToTop()
        persist()
        flashJump(nextMeter.name)
        pulseSpecimen()
    }

    fun changeMeter(meterKey: String) {
        val range = catalog.ranges[meterKey] ?: return
        currentIndex = range.start
        alignHandToTop()
        persist()
        flashJump(catalog.meters[range.meterIndex].name)
        pulseSpecimen()
    }

    fun selectStation(stationIndex: Int) {
        if (stationIndex !in 0 until catalog.stationCount) return
        val offset = NativeClockMotion.shortestDelta(activeSlot, stationIndex, catalog.stationCount)
        val range = catalog.ranges.getValue(currentTick.meterKey)
        val rangeLength = range.end - range.start + 1
        currentIndex = if (autoJumpMeters) {
            catalog.normalize(currentIndex + offset)
        } else {
            range.start + (((currentIndex - range.start + offset) % rangeLength) + rangeLength) % rangeLength
        }
        motionStep += offset
        persist()
        pulseSpecimen()
    }

    fun resetClock() {
        currentIndex = catalog.ranges.getValue(catalog.meters.first().key).start
        alignHandToTop()
        persist()
        pulseSpecimen()
    }

    LaunchedEffect(currentIndex, wantsToRun, isHostActive, stepPauseMs, autoJumpMeters) {
        if (wantsToRun && isHostActive) {
            delay(stepPauseMs.toLong())
            advanceStep()
        }
    }
    LaunchedEffect(pulseKey) {
        if (pulseKey > 0) {
            pulse = true
            delay(200)
            pulse = false
        }
    }
    LaunchedEffect(toastMessage) {
        if (toastMessage.isNotBlank()) {
            delay(2100)
            toastMessage = ""
        }
    }

    Scaffold(containerColor = NativeClockColors.background) { contentPadding ->
        Column(
            modifier = Modifier.fillMaxSize()
                .padding(contentPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 12.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            ClockHeader(
                completedCycles = completedCycles,
                autoJumpMeters = autoJumpMeters,
                toastMessage = toastMessage,
                onBack = onBack
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                ClockBadge(
                    text = if (wantsToRun) "الساعة تعمل" else "الساعة متوقفة مؤقتًا",
                    accent = wantsToRun,
                    modifier = Modifier.weight(1f)
                )
                ClockBadge(
                    text = if (autoJumpMeters) "التنقل التلقائي" else "تثبيت البحر",
                    accent = false,
                    modifier = Modifier.weight(1f)
                )
            }

            ClockPanel(modifier = Modifier.fillMaxWidth(), padding = 10.dp) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                        val dialSize = maxWidth.coerceAtMost(when { maxWidth <= 420.dp -> 340.dp; maxWidth <= 650.dp -> 390.dp; else -> 430.dp })
                        Box(
                            modifier = Modifier.align(Alignment.Center).size(dialSize)
                        ) {
                            NativeClockDial(
                                stations = visibleStations,
                                activeSlot = activeSlot,
                                handRotation = handRotation,
                                pulse = pulse,
                                onStationClick = ::selectStation
                            )
                        }
                    }

                    ClockSpecimen(
                        tick = currentTick,
                        station = activeSlot + 1,
                        step = currentIndex + 1,
                        totalSteps = catalog.sequence.size,
                        scale = specimenScale
                    )
                }
            }

            ClockPanel(modifier = Modifier.fillMaxWidth(), padding = 14.dp) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text("البحر العروضي الحالي", color = Color(0xFF88A097), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            Text("بحر " + currentMeter.name, color = NativeClockColors.ink, fontSize = 23.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Serif)
                        }
                        ClockDropdown(
                            label = "اختر البحر",
                            selectedLabel = currentMeter.name,
                            options = catalog.meters.map { it.key to ("بحر " + it.name) },
                            onSelect = ::changeMeter
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(9.dp)
                    ) {
                        Text(currentTick.footVocalized, color = NativeClockColors.tealLight, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif)
                        Text(
                            "الحرف " + arabicNumber(currentTick.letterIndex + 1) + " من " +
                                arabicNumber(currentTick.footLetterCount) + " • التفعيلة " +
                                arabicNumber(currentTick.footIndex + 1) + " من " + arabicNumber(currentTick.meterFootCount),
                            color = NativeClockColors.muted,
                            fontSize = 11.sp
                        )
                    }

                    Surface(
                        color = Color(0xFF1B2A25),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF2DD4BF).copy(alpha = 0.17f), RoundedCornerShape(10.dp))
                    ) {
                        Text(
                            catalog.explain(currentTick),
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            color = Color(0xFFE0EBE5),
                            fontSize = 12.sp,
                            lineHeight = 21.sp
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ClockTag(currentTick.state + " · " + currentTick.symbol)
                        ClockTag("النمط: " + currentTick.footPattern.map { if (it == '1') "/" else "0" }.joinToString(""))
                        ClockTag(currentTick.segmentation?.let { "التقسيم: " + it } ?: "التفعيلة من السجل الصوتي المعتمد")
                    }

                    Text("حروف ورموز التفعيلة الحالية:", color = Color(0xFF91A79D), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        currentFoot.letters.forEachIndexed { index, letter ->
                            ClockToken(letter, if (currentFoot.pattern[index] == '1') "/" else "0", index == currentTick.letterIndex)
                        }
                    }

                    Text("تفعيلات البحر الكاملة:", color = Color(0xFF91A79D), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        currentMeter.feet.forEachIndexed { index, foot ->
                            ClockFootChip(foot.name, index == currentTick.footIndex)
                        }
                    }
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(7.dp), modifier = Modifier.fillMaxWidth()) {
                    ClockControlButton(
                        text = if (wantsToRun) "إيقاف مؤقت" else "استئناف الحركة",
                        primary = true,
                        modifier = Modifier.weight(1f),
                        onClick = { wantsToRun = !wantsToRun }
                    )
                    ClockControlButton("⏮ خطوة للخلف", modifier = Modifier.weight(1f), onClick = ::stepBackward)
                    ClockControlButton("خطوة للأمام ⏭", modifier = Modifier.weight(1f), onClick = ::advanceStep)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(7.dp), modifier = Modifier.fillMaxWidth()) {
                    ClockControlButton("إعادة من البداية", modifier = Modifier.weight(1f), onClick = ::resetClock)
                    ClockControlButton("⚡ انتقال فجائي للبحر التالي", modifier = Modifier.weight(1f), onClick = ::jumpToNextMeter)
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ClockDropdown(
                        label = "وقفة الخطوة",
                        selectedLabel = pauseLabel(stepPauseMs),
                        options = VALID_PAUSES.map { it to pauseLabel(it) },
                        onSelect = { selected ->
                            stepPauseMs = selected
                            persist()
                        },
                        modifier = Modifier.weight(1f)
                    )
                    ClockControlButton(
                        text = if (autoJumpMeters) "التدوير التلقائي: مفعّل" else "تثبيت البحر الحالي",
                        modifier = Modifier.weight(1f),
                        onClick = {
                            autoJumpMeters = !autoJumpMeters
                            persist()
                        }
                    )
                }
            }

            ClockGuide(catalog = catalog, currentMeter = currentMeter)
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    "التفعيلة " + arabicNumber(currentTick.footIndex + 1) + " من " +
                        arabicNumber(currentTick.meterFootCount) + " · " + currentTick.state,
                    color = Color(0xFF93A99F),
                    fontSize = 11.sp
                )
                Text(if (wantsToRun && isHostActive) "الساعة تعمل" else "الساعة متوقفة مؤقتًا", color = NativeClockColors.teal, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(6.dp))
        }
    }
}

@Composable
private fun ClockHeader(
    completedCycles: Int,
    autoJumpMeters: Boolean,
    toastMessage: String,
    onBack: () -> Unit
) {
    ClockPanel(modifier = Modifier.fillMaxWidth(), padding = 14.dp) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("ساعة العقارب العروضية", color = NativeClockColors.ink, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Serif)
                    Text("أنوار أومليلي", color = NativeClockColors.tealLight, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(onClick = onBack, contentPadding = ButtonDefaults.TextButtonContentPadding) {
                    Text("رجوع", color = NativeClockColors.tealLight, fontSize = 12.sp)
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                ClockBadge("الدورات المكتملة: " + arabicNumber(completedCycles), accent = true)
                ClockBadge(if (autoJumpMeters) "التنقل التلقائي بين البحور" else "تثبيت البحر الحالي", accent = false)
            }
            if (toastMessage.isNotBlank()) {
                ClockBadge(toastMessage, accent = true, modifier = Modifier.fillMaxWidth())
            }
        }
    }
}

@Composable
private fun NativeClockDial(
    stations: List<NativeClockTick>,
    activeSlot: Int,
    handRotation: Float,
    pulse: Boolean,
    onStationClick: (Int) -> Unit
) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val diameter = maxWidth
        val center = diameter * 0.5f
        val radius = diameter * 0.32f

        Canvas(modifier = Modifier.fillMaxSize()) {
            val dialRadius = size.minDimension * 0.49f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0xFF23332E), Color(0xFF14201C), NativeClockColors.background),
                    center = Offset(size.width * 0.50f, size.height * 0.42f),
                    radius = dialRadius
                ),
                radius = dialRadius
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color.White.copy(alpha = 0.055f), Color.Transparent),
                    center = Offset(size.width * 0.37f, size.height * 0.28f),
                    radius = dialRadius * 0.76f
                ),
                radius = dialRadius
            )
            drawCircle(
                brush = Brush.linearGradient(
                    colors = listOf(Color(0xFF71877D), Color(0xFF273B34), Color(0xFF51675D), Color(0xFF1A2C26), Color(0xFF71847A), Color(0xFF293D36))
                ),
                radius = dialRadius,
                style = Stroke(width = 5.dp.toPx())
            )
            drawCircle(Color(0xFF2DD4BF).copy(alpha = 0.10f), radius = dialRadius * 0.96f, style = Stroke(width = 1.2.dp.toPx()))
            drawCircle(Color(0xFFACBDB5).copy(alpha = 0.18f), radius = dialRadius * 0.98f, style = Stroke(width = 0.7.dp.toPx()))
            drawCircle(Color(0xFFFBBF24).copy(alpha = 0.20f), radius = dialRadius * 0.69f, style = Stroke(width = 1.dp.toPx()))
            drawCircle(Color(0xFF2DD4BF).copy(alpha = 0.23f), radius = dialRadius * 0.51f, style = Stroke(width = 1.dp.toPx(), pathEffect = androidx.compose.ui.graphics.PathEffect.dashPathEffect(floatArrayOf(3.dp.toPx(), 4.dp.toPx()))))

            repeat(60) { index ->
                val angle = (index * 6.0 - 90.0) * PI / 180.0
                val major = index % 5 == 0
                val outer = dialRadius * 0.97f
                val inner = dialRadius * if (major) 0.92f else 0.945f
                val start = Offset(size.width / 2f + cos(angle).toFloat() * inner, size.height / 2f + sin(angle).toFloat() * inner)
                val end = Offset(size.width / 2f + cos(angle).toFloat() * outer, size.height / 2f + sin(angle).toFloat() * outer)
                drawLine(
                    color = if (major) NativeClockColors.gold.copy(alpha = 0.74f) else NativeClockColors.teal.copy(alpha = 0.40f),
                    start = start,
                    end = end,
                    strokeWidth = if (major) 1.6.dp.toPx() else 0.7.dp.toPx()
                )
            }

            val rivetPositions = listOf(0.15f to 0.15f, 0.85f to 0.15f, 0.15f to 0.85f, 0.85f to 0.85f)
            rivetPositions.forEach { (x, y) ->
                val point = Offset(size.width * x, size.height * y)
                drawCircle(Color(0xFF687A6D), radius = 3.5.dp.toPx(), center = point)
                drawCircle(
                    brush = Brush.radialGradient(listOf(Color(0xFFFFF6C8), Color(0xFFC9A44E), Color(0xFF66552E))),
                    radius = 2.8.dp.toPx(),
                    center = point
                )
            }

            val centerPoint = Offset(size.width / 2f, size.height / 2f)
            val handAngle = (handRotation - 90f) * PI / 180.0
            val handInset = if (size.minDimension <= 420.dp.toPx()) 24.5.dp.toPx() else 27.dp.toPx()
            val handLength = (size.minDimension * 0.32f) - handInset
            val handEnd = Offset(
                centerPoint.x + cos(handAngle).toFloat() * handLength,
                centerPoint.y + sin(handAngle).toFloat() * handLength
            )
            // The moving glow is anchored to the animated hand tip, so the
            // flash and the pointer always travel on the same path and direction.
            drawCircle(
                color = NativeClockColors.gold.copy(alpha = if (pulse) 0.28f else 0.12f),
                radius = (if (pulse) 10.dp else 6.dp).toPx(),
                center = handEnd,
                style = Stroke(width = (if (pulse) 2.dp else 1.dp).toPx())
            )
            drawCircle(
                color = NativeClockColors.goldLight.copy(alpha = if (pulse) 0.72f else 0.36f),
                radius = (if (pulse) 3.dp else 2.dp).toPx(),
                center = handEnd
            )
            drawLine(
                brush = Brush.linearGradient(
                    colors = listOf(Color(0xFF76521D), Color(0xFFBD8F38), Color(0xFFFFF0B7), Color(0xFFD4A548), Color(0xFF674719)),
                    start = centerPoint,
                    end = handEnd
                ),
                start = centerPoint,
                end = handEnd,
                strokeWidth = 2.5.dp.toPx()
            )
            drawLine(
                color = Color(0xFFFFF7D6).copy(alpha = 0.72f),
                start = Offset(centerPoint.x + 1.dp.toPx(), centerPoint.y),
                end = Offset(centerPoint.x + cos(handAngle).toFloat() * (handLength - 10.dp.toPx()) + 1.dp.toPx(), centerPoint.y + sin(handAngle).toFloat() * (handLength - 10.dp.toPx())),
                strokeWidth = 0.7.dp.toPx()
            )
            val arrowBase = Offset(
                centerPoint.x + cos(handAngle).toFloat() * (handLength - 7.dp.toPx()),
                centerPoint.y + sin(handAngle).toFloat() * (handLength - 7.dp.toPx())
            )
            val sideAngle = handAngle + PI / 2.0
            val arrow = Path().apply {
                moveTo(handEnd.x, handEnd.y)
                lineTo(
                    arrowBase.x + cos(sideAngle).toFloat() * 4.dp.toPx(),
                    arrowBase.y + sin(sideAngle).toFloat() * 4.dp.toPx()
                )
                lineTo(
                    arrowBase.x - cos(sideAngle).toFloat() * 4.dp.toPx(),
                    arrowBase.y - sin(sideAngle).toFloat() * 4.dp.toPx()
                )
                close()
            }
            drawPath(arrow, brush = Brush.linearGradient(listOf(Color(0xFFFFF4C9), Color(0xFFA87525)), start = arrowBase, end = handEnd))
            drawCircle(Color(0xFF09100D), radius = 15.dp.toPx(), center = centerPoint)
            drawCircle(
                brush = Brush.radialGradient(listOf(Color(0xFFFFF4C5), Color(0xFFD8AD4E), Color(0xFF966C25), Color(0xFF382A15))),
                radius = 12.5.dp.toPx(),
                center = centerPoint
            )
            drawCircle(Color(0xFF26312B), radius = 3.dp.toPx(), center = centerPoint)
        }

        val compactDial = diameter <= 420.dp
        val stationSize = if (compactDial) 39.dp else 44.dp
        stations.forEachIndexed { index, station ->
            val angle = (index * 30.0 - 90.0) * PI / 180.0
            val x = center + radius * cos(angle).toFloat() - stationSize / 2f
            val y = center + radius * sin(angle).toFloat() - stationSize / 2f
            val current = index == activeSlot
            val symbolSize = stationSize - if (current) 8.dp else 16.dp
            Box(
                modifier = Modifier.offset(x = x, y = y)
                    .size(stationSize)
                    .clip(CircleShape)
                    .clickable { onStationClick(index) },
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier.size(symbolSize)
                        .shadow(if (current) 8.dp else 3.dp, CircleShape)
                        .clip(CircleShape)
                        .background(
                            if (current) Brush.radialGradient(
                                listOf(Color(0xFFFFFCE0), Color(0xFFFFF1B0), Color(0xFFFFDC72), Color(0xFFF2B844), Color(0xFFDCA83E), Color(0xFF704D1E))
                            ) else Brush.linearGradient(
                                listOf(Color(0xFF1A2924), Color(0xFF080D0B))
                            )
                        )
                        .border(
                            width = 1.dp,
                            color = if (current) Color(0xFFFFEFAE) else Color(0x4DA8BDB7),
                            shape = CircleShape
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        station.symbol,
                        color = if (current) Color(0xFF34260B) else if (station.symbol == "/") NativeClockColors.gold else NativeClockColors.teal,
                        fontSize = if (current) 18.sp else 16.sp,
                        fontWeight = FontWeight.Black,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }

            val letterX = center + (radius + 39.dp) * cos(angle).toFloat() - 20.dp
            val letterY = center + (radius + 39.dp) * sin(angle).toFloat() - 14.dp
            Box(
                modifier = Modifier.offset(x = letterX, y = letterY).size(width = 40.dp, height = 28.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    station.letter,
                    color = if (current) Color(0xFFFFE9A6) else Color(0xFFD4E1DC),
                    fontSize = if (current) { if (compactDial) 17.sp else 19.sp } else { if (compactDial) 14.sp else 16.sp },
                    fontWeight = FontWeight.ExtraBold,
                    fontFamily = FontFamily.Serif,
                    textAlign = TextAlign.Center,
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
private fun ClockSpecimen(
    tick: NativeClockTick,
    station: Int,
    step: Int,
    totalSteps: Int,
    scale: Float
) {
    Row(
        modifier = Modifier.fillMaxWidth().graphicsLayer(scaleX = scale, scaleY = scale)
            .clip(RoundedCornerShape(17.dp))
            .background(Brush.linearGradient(listOf(Color(0xFF20312C), Color(0xFF121B18))))
            .border(1.dp, Color(0xFF2DD4BF).copy(alpha = 0.42f), RoundedCornerShape(17.dp))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text("الحرف والرمز النشط الآن", color = Color(0xFFA8BCB4), fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
            Text("المحطة " + arabicNumber(station) + " من ١٢", color = NativeClockColors.muted, fontSize = 10.sp)
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(tick.letter, color = NativeClockColors.ink, fontSize = 31.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Serif)
            Box(
                modifier = Modifier.size(38.dp).clip(RoundedCornerShape(10.dp))
                    .background(if (tick.symbol == "/") Color(0x33FBBF24) else Color(0x332DD4BF))
                    .border(1.dp, if (tick.symbol == "/") Color(0x88FBBF24) else Color(0x882DD4BF), RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.Center
            ) {
                Text(tick.symbol, color = if (tick.symbol == "/") NativeClockColors.gold else NativeClockColors.teal, fontSize = 23.sp, fontWeight = FontWeight.Black, fontFamily = FontFamily.Monospace)
            }
            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                ClockBadge(if (tick.state == "متحرك") "حرف متحرك" else "حرف ساكن", accent = tick.symbol == "/")
                Text("خطوة " + arabicNumber(step) + " من " + arabicNumber(totalSteps), color = NativeClockColors.muted, fontSize = 9.sp)
            }
        }
    }
}

@Composable
private fun ClockGuide(catalog: NativeProsodyClockCatalog, currentMeter: NativeClockMeter) {
    ClockPanel(modifier = Modifier.fillMaxWidth(), padding = 15.dp) {
        Column(verticalArrangement = Arrangement.spacedBy(11.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("مرشد ساعة أنوار العروضية", color = NativeClockColors.ink, fontSize = 19.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif)
                ClockBadge("١٦ بحرًا", accent = false)
            }
            Text("تعلّم كيف يتكوّن الوزن من المتحرك والساكن:", color = Color(0xFFA9BBB3), fontSize = 12.sp, lineHeight = 19.sp)
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("المتحرك (/): حرف عليه فتحة أو ضمة أو كسرة. توضّح الساعة حركته وسبب اعتباره متحركًا.", color = NativeClockColors.ink, fontSize = 12.sp, lineHeight = 20.sp)
                Text("الساكن (0): حرف عليه سكون أو حرف مد. توضّح الساعة سبب اعتباره ساكنًا.", color = NativeClockColors.ink, fontSize = 12.sp, lineHeight = 20.sp)
            }
            Text(
                "تتبّع الحروف حرفًا حرفًا، وتعرّف على سبب حركة كل حرف أو سكونه، حتى تفهم كيف تنتظم الحروف في التفعيلات.",
                color = Color(0xFFDCE8E2),
                fontSize = 12.sp,
                lineHeight = 21.sp
            )

            ClockPanel(modifier = Modifier.fillMaxWidth(), padding = 10.dp, inner = true) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("الوحدات الإيقاعية الست في الميزان", color = NativeClockColors.gold, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                    catalog.units.chunked(2).forEach { pair ->
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                            pair.forEach { unit ->
                                Row(
                                    modifier = Modifier.weight(1f).clip(RoundedCornerShape(9.dp))
                                        .background(Color(0xFF1B2823))
                                        .border(1.dp, Color(0xFF2A3B34), RoundedCornerShape(9.dp))
                                        .padding(horizontal = 8.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(unit.title, color = NativeClockColors.ink, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                    Text(
                                        unit.pattern.map { if (it == '1') "/" else "0" }.joinToString(" "),
                                        color = NativeClockColors.gold,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 11.sp
                                    )
                                }
                            }
                            if (pair.size == 1) Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp))
                    .background(Color(0xFF101815)).border(1.dp, NativeClockColors.line, RoundedCornerShape(10.dp))
                    .padding(10.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("البحر " + arabicNumber(currentMeter.meterIndex + 1) + " من ١٦", color = NativeClockColors.muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(currentMeter.form, color = Color(0xFF8DE4D1), fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
            Text("تسلسل البحر الحالي", color = Color(0xFF91A79D), fontSize = 11.sp, fontWeight = FontWeight.Bold)
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState())
                    .clip(RoundedCornerShape(10.dp)).background(Color(0xFF101815))
                    .border(1.dp, NativeClockColors.line, RoundedCornerShape(10.dp)).padding(9.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                currentMeter.feet.forEachIndexed { index, foot ->
                    Text(
                        foot.name + if (index < currentMeter.feet.lastIndex) " ·" else "",
                        color = Color(0xFFEBD59B),
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Serif,
                        maxLines = 1
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                ClockLegendDot("متحرك", NativeClockColors.gold)
                ClockLegendDot("ساكن", NativeClockColors.teal)
            }
        }
    }
}

@Composable
private fun ClockLegendDot(label: String, color: Color) {
    Row(
        modifier = Modifier.clip(CircleShape).background(Color(0xFF23332E)).padding(horizontal = 9.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(label, color = NativeClockColors.ink, fontSize = 10.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ClockTag(text: String) {
    Surface(
        color = Color(0xFF202F2A),
        shape = CircleShape,
        modifier = Modifier.border(1.dp, Color(0xFF354941), CircleShape)
    ) {
        Text(text, modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp), color = Color(0xFFDCE9E3), fontSize = 10.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ClockToken(letter: String, symbol: String, isCurrent: Boolean) {
    Column(
        modifier = Modifier.clip(RoundedCornerShape(9.dp))
            .background(if (isCurrent) Brush.linearGradient(listOf(Color(0x44FBBF24), Color(0x332DD4BF))) else Brush.linearGradient(listOf(Color(0xFF1C2924), Color(0xFF1C2924))))
            .border(1.dp, if (isCurrent) NativeClockColors.gold else Color(0xFF3A4D44), RoundedCornerShape(9.dp))
            .padding(horizontal = 9.dp, vertical = 5.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(letter, color = if (isCurrent) Color.White else Color(0xFFC2D0C9), fontSize = 15.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif)
        Text(symbol, color = if (symbol == "/") NativeClockColors.gold else NativeClockColors.teal, fontSize = 11.sp, fontWeight = FontWeight.Black, fontFamily = FontFamily.Monospace)
    }
}

@Composable
private fun ClockFootChip(name: String, isCurrent: Boolean) {
    Surface(
        color = if (isCurrent) NativeClockColors.teal else Color(0xFF202E29),
        shape = CircleShape,
        modifier = Modifier.border(1.dp, if (isCurrent) Color(0xFF8ADCC9) else Color(0xFF354940), CircleShape)
    ) {
        Text(name, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), color = if (isCurrent) Color(0xFF06231D) else Color(0xFFB4C4BC), fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif)
    }
}

@Composable
private fun ClockBadge(text: String, accent: Boolean, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier.border(1.dp, if (accent) NativeClockColors.teal.copy(alpha = 0.40f) else Color(0xFF40564D), CircleShape),
        color = if (accent) Color(0x1A2DD4BF) else Color(0x66040A09),
        shape = CircleShape
    ) {
        Text(
            text,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            color = if (accent) NativeClockColors.tealLight else Color(0xFFDCE9E3),
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
private fun ClockControlButton(
    text: String,
    modifier: Modifier = Modifier,
    primary: Boolean = false,
    onClick: () -> Unit
) {
    if (primary) {
        Button(
            onClick = onClick,
            modifier = modifier.height(39.dp),
            shape = CircleShape,
            contentPadding = ButtonDefaults.ContentPadding,
            colors = ButtonDefaults.buttonColors(containerColor = NativeClockColors.teal, contentColor = Color(0xFF05201D))
        ) {
            Text(text, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1)
        }
    } else {
        OutlinedButton(
            onClick = onClick,
            modifier = modifier.height(39.dp),
            shape = CircleShape,
            contentPadding = ButtonDefaults.ContentPadding,
            colors = ButtonDefaults.outlinedButtonColors(contentColor = NativeClockColors.ink),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3B5048))
        ) {
            Text(text, fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1)
        }
    }
}

@Composable
private fun <T> ClockDropdown(
    label: String,
    selectedLabel: String,
    options: List<Pair<T, String>>,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }
    Box(modifier = modifier) {
        OutlinedButton(
            onClick = { expanded = true },
            modifier = Modifier.fillMaxWidth().height(39.dp),
            shape = CircleShape,
            contentPadding = ButtonDefaults.ContentPadding,
            colors = ButtonDefaults.outlinedButtonColors(contentColor = NativeClockColors.muted),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF40574E))
        ) {
            Text(label + ": " + selectedLabel + " ▾", fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1)
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { (value, title) ->
                DropdownMenuItem(
                    text = { Text(title) },
                    onClick = {
                        expanded = false
                        onSelect(value)
                    }
                )
            }
        }
    }
}

@Composable
private fun ClockPanel(
    modifier: Modifier = Modifier,
    padding: androidx.compose.ui.unit.Dp,
    inner: Boolean = false,
    content: @Composable () -> Unit
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(if (inner) 13.dp else 18.dp),
        colors = CardDefaults.cardColors(containerColor = if (inner) Color(0xFF0F1714) else NativeClockColors.panel),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, if (inner) Color(0xFF2E423B) else Color(0xFF30443E))
    ) {
        Box(
            modifier = Modifier.fillMaxWidth().padding(padding)
        ) {
            content()
        }
    }
}

private fun pauseLabel(value: Int): String = when (value) {
    1000 -> "١ ثانية"
    1500 -> "١٫٥ ثانية"
    2000 -> "٢ ثانية"
    3000 -> "٣ ثوانٍ"
    else -> "٢ ثانية"
}

private val VALID_PAUSES = setOf(1000, 1500, 2000, 3000)
