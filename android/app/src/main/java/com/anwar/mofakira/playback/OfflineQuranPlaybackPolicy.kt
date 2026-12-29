package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import androidx.media3.common.MediaItem
import java.io.File

/**
 * Local-only media capability boundary.
 * The shared player accepts only verified Quran files installed beneath
 * the app-private quran-library/bundled directory. Network audio is never
 * an allowed media role, regardless of host or URL.
 */
object OfflineQuranPlaybackPolicy {
    fun isAllowed(raw: String, context: Context): Boolean {
        val uri = runCatching { Uri.parse(raw.trim()) }.getOrNull() ?: return false
        // Reject all network and provider URI schemes at this boundary.
        if (uri.scheme != "file" || !uri.authority.isNullOrEmpty() ||
            uri.userInfo != null || uri.query != null || uri.fragment != null
        ) return false

        return runCatching {
            val root = File(context.filesDir, "quran-library/bundled").canonicalFile
            val file = File(uri.path ?: return@runCatching false).canonicalFile
            val parent = file.parentFile ?: return@runCatching false
            file.isFile &&
                file.length() >= MIN_BUNDLED_AUDIO_BYTES &&
                file.name.matches(BUNDLED_FILE_NAME) &&
                parent.parentFile?.canonicalFile == root &&
                parent.name.matches(RECITER_DIRECTORY)
        }.getOrDefault(false)
    }

    /** The media ID is part of the capability: only catalogued Quran tracks may play. */
    fun isAllowedMediaItem(item: MediaItem, context: Context): Boolean {
        val uri = item.localConfiguration?.uri ?: return false
        return uri.scheme?.lowercase() == "file" &&
            item.mediaId.startsWith("offline-quran:") &&
            isAllowed(uri.toString(), context)
    }

    private const val MIN_BUNDLED_AUDIO_BYTES = 4_096L
    private val RECITER_DIRECTORY = Regex("[a-z0-9][a-z0-9-]{1,63}")
    private val BUNDLED_FILE_NAME = Regex("[a-z0-9][a-z0-9_-]{0,63}\\.(mp3|ogg|m4a)")
}
