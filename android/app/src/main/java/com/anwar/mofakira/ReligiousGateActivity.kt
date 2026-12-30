package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/**
 * Native Android gateway for Quran and devotional services.
 * Uses Android vector assets and touch feedback instead of keyboard emoji.
 */
class ReligiousGateActivity : Activity() {
    private val navy = AnwarAndroidPalette.PrimaryDark
    private val green = AnwarAndroidPalette.Secondary
    private val gold = AnwarAndroidPalette.Tertiary
    private val cream = AnwarAndroidPalette.Background
    private val ink = AnwarAndroidPalette.OnSurface
    private val muted = AnwarAndroidPalette.Muted

    private data class PortalItem(
        val iconRes: Int,
        val title: String,
        val description: String,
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
            overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(16), dp(18), dp(28))
        }
        scroll.addView(content)

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        val heading = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
        }
        heading.addView(text("الخدمات الدينية", 19f, navy, true))
        heading.addView(text("أقسامك الدينية المحلية في مكان واحد", 12f, muted, top = 3))
        header.addView(heading, LinearLayout.LayoutParams(0, dp(58), 1f))

        val back = TextView(this).apply {
            text = "رجوع"
            textSize = 12f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(navy)
            gravity = Gravity.CENTER
            background = ripple(intArrayOf(Color.WHITE, AnwarAndroidPalette.SurfaceVariant), 14, AnwarAndroidPalette.Outline)
            isClickable = true
            isFocusable = true
            minWidth = dp(58)
            minHeight = dp(46)
            contentDescription = "العودة إلى واجهة الأذان"
            setOnClickListener { finish() }
        }
        header.addView(back, LinearLayout.LayoutParams(dp(64), dp(46)))
        content.addView(header)

        content.addView(text("الأقسام", 16f, green, true, top = 22, bottom = 4))
        content.addView(text("اضغط على القسم لفتحه", 12f, muted, bottom = 12))
        content.addView(serviceGrid())

        content.addView(tasbihShortcut(), marginTop(8))
        return scroll
    }

    private fun tasbihShortcut(): View {
        val tile = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = ripple(
                intArrayOf(Color.WHITE, Color.rgb(255, 250, 238)),
                18,
                gold
            )
            elevation = dp(2).toFloat()
            minimumHeight = dp(78)
            isClickable = true
            isFocusable = true
            contentDescription = "فتح واجهة السبحة"
            setOnClickListener {
                startActivity(Intent(this@ReligiousGateActivity, NativeTasbihActivity::class.java))
            }
        }

        val iconSurface = LinearLayout(this).apply {
            gravity = Gravity.CENTER
            background = rounded(
                intArrayOf(Color.rgb(255, 248, 225), Color.rgb(255, 248, 225)),
                16,
                gold
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        val icon = ImageView(this).apply {
            setImageResource(R.drawable.ic_service_tasbih)
            imageTintList = ColorStateList.valueOf(gold)
            scaleType = ImageView.ScaleType.FIT_CENTER
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        iconSurface.addView(icon, LinearLayout.LayoutParams(dp(30), dp(30)))
        tile.addView(iconSurface, LinearLayout.LayoutParams(dp(54), dp(54)))

        val labels = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        labels.addView(text("فتح السبحة", 15f, gold, true))
        labels.addView(text("التسبيح والعدّ", 11f, muted, top = 4))
        tile.addView(labels, LinearLayout.LayoutParams(
            0,
            LinearLayout.LayoutParams.WRAP_CONTENT,
            1f
        ).apply {
            marginStart = dp(12)
        })
        return tile
    }

    private fun serviceGrid(): View {
        val rows = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val items = listOf(
            PortalItem(R.drawable.ic_service_adhan, "أصوات الأذان", "اختيار الصوت والتنبيهات") {
                startActivity(Intent(this, NativePrayerActivity::class.java))
            },
            PortalItem(R.drawable.ic_service_radio, "إذاعة أنوار المحلية", "سورة البقرة بصوت عبد الرحمن بنموسى") {
                openRadio()
            },
            PortalItem(R.drawable.ic_service_adhkar, "أذكار التحصين", "الأذكار اليومية والرقية") {
                startActivity(Intent(this, NativeAdhkarActivity::class.java))
            }
        )

        items.chunked(2).forEach { pair ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutDirection = View.LAYOUT_DIRECTION_RTL
            }
            pair.forEach { item ->
                row.addView(
                    serviceTile(item),
                    LinearLayout.LayoutParams(0, dp(158), 1f).apply {
                        marginStart = dp(5)
                        marginEnd = dp(5)
                        bottomMargin = dp(10)
                    }
                )
            }
            if (pair.size == 1) {
                row.addView(View(this), LinearLayout.LayoutParams(0, dp(158), 1f))
            }
            rows.addView(row)
        }
        return rows
    }

    private fun serviceTile(item: PortalItem): View {
        val tile = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
            setPadding(dp(10), dp(13), dp(10), dp(12))
            background = ripple(intArrayOf(Color.WHITE, AnwarAndroidPalette.SurfaceVariant), 18, AnwarAndroidPalette.Outline)
            elevation = dp(2).toFloat()
            isClickable = true
            isFocusable = true
            minimumHeight = dp(158)
            contentDescription = if (item.description.isBlank()) item.title else "${item.title}، ${item.description}"
            setOnClickListener { item.action() }
        }

        val iconSurface = LinearLayout(this).apply {
            gravity = Gravity.CENTER
            background = rounded(intArrayOf(AnwarAndroidPalette.PrimaryContainer, AnwarAndroidPalette.PrimaryContainer), 17)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        val icon = ImageView(this).apply {
            setImageResource(item.iconRes)
            imageTintList = ColorStateList.valueOf(navy)
            scaleType = ImageView.ScaleType.FIT_CENTER
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        iconSurface.addView(icon, LinearLayout.LayoutParams(dp(30), dp(30)))
        tile.addView(iconSurface, LinearLayout.LayoutParams(dp(58), dp(58)))

        tile.addView(
            text(item.title, 14f, ink, true, top = 10, bottom = 4).apply {
                gravity = Gravity.CENTER
                textAlignment = View.TEXT_ALIGNMENT_CENTER
                maxLines = 2
            }
        )
        tile.addView(
            text(item.description, 11f, muted).apply {
                gravity = Gravity.CENTER
                textAlignment = View.TEXT_ALIGNMENT_CENTER
                maxLines = 2
            }
        )
        return tile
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
        setPadding(dp(12), dp(13), dp(12), dp(13))
        background = ripple(intArrayOf(backgroundColor, AnwarAndroidPalette.SurfaceVariant), 14, AnwarAndroidPalette.Outline)
        isClickable = true
        isFocusable = true
        minHeight = dp(50)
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

    private fun openRadio() {
        startActivity(Intent(this, NativeRadioQuickLaunchActivity::class.java))
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()
}
