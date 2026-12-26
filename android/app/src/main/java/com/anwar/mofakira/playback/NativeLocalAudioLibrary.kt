package com.anwar.mofakira.playback

import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.provider.OpenableColumns
import android.system.Os
import java.io.File
import java.security.MessageDigest
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

data class LocalAudioTrack(
    val id: String,
    val category: String,
    val title: String,
    val author: String,
    val relativePath: String,
    val sha256: String,
    val sizeBytes: Long,
    val file: File
) {
    val uri: Uri get() = Uri.fromFile(file)
}

/** User-selected audio stored and verified inside app-private storage. */
object NativeLocalAudioLibrary {
    private val categories = setOf("quran", "tawhid", "zain-biladi", "devotional")
    private val localContentAuthorities = setOf(
        "com.android.externalstorage.documents",
        "com.android.providers.media.documents",
        "com.android.providers.downloads.documents",
        "com.android.providers.media",
        "com.android.providers.downloads",
        "media",
        "downloads",
        "com.sec.android.app.myfiles.fileprovider"
    )
    private val idPattern = Regex("[a-f0-9]{32}")
    private val hashPattern = Regex("[a-f0-9]{64}")
    private const val MAX_AUDIO_BYTES = 150L * 1024L * 1024L

    fun list(context: Context, category: String): List<LocalAudioTrack> {
        if (category !in categories) return emptyList()
        val root = root(context)
        val index = File(root, "index.json")
        if (!index.isFile) return emptyList()
        return runCatching {
            val rows = JSONArray(index.readText(Charsets.UTF_8))
            buildList {
                for (i in 0 until rows.length()) {
                    val row = rows.optJSONObject(i) ?: continue
                    if (row.optString("category") != category) continue
                    val id = row.optString("id")
                    val relative = row.optString("path")
                    val expected = row.optString("sha256")
                    if (!idPattern.matches(id) || !hashPattern.matches(expected) ||
                        !isSafeRelativePath(relative, category)
                    ) continue
                    val file = File(root, relative).canonicalFile
                    if (!file.path.startsWith(root.canonicalPath + File.separator) ||
                        !file.isFile || file.length() !in 4_096L..MAX_AUDIO_BYTES
                    ) continue
                    if (sha256(file) != expected) continue
                    add(
                        LocalAudioTrack(
                            id = id,
                            category = category,
                            title = safeText(row.optString("title"), "تسجيل صوتي"),
                            author = safeText(row.optString("author"), "غير محدد"),
                            relativePath = relative,
                            sha256 = expected,
                            sizeBytes = file.length(),
                            file = file
                        )
                    )
                }
            }.sortedWith(compareBy<LocalAudioTrack> { it.author }.thenBy { it.title })
        }.getOrDefault(emptyList())
    }

    fun importTrack(
        context: Context,
        source: Uri,
        category: String,
        title: String,
        author: String
    ): LocalAudioTrack? {
        if (category !in categories || !isLocalSourceUri(source)) return null
        val displayName = queryDisplayName(context, source)
        val safeTitle = safeText(title, defaultTitle(displayName, category))
        val safeAuthor = safeText(author, "")
        if (safeTitle.isBlank() || safeAuthor.isBlank() ||
            safeTitle.length > 120 || safeAuthor.length > 120
        ) return null
        val extension = extensionFor(context, source, displayName) ?: return null
        val id = UUID.randomUUID().toString().replace("-", "")
        val relative = "$category/$id.$extension"
        if (!isSafeRelativePath(relative, category)) return null

        val root = root(context)
        val directory = File(root, category)
        if (!directory.exists() && !directory.mkdirs()) return null
        val target = File(root, relative).canonicalFile
        if (!target.path.startsWith(directory.canonicalPath + File.separator)) return null
        val temporary = File(directory, "$id.part")

        return runCatching {
            val input = context.contentResolver.openInputStream(source)
                ?: error("تعذر فتح الملف الذي اختاره المستخدم")
            input.use { stream ->
                temporary.outputStream().buffered().use { output ->
                    val buffer = ByteArray(32 * 1024)
                    var total = 0L
                    while (true) {
                        val count = stream.read(buffer)
                        if (count < 0) break
                        total += count
                        require(total <= MAX_AUDIO_BYTES) { "تجاوز التسجيل الحد المسموح" }
                        output.write(buffer, 0, count)
                    }
                }
            }
            require(temporary.length() in 4_096L..MAX_AUDIO_BYTES)
            require(isSupportedAudio(temporary, extension))
            val digest = sha256(temporary)
            require(hashPattern.matches(digest))
            Os.rename(temporary.absolutePath, target.absolutePath)

            val index = readIndexOrEmpty(root)
            index.put(
                JSONObject()
                    .put("id", id)
                    .put("category", category)
                    .put("title", safeTitle)
                    .put("author", safeAuthor)
                    .put("path", relative)
                    .put("sha256", digest)
                    .put("sizeBytes", target.length())
            )
            writeIndexAtomically(root, index)
            LocalAudioTrack(id, category, safeTitle, safeAuthor, relative, digest, target.length(), target)
        }.getOrElse {
            temporary.delete()
            target.delete()
            null
        }
    }

    internal fun isLocalSourceUri(uri: Uri): Boolean = when (uri.scheme) {
        "file" -> {
            val path = uri.path.orEmpty()
            path.startsWith("/storage/") ||
                path.startsWith("/sdcard/") ||
                path.startsWith("/mnt/media_rw/")
        }
        "content" -> uri.authority?.lowercase()?.let(localContentAuthorities::contains) == true
        else -> false
    }

    private fun defaultTitle(displayName: String, category: String): String {
        val base = displayName.substringAfterLast('/').substringBeforeLast('.', displayName).trim()
        if (category == "quran") {
            val number = base.toIntOrNull()
            if (number != null && number in 1..114) {
                val label = NativeMediaCatalog.surahNames.getOrNull(number - 1) ?: "السورة $number"
                return "${number.toString().padStart(3, '0')} · $label"
            }
        }
        return safeText(base, "تسجيل صوتي")
    }

    private fun root(context: Context): File =
        File(context.filesDir, "audio-library").canonicalFile

    private fun readIndexOrEmpty(root: File): JSONArray {
        val file = File(root, "index.json")
        if (!file.exists()) return JSONArray()
        return runCatching { JSONArray(file.readText(Charsets.UTF_8)) }
            .getOrElse { throw IllegalStateException("فهرس المكتبة المحلية تالف؛ أوقف الاستيراد لحماية البيانات", it) }
    }

    private fun writeIndexAtomically(root: File, index: JSONArray) {
        val target = File(root, "index.json")
        val temporary = File(root, "index.json.part")
        temporary.writeText(index.toString(), Charsets.UTF_8)
        require(temporary.length() <= 2L * 1024L * 1024L)
        Os.rename(temporary.absolutePath, target.absolutePath)
    }

    private fun isSafeRelativePath(path: String, category: String): Boolean =
        path.startsWith("$category/") && !path.contains("..") &&
            !path.contains('\\') && path.length <= 180 &&
            path.matches(Regex("$category/[a-f0-9]{32}\\.(mp3|m4a|aac|wav|ogg|opus|flac)"))

    private fun queryDisplayName(context: Context, uri: Uri): String {
        var cursor: Cursor? = null
        return try {
            cursor = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            if (cursor != null && cursor.moveToFirst()) cursor.getString(0).orEmpty().take(180)
            else uri.lastPathSegment.orEmpty().take(180)
        } finally {
            cursor?.close()
        }
    }

    private fun extensionFor(context: Context, uri: Uri, name: String): String? {
        val fromName = name.substringAfterLast('.', "").lowercase()
        val allowed = setOf("mp3", "m4a", "aac", "wav", "ogg", "opus", "flac")
        if (fromName in allowed) return fromName
        return when (context.contentResolver.getType(uri)?.lowercase()) {
            "audio/mpeg" -> "mp3"
            "audio/mp4", "audio/x-m4a" -> "m4a"
            "audio/aac" -> "aac"
            "audio/wav", "audio/x-wav" -> "wav"
            "audio/ogg" -> "ogg"
            "audio/opus" -> "opus"
            "audio/flac", "audio/x-flac" -> "flac"
            else -> null
        }
    }

    private fun isSupportedAudio(file: File, extension: String): Boolean {
        val header = ByteArray(12)
        val count = file.inputStream().use { it.read(header) }
        if (count < 4) return false
        return when (extension) {
            "mp3" -> (count >= 3 && header[0] == 0x49.toByte() &&
                header[1] == 0x44.toByte() && header[2] == 0x33.toByte()) ||
                (header[0] == 0xFF.toByte() && (header[1].toInt() and 0xE0) == 0xE0)
            "ogg", "opus" -> String(header, 0, 4, Charsets.US_ASCII) == "OggS"
            "wav" -> count >= 12 && String(header, 0, 4, Charsets.US_ASCII) == "RIFF" &&
                String(header, 8, 4, Charsets.US_ASCII) == "WAVE"
            "m4a" -> count >= 8 && String(header, 4, 4, Charsets.US_ASCII) == "ftyp"
            "aac" -> header[0] == 0xFF.toByte() && (header[1].toInt() and 0xF6) == 0xF0
            "flac" -> String(header, 0, 4, Charsets.US_ASCII) == "fLaC"
            else -> false
        }
    }

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().buffered().use { input ->
            val buffer = ByteArray(32 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun safeText(value: String, fallback: String): String =
        value.trim().replace(Regex("\\s+"), " ").take(120).ifBlank { fallback }
}
