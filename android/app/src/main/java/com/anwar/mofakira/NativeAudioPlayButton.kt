package com.anwar.mofakira

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.view.View
import android.widget.FrameLayout
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Compact Android-native play/pause control.
 * Uses a simple circular surface and a path-drawn playback glyph.
 */
internal class NativeAudioPlayButton(
    context: Context,
    private val itemLabel: String,
    viewSizeDp: Int = 44,
    private val onClick: () -> Unit
) : FrameLayout(context) {
    private var playing = false
    private val glyphView = PlayPauseGlyphView(context)

    init {
        val size = (viewSizeDp * context.resources.displayMetrics.density).roundToInt()
        minimumWidth = size
        minimumHeight = size
        isClickable = true
        isFocusable = true
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
        background = buildBackground()
        addView(glyphView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        contentDescription = "تشغيل: $itemLabel"
        setOnClickListener { onClick() }
    }

    fun setPlaybackActive(active: Boolean) {
        if (playing == active) return
        playing = active
        background = buildBackground()
        glyphView.invalidate()
        contentDescription = if (active) "إيقاف مؤقت: $itemLabel" else "تشغيل: $itemLabel"
    }

    private fun buildBackground(): RippleDrawable {
        val base = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(if (playing) AnwarAndroidPalette.PrimaryDark else AnwarAndroidPalette.Primary)
        }
        val mask = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(Color.WHITE)
        }
        return RippleDrawable(
            ColorStateList.valueOf(Color.argb(42, 255, 255, 255)),
            base,
            mask
        )
    }

    private inner class PlayPauseGlyphView(context: Context) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            style = Paint.Style.FILL
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val side = min(width, height).toFloat()
            if (side <= 0f) return
            val centerX = width / 2f
            val centerY = height / 2f
            val icon = side * 0.34f
            if (playing) {
                val barWidth = icon * 0.28f
                val barHeight = icon * 0.92f
                val gap = icon * 0.18f
                val leftStart = centerX - gap / 2f - barWidth
                val rightStart = centerX + gap / 2f
                canvas.drawRoundRect(
                    RectF(leftStart, centerY - barHeight / 2f, leftStart + barWidth, centerY + barHeight / 2f),
                    barWidth / 2f,
                    barWidth / 2f,
                    paint
                )
                canvas.drawRoundRect(
                    RectF(rightStart, centerY - barHeight / 2f, rightStart + barWidth, centerY + barHeight / 2f),
                    barWidth / 2f,
                    barWidth / 2f,
                    paint
                )
            } else {
                val path = Path().apply {
                    moveTo(centerX - icon * 0.30f, centerY - icon * 0.50f)
                    lineTo(centerX + icon * 0.48f, centerY)
                    lineTo(centerX - icon * 0.30f, centerY + icon * 0.50f)
                    close()
                }
                canvas.drawPath(path, paint)
            }
        }
    }
}
