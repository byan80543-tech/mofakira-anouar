package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import java.util.Locale

/**
 * Generates QR images on-device. No URL is opened, uploaded or sent to a
 * service. The generated PNG contains only the QR code, with no logo or mark.
 */
class NativeQrGeneratorActivity : Activity() {
    private lateinit var addressInput: EditText
    private lateinit var preview: ImageView
    private lateinit var saveButton: Button
    private var generatedBitmap: Bitmap? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        setContentView(buildScreen())
    }

    private fun buildScreen(): View {
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            setBackgroundColor(AnwarAndroidPalette.Background)
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(16), dp(18), dp(24))
        }
        scroll.addView(content)

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL
        }
        val back = button("رجوع").apply { setOnClickListener { finish() } }
        top.addView(back, LinearLayout.LayoutParams(dp(88), dp(44)))
        val title = TextView(this).apply {
            text = "مولد الباركود"
            setTextColor(AnwarAndroidPalette.PrimaryDark)
            textSize = 21f
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), 0, 0, 0)
        }
        top.addView(title, LinearLayout.LayoutParams(0, dp(48), 1f))
        content.addView(top)

        content.addView(TextView(this).apply {
            text = "حوّل رابط موقعك إلى رمز QR واضح. الإنشاء والحفظ محليان على الجهاز، والرمز يُصدَّر بلا شعار أو علامة مائية."
            setTextColor(AnwarAndroidPalette.Muted)
            textSize = 13f
            setPadding(0, dp(14), 0, dp(12))
        })

        addressInput = EditText(this).apply {
            hint = "مثال: www.example.com"
            textSize = 16f
            setTextColor(AnwarAndroidPalette.OnSurface)
            setHintTextColor(AnwarAndroidPalette.Muted)
            setSingleLine(true)
            inputType = android.text.InputType.TYPE_CLASS_TEXT or
                android.text.InputType.TYPE_TEXT_VARIATION_URI
            imeOptions = EditorInfo.IME_ACTION_DONE
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = roundedInput()
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
        }
        content.addView(addressInput, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(54)
        ))

        val generateButton = button("إنشاء رمز QR").apply {
            setOnClickListener { generateQr() }
        }
        content.addView(generateButton, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(50)
        ).apply { topMargin = dp(12) })

        preview = ImageView(this).apply {
            contentDescription = "معاينة رمز QR الناتج"
            scaleType = ImageView.ScaleType.FIT_CENTER
            adjustViewBounds = true
            setPadding(dp(12), dp(12), dp(12), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), AnwarAndroidPalette.Outline)
            }
            visibility = View.GONE
        }
        content.addView(preview, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(330)
        ).apply { topMargin = dp(18) })

        saveButton = button("حفظ صورة QR بصيغة PNG").apply {
            isEnabled = false
            visibility = View.GONE
            setOnClickListener { saveGeneratedPng() }
        }
        content.addView(saveButton, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(50)
        ).apply { topMargin = dp(12) })
        return scroll
    }

    private fun generateQr() {
        val raw = addressInput.text?.toString()?.trim().orEmpty()
        if (raw.isBlank()) {
            addressInput.error = "أدخل رابط الموقع أولاً"
            return
        }
        val value = if (raw.contains("://")) raw else "https://$raw"
        val parsed = Uri.parse(value)
        val authority = value.substringAfter("://", "").substringBefore("/")
        val scheme = parsed.scheme?.lowercase(Locale.ROOT)
        if (value.length > 2048 || value.any { it.isWhitespace() } ||
            scheme !in setOf("http", "https") || parsed.host.isNullOrBlank() ||
            authority.contains("@")
        ) {
            addressInput.error = "أدخل رابط HTTP أو HTTPS صحيحاً دون بيانات دخول"
            return
        }

        runCatching {
            val hints = mapOf(
                EncodeHintType.CHARACTER_SET to "UTF-8",
                EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.M,
                EncodeHintType.MARGIN to 4
            )
            val matrix = QRCodeWriter().encode(
                value, BarcodeFormat.QR_CODE, QR_SIZE, QR_SIZE, hints
            )
            val pixels = IntArray(QR_SIZE * QR_SIZE)
            for (y in 0 until QR_SIZE) {
                for (x in 0 until QR_SIZE) {
                    pixels[y * QR_SIZE + x] =
                        if (matrix.get(x, y)) Color.BLACK else Color.WHITE
                }
            }
            Bitmap.createBitmap(QR_SIZE, QR_SIZE, Bitmap.Config.ARGB_8888).apply {
                setPixels(pixels, 0, QR_SIZE, 0, 0, QR_SIZE, QR_SIZE)
            }
        }.onSuccess { bitmap ->
            generatedBitmap?.recycle()
            generatedBitmap = bitmap
            preview.setImageBitmap(bitmap)
            preview.visibility = View.VISIBLE
            saveButton.isEnabled = true
            saveButton.visibility = View.VISIBLE
            Toast.makeText(this, "تم إنشاء الرمز محلياً بلا علامة مائية.", Toast.LENGTH_SHORT).show()
        }.onFailure {
            Toast.makeText(this, "تعذّر إنشاء الرمز. تحقق من الرابط وحاول مجدداً.", Toast.LENGTH_LONG).show()
        }
    }

    private fun saveGeneratedPng() {
        if (generatedBitmap == null) return
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "image/png"
            putExtra(Intent.EXTRA_TITLE, "anouar-qr-code.png")
        }
        startActivityForResult(intent, REQUEST_SAVE_PNG)
    }

    @Deprecated("Uses the Android document picker for broad device compatibility.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_SAVE_PNG || resultCode != Activity.RESULT_OK) return
        val uri = data?.data ?: return
        val bitmap = generatedBitmap ?: return
        val saved = runCatching {
            val output = contentResolver.openOutputStream(uri, "w")
                ?: error("Unable to open selected output")
            output.use { stream ->
                check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)) {
                    "Unable to encode PNG"
                }
                stream.flush()
            }
        }
        if (saved.isSuccess) {
            Toast.makeText(this, "حُفظ رمز QR بلا علامة مائية.", Toast.LENGTH_LONG).show()
        } else {
            Toast.makeText(this, "تعذّر حفظ الصورة في المكان المحدد.", Toast.LENGTH_LONG).show()
        }
    }

    override fun onDestroy() {
        if (::preview.isInitialized) preview.setImageDrawable(null)
        generatedBitmap?.recycle()
        generatedBitmap = null
        super.onDestroy()
    }

    private fun button(label: String): Button = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 14f
        setTextColor(Color.WHITE)
        backgroundTintList = android.content.res.ColorStateList.valueOf(AnwarAndroidPalette.Primary)
    }

    private fun roundedInput() = GradientDrawable().apply {
        setColor(Color.WHITE)
        cornerRadius = dp(12).toFloat()
        setStroke(dp(1), AnwarAndroidPalette.Outline)
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    private companion object {
        const val REQUEST_SAVE_PNG = 7042
        const val QR_SIZE = 640
    }
}
