package com.anwar.mofakira

import android.content.Context
import android.net.Uri
import org.json.JSONObject

internal data class NativeQuranTrack(
    val id: String,
    val reciterId: String,
    val reciterShortName: String,
    val reciterLabel: String,
    val narration: String,
    val surahNumber: Int,
    val surahName: String,
    val assetPath: String,
    val sizeBytes: Long,
    val sha256: String,
    val license: String
)

internal object NativeQuranCatalog {
    fun load(context: Context): List<NativeQuranTrack> {
        val raw = context.assets.open("quran/catalog.json").bufferedReader().use { it.readText() }
        val root = JSONObject(raw)
        require(root.optInt("schemaVersion", -1) == 1) { "Unsupported local Quran catalogue." }
        val entries = root.optJSONArray("tracks") ?: error("Local Quran catalogue has no tracks.")
        val loaded = ArrayList<NativeQuranTrack>(entries.length())

        for (index in 0 until entries.length()) {
            val item = entries.optJSONObject(index) ?: continue
            val id = item.optString("id")
            val reciterId = item.optString("reciterId")
            val path = item.optString("assetPath")
            val number = item.optInt("surahNumber", 0)
            val sha256 = item.optString("sha256")
            if (!id.matches(Regex("[a-z0-9_-]{3,120}")) ||
                !reciterId.matches(Regex("[a-z0-9_-]{3,80}")) ||
                !path.startsWith("quran/") ||
                path.contains("..") ||
                !path.endsWith(".mp3", ignoreCase = true) ||
                number !in 1..114 ||
                !sha256.matches(Regex("[a-f0-9]{64}")) ||
                item.optLong("sizeBytes", 0L) <= 0L
            ) {
                continue
            }
            loaded += NativeQuranTrack(
                id = id,
                reciterId = reciterId,
                reciterShortName = item.optString("reciterShortName"),
                reciterLabel = item.optString("reciterLabel"),
                narration = item.optString("narration"),
                surahNumber = number,
                surahName = item.optString("surahName"),
                assetPath = path,
                sizeBytes = item.optLong("sizeBytes"),
                sha256 = sha256,
                license = item.optString("license")
            )
        }
        require(loaded.isNotEmpty()) { "No valid Quran audio tracks were packaged." }
        return loaded.sortedWith(compareBy<NativeQuranTrack> { it.reciterShortName }.thenBy { it.surahNumber })
    }

    fun assetUri(track: NativeQuranTrack): String {
        require(track.assetPath.startsWith("quran/") && !track.assetPath.contains(".."))
        return Uri.Builder()
            .scheme("asset")
            .encodedPath("/" + track.assetPath)
            .build()
            .toString()
    }
}
