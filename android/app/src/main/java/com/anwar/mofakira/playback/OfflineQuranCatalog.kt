package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import android.content.res.AssetManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import java.security.MessageDigest

data class OfflineQuranTrack(
    val id: String,
    val surahNumber: Int,
    val assetPath: String,
    val sha256: String
)

data class OfflineQuranReciter(
    val id: String,
    val name: String,
    val countryCode: String,
    val countryName: String,
    val priority: Int,
    val narration: String,
    val style: String,
    val tracks: List<OfflineQuranTrack>
)

data class OfflineQuranBroadcastEntry(
    val reciter: OfflineQuranReciter,
    val track: OfflineQuranTrack
)

/**
 * Catalogue for Quran audio shipped inside the APK.
 *
 * A recording is eligible based only on its local asset path, supported audio
 * container signature and SHA-256. Rights/status metadata is
 * deliberately not part of the playback contract. Files are discovered from:
 *
 * quran-library/audio/<reciter-id>/<surah-number>.<mp3|ogg|m4a>
 */
object OfflineQuranCatalog {
    private const val CATALOG_ASSET = "quran-library/catalog.json"
    private const val AUDIO_PREFIX = "quran-library/audio/"
    private const val MAX_MOROCCAN_RECITERS = 5
    private val idPattern = Regex("[a-z0-9][a-z0-9-]{1,63}")
    private val sha256Pattern = Regex("[a-fA-F0-9]{64}")
    private val audioFilePattern = Regex("([0-9]{1,3})\\.(mp3|ogg|m4a)")

    fun load(context: Context): List<OfflineQuranReciter> {
        val metadata = context.assets.open(CATALOG_ASSET).bufferedReader(Charsets.UTF_8).use {
            parse(it.readText())
        }
        return metadata.map { reciter ->
            val discovered = discoverTracks(context.assets, reciter.id)
            reciter.copy(tracks = (reciter.tracks + discovered).distinctBy { it.assetPath }
                .sortedWith(compareBy<OfflineQuranTrack>({ it.surahNumber }, { it.assetPath })))
        }
    }

    /** Parses reader metadata and optional explicit hash-pinned entries. */
    fun parse(json: String): List<OfflineQuranReciter> {
        val root = JSONObject(json)
        require(root.optInt("schemaVersion") == 1) { "Unsupported Quran catalogue schema" }
        require(root.optString("policy") == "bundled-audio-only") {
            "Offline Quran catalogue must use bundled audio only"
        }
        val source = root.optJSONArray("reciters") ?: JSONArray()
        require(source.length() <= MAX_MOROCCAN_RECITERS) {
            "Offline Quran library is intentionally limited to five Moroccan reciters"
        }
        return buildList {
            for (index in 0 until source.length()) {
                val item = source.optJSONObject(index) ?: continue
                val id = item.optString("id")
                if (!idPattern.matches(id) || item.optString("countryCode").uppercase() != "MA") continue
                val tracksJson = item.optJSONArray("tracks") ?: JSONArray()
                val tracks = buildList {
                    for (trackIndex in 0 until tracksJson.length()) {
                        val track = tracksJson.optJSONObject(trackIndex) ?: continue
                        val trackId = track.optString("id")
                        val path = track.optString("assetPath")
                        val hash = track.optString("sha256")
                        val surah = track.optInt("surahNumber", 0)
                        if (!idPattern.matches(trackId) ||
                            !isSafeBundledAudioPath(path, id) ||
                            !sha256Pattern.matches(hash) ||
                            surah !in 1..114
                        ) continue
                        add(
                            OfflineQuranTrack(
                                id = trackId,
                                surahNumber = surah,
                                assetPath = path,
                                sha256 = hash.lowercase()
                            )
                        )
                    }
                }
                add(
                    OfflineQuranReciter(
                        id = id,
                        name = item.optString("name"),
                        countryCode = item.optString("countryCode"),
                        countryName = item.optString("countryName"),
                        priority = item.optInt("priority", Int.MAX_VALUE),
                        narration = item.optString("narration"),
                        style = item.optString("style"),
                        tracks = tracks
                    )
                )
            }
        }.sortedBy { it.priority }
    }

    /** Discovers audio asset names without reading large files on the UI thread. */
    private fun discoverTracks(assets: AssetManager, reciterId: String): List<OfflineQuranTrack> {
        if (!idPattern.matches(reciterId)) return emptyList()
        val directory = AUDIO_PREFIX + reciterId
        return (assets.list(directory) ?: emptyArray()).mapNotNull { filename ->
            val match = audioFilePattern.matchEntire(filename) ?: return@mapNotNull null
            val surah = match.groupValues[1].toIntOrNull()?.takeIf { it in 1..114 }
                ?: return@mapNotNull null
            val path = "$directory/$filename"
            if (!isSafeBundledAudioPath(path, reciterId)) return@mapNotNull null
            val extension = match.groupValues[2]
            OfflineQuranTrack(
                id = "surah-${surah.toString().padStart(3, '0')}-$extension",
                surahNumber = surah,
                assetPath = path,
                // The digest is computed and verified on the worker thread at installation.
                sha256 = ""
            )
        }.sortedWith(compareBy<OfflineQuranTrack>({ it.surahNumber }, { it.assetPath }))
    }

    /** Format is determined from container bytes, never from the extension alone. */
    fun hasSupportedAudioSignature(extension: String, header: ByteArray): Boolean = when (extension) {
        "mp3" -> header.size >= 2 && (
            (header.size >= 3 && header[0] == 'I'.code.toByte() &&
                header[1] == 'D'.code.toByte() && header[2] == '3'.code.toByte()) ||
                ((header[0].toInt() and 0xFF) == 0xFF &&
                    ((header[1].toInt() and 0xE0) == 0xE0))
            )
        "ogg" -> header.size >= 4 &&
            header[0] == 'O'.code.toByte() && header[1] == 'g'.code.toByte() &&
            header[2] == 'g'.code.toByte() && header[3] == 'S'.code.toByte()
        "m4a" -> header.size >= 8 &&
            header[4] == 'f'.code.toByte() && header[5] == 't'.code.toByte() &&
            header[6] == 'y'.code.toByte() && header[7] == 'p'.code.toByte()
        else -> false
    }

    /** Any discovered bundled Moroccan track can join the radio if its bytes validate. */
    fun isValidBundledTrack(reciter: OfflineQuranReciter, track: OfflineQuranTrack): Boolean =
        reciter.countryCode.uppercase() == "MA" &&
            idPattern.matches(reciter.id) &&
            idPattern.matches(track.id) &&
            track in reciter.tracks &&
            track.surahNumber in 1..114 &&
            isSafeBundledAudioPath(track.assetPath, reciter.id) &&
            (track.sha256.isBlank() || sha256Pattern.matches(track.sha256))

    /** Builds one queue ordered by surah; reader priority resolves duplicate surahs. */
    fun validBroadcastTracks(
        reciters: List<OfflineQuranReciter>
    ): List<OfflineQuranBroadcastEntry> =
        reciters.flatMap { reciter ->
            reciter.tracks
                .filter { track -> isValidBundledTrack(reciter, track) }
                .map { track -> OfflineQuranBroadcastEntry(reciter, track) }
        }
            .groupBy { it.track.surahNumber }
            .toSortedMap()
            .values
            .mapNotNull { entries ->
                entries.minWithOrNull(
                    compareBy<OfflineQuranBroadcastEntry>(
                        { it.reciter.priority },
                        { it.reciter.id },
                        { it.track.id }
                    )
                )
            }

    /** Copies a verified APK asset into app-private storage and returns its local URI. */
    fun installBundledTrack(
        context: Context,
        reciter: OfflineQuranReciter,
        track: OfflineQuranTrack
    ): Uri? {
        if (!isValidBundledTrack(reciter, track)) return null
        val extension = track.assetPath.substringAfterLast(".")
        if (extension !in setOf("mp3", "ogg", "m4a")) return null
        val expectedHash = track.sha256.takeIf { sha256Pattern.matches(it) }

        val bundledRoot = File(context.filesDir, "quran-library/bundled").canonicalFile
        val directory = File(bundledRoot, reciter.id).canonicalFile
        if (!directory.path.startsWith(bundledRoot.path + File.separator)) return null
        if (!directory.exists() && !directory.mkdirs()) return null
        val target = File(directory, track.id + "." + extension).canonicalFile
        if (!target.path.startsWith(directory.path + File.separator)) return null

        // Cached data is reused only after checking the current APK asset and
        // confirming that the stored copy has exactly the same SHA-256.
        if (target.isFile && isSupportedAudioFile(target, extension)) {
            val assetHash = runCatching {
                sha256(context.assets, track.assetPath, extension)
            }.getOrNull()
            if (assetHash != null &&
                (expectedHash == null || expectedHash == assetHash) &&
                runCatching { sha256(target) == assetHash }.getOrDefault(false)
            ) return Uri.fromFile(target)
        }

        val temporary = File(directory, track.id + ".part").canonicalFile
        if (!temporary.path.startsWith(directory.path + File.separator)) return null
        return runCatching {
            val copiedSourceHash = copyAssetAndHash(
                context.assets, track.assetPath, temporary, extension
            )
            require(expectedHash == null || copiedSourceHash == expectedHash) {
                "Bundled audio asset hash mismatch"
            }
            require(sha256(temporary) == copiedSourceHash) {
                "Local audio copy SHA-256 mismatch"
            }
            if (target.exists() && !target.delete()) error("Unable to replace invalid cached audio")
            require(temporary.renameTo(target)) { "Unable to finalize local audio file" }
            Uri.fromFile(target)
        }.getOrElse {
            temporary.delete()
            null
        }
    }

    fun isSafeBundledAudioPath(path: String, reciterId: String): Boolean =
        idPattern.matches(reciterId) &&
            path.startsWith("$AUDIO_PREFIX$reciterId/") &&
            !path.contains("..") &&
            !path.contains('\\') &&
            path.length <= 240 &&
            path.matches(Regex("quran-library/audio/[a-z0-9][a-z0-9-]{1,63}/[0-9]{1,3}\\.(mp3|ogg|m4a)"))

    private fun sha256(assets: AssetManager, path: String, extension: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
        assets.open(path).use { input ->
            val header = readPrefix(input, 12)
            require(header.size == 12 && hasSupportedAudioSignature(extension, header)) {
                "Unsupported or malformed bundled audio file"
            }
            digest.update(header)
            val buffer = ByteArray(16 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    /** Streams an APK asset to private storage while hashing the exact source bytes. */
    private fun copyAssetAndHash(
        assets: AssetManager,
        path: String,
        destination: File,
        extension: String
    ): String {
        val digest = MessageDigest.getInstance("SHA-256")
        assets.open(path).use { input ->
            val header = readPrefix(input, 12)
            require(header.size == 12 && hasSupportedAudioSignature(extension, header)) {
                "Unsupported or malformed bundled audio file"
            }
            destination.outputStream().buffered().use { output ->
                output.write(header)
                digest.update(header)
                val buffer = ByteArray(16 * 1024)
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    output.write(buffer, 0, count)
                    digest.update(buffer, 0, count)
                }
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun readPrefix(input: InputStream, size: Int): ByteArray {
        val bytes = ByteArray(size)
        var count = 0
        while (count < size) {
            val read = input.read(bytes, count, size - count)
            if (read < 0) break
            count += read
        }
        return if (count == size) bytes else bytes.copyOf(count)
    }

    private fun isSupportedAudioFile(file: File, extension: String): Boolean {
        if (!file.isFile || file.length() < 12L) return false
        val header = file.inputStream().buffered().use { readPrefix(it, 12) }
        return hasSupportedAudioSignature(extension, header)
    }

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().buffered().use { input ->
            val buffer = ByteArray(16 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }
}
