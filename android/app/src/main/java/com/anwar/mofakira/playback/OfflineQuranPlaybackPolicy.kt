package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import java.io.File

/** Allows approved HTTPS streams and verified local files inside the Quran library only. */
object OfflineQuranPlaybackPolicy {
    fun isAllowed(raw: String, context: Context): Boolean {
        val uri = runCatching { Uri.parse(raw.trim()) }.getOrNull() ?: return false
        if (uri.scheme == "https") return NativeMediaCatalog.isAllowedMediaUrl(raw)

        if (uri.scheme != "file" || uri.authority != null || uri.userInfo != null ||
            uri.query != null || uri.fragment != null
        ) return false

        return runCatching {
            val root = File(context.filesDir, "quran-library").canonicalFile
            val file = File(uri.path ?: return@runCatching false).canonicalFile
            file.isFile && file.path.startsWith(root.path + File.separator)
        }.getOrDefault(false)
    }
}
