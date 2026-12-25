package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Downloads a single MP3Quran-hosted surah into app-private storage.
 * Only MP3Quran-owned hosts are eligible; third-party Moroccan archive URLs
 * are never copied into the offline library without their own permission.
 */
object NativeQuranDownloadManager {
    private const val MAX_TRACK_BYTES = 80L * 1024L * 1024L
    private const val MAX_REDIRECTS = 4

    fun isDownloadAllowed(rawUrl: String): Boolean = runCatching {
        val uri = Uri.parse(rawUrl.trim())
        val host = uri.host?.lowercase()?.trimEnd('.') ?: return@runCatching false
        uri.scheme == "https" &&
            (host == "mp3quran.net" || host.endsWith(".mp3quran.net")) &&
            (uri.port == -1 || uri.port == 443) &&
            uri.userInfo == null && uri.encodedFragment == null
    }.getOrDefault(false)

    fun download(context: Context, edition: QuranEdition, surahNumber: Int): Uri? {
        if (surahNumber !in 1..114) return null
        val source = edition.surahUrl(surahNumber)
        if (!isDownloadAllowed(source)) return null

        val editionKey = sha256(edition.serverUrl.toByteArray(Charsets.UTF_8)).take(16)
        val directory = File(context.filesDir, "quran-library/downloads/$editionKey")
        if (!directory.isDirectory && !directory.mkdirs()) return null
        val target = File(directory, surahNumber.toString().padStart(3, '0') + ".mp3")
        val temporary = File(directory, target.name + ".part")

        return runCatching {
            if (target.isFile && isAudioFile(target)) return@runCatching Uri.fromFile(target)
            var current = URL(source)
            var connection: HttpURLConnection? = null
            try {
                var redirects = 0
                while (true) {
                    connection = (current.openConnection() as HttpURLConnection).apply {
                        connectTimeout = 15_000
                        readTimeout = 30_000
                        requestMethod = "GET"
                        setRequestProperty("Accept", "audio/mpeg,audio/*;q=0.9,*/*;q=0.5")
                        setRequestProperty("User-Agent", "MofakiraAnwarAndroid/1.0")
                        instanceFollowRedirects = false
                    }
                    val response = connection.responseCode
                    if (response in 300..399) {
                        val next = NativeMediaRedirectPolicy.resolveRedirect(
                            current, connection.getHeaderField("Location")
                        ) ?: error("Unapproved audio redirect")
                        require(isDownloadAllowed(next.toString())) { "Redirect leaves MP3Quran hosts" }
                        connection.disconnect()
                        connection = null
                        redirects += 1
                        require(redirects <= MAX_REDIRECTS) { "Too many audio redirects" }
                        current = next
                        continue
                    }
                    require(response in 200..299) { "Audio download failed: HTTP $response" }
                    val declared = connection.contentLengthLong
                    require(declared < 0L || (declared > 0L && declared <= MAX_TRACK_BYTES)) {
                        "Audio file exceeds the allowed size"
                    }
                    val mime = connection.contentType.orEmpty().lowercase()
                    require(mime.isBlank() || mime.contains("audio") ||
                        mime.contains("octet-stream") || mime.contains("application/mp3")) {
                        "Unexpected audio content type"
                    }
                    connection.inputStream.use { input ->
                        temporary.outputStream().buffered().use { output ->
                            val buffer = ByteArray(32 * 1024)
                            var total = 0L
                            while (true) {
                                val count = input.read(buffer)
                                if (count < 0) break
                                total += count
                                require(total <= MAX_TRACK_BYTES) { "Audio file exceeds the allowed size" }
                                output.write(buffer, 0, count)
                            }
                        }
                    }
                    break
                }
            } finally {
                connection?.disconnect()
            }
            require(isAudioFile(temporary)) { "Downloaded file is not a valid MP3 stream" }
            if (target.exists() && !target.delete()) error("Unable to replace cached audio")
            require(temporary.renameTo(target)) { "Unable to finalize downloaded audio" }
            Uri.fromFile(target)
        }.getOrElse {
            temporary.delete()
            null
        }
    }

    fun findDownloaded(context: Context, edition: QuranEdition, surahNumber: Int): Uri? {
        if (surahNumber !in 1..114 || !isDownloadAllowed(edition.surahUrl(surahNumber))) return null
        val editionKey = sha256(edition.serverUrl.toByteArray(Charsets.UTF_8)).take(16)
        val file = File(
            context.filesDir,
            "quran-library/downloads/$editionKey/${surahNumber.toString().padStart(3, '0')}.mp3"
        )
        return if (file.isFile && isAudioFile(file)) Uri.fromFile(file) else null
    }

    private fun isAudioFile(file: File): Boolean {
        if (!file.isFile || file.length() !in 4_096L..MAX_TRACK_BYTES) return false
        return runCatching {
            file.inputStream().use { input ->
                val header = ByteArray(4)
                if (input.read(header) != header.size) return@runCatching false
                val id3 = header[0] == 'I'.code.toByte() &&
                    header[1] == 'D'.code.toByte() && header[2] == '3'.code.toByte()
                val frame = header[0] == 0xFF.toByte() &&
                    (header[1].toInt() and 0xE0) == 0xE0
                id3 || frame
            }
        }.getOrDefault(false)
    }

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { "%02x".format(it) }
}
