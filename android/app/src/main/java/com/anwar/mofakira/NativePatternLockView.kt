package com.anwar.mofakira

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PointF
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import kotlin.math.hypot
import kotlin.math.min

/**
 * Android-style native 3×3 pattern surface.
 *
 * The gate remains app-local; this view only draws and captures the gesture.
 * The selected sequence is handed to the existing verifier and never rendered
 * into a text field or persisted by this view.
 */
internal class NativePatternLockView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {
    var onPatternComplete: ((IntArray) -> Unit)? = null

    private val selected = mutableListOf<Int>()
    private var tracking = false
    private var pointerX = -1f
    private var pointerY = -1f
    private val density = resources.displayMetrics.density

    private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }

    init {
        isFocusable = true
        isClickable = true
        isHapticFeedbackEnabled = true
        contentDescription = "ارسم نمطًا من شبكة تسع نقاط"
        minimumHeight = dp(286)
    }

    fun clearPattern() {
        selected.clear()
        tracking = false
        pointerX = -1f
        pointerY = -1f
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val centers = centers()
        if (centers.size != 9) return

        // Draw the connecting stroke first so the selected node rings sit above it.
        if (selected.isNotEmpty()) {
            val path = Path()
            selected.forEachIndexed { index, dot ->
                val point = centers[dot]
                if (index == 0) path.moveTo(point.x, point.y)
                else path.lineTo(point.x, point.y)
            }
            if (tracking && pointerX >= 0f && pointerY >= 0f) {
                path.lineTo(pointerX, pointerY)
            }
            stroke.style = Paint.Style.STROKE
            stroke.color = AnwarAndroidPalette.Primary
            stroke.strokeWidth = dp(4f)
            canvas.drawPath(path, stroke)
        }

        centers.forEachIndexed { index, point ->
            if (index in selected) {
                // Selected nodes use the familiar Android halo + ring + solid center.
                fill.color = withAlpha(AnwarAndroidPalette.PrimaryContainer, 220)
                canvas.drawCircle(point.x, point.y, dp(23f), fill)

                stroke.style = Paint.Style.STROKE
                stroke.color = withAlpha(AnwarAndroidPalette.Primary, 220)
                stroke.strokeWidth = dp(2f)
                canvas.drawCircle(point.x, point.y, dp(20f), stroke)

                fill.color = AnwarAndroidPalette.Primary
                canvas.drawCircle(point.x, point.y, dp(7.5f), fill)
            } else {
                // Quiet, evenly sized idle points, with a thin outer guide ring.
                stroke.style = Paint.Style.STROKE
                stroke.color = withAlpha(AnwarAndroidPalette.Outline, 235)
                stroke.strokeWidth = dp(1.4f)
                canvas.drawCircle(point.x, point.y, dp(19f), stroke)

                fill.color = AnwarAndroidPalette.Muted
                canvas.drawCircle(point.x, point.y, dp(4.8f), fill)
            }
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!isEnabled) return false

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                clearPattern()
                tracking = true
                pointerX = event.x
                pointerY = event.y
                addNearestPoint(event.x, event.y)
                invalidate()
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                if (!tracking) return false
                pointerX = event.x
                pointerY = event.y
                addNearestPoint(event.x, event.y)
                invalidate()
                return true
            }

            MotionEvent.ACTION_UP -> {
                if (!tracking) return false
                pointerX = event.x
                pointerY = event.y
                addNearestPoint(event.x, event.y)
                tracking = false
                parent?.requestDisallowInterceptTouchEvent(false)

                val completed = selected.toIntArray()
                clearPattern()
                if (completed.size >= MIN_DOTS) {
                    onPatternComplete?.invoke(completed)
                } else {
                    completed.fill(-1)
                }
                performClick()
                return true
            }

            MotionEvent.ACTION_CANCEL -> {
                parent?.requestDisallowInterceptTouchEvent(false)
                clearPattern()
                return true
            }
        }
        return true
    }

    override fun performClick(): Boolean {
        super.performClick()
        return true
    }

    private fun addNearestPoint(x: Float, y: Float) {
        val points = centers()
        if (points.size != 9) return

        val nearest = points.indices.minByOrNull { index ->
            hypot(points[index].x - x, points[index].y - y)
        } ?: return
        val distance = hypot(points[nearest].x - x, points[nearest].y - y)
        if (distance > HIT_RADIUS_DP * density || nearest in selected) return

        if (selected.isNotEmpty()) {
            val previous = selected.last()
            val previousRow = previous / 3
            val previousColumn = previous % 3
            val nextRow = nearest / 3
            val nextColumn = nearest % 3
            val rowDelta = nextRow - previousRow
            val columnDelta = nextColumn - previousColumn

            // Android pattern rules: include a skipped center dot when a straight
            // move crosses the middle of a row, column, or diagonal.
            if (rowDelta % 2 == 0 && columnDelta % 2 == 0 &&
                (rowDelta != 0 || columnDelta != 0)
            ) {
                val middle = ((previousRow + nextRow) / 2) * 3 +
                    (previousColumn + nextColumn) / 2
                if (middle !in selected) selected += middle
            }
        }

        if (nearest !in selected) selected += nearest
    }

    private fun centers(): List<PointF> {
        val availableWidth = width - paddingLeft - paddingRight
        val availableHeight = height - paddingTop - paddingBottom
        val side = min(availableWidth, availableHeight).coerceAtLeast(0).toFloat()
        if (side <= 0f) return emptyList()

        val centerX = paddingLeft + availableWidth / 2f
        val centerY = paddingTop + availableHeight / 2f
        val spacing = min(dp(104f), (side - dp(48f)) / 2f).coerceAtLeast(dp(1f))
        val startX = centerX - spacing
        val startY = centerY - spacing

        return (0..8).map { index ->
            PointF(startX + (index % 3) * spacing, startY + (index / 3) * spacing)
        }
    }

    private fun withAlpha(color: Int, alpha: Int): Int =
        (color and 0x00ffffff) or (alpha.coerceIn(0, 255) shl 24)

    private fun dp(value: Int): Int = (value * density + 0.5f).toInt()

    private fun dp(value: Float): Float = value * density

    companion object {
        private const val MIN_DOTS = 4
        private const val HIT_RADIUS_DP = 44
    }
}
