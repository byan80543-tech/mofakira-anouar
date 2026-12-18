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

/** A native 3×3 gesture pattern surface. Only the selected dot sequence is returned. */
internal class NativePatternLockView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {
    var onPatternComplete: ((IntArray) -> Unit)? = null

    private val selected = mutableListOf<Int>()
    private var tracking = false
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
        contentDescription = "ارسم نمطًا من شبكة تسع نقاط"
        minimumHeight = dp(240)
    }

    fun clearPattern() {
        selected.clear()
        tracking = false
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val centers = centers()
        if (centers.size != 9) return

        if (selected.isNotEmpty()) {
            val path = Path()
            selected.forEachIndexed { index, dot ->
                val point = centers[dot]
                if (index == 0) path.moveTo(point.x, point.y)
                else path.lineTo(point.x, point.y)
            }
            if (tracking) {
                val last = centers[selected.last()]
                path.lineTo(last.x, last.y)
            }
            stroke.color = AnwarAndroidPalette.Primary
            stroke.strokeWidth = dp(4).toFloat()
            canvas.drawPath(path, stroke)
        }

        centers.forEachIndexed { index, point ->
            val active = index in selected
            fill.color = if (active) AnwarAndroidPalette.Primary else 0xff9aa8ad.toInt()
            canvas.drawCircle(point.x, point.y, dp(if (active) 9 else 6).toFloat(), fill)
            if (active) {
                stroke.color = AnwarAndroidPalette.Primary.copyAlpha(150)
                stroke.strokeWidth = dp(2).toFloat()
                canvas.drawCircle(point.x, point.y, dp(17).toFloat(), stroke)
            } else {
                stroke.color = 0xffc6d0d4.toInt()
                stroke.strokeWidth = dp(1).toFloat()
                canvas.drawCircle(point.x, point.y, dp(16).toFloat(), stroke)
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
                addNearestPoint(event.x, event.y)
                invalidate()
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                if (!tracking) return false
                addNearestPoint(event.x, event.y)
                invalidate()
                return true
            }
            MotionEvent.ACTION_UP -> {
                if (!tracking) return false
                addNearestPoint(event.x, event.y)
                tracking = false
                parent?.requestDisallowInterceptTouchEvent(false)
                val completed = selected.toIntArray()
                invalidate()
                if (completed.size >= MIN_DOTS) {
                    selected.clear()
                    onPatternComplete?.invoke(completed)
                } else {
                    clearPattern()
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
        val side = min(width - paddingLeft - paddingRight, height - paddingTop - paddingBottom)
            .coerceAtLeast(0).toFloat()
        if (side <= 0f) return emptyList()
        val centerX = paddingLeft + (width - paddingLeft - paddingRight) / 2f
        val centerY = paddingTop + (height - paddingTop - paddingBottom) / 2f
        val spacing = min(side / 2f, dp(104).toFloat())
        val startX = centerX - spacing
        val startY = centerY - spacing
        return (0..8).map { index ->
            PointF(startX + (index % 3) * spacing, startY + (index / 3) * spacing)
        }
    }

    private fun dp(value: Int): Int = (value * density + 0.5f).toInt()

    private fun Int.copyAlpha(alpha: Int): Int =
        (this and 0x00ffffff) or ((alpha.coerceIn(0, 255)) shl 24)

    companion object {
        private const val MIN_DOTS = 4
        private const val HIT_RADIUS_DP = 38
    }
}
