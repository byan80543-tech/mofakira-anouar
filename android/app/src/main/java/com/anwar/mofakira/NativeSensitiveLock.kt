package com.anwar.mofakira

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper

/**
 * Optional hardware-triggered privacy lock for sensitive native screens.
 *
 * A sustained face-down orientation or a covered proximity sensor requests a
 * normal app lock. Sensor readings never erase or modify stored documents.
 */
internal class NativeSensitiveLock(
    context: Context,
    private val onLock: () -> Unit
) : SensorEventListener {
    private val sensorManager =
        context.applicationContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    private val accelerometer = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val proximity = sensorManager?.getDefaultSensor(Sensor.TYPE_PROXIMITY)
    private val mainHandler = Handler(Looper.getMainLooper())

    private var active = false
    private var triggered = false
    private var faceDown = false
    private var proximityCovered = false
    private var triggerPending = false

    private val confirmLock = Runnable {
        triggerPending = false
        if (active && !triggered && (faceDown || proximityCovered)) {
            triggered = true
            stopMonitoring()
            onLock()
        }
    }

    fun start() {
        if (active || sensorManager == null) return
        if (accelerometer == null && proximity == null) return
        active = true
        triggered = false
        faceDown = false
        proximityCovered = false
        accelerometer?.let {
            sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL)
        }
        proximity?.let {
            sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL)
        }
    }

    fun stop() {
        active = false
        mainHandler.removeCallbacks(confirmLock)
        triggerPending = false
        faceDown = false
        proximityCovered = false
        sensorManager?.unregisterListener(this)
    }

    private fun updateTrigger() {
        if (!active || triggered) return
        if (faceDown || proximityCovered) {
            if (!triggerPending) {
                triggerPending = true
                mainHandler.postDelayed(confirmLock, CONFIRM_DELAY_MS)
            }
        } else if (triggerPending) {
            mainHandler.removeCallbacks(confirmLock)
            triggerPending = false
        }
    }

    private fun stopMonitoring() {
        active = false
        mainHandler.removeCallbacks(confirmLock)
        triggerPending = false
        sensorManager?.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!active || event.values.isEmpty()) return
        when (event.sensor.type) {
            Sensor.TYPE_ACCELEROMETER -> {
                // In Android device coordinates, z points out of the display.
                // A sustained negative z near gravity indicates face-down placement.
                faceDown = event.values.size >= 3 && event.values[2] <= FACE_DOWN_Z_THRESHOLD
            }
            Sensor.TYPE_PROXIMITY -> {
                val maximum = event.sensor.maximumRange
                proximityCovered = event.values[0] < maximum
            }
        }
        updateTrigger()
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    companion object {
        private const val CONFIRM_DELAY_MS = 900L
        private const val FACE_DOWN_Z_THRESHOLD = -7.5f
    }
}
