package com.anwar.mofakira

import android.graphics.Color as AndroidColor
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.absoluteOffset
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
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
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray
import org.json.JSONObject
import java.text.Normalizer
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private object NativeProsodyClockPalette {
    val Background = Color(0xFF0B1110)
    val Panel = Color(0xFF17221F)
    val PanelRaised = Color(0xFF1D2B27)
    val PanelDeep = Color(0xFF101816)
    val Line = Color(0xFF344A43)
    val Ink = Color(0xFFEEF6F2)
    val Muted = Color(0xFFA5B8B0)
    val Teal = Color(0xFF2DD4BF)
    val TealLight = Color(0xFF99F6E4)
    val Gold = Color(0xFFFBBF24)
    val GoldLight = Color(0xFFFFF0A6)
}

private data class NativeClockFoot(
    val key: String,
    val variantKey: String?,
    val name: String,
    val vocalized: String,
    val rule: String?,
    val segmentation: String?,
    val pattern: List<String>,
    val letters: List<String>,
    val footIndex: Int
)

private data class NativeClockMeter(
    val key: String,
    val name: String,
    val form: String,
    val meterIndex: Int,
    val patternText: String,
    val feet: List<NativeClockFoot>
)

private data class NativeClockTick(
    val id: String,
    val meterKey: String,
    val meterName: String,
    val meterIndex: Int,
    val meterStart: Int,
    val meterFootCount: Int,
    val meterPattern: String,
    val footKey: String,
    val footName: String,
    val footVocalized: String,
    val footPattern: List<String>,
    val footIndex: Int,
    val footLetterCount: Int,
    val letterIndex: Int,
    val letter: String,
    val symbol: String,
    val state: String,
    val segmentation: String?
)

private data class NativeClockUnit(
    val id: String,
    val title: String,
    val family: String,
    val pattern: List<String>,
    val description: String
)

private data class NativeClockRange(
    val start: Int,
    val end: Int,
    val meterIndex: Int
)

private data class NativeProsodyClockData(
    val meters: List<NativeClockMeter>,
    val sequence: List<NativeClockTick>,
    val units: List<NativeClockUnit>,
    val ranges: Map<String, NativeClockRange>,
    val intervalMs: Long,
    val stationCount: Int
) {
    companion object {
        fun load(activity: ComponentActivity): NativeProsodyClockData {
            val raw = activity.assets.open("prosody-clock.json")
                .bufferedReader(Charsets.UTF_8)
                .use { it.readText() }
            val root = JSONObject(raw)
            require(root.optString("format") == "anwar-native-prosody-clock" &&
                root.optInt("version", -1) == 1
            ) { "بيانات ساعة أنوار غير متوافقة مع إصدار التطبيق." }

            val metersJson = root.getJSONArray("meters")
            val meters = ArrayList<NativeClockMeter>(metersJson.length())
            for (meterIndex in 0 until metersJson.length()) {
                val item = metersJson.getJSONObject(meterIndex)
                val feetJson = item.getJSONArray("feet")
                val feet = ArrayList<NativeClockFoot>(feetJson.length())
                for (footIndex in 0 until feetJson.length()) {
                    val foot = feetJson.getJSONObject(footIndex)
                    val letters = stringArray(foot.getJSONArray("letters"))
                    val pattern = stringArray(foot.getJSONArray("pattern"))
                    require(letters.isNotEmpty() && letters.size == pattern.size &&
                        pattern.all { it == "1" || it == "0" }
                    ) { "توجد تفعيلة غير مكتملة في سجل الساعة." }
                    feet += NativeClockFoot(
                        key = foot.optString("key"),
                        variantKey = optionalString(foot, "variantKey"),
                        name = foot.optString("name"),
                        vocalized = foot.optString("vocalized"),
                        rule = optionalString(foot, "rule"),
                        segmentation = optionalString(foot, "segmentation"),
                        pattern = pattern,
                        letters = letters,
                        footIndex = foot.optInt("footIndex", footIndex)
                    )
                }
                meters += NativeClockMeter(
                    key = item.optString("key"),
                    name = item.optString("name"),
                    form = item.optString("form"),
                    meterIndex = item.optInt("meterIndex", meterIndex),
                    patternText = item.optString("patternText"),
                    feet = feet
                )
            }

            val sequenceJson = root.getJSONArray("sequence")
            val sequence = ArrayList<NativeClockTick>(sequenceJson.length())
            val starts = linkedMapOf<String, NativeClockRange>()
            for (index in 0 until sequenceJson.length()) {
                val item = sequenceJson.getJSONObject(index)
                val tick = NativeClockTick(
                    id = item.optString("id"),
                    meterKey = item.optString("meterKey"),
                    meterName = item.optString("meterName"),
                    meterIndex = item.optInt("meterIndex"),
                    meterStart = item.optInt("meterStart"),
                    meterFootCount = item.optInt("meterFootCount"),
                    meterPattern = item.optString("meterPattern"),
                    footKey = item.optString("footKey"),
                    footName = item.optString("footName"),
                    footVocalized = item.optString("footVocalized"),
                    footPattern = stringArray(item.getJSONArray("footPattern")),
                    footIndex = item.optInt("footIndex"),
                    footLetterCount = item.optInt("footLetterCount"),
                    letterIndex = item.optInt("letterIndex"),
                    letter = item.optString("letter"),
                    symbol = item.optString("symbol"),
                    state = item.optString("state"),
                    segmentation = optionalString(item, "segmentation")
                )
                require(tick.symbol == "/" || tick.symbol == "0") {
                    "رمز غير معروف في تسلسل الساعة."
                }
                sequence += tick
                val prior = starts[tick.meterKey]
                starts[tick.meterKey] = if (prior == null) {
                    NativeClockRange(index, index, tick.meterIndex)
                } else {
                    prior.copy(end = index)
                }
            }

            val sourceStationCount = root.optInt("stationCount", -1)
            require(sourceStationCount == 12) { "عدد محطات ساعة أنوار غير متوافق." }

            val unitsJson = root.getJSONArray("units")
            val units = ArrayList<NativeClockUnit>(unitsJson.length())
            for (index in 0 until unitsJson.length()) {
                val unit = unitsJson.getJSONObject(index)
                units += NativeClockUnit(
                    id = unit.optString("id"),
                    title = unit.optString("title"),
                    family = unit.optString("family"),
                    pattern = stringArray(unit.getJSONArray("pattern")),
                    description = unit.optString("description")
                )
            }

            require(meters.size == 16 && sequence.isNotEmpty() &&
                starts.size == 16 && units.size == 6
            ) { "سجل الساعة لا يحتوي البحور الستة عشر والوحدات الإيقاعية الست." }

            return NativeProsodyClockData(
                meters = meters,
                sequence = sequence,
                units = units,
                ranges = starts,
                intervalMs = root.optLong("intervalMs", 2000L).coerceIn(1000L, 3000L),
                stationCount = sourceStationCount
            )
        }

        private fun stringArray(array: JSONArray): List<String> =
            List(array.length()) { index -> array.getString(index) }

        private fun optionalString(objectValue: JSONObject, key: String): String? {
            if (objectValue.isNull(key)) return null
            return objectValue.optString(key).takeIf { it.isNotBlank() && it != "null" }
        }
    }
}

private data class NativeClockUiState(
    val currentIndex: Int,
    val motionStep: Int = 0,
    val completedCycles: Int = 0,
    val stepPauseMs: Int = 2000,
    val autoJumpMeters: Boolean = true,
    val isRunning: Boolean = true
)

class NativeProsodyClockActivity : ComponentActivity() {
    private val screenState = mutableStateOf<NativeClockUiState?>(null)
    private val loadError = mutableStateOf<String?>(null)
    private lateinit var clockData: NativeProsodyClockData
    private val timerHandler = Handler(Looper.getMainLooper())
    private var activityResumed = false

    private val timerPulse = object : Runnable {
        override fun run() {
            val state = screenState.value ?: return
            if (!activityResumed || !state.isRunning) return
            advanceStep(manual = false)
            val next = screenState.value
            if (next != null && activityResumed && next.isRunning) {
                timerHandler.postDelayed(this, next.stepPauseMs.toLong())
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = AndroidColor.rgb(11, 17, 16)
        window.navigationBarColor = AndroidColor.rgb(11, 17, 16)
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        runCatching {
            clockData = NativeProsodyClockData.load(this)
            screenState.value = loadPreferences()
        }.onFailure { error ->
            loadError.value = error.message ?: "تعذر فتح ساعة أنوار العروضية."
        }

        setContent {
            AnwarNativeTheme {
                val error = loadError.value
                val state = screenState.value
                if (error != null) {
                    NativeProsodyClockError(message = error, onBack = { finish() })
                } else if (state != null) {
                    NativeProsodyClockScreen(
                        data = clockData,
                        state = state,
                        onBack = { finish() },
                        onToggleRun = ::toggleRun,
                        onStepBack = ::stepBackward,
                        onStepForward = { advanceStep(manual = true) },
                        onReset = ::resetClock,
                        onJumpNextMeter = ::jumpToNextMeter,
                        onChooseMeter = ::changeMeter,
                        onChoosePause = ::changePause,
                        onToggleAutoJump = ::toggleAutoJump,
                        onChooseStation = ::chooseStation
                    )
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        activityResumed = true
        scheduleTimer()
    }

    override fun onPause() {
        activityResumed = false
        timerHandler.removeCallbacks(timerPulse)
        super.onPause()
    }

    override fun onDestroy() {
        timerHandler.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    private fun loadPreferences(): NativeClockUiState {
        val prefs = getSharedPreferences(PREFERENCES, MODE_PRIVATE)
        val firstMeter = clockData.meters.first()
        val savedKey = prefs.getString(KEY_METER, firstMeter.key) ?: firstMeter.key
        val range = clockData.ranges[savedKey] ?: clockData.ranges.getValue(firstMeter.key)
        val offset = prefs.getInt(KEY_STEP_OFFSET, 0).coerceIn(0, range.end - range.start)
        val defaultPause = clockData.intervalMs.toInt()
        val pause = prefs.getInt(KEY_STEP_PAUSE, defaultPause).takeIf {
            it in VALID_PAUSES
        } ?: defaultPause
        return NativeClockUiState(
            currentIndex = range.start + offset,
            motionStep = 0,
            completedCycles = prefs.getInt(KEY_COMPLETED_CYCLES, 0).coerceAtLeast(0),
            stepPauseMs = pause,
            autoJumpMeters = prefs.getBoolean(KEY_AUTO_JUMP, true),
            isRunning = true
        )
    }

    private fun currentTick(state: NativeClockUiState): NativeClockTick =
        clockData.sequence[state.currentIndex.coerceIn(0, clockData.sequence.lastIndex)]

    private fun currentRange(state: NativeClockUiState): NativeClockRange =
        clockData.ranges.getValue(currentTick(state).meterKey)

    private fun commitState(next: NativeClockUiState, persist: Boolean = true) {
        screenState.value = next
        if (persist) {
            val tick = currentTick(next)
            val range = currentRange(next)
            getSharedPreferences(PREFERENCES, MODE_PRIVATE).edit()
                .putString(KEY_METER, tick.meterKey)
                .putInt(KEY_STEP_OFFSET, next.currentIndex - range.start)
                .putInt(KEY_COMPLETED_CYCLES, next.completedCycles)
                .putInt(KEY_STEP_PAUSE, next.stepPauseMs)
                .putBoolean(KEY_AUTO_JUMP, next.autoJumpMeters)
                .apply()
        }
    }

    private fun scheduleTimer() {
        timerHandler.removeCallbacks(timerPulse)
        val state = screenState.value ?: return
        if (activityResumed && state.isRunning) {
            timerHandler.postDelayed(timerPulse, state.stepPauseMs.toLong())
        }
    }

    private fun toggleRun() {
        val state = screenState.value ?: return
        commitState(state.copy(isRunning = !state.isRunning))
        scheduleTimer()
    }

    private fun advanceStep(manual: Boolean) {
        val state = screenState.value ?: return
        val tick = currentTick(state)
        val range = currentRange(state)
        var nextIndex = state.currentIndex
        var cycles = state.completedCycles

        if (state.currentIndex >= range.end) {
            cycles += 1
            if (state.autoJumpMeters) {
                val nextMeterIndex = (tick.meterIndex + 1) % clockData.meters.size
                val nextMeter = clockData.meters[nextMeterIndex]
                nextIndex = clockData.ranges.getValue(nextMeter.key).start
                android.widget.Toast.makeText(
                    this,
                    "انتقال إلى بحر " + nextMeter.name,
                    android.widget.Toast.LENGTH_SHORT
                ).show()
            } else {
                nextIndex = range.start
            }
        } else {
            nextIndex += 1
        }

        commitState(
            state.copy(
                currentIndex = nextIndex,
                motionStep = state.motionStep + 1,
                completedCycles = cycles
            )
        )
        if (manual && state.isRunning) scheduleTimer()
    }

    private fun stepBackward() {
        val state = screenState.value ?: return
        val tick = currentTick(state)
        val range = currentRange(state)
        val nextIndex = if (state.currentIndex <= range.start) {
            if (state.autoJumpMeters) {
                val previousMeterIndex =
                    (tick.meterIndex - 1 + clockData.meters.size) % clockData.meters.size
                val previousMeter = clockData.meters[previousMeterIndex]
                clockData.ranges.getValue(previousMeter.key).end
            } else {
                range.end
            }
        } else {
            state.currentIndex - 1
        }
        commitState(
            state.copy(
                currentIndex = nextIndex,
                motionStep = positiveModulo(state.motionStep + clockData.stationCount - 1, clockData.stationCount)
            )
        )
        if (state.isRunning) scheduleTimer()
    }

    private fun jumpToNextMeter() {
        val state = screenState.value ?: return
        val tick = currentTick(state)
        val nextMeter = clockData.meters[(tick.meterIndex + 1) % clockData.meters.size]
        val range = clockData.ranges.getValue(nextMeter.key)
        commitState(state.copy(currentIndex = range.start, motionStep = 0))
        if (state.isRunning) scheduleTimer()
    }

    private fun resetClock() {
        val state = screenState.value ?: return
        val first = clockData.meters.first()
        val range = clockData.ranges.getValue(first.key)
        commitState(state.copy(currentIndex = range.start, motionStep = 0))
        if (state.isRunning) scheduleTimer()
    }

    private fun changeMeter(meterKey: String) {
        val state = screenState.value ?: return
        val range = clockData.ranges[meterKey] ?: return
        commitState(state.copy(currentIndex = range.start, motionStep = 0))
        if (state.isRunning) scheduleTimer()
        val meter = clockData.meters.firstOrNull { it.key == meterKey } ?: return
        android.widget.Toast.makeText(
            this,
            "انتقال إلى بحر " + meter.name,
            android.widget.Toast.LENGTH_SHORT
        ).show()
    }

    private fun changePause(value: Int) {
        if (value !in VALID_PAUSES) return
        val state = screenState.value ?: return
        commitState(state.copy(stepPauseMs = value))
        if (state.isRunning) scheduleTimer()
    }

    private fun toggleAutoJump() {
        val state = screenState.value ?: return
        commitState(state.copy(autoJumpMeters = !state.autoJumpMeters))
    }

    private fun stationSources(state: NativeClockUiState): List<Int> {
        val tick = currentTick(state)
        val range = currentRange(state)
        val activeSlot = positiveModulo(state.motionStep, clockData.stationCount)
        val length = range.end - range.start + 1
        return List(clockData.stationCount) { stationIndex ->
            val offset = (stationIndex - activeSlot + clockData.stationCount) % clockData.stationCount
            if (state.autoJumpMeters) {
                (state.currentIndex + offset) % clockData.sequence.size
            } else {
                range.start + positiveModulo(state.currentIndex - range.start + offset, length)
            }
        }
    }

    private fun chooseStation(targetSlot: Int) {
        val state = screenState.value ?: return
        if (targetSlot !in 0 until clockData.stationCount) return
        val activeSlot = positiveModulo(state.motionStep, clockData.stationCount)
        val offset = (targetSlot - activeSlot + clockData.stationCount) % clockData.stationCount
        val sources = stationSources(state)
        commitState(
            state.copy(
                currentIndex = sources[targetSlot],
                motionStep = state.motionStep + offset
            )
        )
        if (state.isRunning) scheduleTimer()
    }

    companion object {
        private const val PREFERENCES = "anwar_native_prosody_clock_v1"
        private const val KEY_METER = "meterKey"
        private const val KEY_STEP_OFFSET = "stepOffset"
        private const val KEY_COMPLETED_CYCLES = "completedCycles"
        private const val KEY_STEP_PAUSE = "stepPauseMs"
        private const val KEY_AUTO_JUMP = "autoJumpMeters"
        private val VALID_PAUSES = setOf(1000, 1500, 2000, 3000)
    }
}

@Composable
private fun NativeProsodyClockScreen(
    data: NativeProsodyClockData,
    state: NativeClockUiState,
    onBack: () -> Unit,
    onToggleRun: () -> Unit,
    onStepBack: () -> Unit,
    onStepForward: () -> Unit,
    onReset: () -> Unit,
    onJumpNextMeter: () -> Unit,
    onChooseMeter: (String) -> Unit,
    onChoosePause: (Int) -> Unit,
    onToggleAutoJump: () -> Unit,
    onChooseStation: (Int) -> Unit
) {
    val tick = data.sequence[state.currentIndex]
    val meter = data.meters[tick.meterIndex]
    val foot = meter.feet[tick.footIndex]
    val range = data.ranges.getValue(tick.meterKey)
    val activeSlot = positiveModulo(state.motionStep, data.stationCount)
    val stationIndices = List(data.stationCount) { stationIndex ->
        val offset = (stationIndex - activeSlot + data.stationCount) % data.stationCount
        if (state.autoJumpMeters) {
            (state.currentIndex + offset) % data.sequence.size
        } else {
            range.start + positiveModulo(state.currentIndex - range.start + offset, range.end - range.start + 1)
        }
    }
    val stations = stationIndices.map(data.sequence::get)

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Scaffold(containerColor = NativeProsodyClockPalette.Background) { contentPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(contentPadding)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(13.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Text(
                            text = "ساعة العقارب العروضية",
                            color = NativeProsodyClockPalette.Ink,
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "قرص تفاعلي للبحور الستة عشر",
                            color = NativeProsodyClockPalette.Muted,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                    TextButton(onClick = onBack) {
                        Text("رجوع", color = NativeProsodyClockPalette.TealLight)
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ClockBadge("الدورات المكتملة: " + arabicNumber(state.completedCycles), true)
                    ClockBadge(
                        if (state.autoJumpMeters) "التنقل التلقائي بين البحور" else "تثبيت البحر الحالي",
                        false
                    )
                    ClockBadge(if (state.isRunning) "الساعة تعمل" else "متوقفة مؤقتًا", false)
                }

                NativeClockDial(
                    stations = stations,
                    activeSlot = activeSlot,
                    onChooseStation = onChooseStation,
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 380.dp)
                        .aspectRatio(1f)
                        .align(Alignment.CenterHorizontally)
                )

                NativeClockSpecimen(
                    tick = tick,
                    activeSlot = activeSlot,
                    stepIndex = state.currentIndex + 1,
                    totalSteps = data.sequence.size
                )

                NativeClockReading(
                    data = data,
                    meter = meter,
                    foot = foot,
                    tick = tick,
                    onChooseMeter = onChooseMeter
                )

                NativeClockControls(
                    state = state,
                    onToggleRun = onToggleRun,
                    onStepBack = onStepBack,
                    onStepForward = onStepForward,
                    onReset = onReset,
                    onJumpNextMeter = onJumpNextMeter,
                    onChoosePause = onChoosePause,
                    onToggleAutoJump = onToggleAutoJump
                )

                NativeClockGuide(
                    data = data,
                    meter = meter
                )

                Text(
                    text = "ابتكار أنوار أومليلي • الحسيمة، المغرب",
                    modifier = Modifier.fillMaxWidth().padding(vertical = 7.dp),
                    color = NativeProsodyClockPalette.Muted,
                    fontSize = 11.sp,
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}

@Composable
private fun ClockBadge(label: String, isHighlighted: Boolean) {
    Surface(
        color = if (isHighlighted) Color(0xFF163A34) else NativeProsodyClockPalette.Panel,
        shape = CircleShape,
        border = BorderStroke(
            1.dp,
            if (isHighlighted) NativeProsodyClockPalette.Teal.copy(alpha = 0.48f)
            else NativeProsodyClockPalette.Line
        )
    ) {
        Text(
            text = label,
            modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
            color = if (isHighlighted) NativeProsodyClockPalette.TealLight else NativeProsodyClockPalette.Ink,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            maxLines = 1
        )
    }
}

@Composable
private fun NativeClockDial(
    stations: List<NativeClockTick>,
    activeSlot: Int,
    onChooseStation: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    BoxWithConstraints(
        modifier = modifier
            .shadow(16.dp, CircleShape)
            .background(
                Brush.radialGradient(
                    colors = listOf(Color(0xFF263832), Color(0xFF14201C), Color(0xFF0A100E))
                ),
                CircleShape
            )
            .border(
                BorderStroke(
                    5.dp,
                    Brush.linearGradient(
                        listOf(
                            Color(0xFF80958A), Color(0xFF283F36), Color(0xFF64796E),
                            Color(0xFF182A23), Color(0xFF87988D)
                        )
                    )
                ),
                CircleShape
            )
    ) {
        val dialWidth = maxWidth
        val stationRadius = dialWidth * 0.32f
        val letterRadius = dialWidth * 0.445f

        Canvas(Modifier.fillMaxSize()) {
            val center = Offset(size.width / 2f, size.height / 2f)
            val radius = size.minDimension / 2f
            drawCircle(
                color = Color(0xFF8EA69A).copy(alpha = 0.20f),
                radius = radius * 0.975f,
                center = center,
                style = Stroke(width = 1.dp.toPx())
            )
            drawCircle(
                color = NativeProsodyClockPalette.Gold.copy(alpha = 0.22f),
                radius = radius * 0.84f,
                center = center,
                style = Stroke(width = 1.dp.toPx())
            )
            drawCircle(
                color = NativeProsodyClockPalette.Teal.copy(alpha = 0.17f),
                radius = radius * 0.58f,
                center = center,
                style = Stroke(width = 1.dp.toPx())
            )

            for (index in 0 until 60) {
                val angle = (index * 6.0 - 90.0) * PI / 180.0
                val outer = radius * 0.94f
                val inner = radius * if (index % 5 == 0) 0.865f else 0.915f
                val start = Offset(
                    center.x + cos(angle).toFloat() * inner,
                    center.y + sin(angle).toFloat() * inner
                )
                val end = Offset(
                    center.x + cos(angle).toFloat() * outer,
                    center.y + sin(angle).toFloat() * outer
                )
                drawLine(
                    color = if (index % 5 == 0) NativeProsodyClockPalette.Gold.copy(alpha = 0.8f)
                    else NativeProsodyClockPalette.Teal.copy(alpha = 0.30f),
                    start = start,
                    end = end,
                    strokeWidth = if (index % 5 == 0) 2.dp.toPx() else 1.dp.toPx(),
                    cap = StrokeCap.Round
                )
            }

            listOf(
                Offset(center.x - radius * 0.72f, center.y - radius * 0.72f),
                Offset(center.x + radius * 0.72f, center.y - radius * 0.72f),
                Offset(center.x - radius * 0.72f, center.y + radius * 0.72f),
                Offset(center.x + radius * 0.72f, center.y + radius * 0.72f)
            ).forEach { rivet ->
                drawCircle(Color(0xFF5E5335), radius = 4.dp.toPx(), center = rivet)
                drawCircle(NativeProsodyClockPalette.Gold, radius = 2.dp.toPx(), center = rivet)
            }

            rotate(activeSlot * 30f, pivot = center) {
                val handLength = radius * 0.48f
                val tip = Offset(center.x, center.y - handLength)
                drawLine(
                    brush = Brush.horizontalGradient(
                        listOf(Color(0xFF74521E), Color(0xFFFFF0B7), Color(0xFFC8963C), Color(0xFF654719))
                    ),
                    start = center,
                    end = tip,
                    strokeWidth = 3.2.dp.toPx(),
                    cap = StrokeCap.Round
                )
                val arrow = Path().apply {
                    moveTo(tip.x, tip.y - 9.dp.toPx())
                    lineTo(tip.x + 5.dp.toPx(), tip.y + 5.dp.toPx())
                    lineTo(tip.x, tip.y + 2.dp.toPx())
                    lineTo(tip.x - 5.dp.toPx(), tip.y + 5.dp.toPx())
                    close()
                }
                drawPath(
                    arrow,
                    brush = Brush.horizontalGradient(
                        listOf(Color(0xFF9B6C26), Color(0xFFFFF2C0), Color(0xFF9C6C24))
                    )
                )
            }

            drawCircle(Color(0xFF0B1110), radius = 15.dp.toPx(), center = center)
            drawCircle(
                brush = Brush.radialGradient(
                    listOf(Color(0xFFFFF2C4), Color(0xFFD5AB53), Color(0xFF4A3518)),
                    center = center,
                    radius = 15.dp.toPx()
                ),
                radius = 12.dp.toPx(),
                center = center
            )
            drawCircle(Color(0xFF1B241F), radius = 3.dp.toPx(), center = center)
        }

        stations.forEachIndexed { index, tick ->
            val angle = (index * 30.0 - 90.0) * PI / 180.0
            val stationX = stationRadius * cos(angle).toFloat()
            val stationY = stationRadius * sin(angle).toFloat()
            val letterX = letterRadius * cos(angle).toFloat()
            val letterY = letterRadius * sin(angle).toFloat()
            val current = index == activeSlot
            val symbolColor = if (tick.symbol == "/") NativeProsodyClockPalette.Gold
            else NativeProsodyClockPalette.Teal

            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .absoluteOffset(x = stationX, y = stationY)
                    .size(40.dp)
                    .clip(CircleShape)
                    .background(
                        if (current) {
                            Brush.radialGradient(
                                listOf(Color(0xFFFFFCE0), Color(0xFFFFD96D), Color(0xFF9B6922))
                            )
                        } else {
                            Brush.radialGradient(
                                listOf(Color(0xFF273932), Color(0xFF08100D))
                            )
                        }
                    )
                    .border(
                        1.dp,
                        if (current) NativeProsodyClockPalette.GoldLight
                        else Color(0xFF52645A),
                        CircleShape
                    )
                    .clickable { onChooseStation(index) },
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = tick.symbol,
                    color = if (current) Color(0xFF34260B) else symbolColor,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Black,
                    fontSize = 19.sp
                )
            }

            Text(
                text = tick.letter,
                modifier = Modifier
                    .align(Alignment.Center)
                    .absoluteOffset(x = letterX, y = letterY),
                color = if (current) NativeProsodyClockPalette.GoldLight else Color(0xFFD4E1DC),
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun NativeClockSpecimen(
    tick: NativeClockTick,
    activeSlot: Int,
    stepIndex: Int,
    totalSteps: Int
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = NativeProsodyClockPalette.Panel),
        border = BorderStroke(1.dp, NativeProsodyClockPalette.Teal.copy(alpha = 0.35f))
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Text(
                    text = "الحرف والرمز النشط الآن",
                    color = NativeProsodyClockPalette.Muted,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (tick.symbol == "/") "حرف متحرك" else "حرف ساكن",
                    color = if (tick.symbol == "/") NativeProsodyClockPalette.GoldLight
                    else NativeProsodyClockPalette.TealLight,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "المحطة " + arabicNumber(activeSlot + 1) + " من ١٢ • الخطوة " +
                        arabicNumber(stepIndex) + " من " + arabicNumber(totalSteps),
                    color = NativeProsodyClockPalette.Muted,
                    fontSize = 10.sp
                )
            }
            Surface(
                shape = RoundedCornerShape(13.dp),
                color = NativeProsodyClockPalette.PanelDeep,
                border = BorderStroke(1.dp, NativeProsodyClockPalette.Line)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 17.dp, vertical = 9.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = tick.letter,
                        color = NativeProsodyClockPalette.Ink,
                        fontSize = 29.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = tick.symbol,
                        color = if (tick.symbol == "/") NativeProsodyClockPalette.Gold
                        else NativeProsodyClockPalette.Teal,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 29.sp,
                        fontWeight = FontWeight.Black
                    )
                }
            }
        }
    }
}

@Composable
private fun NativeClockReading(
    data: NativeProsodyClockData,
    meter: NativeClockMeter,
    foot: NativeClockFoot,
    tick: NativeClockTick,
    onChooseMeter: (String) -> Unit
) {
    var meterMenuOpen by remember { mutableStateOf(false) }
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = NativeProsodyClockPalette.Panel)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "البحر العروضي الحالي",
                        color = NativeProsodyClockPalette.Muted,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "بحر " + meter.name,
                        color = NativeProsodyClockPalette.Ink,
                        fontSize = 23.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                Box {
                    OutlinedButton(
                        onClick = { meterMenuOpen = true },
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 7.dp),
                        border = BorderStroke(1.dp, NativeProsodyClockPalette.Line)
                    ) {
                        Text("اختيار البحر", color = NativeProsodyClockPalette.TealLight, fontSize = 11.sp)
                    }
                    DropdownMenu(
                        expanded = meterMenuOpen,
                        onDismissRequest = { meterMenuOpen = false },
                        modifier = Modifier.heightIn(max = 420.dp)
                    ) {
                        data.meters.forEach { item ->
                            DropdownMenuItem(
                                text = { Text("بحر " + item.name) },
                                onClick = {
                                    meterMenuOpen = false
                                    onChooseMeter(item.key)
                                }
                            )
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "البحر " + arabicNumber(meter.meterIndex + 1) + " من ١٦",
                    color = NativeProsodyClockPalette.TealLight,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = meter.form.ifBlank { "الصورة الأساس" },
                    color = NativeProsodyClockPalette.GoldLight,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = foot.vocalized,
                    color = NativeProsodyClockPalette.TealLight,
                    fontSize = 23.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = "الحرف " + arabicNumber(tick.letterIndex + 1) + " من " +
                        arabicNumber(tick.footLetterCount) + " • التفعيلة " +
                        arabicNumber(tick.footIndex + 1) + " من " + arabicNumber(tick.meterFootCount),
                    color = NativeProsodyClockPalette.Muted,
                    fontSize = 10.sp
                )
            }

            Text(
                text = "الحرف (" + tick.letter + ") " + tick.state + "؛ " +
                    movementReason(tick.letter, tick.symbol) + "، لذلك رمزه (" +
                    tick.symbol + "). وهو المحطة " + arabicNumber(tick.letterIndex + 1) +
                    " من تفعيلة (" + tick.footVocalized + ").",
                modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(11.dp))
                    .background(NativeProsodyClockPalette.PanelRaised).padding(11.dp),
                color = NativeProsodyClockPalette.Ink,
                fontSize = 13.sp,
                lineHeight = 23.sp
            )

            Text(
                text = "حروف ورموز التفعيلة الحالية",
                color = NativeProsodyClockPalette.Muted,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                foot.letters.forEachIndexed { index, letter ->
                    val symbol = if (foot.pattern[index] == "1") "/" else "0"
                    val active = index == tick.letterIndex
                    Column(
                        modifier = Modifier
                            .clip(RoundedCornerShape(9.dp))
                            .background(
                                if (active) Color(0xFF3A3120) else NativeProsodyClockPalette.PanelDeep
                            )
                            .border(
                                1.dp,
                                if (active) NativeProsodyClockPalette.Gold.copy(alpha = 0.8f)
                                else NativeProsodyClockPalette.Line,
                                RoundedCornerShape(9.dp)
                            )
                            .padding(horizontal = 9.dp, vertical = 6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Text(letter, color = NativeProsodyClockPalette.Ink, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text(
                            symbol,
                            color = if (symbol == "/") NativeProsodyClockPalette.Gold
                            else NativeProsodyClockPalette.Teal,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Black
                        )
                    }
                }
            }

            Text(
                text = "تفعيلات البحر الكاملة",
                color = NativeProsodyClockPalette.Muted,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                meter.feet.forEachIndexed { index, item ->
                    Surface(
                        color = if (index == tick.footIndex) Color(0xFF23453A)
                        else NativeProsodyClockPalette.PanelDeep,
                        shape = RoundedCornerShape(9.dp),
                        border = BorderStroke(
                            1.dp,
                            if (index == tick.footIndex) NativeProsodyClockPalette.Teal
                            else NativeProsodyClockPalette.Line
                        )
                    ) {
                        Text(
                            text = item.name,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                            color = if (index == tick.footIndex) NativeProsodyClockPalette.TealLight
                            else NativeProsodyClockPalette.Ink,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                    if (index < meter.feet.lastIndex) {
                        Text("·", color = NativeProsodyClockPalette.Muted)
                    }
                }
            }

            if (!foot.segmentation.isNullOrBlank()) {
                Text(
                    text = "التقسيم: " + foot.segmentation,
                    color = NativeProsodyClockPalette.GoldLight,
                    fontSize = 11.sp
                )
            }
            if (!foot.rule.isNullOrBlank()) {
                Text(
                    text = "القاعدة: " + foot.rule,
                    color = NativeProsodyClockPalette.Muted,
                    fontSize = 11.sp
                )
            }
        }
    }
}

@Composable
private fun NativeClockControls(
    state: NativeClockUiState,
    onToggleRun: () -> Unit,
    onStepBack: () -> Unit,
    onStepForward: () -> Unit,
    onReset: () -> Unit,
    onJumpNextMeter: () -> Unit,
    onChoosePause: (Int) -> Unit,
    onToggleAutoJump: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = NativeProsodyClockPalette.Panel)
    ) {
        Column(
            modifier = Modifier.padding(13.dp),
            verticalArrangement = Arrangement.spacedBy(9.dp)
        ) {
            Button(
                onClick = onToggleRun,
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (state.isRunning) Color(0xFF36543F) else Color(0xFF176452),
                    contentColor = Color.White
                ),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(if (state.isRunning) "إيقاف مؤقت" else "استئناف الحركة", fontWeight = FontWeight.Bold)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = onStepBack,
                    modifier = Modifier.weight(1f),
                    border = BorderStroke(1.dp, NativeProsodyClockPalette.Line),
                    shape = RoundedCornerShape(11.dp)
                ) { Text("خطوة للخلف", color = NativeProsodyClockPalette.Ink, fontSize = 11.sp) }
                OutlinedButton(
                    onClick = onStepForward,
                    modifier = Modifier.weight(1f),
                    border = BorderStroke(1.dp, NativeProsodyClockPalette.Line),
                    shape = RoundedCornerShape(11.dp)
                ) { Text("خطوة للأمام", color = NativeProsodyClockPalette.Ink, fontSize = 11.sp) }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = onReset,
                    modifier = Modifier.weight(1f),
                    border = BorderStroke(1.dp, NativeProsodyClockPalette.Line),
                    shape = RoundedCornerShape(11.dp)
                ) { Text("إعادة من البداية", color = NativeProsodyClockPalette.Ink, fontSize = 11.sp) }
                OutlinedButton(
                    onClick = onJumpNextMeter,
                    modifier = Modifier.weight(1f),
                    border = BorderStroke(1.dp, NativeProsodyClockPalette.Gold.copy(alpha = 0.55f)),
                    shape = RoundedCornerShape(11.dp)
                ) { Text("انتقال للبحر التالي", color = NativeProsodyClockPalette.GoldLight, fontSize = 11.sp) }
            }

            Text(
                text = "وقفة الخطوة",
                color = NativeProsodyClockPalette.Muted,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                listOf(1000, 1500, 2000, 3000).forEach { duration ->
                    val label = when (duration) {
                        1000 -> "١ ثانية"
                        1500 -> "١٫٥ ثانية"
                        2000 -> "٢ ثانية"
                        else -> "٣ ثوانٍ"
                    }
                    FilterChip(
                        selected = state.stepPauseMs == duration,
                        onClick = { onChoosePause(duration) },
                        label = { Text(label, fontSize = 11.sp) }
                    )
                }
            }

            OutlinedButton(
                onClick = onToggleAutoJump,
                modifier = Modifier.fillMaxWidth(),
                border = BorderStroke(
                    1.dp,
                    if (state.autoJumpMeters) NativeProsodyClockPalette.Teal.copy(alpha = 0.7f)
                    else NativeProsodyClockPalette.Line
                ),
                shape = RoundedCornerShape(11.dp)
            ) {
                Text(
                    text = if (state.autoJumpMeters) "التنقل التلقائي بين البحور: مفعّل"
                    else "تثبيت البحر الحالي",
                    color = if (state.autoJumpMeters) NativeProsodyClockPalette.TealLight
                    else NativeProsodyClockPalette.Ink,
                    fontSize = 12.sp
                )
            }
        }
    }
}

@Composable
private fun NativeClockGuide(
    data: NativeProsodyClockData,
    meter: NativeClockMeter
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = NativeProsodyClockPalette.Panel)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(11.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "مرشد ساعة أنوار العروضية",
                    color = NativeProsodyClockPalette.Ink,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
                ClockBadge("١٦ بحرًا", false)
            }
            Text(
                text = "تعلّم كيف يتكوّن الوزن من المتحرك والساكن:",
                color = NativeProsodyClockPalette.Muted,
                fontSize = 12.sp
            )
            ClockGuideRule(
                symbol = "/",
                title = "المتحرك",
                explanation = "حرف عليه فتحة أو ضمة أو كسرة. توضّح الساعة حركته وسبب اعتباره متحركًا."
            )
            ClockGuideRule(
                symbol = "0",
                title = "الساكن",
                explanation = "حرف عليه سكون أو حرف مد. توضّح الساعة سبب اعتباره ساكنًا."
            )
            Text(
                text = "تتبّع الحروف حرفًا حرفًا، وتعرّف على سبب حركة كل حرف أو سكونه، حتى تفهم كيف تنتظم الحروف في التفعيلات.",
                color = NativeProsodyClockPalette.Ink,
                fontSize = 12.sp,
                lineHeight = 21.sp
            )

            Text(
                text = "الوحدات الإيقاعية الست في الميزان",
                color = NativeProsodyClockPalette.GoldLight,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp
            )
            data.units.chunked(2).forEach { rowUnits ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    rowUnits.forEach { unit ->
                        NativeClockUnitCard(unit, Modifier.weight(1f))
                    }
                    if (rowUnits.size == 1) Spacer(Modifier.weight(1f))
                }
            }

            Text(
                text = "تسلسل بحر " + meter.name,
                color = NativeProsodyClockPalette.TealLight,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp
            )
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                meter.feet.forEachIndexed { index, foot ->
                    Column(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(NativeProsodyClockPalette.PanelDeep)
                            .border(
                                1.dp,
                                NativeProsodyClockPalette.Line,
                                RoundedCornerShape(10.dp)
                            )
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Text(
                            text = foot.name,
                            color = NativeProsodyClockPalette.Ink,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            softWrap = false
                        )
                        BinaryPattern(foot.pattern)
                    }
                    if (index < meter.feet.lastIndex) {
                        Text("·", color = NativeProsodyClockPalette.Muted)
                    }
                }
            }
        }
    }
}

@Composable
private fun ClockGuideRule(symbol: String, title: String, explanation: String) {
    Row(
        modifier = Modifier.fillMaxWidth()
            .clip(RoundedCornerShape(11.dp))
            .background(NativeProsodyClockPalette.PanelRaised)
            .padding(10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Surface(
            color = if (symbol == "/") Color(0xFF4A3A1E) else Color(0xFF143D37),
            shape = RoundedCornerShape(9.dp)
        ) {
            Text(
                symbol,
                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                color = if (symbol == "/") NativeProsodyClockPalette.Gold
                else NativeProsodyClockPalette.Teal,
                fontFamily = FontFamily.Monospace,
                fontSize = 19.sp,
                fontWeight = FontWeight.Black
            )
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(title, color = NativeProsodyClockPalette.Ink, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Text(explanation, color = NativeProsodyClockPalette.Muted, fontSize = 11.sp, lineHeight = 18.sp)
        }
    }
}

@Composable
private fun NativeClockUnitCard(unit: NativeClockUnit, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(11.dp))
            .background(NativeProsodyClockPalette.PanelDeep)
            .border(1.dp, NativeProsodyClockPalette.Line, RoundedCornerShape(11.dp))
            .padding(9.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Text(
            text = unit.title,
            color = NativeProsodyClockPalette.Ink,
            fontWeight = FontWeight.Bold,
            fontSize = 11.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        BinaryPattern(unit.pattern)
        Text(
            text = unit.description,
            color = NativeProsodyClockPalette.Muted,
            fontSize = 10.sp,
            lineHeight = 16.sp
        )
    }
}

@Composable
private fun BinaryPattern(pattern: List<String>) {
    Row(
        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        pattern.forEach { value ->
            val symbol = when (value) {
                "1" -> "/"
                "0" -> "0"
                else -> value
            }
            Text(
                text = symbol,
                modifier = Modifier
                    .clip(RoundedCornerShape(5.dp))
                    .background(
                        if (symbol == "/") Color(0xFF47391D)
                        else Color(0xFF123D36)
                    )
                    .padding(horizontal = 6.dp, vertical = 3.dp),
                color = if (symbol == "/") NativeProsodyClockPalette.Gold
                else NativeProsodyClockPalette.Teal,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Black,
                fontSize = 12.sp
            )
        }
    }
}

@Composable
private fun NativeProsodyClockError(message: String, onBack: () -> Unit) {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Scaffold(containerColor = NativeProsodyClockPalette.Background) { padding ->
            Column(
                modifier = Modifier.fillMaxSize().padding(padding).padding(20.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "ساعة العقارب العروضية",
                    color = NativeProsodyClockPalette.Ink,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = message,
                    modifier = Modifier.padding(vertical = 14.dp),
                    color = NativeProsodyClockPalette.Muted,
                    textAlign = TextAlign.Center
                )
                OutlinedButton(onClick = onBack) { Text("رجوع") }
            }
        }
    }
}

private fun movementReason(letter: String, symbol: String): String {
    val normalized = Normalizer.normalize(letter, Normalizer.Form.NFC)
    val marks = normalized.filter(::isArabicMark)
    if (symbol == "/") {
        val movement = marks.mapNotNull {
            when (it) {
                '\u064E' -> "فتحة"
                '\u064F' -> "ضمة"
                '\u0650' -> "كسرة"
                '\u064B' -> "تنوين الفتح"
                '\u064C' -> "تنوين الضم"
                '\u064D' -> "تنوين الكسر"
                else -> null
            }
        }.firstOrNull()
        return movement?.let { "عليه " + it }
            ?: "تظهر عليه حركة في الضبط العروضي المعتمد"
    }
    if (symbol == "0") {
        if (marks.contains('\u0652')) return "عليه سكون"
        val baseLetter = normalized.firstOrNull { !isArabicMark(it) } ?: '\u0000'
        if (baseLetter in listOf('ا', 'آ', 'ى', 'و', 'ي')) {
            return "حرف مد لا يحمل حركة مستقلة"
        }
        return "سكونه مثبت في النمط العروضي المعتمد للتفعيلة"
    }
    return "رمز غير معروف في سجل الساعة"
}

private fun isArabicMark(character: Char): Boolean {
    val type = Character.getType(character)
    return type == Character.NON_SPACING_MARK.toInt() ||
        type == Character.COMBINING_SPACING_MARK.toInt() ||
        type == Character.ENCLOSING_MARK.toInt()
}

private fun arabicNumber(value: Int): String =
    value.toString().map { character ->
        if (character in '0'..'9') (character.code + 0x0660 - 0x0030).toChar()
        else character
    }.joinToString("")


private fun positiveModulo(value: Int, modulus: Int): Int {
    require(modulus > 0) { "يجب أن يكون مقام الالتفاف موجبًا." }
    return ((value % modulus) + modulus) % modulus
}
