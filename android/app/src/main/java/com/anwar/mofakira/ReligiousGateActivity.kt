package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ScrollView
import android.widget.TextView
import com.anwar.mofakira.playback.NativeMediaCatalog

/**
 * Second gateway: the devotional and religious tools stay grouped here.
 * The system Back action and the visible home control both return to the
 * first Anwar gateway without discarding the first screen.
 */
class ReligiousGateActivity : Activity() {
    private val navy = AnwarAndroidPalette.PrimaryDark
    private val green = AnwarAndroidPalette.Secondary
    private val gold = AnwarAndroidPalette.Tertiary
    private val cream = AnwarAndroidPalette.Background
    private val ink = AnwarAndroidPalette.OnSurface
    private val muted = AnwarAndroidPalette.Muted

    private data class PortalItem(
        val glyph: String,
        val title: String,
        val description: String,
        val menuAction: ((View) -> Unit)? = null,
        val action: () -> Unit
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = navy
        window.navigationBarColor = cream
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        setContentView(buildPortal())
    }

    private fun buildPortal(): View {
        val scroll = ScrollView(this).apply {
            setBackgroundColor(cream)
            isFillViewport = true
            clipToPadding = false
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(17), dp(17), dp(17), dp(26))
        }
        scroll.addView(content)

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        header.addView(text("جدار السبحة", 20f, navy, true), LinearLayout.LayoutParams(0, dp(48), 1f))
        val home = TextView(this).apply {
            text = "×"
            textSize = 26f
            setTextColor(navy)
            gravity = Gravity.CENTER
            background = ripple(intArrayOf(Color.WHITE, AnwarAndroidPalette.Surface), 14, gold)
            isClickable = true
            isFocusable = true
            contentDescription = "إغلاق الخدمات والعودة إلى المفكرة"
            setOnClickListener { finish() }
        }
        header.addView(home, LinearLayout.LayoutParams(dp(46), dp(46)))
        content.addView(header)

        content.addView(serviceGrid())
        return scroll
    }

    private fun serviceGrid(): View {
        val rows = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val items = listOf(
            PortalItem("📿", "السبحة", "السبحة والعدّ") {
                startActivity(Intent(this, NativeTasbihActivity::class.java))
            },
            PortalItem(
                "🎧",
                "الدروس والمحاضرات",
                "تشغيل متتابع في الخلفية",
                action = {
                    startActivity(Intent(this, NativeLessonsQuickLaunchActivity::class.java))
                },
                menuAction = ::showLessonSeriesMenu
            ),
            PortalItem("🕌", "مواقيت الصلاة والأذان", "المواقيت والتنبيهات") {
                startActivity(Intent(this, NativePrayerActivity::class.java))
            },
            PortalItem("🤲", "أذكار التحصين", "الأذكار اليومية والرقية") {
                startActivity(Intent(this, NativeAdhkarActivity::class.java))
            }
        )

        items.chunked(2).forEach { pair ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            pair.forEach { item ->
                row.addView(serviceTile(item), LinearLayout.LayoutParams(0, dp(143), 1f).apply {
                    marginStart = dp(5)
                    marginEnd = dp(5)
                    bottomMargin = dp(10)
                })
            }
            if (pair.size == 1) row.addView(View(this), LinearLayout.LayoutParams(0, dp(143), 1f))
            rows.addView(row)
        }
        return rows
    }

    private fun serviceTile(item: PortalItem): View {
        val tile = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
            setPadding(dp(10), dp(12), dp(10), dp(10))
            background = ripple(intArrayOf(Color.WHITE, AnwarAndroidPalette.Surface), 17, AnwarAndroidPalette.Outline)
            elevation = dp(1).toFloat()
            isClickable = true
            isFocusable = true
            contentDescription = item.title
            setOnClickListener { item.action() }
        }
        val iconRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        val icon = TextView(this).apply {
            text = item.glyph
            textSize = 27f
            setTextColor(green)
            gravity = Gravity.CENTER
            background = rounded(intArrayOf(AnwarAndroidPalette.SurfaceVariant, AnwarAndroidPalette.SurfaceVariant), 17)
        }
        iconRow.addView(icon, LinearLayout.LayoutParams(dp(52), dp(52)))
        item.menuAction?.let { showMenu ->
            iconRow.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f))
            iconRow.addView(
                lessonMenuButton(item.title, showMenu),
                LinearLayout.LayoutParams(dp(36), dp(36))
            )
        }
        tile.addView(iconRow, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(52)
        ))
        tile.addView(text(item.title, 14f, navy, true, top = 8, bottom = 3).apply {
            gravity = Gravity.CENTER
            textAlignment = View.TEXT_ALIGNMENT_CENTER
        })
        if (item.description.isNotBlank()) {
            tile.addView(text(item.description, 10f, muted).apply {
                gravity = Gravity.CENTER
                textAlignment = View.TEXT_ALIGNMENT_CENTER
                maxLines = 2
            })
        }
        return tile
    }

    private fun lessonMenuButton(
        title: String,
        onOpenMenu: (View) -> Unit
    ): View = object : View(this) {
        private val chevronPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = navy
            style = Paint.Style.STROKE
            strokeWidth = dp(2).toFloat()
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }

        init {
            contentDescription = "فتح قوائم $title"
            background = ripple(
                intArrayOf(AnwarAndroidPalette.SurfaceVariant, AnwarAndroidPalette.Surface),
                12,
                AnwarAndroidPalette.Outline
            )
            isClickable = true
            isFocusable = true
            setOnClickListener {
                performHapticFeedback(android.view.HapticFeedbackConstants.KEYBOARD_TAP)
                onOpenMenu(this)
            }
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val cx = width / 2f
            val cy = height / 2f
            val dx = dp(5).toFloat()
            val dy = dp(3).toFloat()
            canvas.drawLine(cx - dx, cy - dy, cx, cy + dy, chevronPaint)
            canvas.drawLine(cx, cy + dy, cx + dx, cy - dy, chevronPaint)
        }
    }

    private fun showLessonSeriesMenu(anchor: View) {
        val popup = PopupMenu(this, anchor)
        NativeMediaCatalog.lessonSeries.forEach { series ->
            popup.menu.add(series.title + "  ·  " + series.count + " درسًا")
                .setOnMenuItemClickListener {
                    startActivity(
                        Intent(this, NativeLessonsQuickLaunchActivity::class.java)
                            .putExtra(
                                NativeLessonsQuickLaunchActivity.EXTRA_LESSON_SERIES_ID,
                                series.id
                            )
                    )
                    true
                }
        }
        popup.show()
    }

    private fun actionButton(
        label: String,
        backgroundColor: Int,
        textColor: Int,
        onClick: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        textSize = 13f
        setTextColor(textColor)
        gravity = Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(dp(12), dp(9), dp(12), dp(9))
        background = rounded(intArrayOf(backgroundColor, backgroundColor), 11)
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
    }

    private fun text(
        value: String,
        size: Float,
        color: Int,
        bold: Boolean = false,
        top: Int = 0,
        bottom: Int = 0
    ): TextView = TextView(this).apply {
        text = value
        textSize = size
        setTextColor(color)
        gravity = Gravity.END
        textAlignment = View.TEXT_ALIGNMENT_VIEW_END
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        if (bold) typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setPadding(0, dp(top), 0, dp(bottom))
    }

    private fun rounded(colors: IntArray, radius: Int, stroke: Int? = null): GradientDrawable =
        GradientDrawable(GradientDrawable.Orientation.TL_BR, colors).apply {
            cornerRadius = dp(radius).toFloat()
            if (stroke != null) setStroke(dp(1), stroke)
        }

    private fun ripple(colors: IntArray, radius: Int, stroke: Int? = null): RippleDrawable =
        RippleDrawable(
            ColorStateList.valueOf(Color.argb(36, 9, 38, 77)),
            rounded(colors, radius, stroke),
            null
        )

    private fun marginTop(value: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = dp(value) }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()
}
