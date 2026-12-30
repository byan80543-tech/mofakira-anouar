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

    internal val isRunning: Boolean
        get() = direction != 0 && !disposed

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


/**
 * Inline Material-style controls for automatic document scrolling.
 *
 * The panel is part of the editor tool dock rather than a floating window.
 * Hiding it never stops the controller; only the explicit stop action,
 * keyboard handoff, editor detachment, or activity cleanup stops scrolling.
 */
internal class NativeTextAutoScrollControls(
    private val context: android.content.Context,
    private val controller: NativeTextAutoScrollController,
    private val accentColor: Int,
    private val contentColor: Int,
    private val surfaceColor: Int,
    private val outlineColor: Int,
    initialSpeedDpPerSecond: Float = 54f,
    private val onSpeedChanged: (Float) -> Unit
) {
    private val density = context.resources.displayMetrics.density
    private val toggleButtons = mutableListOf<android.view.View>()

    val panel = android.widget.LinearLayout(context).apply {
        orientation = android.widget.LinearLayout.VERTICAL
        layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
        setPadding(dp(10), dp(7), dp(10), dp(7))
        background = panelBackground()
        elevation = dp(2).toFloat()
        visibility = android.view.View.GONE
        contentDescription = "أدوات التمرير التلقائي المدمجة في أدوات الكتابة"
    }

    private val speedLabel = android.widget.TextView(context).apply {
        text = speedLabelText(initialSpeedDpPerSecond)
        textSize = 11f
        setTextColor(contentColor)
        gravity = android.view.Gravity.CENTER_VERTICAL
        typeface = android.graphics.Typeface.create(
            "sans-serif-medium",
            android.graphics.Typeface.NORMAL
        )
    }

    init {
        val header = android.widget.LinearLayout(context).apply {
            orientation = android.widget.LinearLayout.HORIZONTAL
            gravity = android.view.Gravity.CENTER_VERTICAL
            layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
        }
        header.addView(
            android.widget.TextView(context).apply {
                text = "التمرير التلقائي"
                textSize = 12f
                setTextColor(contentColor)
                typeface = android.graphics.Typeface.create(
                    "sans-serif-medium",
                    android.graphics.Typeface.BOLD
                )
                gravity = android.view.Gravity.CENTER_VERTICAL
            },
            android.widget.LinearLayout.LayoutParams(
                0,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT,
                1f
            )
        )
        val close = actionButton("×", "إغلاق لوحة التمرير دون إيقاف الحركة") {
            hidePanel()
        }
        header.addView(close, android.widget.LinearLayout.LayoutParams(dp(44), dp(44)))
        panel.addView(header, android.widget.LinearLayout.LayoutParams(
            android.view.ViewGroup.LayoutParams.MATCH_PARENT,
            dp(44)
        ))

        val directionRow = android.widget.LinearLayout(context).apply {
            orientation = android.widget.LinearLayout.HORIZONTAL
            layoutDirection = android.view.View.LAYOUT_DIRECTION_LTR
            gravity = android.view.Gravity.CENTER
        }
        directionRow.addView(
            actionButton("↑", "متابعة النص إلى الأعلى") { controller.start(1) },
            android.widget.LinearLayout.LayoutParams(0, dp(44), 1f).apply {
                marginEnd = dp(4)
            }
        )
        directionRow.addView(
            actionButton("↓", "إرجاع النص إلى الأسفل") { controller.start(-1) },
            android.widget.LinearLayout.LayoutParams(0, dp(44), 1f).apply {
                marginStart = dp(4)
                marginEnd = dp(4)
            }
        )
        directionRow.addView(
            actionButton("■", "إيقاف التمرير التلقائي") { controller.stop() },
            android.widget.LinearLayout.LayoutParams(dp(48), dp(44)).apply {
                marginStart = dp(4)
            }
        )
        panel.addView(directionRow, android.widget.LinearLayout.LayoutParams(
            android.view.ViewGroup.LayoutParams.MATCH_PARENT,
            dp(44)
        ).apply { topMargin = dp(4) })

        panel.addView(speedLabel, android.widget.LinearLayout.LayoutParams(
            android.view.ViewGroup.LayoutParams.MATCH_PARENT,
            dp(22)
        ).apply { topMargin = dp(4) })

        val speed = android.widget.SeekBar(context).apply {
            max = 170
            progress = (initialSpeedDpPerSecond.toInt() - 10).coerceIn(0, 170)
            contentDescription = "ضبط سرعة التمرير من 10 إلى 180 وحدة في الثانية"
            progressTintList = android.content.res.ColorStateList.valueOf(accentColor)
            thumbTintList = android.content.res.ColorStateList.valueOf(accentColor)
            setOnSeekBarChangeListener(object : android.widget.SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(
                    seekBar: android.widget.SeekBar?,
                    progress: Int,
                    fromUser: Boolean
                ) {
                    val value = (progress + 10).toFloat()
                    speedLabel.text = speedLabelText(value)
                    onSpeedChanged(value)
                }

                override fun onStartTrackingTouch(seekBar: android.widget.SeekBar?) = Unit
                override fun onStopTrackingTouch(seekBar: android.widget.SeekBar?) = Unit
            })
        }
        panel.addView(speed, android.widget.LinearLayout.LayoutParams(
            android.view.ViewGroup.LayoutParams.MATCH_PARENT,
            dp(36)
        ))
    }

    /** A fresh button can be used in both the full and compact tool docks. */
    fun createToggleButton(): android.view.View =
        android.widget.FrameLayout(context).apply {
            contentDescription = "إظهار أدوات التمرير التلقائي"
            isClickable = true
            isFocusable = true
            background = toggleBackground(isPanelVisible = false)
            foreground = android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(
                    android.graphics.Color.argb(34, 27, 57, 49)
                ),
                null,
                rippleMask()
            )
            addView(
                NativeTextAutoScrollGlyphView(context, accentColor),
                android.widget.FrameLayout.LayoutParams(dp(23), dp(23), android.view.Gravity.CENTER)
            )
            setOnClickListener { togglePanel() }
            toggleButtons.add(this)
        }.also { updateToggleButtons() }

    val isPanelVisible: Boolean
        get() = panel.visibility == android.view.View.VISIBLE

    fun togglePanel() {
        if (isPanelVisible) hidePanel() else showPanel()
    }

    fun showPanel() {
        panel.visibility = android.view.View.VISIBLE
        updateToggleButtons()
    }

    /**
     * Hide only the inline controls. The scrolling animation deliberately
     * remains active, so users can dismiss the controls while reading.
     */
    fun hidePanel() {
        panel.visibility = android.view.View.GONE
        updateToggleButtons()
    }

    /** Stop for keyboard entry; this is intentionally separate from hidePanel(). */
    fun onImeVisible() {
        hidePanel()
        controller.stop()
    }

    private fun updateToggleButtons() {
        val visible = isPanelVisible
        toggleButtons.forEach { button ->
            button.contentDescription = if (visible) {
                "إخفاء أدوات التمرير التلقائي دون إيقاف الحركة"
            } else {
                "إظهار أدوات التمرير التلقائي"
            }
            button.background = toggleBackground(visible)
            button.isSelected = visible
        }
    }

    private fun actionButton(
        label: String,
        description: String,
        action: () -> Unit
    ): android.widget.TextView =
        android.widget.TextView(context).apply {
            text = label
            textSize = if (label == "■" || label == "×") 17f else 20f
            setTextColor(contentColor)
            gravity = android.view.Gravity.CENTER
            contentDescription = description
            isClickable = true
            isFocusable = false
            minWidth = dp(44)
            minHeight = dp(44)
            background = android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(
                    android.graphics.Color.argb(34, 27, 57, 49)
                ),
                buttonBackground(),
                buttonBackground()
            )
            setOnClickListener { action() }
        }

    private fun panelBackground(): android.graphics.drawable.GradientDrawable =
        android.graphics.drawable.GradientDrawable().apply {
            setColor(surfaceColor)
            cornerRadius = dp(14).toFloat()
            setStroke(dp(1), outlineColor)
        }

    private fun buttonBackground(): android.graphics.drawable.GradientDrawable =
        android.graphics.drawable.GradientDrawable().apply {
            setColor(android.graphics.Color.argb(
                22,
                android.graphics.Color.red(accentColor),
                android.graphics.Color.green(accentColor),
                android.graphics.Color.blue(accentColor)
            ))
            cornerRadius = dp(10).toFloat()
            setStroke(dp(1), outlineColor)
        }

    private fun toggleBackground(isPanelVisible: Boolean): android.graphics.drawable.GradientDrawable =
        android.graphics.drawable.GradientDrawable().apply {
            setColor(
                if (isPanelVisible) {
                    android.graphics.Color.argb(
                        42,
                        android.graphics.Color.red(accentColor),
                        android.graphics.Color.green(accentColor),
                        android.graphics.Color.blue(accentColor)
                    )
                } else {
                    surfaceColor
                }
            )
            cornerRadius = dp(11).toFloat()
            setStroke(dp(1), if (isPanelVisible) accentColor else outlineColor)
        }

    private fun rippleMask(): android.graphics.drawable.Drawable =
        android.graphics.drawable.GradientDrawable().apply {
            setColor(android.graphics.Color.WHITE)
            cornerRadius = dp(11).toFloat()
        }

    private fun speedLabelText(speed: Float): String =
        "سرعة التمرير: " + speed.toInt() + " وحدة/ث"

    private fun dp(value: Int): Int = (value * density + 0.5f).toInt()
}

/** Crisp native vector-like vertical arrows for the tool-dock action. */
private class NativeTextAutoScrollGlyphView(
    context: android.content.Context,
    private val tint: Int
) : android.view.View(context) {
    private val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
        color = tint
        style = android.graphics.Paint.Style.STROKE
        strokeWidth = 2f
        strokeCap = android.graphics.Paint.Cap.ROUND
        strokeJoin = android.graphics.Paint.Join.ROUND
    }

    override fun onDraw(canvas: android.graphics.Canvas) {
        super.onDraw(canvas)
        val unit = minOf(width, height).toFloat() * 0.82f / 24f
        if (unit <= 0f) return
        canvas.save()
        canvas.translate((width - 24f * unit) / 2f, (height - 24f * unit) / 2f)
        canvas.scale(unit, unit)
        canvas.drawLine(12f, 3f, 12f, 21f, paint)
        canvas.drawLine(7f, 8f, 12f, 3f, paint)
        canvas.drawLine(17f, 8f, 12f, 3f, paint)
        canvas.drawLine(7f, 16f, 12f, 21f, paint)
        canvas.drawLine(17f, 16f, 12f, 21f, paint)
        canvas.restore()
    }
}
