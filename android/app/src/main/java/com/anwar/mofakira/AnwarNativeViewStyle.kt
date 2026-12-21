package com.anwar.mofakira

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.view.View
import android.widget.Button
import android.widget.ImageButton
import android.widget.TextView

/**
 * Shared platform-widget styling for the legacy Android View screens.
 *
 * This intentionally builds real framework Buttons and ripple-backed
 * surfaces; feature screens may keep their specialist artwork, but ordinary
 * controls must use Android's focus, pressed-state, accessibility and
 * elevation behavior instead of imitating browser buttons.
 */
internal object AnwarNativeViewStyle {
    fun button(
        context: Context,
        label: String,
        backgroundColor: Int,
        textColor: Int,
        textSizeSp: Float = 14f,
        horizontalPaddingDp: Int = 14,
        onClick: () -> Unit
    ): Button = Button(context).apply {
        text = label
        setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, textSizeSp.coerceAtLeast(10f))
        setTextColor(textColor)
        setAllCaps(false)
        gravity = android.view.Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        contentDescription = label
        minHeight = dp(context, 48)
        minimumHeight = dp(context, 48)
        setPadding(dp(context, horizontalPaddingDp), 0, dp(context, horizontalPaddingDp), 0)
        backgroundTintList = ColorStateList.valueOf(backgroundColor)
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
    }

    fun iconButton(
        context: Context,
        iconResource: Int,
        label: String,
        tint: Int = AnwarAndroidPalette.PrimaryDark,
        onClick: () -> Unit
    ): ImageButton = ImageButton(context).apply {
        setImageResource(iconResource)
        imageTintList = ColorStateList.valueOf(tint)
        contentDescription = label
        scaleType = android.widget.ImageView.ScaleType.CENTER_INSIDE
        val selectableAttributes = context.obtainStyledAttributes(
            intArrayOf(android.R.attr.selectableItemBackgroundBorderless)
        )
        val selectableBackground = try {
            selectableAttributes.getDrawable(0)
        } finally {
            selectableAttributes.recycle()
        }
        background = selectableBackground
        minWidth = dp(context, 48)
        minimumWidth = dp(context, 48)
        minHeight = dp(context, 48)
        minimumHeight = dp(context, 48)
        setPadding(dp(context, 12), dp(context, 12), dp(context, 12), dp(context, 12))
        isFocusable = true
        isClickable = true
        setOnClickListener { onClick() }
    }

    fun iconResourceFor(glyph: String): Int = when (glyph) {
        "back" -> R.drawable.ic_arrow_back
        "lock", "shield" -> R.drawable.ic_lock
        "archive" -> R.drawable.ic_archive
        "radio" -> R.drawable.ic_radio
        "theme", "sun" -> R.drawable.ic_wb_sunny
        "save" -> R.drawable.ic_save
        "list" -> R.drawable.ic_format_list_bulleted
        "plus" -> R.drawable.ic_add
        "type", "file" -> R.drawable.ic_description
        "quote" -> R.drawable.ic_format_quote
        "mic" -> R.drawable.ic_mic
        "read" -> R.drawable.ic_menu_book
        "copy", "clipboard" -> R.drawable.ic_content_copy
        "pen" -> R.drawable.ic_edit
        "table" -> R.drawable.ic_table
        "balance" -> R.drawable.ic_balance
        "more" -> R.drawable.ic_more_vert
        else -> R.drawable.ic_more_vert
    }

    fun iconView(
        context: Context,
        glyph: String,
        tint: Int = AnwarAndroidPalette.PrimaryDark,
        label: String? = null
    ): android.widget.ImageView = android.widget.ImageView(context).apply {
        setImageResource(iconResourceFor(glyph))
        setColorFilter(tint)
        scaleType = android.widget.ImageView.ScaleType.CENTER_INSIDE
        contentDescription = label
        importantForAccessibility = if (label.isNullOrBlank()) {
            View.IMPORTANT_FOR_ACCESSIBILITY_NO
        } else {
            View.IMPORTANT_FOR_ACCESSIBILITY_YES
        }
    }

    fun cardBackground(
        context: Context,
        color: Int = AnwarAndroidPalette.Surface,
        strokeColor: Int = AnwarAndroidPalette.Outline,
        radiusDp: Int = 16
    ): GradientDrawable = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        setColor(color)
        cornerRadius = dp(context, radiusDp).toFloat()
        setStroke(dp(context, 1), strokeColor)
    }

    fun applyCard(
        view: View,
        color: Int = AnwarAndroidPalette.Surface,
        strokeColor: Int = AnwarAndroidPalette.Outline,
        radiusDp: Int = 16,
        clickable: Boolean = false
    ) {
        val context = view.context
        val surface = cardBackground(context, color, strokeColor, radiusDp)
        if (clickable) {
            val mask = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                setColor(Color.WHITE)
                cornerRadius = dp(context, radiusDp).toFloat()
            }
            view.background = RippleDrawable(
                ColorStateList.valueOf(Color.argb(28, 29, 68, 60)),
                surface,
                mask
            )
        } else {
            view.background = surface
        }
        view.elevation = dp(context, if (clickable) 2 else 1).toFloat()
        view.clipToOutline = true
    }

    fun applyStandardText(textView: TextView, sizeSp: Float = 14f, bold: Boolean = false) {
        textView.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, sizeSp)
        textView.typeface = android.graphics.Typeface.create(
            "sans-serif",
            if (bold) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL
        )
    }

    private fun dp(context: Context, value: Int): Int =
        (value * context.resources.displayMetrics.density + 0.5f).toInt()
}
