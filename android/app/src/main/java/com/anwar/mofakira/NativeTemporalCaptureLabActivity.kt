package com.anwar.mofakira

import android.app.Activity
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.os.Bundle
import android.view.Choreographer
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.max

/**
 * Debug-only lab for testing whether complementary time-interleaved text
 * samples remain readable to a person while degrading single-frame capture.
 * It is not connected to notebook content or production UI.
 */
class NativeTemporalCaptureLabActivity : Activity(), Choreographer.FrameCallback {
    companion object {
        const val EXTRA_SAMPLE_TEXT = "com.anwar.mofakira.extra.TEMPORAL_SAMPLE_TEXT"
    }
    private lateinit var sample: TemporalCaptureSampleView
    private lateinit var status: TextView
    private var temporalEnabled = false
    private var phase = 0
    private var callbackPosted = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(16, 24, 32)
        window.navigationBarColor = Color.rgb(16, 24, 32)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(20), dp(20), dp(20), dp(20))
            setBackgroundColor(Color.rgb(16, 24, 32))
        }
        val title = TextView(this).apply {
            text = "مختبر الخصوصية الضوئية"
            textSize = 22f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        }
        val explanation = TextView(this).apply {
            text = "اختبار بحثي بنص اصطناعي فقط. لا يعرض كتاباتك أو ملفاتك. ابدأ بالعرض الطبيعي ثم جرّب النمط الزمني. أوقفه فوراً إذا لاحظت وميضاً أو إجهاداً."
            textSize = 14f
            setTextColor(Color.rgb(205, 215, 225))
            gravity = Gravity.CENTER
            setPadding(0, dp(12), 0, dp(18))
        }
        sample = TemporalCaptureSampleView(this).apply {
            textToRender = intent.getStringExtra(EXTRA_SAMPLE_TEXT)?.take(120)?.ifBlank { null } ?: "نستطيع، لا مستحيل"
        }
        val nominalRefreshHz = windowManager.defaultDisplay.refreshRate
        status = TextView(this).apply {
            text = "الوضع الحالي: عرض طبيعي • معدل تحديث الشاشة الاسمي: " + nominalRefreshHz.toInt() + "Hz"
            textSize = 14f
            setTextColor(Color.rgb(180, 210, 230))
            gravity = Gravity.CENTER
            setPadding(0, dp(14), 0, dp(14))
        }
        val normalButton = Button(this).apply {
            text = "العرض الطبيعي"
            setOnClickListener { setTemporal(false) }
        }
        val temporalButton = Button(this).apply {
            text = "تجربة التقسيم الزمني"
            setOnClickListener { setTemporal(true) }
        }
        root.addView(title, matchWrap())
        root.addView(explanation, matchWrap())
        root.addView(sample, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))
        root.addView(status, matchWrap())
        root.addView(normalButton, matchWrap())
        root.addView(temporalButton, matchWrap())
        setContentView(root)
    }

    override fun onResume() {
        super.onResume()
        if (temporalEnabled) postFrameCallback()
    }

    override fun onPause() {
        removeFrameCallback()
        super.onPause()
    }

    override fun doFrame(frameTimeNanos: Long) {
        callbackPosted = false
        if (!temporalEnabled || isFinishing || isDestroyed) return
        phase = (phase + 1) % NativeTemporalCapturePattern.PHASE_COUNT
        sample.phase = phase
        sample.invalidate()
        postFrameCallback()
    }

    private fun setTemporal(enabled: Boolean) {
        temporalEnabled = enabled
        phase = 0
        sample.temporalEnabled = enabled
        sample.phase = phase
        sample.invalidate()
        val nominalRefreshHz = windowManager.defaultDisplay.refreshRate.toInt()
        status.text = if (enabled) {
            "الوضع الحالي: عينتان متكاملتان بالتناوب • الشاشة: " + nominalRefreshHz + "Hz • راقب راحة العين ووضوح النص"
        } else {
            "الوضع الحالي: عرض طبيعي • الشاشة: " + nominalRefreshHz + "Hz"
        }
        if (enabled) postFrameCallback() else removeFrameCallback()
    }

    private fun postFrameCallback() {
        if (!callbackPosted && temporalEnabled && !isFinishing && !isDestroyed) {
            Choreographer.getInstance().postFrameCallback(this)
            callbackPosted = true
        }
    }

    private fun removeFrameCallback() {
        if (callbackPosted) {
            Choreographer.getInstance().removeFrameCallback(this)
            callbackPosted = false
        }
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private fun matchWrap() = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
    )

    private class TemporalCaptureSampleView(context: android.content.Context) : View(context) {
        var temporalEnabled: Boolean = false
        var phase: Int = 0
        var textToRender: String = "نستطيع، لا مستحيل"
            set(value) { field = value; cachedTextLayout = null; invalidate() }
        private var cachedTextLayout: StaticLayout? = null
        private val textPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textAlign = Paint.Align.CENTER
            typeface = android.graphics.Typeface.create(
                "sans-serif-medium", android.graphics.Typeface.NORMAL
            )
        }
        private val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(190, 205, 220)
            textAlign = Paint.Align.CENTER
            textSize = 15f * resources.displayMetrics.scaledDensity
        }
        private val stripePaint = Paint().apply { color = Color.WHITE }
        private val stripeWidthPx = max(2, (3f * resources.displayMetrics.density).toInt())

        init {
            contentDescription = "نموذج تجريبي لنص غير حقيقي"
            importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
        }

        override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
            super.onSizeChanged(w, h, oldw, oldh)
            cachedTextLayout = null
        }

        private fun getTextLayout(): StaticLayout {
            cachedTextLayout?.let { return it }
            textPaint.textSize = 24f * resources.displayMetrics.scaledDensity
            val layout = StaticLayout.Builder.obtain(
                textToRender,
                0,
                textToRender.length,
                textPaint,
                (width - dp(32)).coerceAtLeast(1)
            )
                .setAlignment(Layout.Alignment.ALIGN_CENTER)
                .setTextDirection(TextDirectionHeuristics.RTL)
                .setIncludePad(false)
                .setMaxLines(16)
                .build()
            cachedTextLayout = layout
            return layout
        }

        private fun dp(value: Int): Int =
            (value * resources.displayMetrics.density).toInt()

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            canvas.drawColor(Color.rgb(28, 42, 56))
            val layout = getTextLayout()
            val textTop = ((height - layout.height) / 2f).coerceAtLeast(dp(12).toFloat())
            if (!temporalEnabled) {
                val textSave = canvas.save()
                canvas.translate(0f, textTop)
                layout.draw(canvas)
                canvas.restoreToCount(textSave)
            } else {
                val clipSave = canvas.save()
                val activeStripes = Path()
                var stripeX = 0
                while (stripeX < width) {
                    if (NativeTemporalCapturePattern.isStripeVisible(
                            stripeX, phase, stripeWidthPx
                        )
                    ) {
                        activeStripes.addRect(
                            stripeX.toFloat(), 0f,
                            (stripeX + stripeWidthPx).toFloat(), height.toFloat(),
                            Path.Direction.CW
                        )
                    }
                    stripeX += stripeWidthPx
                }
                canvas.clipPath(activeStripes)
                canvas.translate(0f, textTop)
                layout.draw(canvas)
                canvas.restoreToCount(clipSave)
            }
            canvas.drawText(
                if (temporalEnabled) "نمط زمني تجريبي — المرحلة ${phase + 1}/2"
                else "نص تجريبي للقراءة والمقارنة",
                centerX, height - 28f * resources.displayMetrics.density, subPaint
            )
        }
    }
}
