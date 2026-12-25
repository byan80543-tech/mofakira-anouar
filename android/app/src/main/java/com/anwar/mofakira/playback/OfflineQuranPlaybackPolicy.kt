package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import java.io.File

/**
 * Strict local-only media boundary shared by the Activity and MediaSession.
 * Only app-private Quran and imported-audio files may reach the player.
 */
object OfflineQuranPlaybackPolicy {
    fun isAllowed(raw: String, context: Context): Boolean {
        val uri = runCatching { Uri.parse(raw.trim()) }.getOrNull() ?: return false
        if (uri.scheme != "file" || uri.authority != null || uri.userInfo != null ||
            uri.query != null || uri.fragment != null
        ) return false

        return runCatching {
            val target = File(uri.path ?: return@runCatching false).canonicalFile
            if (!target.isFile) return@runCatching false
            val roots = listOf(
                File(context.filesDir, "quran-library").canonicalFile,
                File(context.filesDir, "audio-library").canonicalFile
            )
            roots.any { root -> target.path.startsWith(root.path + File.separator) }
        }.getOrDefault(false)
    }
}
