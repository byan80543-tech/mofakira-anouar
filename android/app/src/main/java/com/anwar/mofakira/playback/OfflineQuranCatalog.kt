package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest

enum class RecordingRightsStatus {
    PENDING_REVIEW,
    APPROVED,
    REJECTED;

    companion object {
        fun fromWire(value: String): RecordingRightsStatus = when (value) {
            "approved" -> APPROVED
            "rejected" -> REJECTED
            else -> PENDING_REVIEW
        }
    }
}

data class OfflineQuranTrack(
    val id: String,
    val surahNumber: Int,
    val assetPath: String,
    val sha256: String,
    val license: String,
    val rightsEvidence: String
)

data class OfflineQuranReciter(
    val id: String,
    val name: String,
    val countryCode: String,
    val countryName: String,
    val priority: Int,
    val narration: String,
    val style: String,
    val rightsStatus: RecordingRightsStatus,
    val rightsEvidence: String,
    val tracks: List<OfflineQuranTrack>
)

data class OfflineQuranBroadcastEntry(
    val reciter: OfflineQuranReciter,
    val track: OfflineQuranTrack
)

object OfflineQuranCatalog {
    private const val CATALOG_ASSET = "quran-library/catalog.json"
    private const val AUDIO_PREFIX = "quran-library/audio/"
    private const val MAX_MOROCCAN_RECITERS = 5
    private val idPattern = Regex("[a-z0-9][a-z0-9-]{1,63}")
    private val sha256Pattern = Regex("[a-fA-F0-9]{64}")

    fun load(context: Context): List<OfflineQuranReciter> =
        context.assets.open(CATALOG_ASSET).bufferedReader(Charsets.UTF_8).use {
            parse(it.readText())
        }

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
                            !isSafeBundledAudioPath(path) ||
                            !sha256Pattern.matches(hash) ||
                            surah !in 1..114
                        ) continue
                        add(
                            OfflineQuranTrack(
                                id = trackId,
                                surahNumber = surah,
                                assetPath = path,
                                sha256 = hash.lowercase(),
                                license = track.optString("license"),
                                rightsEvidence = track.optString("rightsEvidence")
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
                        rightsStatus = RecordingRightsStatus.fromWire(item.optString("rightsStatus")),
                        rightsEvidence = item.optString("rightsEvidence"),
                        tracks = tracks
                    )
                )
            }
        }.sortedBy { it.priority }
    }

    /**
     * One individually approved Moroccan recording is enough to join the
     * local broadcast. A complete mushaf is not required: the radio combines
     * available surahs from different reciters and orders them by surah.
     */
    fun isApprovedTrack(reciter: OfflineQuranReciter, track: OfflineQuranTrack): Boolean {
        if (reciter.countryCode.uppercase() != "MA" ||
            reciter.rightsStatus != RecordingRightsStatus.APPROVED ||
            reciter.rightsEvidence.isBlank() ||
            track !in reciter.tracks
        ) return false
        return idPattern.matches(reciter.id) &&
            idPattern.matches(track.id) &&
            track.surahNumber in 1..114 &&
            isSafeBundledAudioPath(track.assetPath) &&
            sha256Pattern.matches(track.sha256) &&
            track.license.isNotBlank() &&
            track.rightsEvidence.isNotBlank()
    }

    /**
     * Builds a partial-or-complete radio queue. For each surah, use the
     * highest-priority approved Moroccan recording; different reciters may
     * therefore contribute different surahs to one continuous queue.
     */
    fun approvedBroadcastTracks(
        reciters: List<OfflineQuranReciter>
    ): List<OfflineQuranBroadcastEntry> =
        reciters.flatMap { reciter ->
            reciter.tracks
                .filter { track -> isApprovedTrack(reciter, track) }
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

    /** True only when this single reciter has a fully verified 114-surah mushaf. */
    fun isApprovedCompleteMushaf(reciter: OfflineQuranReciter): Boolean {
        if (reciter.countryCode.uppercase() != "MA" ||
            reciter.rightsStatus != RecordingRightsStatus.APPROVED ||
            reciter.rightsEvidence.isBlank()
        ) return false
        val tracks = reciter.tracks
        if (tracks.size != 114 ||
            tracks.map { it.surahNumber }.sorted() != (1..114).toList() ||
            tracks.map { it.id }.distinct().size != 114 ||
            tracks.map { it.assetPath }.distinct().size != 114
        ) return false
        return tracks.all { track -> isApprovedTrack(reciter, track) }
    }

    /** Installs a rights-approved, hash-verified APK asset into app-private storage. */
    fun installApprovedTrack(
        context: Context,
        reciter: OfflineQuranReciter,
        track: OfflineQuranTrack
    ): Uri? {
        if (!isApprovedTrack(reciter, track)) return null
        val bundledRoot = File(context.filesDir, "quran-library/bundled").canonicalFile
        val directory = File(bundledRoot, reciter.id).canonicalFile
        if (!directory.path.startsWith(bundledRoot.path + File.separator)) return null
        if (!directory.exists() && !directory.mkdirs()) return null
        val extension = track.assetPath.substringAfterLast(".")
        if (extension !in setOf("mp3", "ogg", "m4a")) return null
        val target = File(directory, track.id + "." + extension).canonicalFile
        if (!target.path.startsWith(directory.path + File.separator)) return null
        if (target.isFile && target.length() >= 4_096L &&
            runCatching { sha256(target) == track.sha256 }.getOrDefault(false)
        ) return Uri.fromFile(target)

        val temporary = File(directory, track.id + ".part").canonicalFile
        if (!temporary.path.startsWith(directory.path + File.separator)) return null
        return runCatching {
            context.assets.open(track.assetPath).use { input ->
                temporary.outputStream().buffered().use { output -> input.copyTo(output) }
            }
            require(temporary.length() >= 4_096L) { "Bundled Quran audio asset is too small" }
            require(sha256(temporary) == track.sha256) { "Quran audio asset hash mismatch" }
            if (target.exists() && !target.delete()) error("Unable to replace invalid cached audio")
            require(temporary.renameTo(target)) { "Unable to finalize local Quran audio" }
            Uri.fromFile(target)
        }.getOrElse {
            temporary.delete()
            null
        }
    }

    fun isSafeBundledAudioPath(path: String): Boolean =
        path.startsWith(AUDIO_PREFIX) &&
            !path.contains("..") &&
            !path.contains('\\') &&
            path.length <= 240 &&
            path.matches(Regex("quran-library/audio/[a-z0-9][a-z0-9/_-]*\\.(mp3|ogg|m4a)"))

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
