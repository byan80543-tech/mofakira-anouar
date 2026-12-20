package com.anwar.mofakira

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.TextView
import java.util.concurrent.Executors

/**
 * Hosts the prosody instrument as a platform Android view hierarchy.
 * The canonical meter catalogue remains data-only and is shared with the
 * existing prosody definitions; no browser renderer is involved here.
 */
class NativeProsodyClockActivity : Activity() {

    private lateinit var catalog: NativeProsodyClockCatalog
    private lateinit var clockUi: NativeProsodyClockUi
    private val storageExecutor = Executors.newSingleThreadExecutor { task ->
        Thread(task, "AnwarProsodyClockStorage").apply { isDaemon = true }
    }
    @Volatile private var storageWriteDisabled = false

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
        storageExecutor.shutdown()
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
        val saved = NativeProsodyClockStore.read(this, catalog) ?: return
        val range = catalog.ranges[saved.meterKey] ?: catalog.ranges.getValue(firstMeter.key)
        currentIndex = range.start + saved.stepOffset

        // The saved letter position and the dial station are restored as one verified state.
        motionStep = saved.motionStep
        completedCycles = saved.completedCycles
        stepPauseMs = saved.stepPauseMs
        autoJumpMeters = saved.autoJumpMeters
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
        if (storageWriteDisabled || !::catalog.isInitialized) return
        val tick = catalog.tick(currentIndex)
        val range = catalog.ranges.getValue(tick.meterKey)
        val snapshot = NativeProsodyClockState(
            meterKey = tick.meterKey,
            stepOffset = currentIndex - range.start,
            motionStep = motionStep,
            completedCycles = completedCycles,
            stepPauseMs = stepPauseMs,
            autoJumpMeters = autoJumpMeters
        )
        storageExecutor.execute {
            runCatching { NativeProsodyClockStore.write(applicationContext, catalog, snapshot) }
                .onFailure { error ->
                    storageWriteDisabled = true
                    NativeShadowLedger.record(applicationContext, NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
                    android.util.Log.e(TAG, "Unable to verify encrypted prosody clock state; further writes are paused", error)
                }
        }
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

        private const val TAG = "AnwarProsodyClock"
        private val VALID_PAUSES = setOf(1000, 1500, 2000, 3000)
    }
}
