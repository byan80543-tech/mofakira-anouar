package com.anwar.mofakira

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import java.util.UUID

/**
 * Copies ordinary writing text to the system clipboard for a short, bounded
 * period. A unique clip label prevents delayed cleanup from erasing newer
 * content copied by the user or another application.
 */
internal object AnwarClipboardGuard {
    private const val CLEAR_DELAY_MS = 30_000L
    private val mainHandler = Handler(Looper.getMainLooper())

    fun copy(
        context: Context,
        text: CharSequence,
        clearAfterMs: Long = CLEAR_DELAY_MS
    ) {
        require(clearAfterMs in 1L..CLEAR_DELAY_MS) {
            "Clipboard retention must be between 1 ms and 30 seconds."
        }
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            ?: return
        val marker = "anwar-clipboard:" + UUID.randomUUID().toString()
        val clip = ClipData.newPlainText(marker, text)
        if (Build.VERSION.SDK_INT >= 33) {
            clip.description.extras = PersistableBundle().apply {
                putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true)
            }
        }
        clipboard.setPrimaryClip(clip)

        mainHandler.postDelayed({
            if (clipboard.primaryClipDescription?.label?.toString() != marker) return@postDelayed
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                clipboard.clearPrimaryClip()
            } else {
                // clearPrimaryClip() was added in API 28. Replace only our own
                // still-current clip with an empty clip on older supported OSes.
                clipboard.setPrimaryClip(ClipData.newPlainText("", ""))
            }
        }, clearAfterMs)
    }
}
