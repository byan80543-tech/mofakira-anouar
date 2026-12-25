package com.anwar.mofakira

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Color
import android.view.Gravity
import android.view.View
import android.view.animation.LinearInterpolator
import android.widget.TextView

/**
 * A low-contrast, slowly moving, repeated ownership watermark.
 *
 * This is a deterrence and attribution layer for photographs of the display;
 * it does not detect, disable, or physically block an external camera.
 */
internal class NativeOpticalPrivacyOverlay(context: Context) : TextView(context) {
    private var motionAnimator: ValueAnimator? = null

    val isMotionRunning: Boolean
        get() = motionAnimator?.isStarted == true

    init {
        tag = VIEW_TAG
        text = List(20) {
            "مفكرة أنوار  •  محتوى خاص  •  ANOUAR     مفكرة أنوار  •  محتوى خاص"
        }.joinToString("\n\n")

        setTextColor(Color.argb(40, 24, 42, 58))
        textSize = 13.5f
        typeface = android.graphics.Typeface.create(
            "sans-serif-medium",
            android.graphics.Typeface.NORMAL
        )
        gravity = Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        textDirection = View.TEXT_DIRECTION_FIRST_STRONG_RTL
        includeFontPadding = false
        setLineSpacing(dp(8f), 1f)
        setPadding(dp(14f).toInt(), dp(18f).toInt(), dp(14f).toInt(), dp(18f).toInt())
        setShadowLayer(
            dp(1f),
            0f,
            dp(0.5f),
            Color.argb(38, 255, 255, 255)
        )

        // This view is purely visual: it must never consume taps, focus, or
        // accessibility navigation intended for the real screen underneath.
        isClickable = false
        isLongClickable = false
        isFocusable = false
        isFocusableInTouchMode = false
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        isHapticFeedbackEnabled = false
        setOnTouchListener { _, _ -> false }
        contentDescription = null
    }

    fun startMotion() {
        if (motionAnimator?.isStarted == true) return

        motionAnimator = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = MOTION_DURATION_MS
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            interpolator = LinearInterpolator()
            addUpdateListener { animation ->
                val phase = animation.animatedValue as Float
                translationX = (phase - 0.5f) * dp(18f)
                translationY = (0.5f - phase) * dp(12f)
                rotation = -16f + (phase - 0.5f) * 1.4f
            }
            start()
        }
    }

    fun stopMotion() {
        motionAnimator?.cancel()
        motionAnimator = null
        translationX = 0f
        translationY = 0f
        rotation = -16f
    }

    private fun dp(value: Float): Float =
        value * resources.displayMetrics.density

    companion object {
        const val VIEW_TAG = "anouar_native_optical_privacy_watermark"
        private const val MOTION_DURATION_MS = 24_000L

        fun attach(activity: android.app.Activity) {
            val decor = activity.window.decorView as? android.view.ViewGroup ?: return
            val existing = (0 until decor.childCount)
                .map { decor.getChildAt(it) }
                .filterIsInstance<NativeOpticalPrivacyOverlay>()
                .firstOrNull()
            val watermark = existing ?: NativeOpticalPrivacyOverlay(activity).also {
                decor.addView(
                    it,
                    android.view.ViewGroup.LayoutParams(
                        android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                        android.view.ViewGroup.LayoutParams.MATCH_PARENT
                    )
                )
            }
            watermark.bringToFront()
            watermark.startMotion()
        }

        fun stop(activity: android.app.Activity) {
            val decor = activity.window.decorView as? android.view.ViewGroup ?: return
            (0 until decor.childCount)
                .map { decor.getChildAt(it) }
                .filterIsInstance<NativeOpticalPrivacyOverlay>()
                .forEach { it.stopMotion() }
        }

        fun detach(activity: android.app.Activity) {
            val decor = activity.window.decorView as? android.view.ViewGroup ?: return
            (0 until decor.childCount)
                .map { decor.getChildAt(it) }
                .filterIsInstance<NativeOpticalPrivacyOverlay>()
                .forEach {
                    it.stopMotion()
                    decor.removeView(it)
                }
        }
    }
}
