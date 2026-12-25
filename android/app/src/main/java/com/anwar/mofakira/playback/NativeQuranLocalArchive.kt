package com.anwar.mofakira.playback

import android.content.Context
import java.io.File
import java.security.MessageDigest

data class LocalQuranTrack(
    val surahNumber: Int,
    val file: File,
    val sha256: String
)

data class LocalQuranReciter(
    val displayName: String,
    val narration: String,
    val tracks: List<LocalQuranTrack>
)

/**
 * Read-only migration bridge for Quran files already downloaded by earlier
 * releases. It never schedules work or accesses a network.
 */
object NativeQuranLocalArchive {
    private data class ReciterSpec(
        val cacheName: String,
        val displayName: String,
        val narration: String
    )

    // cacheName/narration must exactly match the previous private directory key.
    private val reciters = listOf(
        ReciterSpec("عبد الرحمن بنموسى", "عبد الرحمن بن موسى", "ورش عن نافع"),
        ReciterSpec("العيون الكوشي", "العيون الكوشي", "ورش عن نافع"),
        ReciterSpec("عمر القزابري", "عمر القزابري", "ورش عن نافع"),
        ReciterSpec("رشيد بلعالية", "رشيد بلعالية", "ورش عن نافع"),
        ReciterSpec("مشاري العفاسي", "مشاري العفاسي", "حفص"),
        ReciterSpec("ماهر المعيقلي", "ماهر المعيقلي", "حفص"),
        ReciterSpec("عبدالرحمن السديس", "عبد الرحمن السديس", "حفص"),
        ReciterSpec("سعود الشريم", "سعود الشريم", "حفص"),
        ReciterSpec("عبدالباسط عبدالصمد", "عبد الباسط عبد الصمد", "حفص"),
        ReciterSpec("سعد الغامدي", "سعد الغامدي", "حفص"),
        ReciterSpec("أحمد العجمي", "أحمد العجمي", "حفص"),
        ReciterSpec("ياسر الدوسري", "ياسر الدوسري", "حفص"),
        ReciterSpec("أبو بكر الشاطري", "أبو بكر الشاطري", "حفص"),
        ReciterSpec("محمد صديق المنشاوي", "محمد صديق المنشاوي", "حفص"),
        ReciterSpec("إبراهيم الأخضر", "إبراهيم الأخضر", "حفص"),
        ReciterSpec("محمد أيوب", "محمد أيوب", "حفص")
    )

    private val idPattern = Regex("[a-f0-9]{24}")
    private val hashPattern = Regex("[a-f0-9]{64}")
    private const val MAX_TRACK_BYTES = 80L * 1024L * 1024L

    fun load(context: Context): List<LocalQuranReciter> {
        val root = File(context.filesDir, "quran-library/downloads").canonicalFile
        if (!root.isDirectory) return emptyList()
        return reciters.mapNotNull reciterLoop@ { spec ->
            val id = directoryId(spec.cacheName, spec.narration)
            if (!idPattern.matches(id)) return@reciterLoop null
            val directory = File(root, id).canonicalFile
            if (!directory.path.startsWith(root.path + File.separator) || !directory.isDirectory) {
                return@reciterLoop null
            }
            val tracks = (1..114).mapNotNull trackLoop@ { number ->
                val filename = number.toString().padStart(3, '0') + ".mp3"
                val file = File(directory, filename).canonicalFile
                val hashFile = File(directory, "$filename.sha256")
                if (!file.path.startsWith(directory.path + File.separator) ||
                    !isMp3(file) || !hashFile.isFile
                ) return@trackLoop null
                val expected = runCatching {
                    hashFile.readText(Charsets.US_ASCII).trim()
                }.getOrNull() ?: return@trackLoop null
                if (!hashPattern.matches(expected) || sha256(file) != expected) {
                    return@trackLoop null
                }
                LocalQuranTrack(number, file, expected)
            }
            if (tracks.isEmpty()) null else LocalQuranReciter(spec.displayName, spec.narration, tracks)
        }
    }

    private fun directoryId(name: String, narration: String): String =
        MessageDigest.getInstance("SHA-256")
            .digest("$name|$narration".toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
            .take(24)

    private fun isMp3(file: File): Boolean {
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
}
