package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import java.io.File
import java.security.MessageDigest

/**
 * Schedules durable background downloads and exposes only validated files
 * within the app-private Quran library.
 */
object NativeQuranDownloadManager {
    private val reciterIdPattern = Regex("[a-f0-9]{24}")
    private val sha256Pattern = Regex("[a-f0-9]{64}")

    fun enqueueSurahDownload(
        context: Context,
        edition: QuranEdition,
        surahNumber: Int
    ): String? {
        if (surahNumber !in 1..114) return null
        val name = edition.reciterName.trim()
        val narration = edition.narrationName.trim()
        if (name.isEmpty() || name.length > 120 || narration.isEmpty() || narration.length > 120) {
            return null
        }
        val reciterId = reciterDirectoryId(name, narration)
        val workName = "quran-surah-$reciterId-$surahNumber"
        val request = OneTimeWorkRequestBuilder<NativeQuranSurahDownloadWorker>()
            .setInputData(workDataOf(
                NativeQuranSurahDownloadWorker.KEY_RECITER_ID to reciterId,
                NativeQuranSurahDownloadWorker.KEY_RECITER_NAME to name,
                NativeQuranSurahDownloadWorker.KEY_NARRATION to narration,
                NativeQuranSurahDownloadWorker.KEY_SURAH_NUMBER to surahNumber
            ))
            .setConstraints(
                Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build()
            )
            .build()

        WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
            workName,
            ExistingWorkPolicy.KEEP,
            request
        )
        return workName
    }

    fun findDownloaded(
        context: Context,
        edition: QuranEdition,
        surahNumber: Int
    ): Uri? {
        if (surahNumber !in 1..114) return null
        val reciterId = reciterDirectoryId(edition.reciterName, edition.narrationName)
        val root = File(context.filesDir, "quran-library").canonicalFile
        val directory = File(root, "downloads/$reciterId").canonicalFile
        if (!reciterIdPattern.matches(reciterId) ||
            !directory.path.startsWith(root.path + File.separator)
        ) return null
        val file = File(directory, surahNumber.toString().padStart(3, '0') + ".mp3")
        val hashFile = File(directory, file.name + ".sha256")
        if (!file.isFile || !hashFile.isFile || !isAudioFile(file)) return null
        val expectedHash = runCatching { hashFile.readText(Charsets.US_ASCII).trim() }.getOrNull()
        if (expectedHash == null || !sha256Pattern.matches(expectedHash)) return null
        return if (sha256(file) == expectedHash) Uri.fromFile(file) else null
    }

    fun deleteReciterAudio(context: Context, edition: QuranEdition): Boolean {
        val reciterId = reciterDirectoryId(edition.reciterName, edition.narrationName)
        if (!reciterIdPattern.matches(reciterId)) return false
        val root = File(context.filesDir, "quran-library").canonicalFile
        val directory = File(root, "downloads/$reciterId").canonicalFile
        if (!directory.path.startsWith(root.path + File.separator)) return false
        return !directory.exists() || directory.deleteRecursively()
    }

    fun isDownloadAllowed(rawUrl: String): Boolean =
        Mp3QuranV4Catalog.isAllowedAudioUrl(rawUrl)

    internal fun reciterDirectoryId(name: String, narration: String): String =
        MessageDigest.getInstance("SHA-256")
            .digest("$name|$narration".toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
            .take(24)

    internal fun isAudioFile(file: File): Boolean {
        if (!file.isFile || file.length() !in 4_096L..MAX_TRACK_BYTES) return false
        return runCatching {
            file.inputStream().use { input ->
                val header = ByteArray(4)
                if (input.read(header) != header.size) return@runCatching false
                val id3 = header[0] == 'I'.code.toByte() &&
                    header[1] == 'D'.code.toByte() &&
                    header[2] == '3'.code.toByte()
                val mpegFrame = header[0] == 0xFF.toByte() &&
                    (header[1].toInt() and 0xE0) == 0xE0
                id3 || mpegFrame
            }
        }.getOrDefault(false)
    }

    internal fun sha256(file: File): String {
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

    private const val MAX_TRACK_BYTES = 80L * 1024L * 1024L
}
