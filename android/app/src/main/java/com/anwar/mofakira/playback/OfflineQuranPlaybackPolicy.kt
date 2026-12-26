package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import androidx.media3.common.MediaItem
import java.io.File

/**
 * Media capability boundary for the shared native player:
 * - APK-bundled Quran audio in one app-private subdirectory.
 * - One explicitly allowed live-radio HTTPS origin.
 * All other URI schemes, local roots, and media roles are rejected.
 */
object OfflineQuranPlaybackPolicy {
    fun isAllowed(raw: String, context: Context): Boolean {
        val uri = runCatching { Uri.parse(raw.trim()) }.getOrNull() ?: return false
        if (uri.scheme == "https") return NativeMediaCatalog.isAllowedLiveRadioUrl(raw)

        // Uri.fromFile() may serialize a local URI as file:///path and
        // Android exposes its empty authority as ""; reject only a non-empty
        // authority so canonical private-file URIs remain playable.
        if (uri.scheme != "file" || !uri.authority.isNullOrEmpty() || uri.userInfo != null ||
            uri.query != null || uri.fragment != null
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

    /** The ID is part of the capability: a Quran asset cannot masquerade as a lesson. */
    fun isAllowedMediaItem(item: MediaItem, context: Context): Boolean {
        val uri = item.localConfiguration?.uri ?: return false
        return when (uri.scheme?.lowercase()) {
            "https" -> item.mediaId.startsWith("radio:") &&
                isAllowed(uri.toString(), context)
            "file" -> item.mediaId.startsWith("offline-quran:") &&
                isAllowed(uri.toString(), context)
            else -> false
        }
    }

    private const val MIN_BUNDLED_AUDIO_BYTES = 4_096L
    private val RECITER_DIRECTORY = Regex("[a-z0-9][a-z0-9-]{1,63}")
    private val BUNDLED_FILE_NAME = Regex("[a-z0-9][a-z0-9_-]{0,63}\\.(mp3|ogg|m4a)")
}
