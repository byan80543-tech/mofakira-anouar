package com.anwar.mofakira

import android.view.View

/**
 * Smooth, hands-free vertical scrolling for long native writing documents.
 *
 * direction = 1 moves the document toward later text (the visible text travels
 * upward); direction = -1 returns toward the beginning. The controller never
 * requests focus or an input connection, so it cannot open the keyboard.
 */
internal class NativeTextAutoScrollController(
    private val target: View,
    private val maxScrollY: () -> Int,
    private val speedDpPerSecond: () -> Float
) {
    private var direction = 0
    private var lastFrameNanos = 0L
    private var fractionalPixels = 0f
    private var disposed = false

    private val frame = object : Runnable {
        override fun run() {
            if (disposed || direction == 0) return
            if (!target.isAttachedToWindow) {
                stop()
                return
            }

            val now = System.nanoTime()
            val elapsedSeconds = if (lastFrameNanos == 0L) {
                0f
            } else {
                ((now - lastFrameNanos) / 1_000_000_000f).coerceIn(0f, 0.05f)
            }
            lastFrameNanos = now

            val maximum = maxScrollY().coerceAtLeast(0)
            if (maximum <= 0) {
                stop()
                return
            }

            fractionalPixels += speedDpPerSecond().coerceIn(10f, 300f) *
                target.resources.displayMetrics.density * elapsedSeconds * direction
            val wholePixels = fractionalPixels.toInt()
            if (wholePixels != 0) {
                val currentY = target.scrollY.coerceIn(0, maximum)
                val nextY = (currentY + wholePixels).coerceIn(0, maximum)
                target.scrollTo(target.scrollX, nextY)
                fractionalPixels -= (nextY - currentY).toFloat()

                if ((direction > 0 && nextY >= maximum) ||
                    (direction < 0 && nextY <= 0)
                ) {
                    stop()
                    return
                }
            }

            if (direction != 0) target.postOnAnimation(this)
        }
    }

    /** Start continuous movement: 1 toward later text, -1 toward the beginning. */
    fun start(direction: Int) {
        if (disposed) return
        val requestedDirection = direction.compareTo(0)
        if (requestedDirection == 0) {
            stop()
            return
        }
        this.direction = requestedDirection
        lastFrameNanos = 0L
        fractionalPixels = 0f
        target.removeCallbacks(frame)
        target.postOnAnimation(frame)
    }

    fun stop() {
        direction = 0
        lastFrameNanos = 0L
        fractionalPixels = 0f
        target.removeCallbacks(frame)
    }

    fun dispose() {
        stop()
        disposed = true
    }
}
