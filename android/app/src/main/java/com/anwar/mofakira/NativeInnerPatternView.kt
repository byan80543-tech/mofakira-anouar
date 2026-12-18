package com.anwar.mofakira

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PointF
import android.view.MotionEvent
import android.view.View
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.min

/** Native 3x3 gesture-pattern surface, independent from the Android device lock. */
internal class NativeInnerPatternView(context: Context) : View(context) {
    var onPatternComplete: ((List<Int>) -> Unit)? = null

    private val selected = mutableListOf<Int>()
    private var pointerX = 0f
    private var pointerY = 0f
    private val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xff305b6c.toInt()
        style = Paint.Style.STROKE
        strokeWidth = dp(4).toFloat()
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xff8297a0.toInt()
        style = Paint.Style.STROKE
        strokeWidth = dp(2).toFloat()
    }
    private val activePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xffc9a96a.toInt()
        style = Paint.Style.FILL
    }

    init {
        isFocusable = true
        isFocusableInTouchMode = true
        contentDescription = "شبكة نمط داخلية من تسع نقاط؛ اربط ست نقاط مختلفة على الأقل"
    }

    fun clearPattern() {
        selected.clear()
        pointerX = 0f
        pointerY = 0f
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val centers = centers()
        if (centers.size != 9) return

        if (selected.isNotEmpty()) {
            val path = Path()
            selected.forEachIndexed { index, node ->
                val point = centers[node]
                if (index == 0) path.moveTo(point.x, point.y)
                else path.lineTo(point.x, point.y)
            }
            if (pointerX > 0f && pointerY > 0f) path.lineTo(pointerX, pointerY)
            canvas.drawPath(path, linePaint)
        }

        val radius = min(width, height).toFloat() * 0.045f
        centers.forEachIndexed { index, point ->
            if (index in selected) {
                canvas.drawCircle(point.x, point.y, radius * 1.1f, activePaint)
                canvas.drawCircle(point.x, point.y, radius * 1.75f, dotPaint)
            } else {
                canvas.drawCircle(point.x, point.y, radius, dotPaint)
            }
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!isEnabled) return false
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                clearPattern()
                findNode(event.x, event.y)?.let(::addNode)
                pointerX = event.x
                pointerY = event.y
                invalidate()
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                pointerX = event.x
                pointerY = event.y
                findNode(event.x, event.y)?.let(::addNode)
                invalidate()
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                pointerX = 0f
                pointerY = 0f
                val completed = selected.toList()
                clearPattern()
                if (event.actionMasked == MotionEvent.ACTION_UP && completed.isNotEmpty()) {
                    onPatternComplete?.invoke(completed)
                }
                parent?.requestDisallowInterceptTouchEvent(false)
                performClick()
                return true
            }
        }
        return true
    }

    override fun performClick(): Boolean {
        super.performClick()
        return true
    }

    private fun addNode(node: Int) {
        if (node in selected) return
        val last = selected.lastOrNull()
        if (last != null) {
            val rowDelta = node / 3 - last / 3
            val columnDelta = node % 3 - last % 3
            val midpoint = when {
                rowDelta == 0 && abs(columnDelta) == 2 -> (last + node) / 2
                columnDelta == 0 && abs(rowDelta) == 2 -> (last + node) / 2
                abs(rowDelta) == 2 && abs(columnDelta) == 2 -> (last + node) / 2
                else -> null
            }
            if (midpoint != null && midpoint !in selected) selected.add(midpoint)
        }
        selected.add(node)
    }

    private fun findNode(x: Float, y: Float): Int? {
        val points = centers()
        val hitRadius = min(width, height).toFloat() * 0.115f
        return points.indices
            .map { index -> index to hypot(points[index].x - x, points[index].y - y) }
            .filter { it.second <= hitRadius }
            .minByOrNull { it.second }
            ?.first
    }

    private fun centers(): List<PointF> {
        if (width <= 0 || height <= 0) return emptyList()
        val side = min(width, height).toFloat()
        val left = (width - side) / 2f
        val top = (height - side) / 2f
        val margin = side * 0.19f
        val step = (side - 2f * margin) / 2f
        return (0..8).map { index ->
            PointF(
                left + margin + (index % 3) * step,
                top + margin + (index / 3) * step
            )
        }
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()
}
