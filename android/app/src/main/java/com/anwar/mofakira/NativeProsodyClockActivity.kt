package com.anwar.mofakira

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.TextView

/**
 * Hosts the prosody instrument as a platform Android view hierarchy.
 * The canonical meter catalogue remains data-only and is shared with the
 * existing prosody definitions; no browser renderer is involved here.
 */
class NativeProsodyClockActivity : Activity() {

    private lateinit var catalog: NativeProsodyClockCatalog
    private lateinit var preferences: android.content.SharedPreferences
    private lateinit var clockUi: NativeProsodyClockUi

    private var currentIndex = 0
    private var motionStep = 0
    private var completedCycles = 0
    private var stepPauseMs = 2000
    private var autoJumpMeters = true
    private var wantsToRun = true
    private var screenActive = false
    private var pauseAutoAdvanceForTest = false

    private val mainHandler = Handler(Looper.getMainLooper())
    private val autoAdvance = object : Runnable {
        override fun run() {
            if (!screenActive || !wantsToRun || pauseAutoAdvanceForTest) return
            advanceStep()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        pauseAutoAdvanceForTest = intent.getBooleanExtra(EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST, false)
        preferences = getSharedPreferences(PREFERENCES_NAME, MODE_PRIVATE)

        try {
            catalog = NativeProsodyClockCatalog.load(this)
            restoreState()
            clockUi = NativeProsodyClockUi(this, catalog, actions)
            setContentView(clockUi)
            render(animate = false)
        } catch (error: Exception) {
            val message = TextView(this).apply {
                text = "تعذر فتح سجل ساعة العروض: " + (error.message ?: "خطأ غير معروف")
                textSize = 15f
                gravity = Gravity.CENTER
                setTextColor(AnwarAndroidPalette.PrimaryDark)
                setPadding(28, 28, 28, 28)
            }
            setContentView(message)
        }
    }

    override fun onResume() {
        super.onResume()
        screenActive = true
        scheduleAutoAdvance()
    }

    override fun onPause() {
        screenActive = false
        mainHandler.removeCallbacks(autoAdvance)
        super.onPause()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    private val actions = object : NativeProsodyClockActions {
        override fun onBack() = finish()
        override fun onSelectMeter(key: String) = selectMeter(key)
        override fun onSelectStation(station: Int) = selectStation(station)
        override fun onNext() = advanceStep()
        override fun onPrevious() = stepBackward()
        override fun onPlayPause() = togglePlayback()
        override fun onReset() = resetClock()
        override fun onToggleAutoJump() = toggleAutoJump()
        override fun onSelectPause(milliseconds: Int) = setStepPause(milliseconds)
    }

    private fun restoreState() {
        val firstMeter = catalog.meters.first()
        val savedKey = preferences.getString("meterKey", firstMeter.key) ?: firstMeter.key
        val range = catalog.ranges[savedKey] ?: catalog.ranges.getValue(firstMeter.key)
        val savedOffset = preferences.getInt("stepOffset", 0).coerceIn(0, range.end - range.start)
        currentIndex = range.start + savedOffset

        // The saved letter position and the dial station must be restored as one state.
        motionStep = preferences.getInt("motionStep", savedOffset)
        completedCycles = preferences.getInt("completedCycles", 0).coerceAtLeast(0)
        stepPauseMs = preferences.getInt("stepPauseMs", catalog.intervalMs.toInt())
            .takeIf { it in VALID_PAUSES } ?: catalog.intervalMs.toInt()
        autoJumpMeters = preferences.getBoolean("autoJumpMeters", true)
    }

    private fun buildUiState(): NativeProsodyClockUiState {
        val tick = catalog.tick(currentIndex)
        val meter = catalog.meters[tick.meterIndex]
        val foot = meter.feet[tick.footIndex]
        return NativeProsodyClockUiState(
            meter = meter,
            foot = foot,
            tick = tick,
            activeSlot = NativeClockMotion.stationForStep(motionStep, catalog.stationCount),
            motionStep = motionStep,
            currentIndex = currentIndex,
            totalSteps = catalog.sequence.size,
            completedCycles = completedCycles,
            wantsToRun = wantsToRun,
            autoJumpMeters = autoJumpMeters,
            stepPauseMs = stepPauseMs,
            explanation = catalog.explain(tick)
        )
    }

    private fun render(animate: Boolean) {
        if (!::clockUi.isInitialized) return
        clockUi.render(buildUiState(), animate)
    }

    private fun persist() {
        val tick = catalog.tick(currentIndex)
        val range = catalog.ranges.getValue(tick.meterKey)
        preferences.edit()
            .putString("meterKey", tick.meterKey)
            .putInt("stepOffset", currentIndex - range.start)
            .putInt("motionStep", motionStep)
            .putInt("completedCycles", completedCycles)
            .putInt("stepPauseMs", stepPauseMs)
            .putBoolean("autoJumpMeters", autoJumpMeters)
            .apply()
    }

    private fun advanceStep() {
        val tick = catalog.tick(currentIndex)
        val range = catalog.ranges.getValue(tick.meterKey)
        if (currentIndex >= range.end) {
            completedCycles += 1
            if (autoJumpMeters) {
                val nextMeter = catalog.meters[(tick.meterIndex + 1) % catalog.meters.size]
                currentIndex = catalog.ranges.getValue(nextMeter.key).start
                motionStep = NativeClockMotion.alignToStation(motionStep, 0, catalog.stationCount)
            } else {
                currentIndex = range.start
                motionStep += 1
            }
        } else {
            currentIndex += 1
            motionStep += 1
        }
        persist()
        render(animate = true)
        scheduleAutoAdvance()
    }

    private fun stepBackward() {
        val tick = catalog.tick(currentIndex)
        val range = catalog.ranges.getValue(tick.meterKey)
        if (currentIndex <= range.start) {
            if (autoJumpMeters) {
                val previousMeter = catalog.meters[
                    (tick.meterIndex - 1 + catalog.meters.size) % catalog.meters.size
                ]
                currentIndex = catalog.ranges.getValue(previousMeter.key).end
            } else {
                currentIndex = range.end
            }
        } else {
            currentIndex -= 1
        }
        motionStep -= 1
        persist()
        render(animate = true)
        scheduleAutoAdvance()
    }

    private fun selectStation(stationIndex: Int) {
        if (stationIndex !in 0 until catalog.stationCount) return
        val tick = catalog.tick(currentIndex)
        val offset = NativeClockMotion.shortestDelta(
            NativeClockMotion.stationForStep(motionStep, catalog.stationCount),
            stationIndex,
            catalog.stationCount
        )
        val range = catalog.ranges.getValue(tick.meterKey)
        val rangeLength = range.end - range.start + 1
        currentIndex = if (autoJumpMeters) {
            catalog.normalize(currentIndex + offset)
        } else {
            range.start + (((currentIndex - range.start + offset) % rangeLength) + rangeLength) % rangeLength
        }
        motionStep += offset
        persist()
        render(animate = true)
        scheduleAutoAdvance()
    }

    private fun selectMeter(meterKey: String) {
        val range = catalog.ranges[meterKey] ?: return
        currentIndex = range.start
        motionStep = NativeClockMotion.alignToStation(motionStep, 0, catalog.stationCount)
        persist()
        render(animate = true)
        scheduleAutoAdvance()
    }

    private fun resetClock() {
        currentIndex = catalog.ranges.getValue(catalog.meters.first().key).start
        motionStep = NativeClockMotion.alignToStation(motionStep, 0, catalog.stationCount)
        completedCycles = 0
        persist()
        render(animate = true)
        scheduleAutoAdvance()
    }

    private fun togglePlayback() {
        wantsToRun = !wantsToRun
        render(animate = false)
        scheduleAutoAdvance()
    }

    private fun toggleAutoJump() {
        autoJumpMeters = !autoJumpMeters
        persist()
        render(animate = false)
    }

    private fun setStepPause(milliseconds: Int) {
        if (milliseconds !in VALID_PAUSES) return
        stepPauseMs = milliseconds
        persist()
        render(animate = false)
        scheduleAutoAdvance()
    }

    private fun scheduleAutoAdvance() {
        mainHandler.removeCallbacks(autoAdvance)
        if (screenActive && wantsToRun && !pauseAutoAdvanceForTest) {
            mainHandler.postDelayed(autoAdvance, stepPauseMs.toLong())
        }
    }

    companion object {
        const val EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST =
            "com.anwar.mofakira.extra.PAUSE_CLOCK_FOR_INSTRUMENTATION"

        private const val PREFERENCES_NAME = "anwar_prosody_clock_preferences_v3"
        private val VALID_PAUSES = setOf(1000, 1500, 2000, 3000)
    }
}
