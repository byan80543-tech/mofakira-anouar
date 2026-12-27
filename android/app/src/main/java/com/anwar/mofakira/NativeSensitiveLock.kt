package com.anwar.mofakira

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock

/**
 * Optional hardware-triggered privacy lock for sensitive native screens.
 *
 * Only a sustained face-down orientation can request a lock. Proximity is
 * deliberately not used: many devices report the proximity sensor as covered
 * while held, in a case, or near the user's hand, which can create an endless
 * unlock/relock loop while the user is trying to use the app.
 *
 * Sensor readings never erase or modify stored documents.
 */
internal class NativeSensitiveLock(
    context: Context,
    private val onLock: () -> Unit
) : SensorEventListener {
    private val sensorManager =
        context.applicationContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    private val accelerometer = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val policy = NativeSensitiveLockPolicy()

    private var active = false

    fun start() {
        if (active || sensorManager == null || accelerometer == null) return
        policy.reset()
        active = sensorManager.registerListener(
            this,
            accelerometer,
            SensorManager.SENSOR_DELAY_NORMAL
        )
    }

    fun stop() {
        active = false
        policy.reset()
        sensorManager?.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!active || event.sensor.type != Sensor.TYPE_ACCELEROMETER || event.values.size < 3) return
        if (
            policy.onAccelerometerSample(
                zAxisGravity = event.values[2],
                elapsedRealtimeMillis = SystemClock.elapsedRealtime()
            )
        ) {
            active = false
            policy.reset()
            sensorManager?.unregisterListener(this)
            onLock()
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
