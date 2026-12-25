package com.anwar.mofakira.playback

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Durable, retryable downloader. It resolves the authoritative MP3Quran v4
 * audio URL and checksum, streams to a temporary file in filesDir, then
 * atomically publishes the finished MP3 inside the app-private library.
 */
class NativeQuranSurahDownloadWorker(
    context: Context,
    parameters: WorkerParameters
) : CoroutineWorker(context, parameters) {

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val reciterId = inputData.getString(KEY_RECITER_ID).orEmpty()
        val reciterName = inputData.getString(KEY_RECITER_NAME).orEmpty()
        val narration = inputData.getString(KEY_NARRATION).orEmpty()
        val surahNumber = inputData.getInt(KEY_SURAH_NUMBER, -1)

        if (!reciterId.matches(Regex("[a-f0-9]{24}")) ||
            reciterName.isBlank() || reciterName.length > 120 ||
            narration.isBlank() || narration.length > 120 ||
            surahNumber !in 1..114
        ) return@withContext Result.failure()

        var temporary: File? = null
        try {
            val source = Mp3QuranV4Catalog.resolveSurah(
                applicationContext,
                reciterName,
                narration,
                surahNumber
            )
            if (!Mp3QuranV4Catalog.isAllowedAudioUrl(source.url)) {
                return@withContext Result.failure()
            }

            val libraryRoot = File(applicationContext.filesDir, "quran-library").canonicalFile
            val downloadRoot = File(libraryRoot, "downloads").canonicalFile
            val directory = File(downloadRoot, reciterId).canonicalFile
            require(directory.path.startsWith(downloadRoot.path + File.separator)) {
                "Unsafe Quran download path"
            }
            if (!directory.isDirectory && !directory.mkdirs()) {
                throw IOException("Unable to create Quran reciter directory")
            }

            val fileName = surahNumber.toString().padStart(3, '0') + ".mp3"
            val finalFile = File(directory, fileName)
            val hashFile = File(directory, fileName + ".sha256")
            if (NativeQuranDownloadManager.isAudioFile(finalFile) && hashFile.isFile) {
                val existingHash = runCatching {
                    hashFile.readText(Charsets.US_ASCII).trim()
                }.getOrDefault("")
                if (existingHash.matches(Regex("[a-f0-9]{64}")) &&
                    NativeQuranDownloadManager.sha256(finalFile) == existingHash
                ) {
                    return@withContext Result.success(workDataOf(
                        KEY_FILE_PATH to finalFile.absolutePath,
                        KEY_SHA256 to existingHash
                    ))
                }
            }

            temporary = File(directory, fileName + ".part")
            val digest = MessageDigest.getInstance("SHA-256")
            downloadAudio(source.url, temporary, source.expectedBytes, digest)
            if (isStopped) return@withContext Result.failure()

            require(NativeQuranDownloadManager.isAudioFile(temporary)) {
                "Downloaded content is not a valid MP3"
            }
            val actualHash = digest.digest().joinToString("") { "%02x".format(it) }
            if (source.expectedSha256 != null) {
                require(actualHash == source.expectedSha256) {
                    "MP3Quran SHA-256 verification failed"
                }
            }
            if (source.expectedBytes != null) {
                require(temporary.length() == source.expectedBytes) {
                    "MP3Quran file size verification failed"
                }
            }

            if (finalFile.exists() && !finalFile.delete()) {
                throw IOException("Unable to replace invalid local Quran file")
            }
            if (!temporary.renameTo(finalFile)) {
                throw IOException("Unable to publish completed Quran audio")
            }
            temporary = null

            writeHashAtomically(hashFile, actualHash)
            Result.success(workDataOf(
                KEY_FILE_PATH to finalFile.absolutePath,
                KEY_SHA256 to actualHash
            ))
        } catch (cancelled: kotlinx.coroutines.CancellationException) {
            temporary?.delete()
            throw cancelled
        } catch (error: IOException) {
            temporary?.delete()
            if (runAttemptCount < MAX_RETRIES) Result.retry()
            else Result.failure(workDataOf(KEY_ERROR to "تعذّر تنزيل الملف الصوتي"))
        } catch (error: Exception) {
            temporary?.delete()
            Result.failure(workDataOf(KEY_ERROR to "تعذّر التحقق من الملف الصوتي"))
        }
    }

    private suspend fun downloadAudio(
        rawUrl: String,
        target: File,
        expectedBytes: Long?,
        digest: MessageDigest
    ) {
        require(Mp3QuranV4Catalog.isAllowedAudioUrl(rawUrl)) {
            "Audio URL is outside MP3Quran hosts"
        }
        var currentUrl = URL(rawUrl)
        var redirects = 0
        var connection: HttpURLConnection? = null
        try {
            while (true) {
                if (isStopped) throw kotlinx.coroutines.CancellationException("Download cancelled")
                connection = (currentUrl.openConnection() as HttpURLConnection).apply {
                    connectTimeout = CONNECT_TIMEOUT_MS
                    readTimeout = READ_TIMEOUT_MS
                    requestMethod = "GET"
                    useCaches = false
                    instanceFollowRedirects = false
                    setRequestProperty("Accept", "audio/mpeg,audio/*;q=0.9")
                    setRequestProperty("Accept-Encoding", "identity")
                    setRequestProperty("User-Agent", "MofakiraAnwarAndroid/1.0")
                }
                val status = connection.responseCode
                if (status in 300..399) {
                    val location = connection.getHeaderField("Location")
                        ?: throw IOException("Audio redirect has no Location header")
                    val next = URL(currentUrl, location)
                    if (!Mp3QuranV4Catalog.isAllowedAudioUrl(next.toString())) {
                        throw IOException("Audio redirect leaves MP3Quran hosts")
                    }
                    connection.disconnect()
                    connection = null
                    redirects += 1
                    if (redirects > MAX_REDIRECTS) throw IOException("Too many audio redirects")
                    currentUrl = next
                    continue
                }
                if (status == 429 || status == 503 || status >= 500) {
                    val retryAfter = connection.getHeaderField("Retry-After").orEmpty()
                    throw IOException("Temporary audio server error; Retry-After=$retryAfter")
                }
                if (status !in 200..299) {
                    throw IllegalArgumentException("Audio server returned HTTP $status")
                }

                val declared = connection.contentLength.toLong()
                if (declared > MAX_TRACK_BYTES ||
                    (expectedBytes != null && declared > 0L && declared != expectedBytes)
                ) throw IOException("Audio file size does not match MP3Quran metadata")

                val contentType = connection.contentType.orEmpty().lowercase()
                require(contentType.isBlank() || contentType.contains("audio") ||
                    contentType.contains("octet-stream") || contentType.contains("application/mp3")
                ) { "Unexpected audio content type" }

                FileOutputStream(target).use { output ->
                    connection.inputStream.use { input ->
                        val buffer = ByteArray(BUFFER_SIZE)
                        var total = 0L
                        var lastProgress = 0L
                        while (true) {
                            if (isStopped) throw kotlinx.coroutines.CancellationException("Download cancelled")
                            val count = input.read(buffer)
                            if (count < 0) break
                            total += count
                            if (total > MAX_TRACK_BYTES) throw IOException("Audio file is too large")
                            output.write(buffer, 0, count)
                            digest.update(buffer, 0, count)
                            if (total - lastProgress >= PROGRESS_INTERVAL_BYTES) {
                                setProgress(workDataOf(
                                    KEY_DOWNLOADED_BYTES to total,
                                    KEY_TOTAL_BYTES to (expectedBytes ?: declared).coerceAtLeast(0L)
                                ))
                                lastProgress = total
                            }
                        }
                    }
                    output.flush()
                    output.fd.sync()
                }
                if (expectedBytes != null && target.length() != expectedBytes) {
                    throw IOException("Downloaded audio length is incomplete")
                }
                if (target.length() < MIN_TRACK_BYTES) {
                    throw IOException("Downloaded audio file is too small")
                }
                break
            }
        } finally {
            connection?.disconnect()
        }
    }

    private fun writeHashAtomically(target: File, hash: String) {
        val temporary = File(target.parentFile, target.name + ".part")
        temporary.writeText(hash, Charsets.US_ASCII)
        if (target.exists() && !target.delete()) {
            temporary.delete()
            throw IOException("Unable to replace Quran checksum")
        }
        if (!temporary.renameTo(target)) {
            temporary.delete()
            throw IOException("Unable to publish Quran checksum")
        }
    }

    companion object {
        const val KEY_RECITER_ID = "reciter_id"
        const val KEY_RECITER_NAME = "reciter_name"
        const val KEY_NARRATION = "narration"
        const val KEY_SURAH_NUMBER = "surah_number"
        const val KEY_FILE_PATH = "file_path"
        const val KEY_SHA256 = "sha256"
        const val KEY_ERROR = "error"
        const val KEY_DOWNLOADED_BYTES = "downloaded_bytes"
        const val KEY_TOTAL_BYTES = "total_bytes"

        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val READ_TIMEOUT_MS = 30_000
        private const val MAX_REDIRECTS = 4
        private const val BUFFER_SIZE = 32 * 1024
        private const val PROGRESS_INTERVAL_BYTES = 256 * 1024L
        private const val MIN_TRACK_BYTES = 4_096L
        private const val MAX_TRACK_BYTES = 80L * 1024L * 1024L
        private const val MAX_RETRIES = 3
    }
}
