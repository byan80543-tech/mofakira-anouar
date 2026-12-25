package com.anwar.mofakira.playback

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.Normalizer

data class QuranSurahAudio(
    val recitationCode: String,
    val url: String,
    val expectedBytes: Long?,
    val expectedSha256: String?
)

/**
 * Resolves audio through the documented MP3Quran v4 catalogue and keeps
 * immutable per-surah descriptors in app-private JSON storage.
 *
 * The API is used for metadata only. Audio bytes are downloaded separately by
 * WorkManager, checked against the v4 size/hash when supplied, then retained
 * below filesDir/quran-library/.
 */
object Mp3QuranV4Catalog {
    private const val API_ROOT = "https://api.mp3quran.net/v4"
    private const val MAX_JSON_BYTES = 5L * 1024L * 1024L
    private val reciterCodePattern = Regex("[a-z0-9-]{2,80}")
    private val recitationCodePattern = Regex("[a-z0-9-]{2,80}/[a-z0-9-]{1,30}")
    private val hashPattern = Regex("[a-fA-F0-9]{64}")
    private val cacheLock = Any()

    fun resolveSurah(
        context: Context,
        reciterName: String,
        narrationName: String,
        surahNumber: Int
    ): QuranSurahAudio {
        require(surahNumber in 1..114) { "Invalid surah number" }
        val name = reciterName.trim()
        val narration = narrationName.trim()
        require(name.isNotEmpty() && name.length <= 120) { "Invalid reciter name" }
        require(narration.isNotEmpty() && narration.length <= 120) { "Invalid narration name" }

        val baseKey = cacheKey(name, narration)
        val sourceKey = "$baseKey-$surahNumber"
        synchronized(cacheLock) {
            readCached(context, sourceKey)?.let { return it }

            val recitationCode = readCachedRecitation(context, baseKey)
                ?: resolveRecitationCode(name, narration, surahNumber).also {
                    writeCachedRecitation(context, baseKey, it)
                }
            require(recitationCodePattern.matches(recitationCode)) {
                "Invalid MP3Quran recitation code"
            }
            val pathCode = recitationCode.split('/').joinToString("/") { encode(it) }
            val surahRoot = requestJson("/recitations/$pathCode/surahs/$surahNumber")
            val data = surahRoot.optJSONObject("data")
                ?: throw IOException("MP3Quran v4 returned no surah audio")
            require(data.optInt("surah", -1) == surahNumber) {
                "MP3Quran v4 returned a different surah"
            }
            val original = data.optJSONObject("files")?.optJSONObject("original")
                ?: throw IOException("Original MP3 file is unavailable")
            val audioUrl = original.optString("url")
            require(isAllowedAudioUrl(audioUrl)) { "Audio URL is outside MP3Quran hosts" }

            val bytes = original.optLong("bytes", -1L).takeIf { it in 4_096L..MAX_TRACK_BYTES }
            val sha256 = original.optString("sha256")
                .takeIf { hashPattern.matches(it) }?.lowercase()

            val descriptor = QuranSurahAudio(
                recitationCode = recitationCode,
                url = audioUrl,
                expectedBytes = bytes,
                expectedSha256 = sha256
            )
            writeCached(context, sourceKey, descriptor)
            return descriptor
        }
    }

    fun isAllowedAudioUrl(raw: String): Boolean = runCatching {
        val uri = Uri.parse(raw.trim())
        val host = uri.host?.lowercase()?.trimEnd('.') ?: return@runCatching false
        uri.scheme == "https" &&
            (host == "mp3quran.net" || host.endsWith(".mp3quran.net")) &&
            (uri.port == -1 || uri.port == 443) &&
            uri.userInfo == null && uri.encodedFragment == null
    }.getOrDefault(false)

    private fun resolveRecitationCode(reciterName: String, narration: String, surahNumber: Int): String {
        val reciterRoot = requestJson("/reciters?q=" + encode(reciterName) + "&all=true")
        val reciters = reciterRoot.optJSONArray("data")
            ?: throw IOException("MP3Quran v4 returned no reciter list")
        val reciter = chooseReciter(reciters, reciterName)
            ?: throw IOException("Reciter is not listed in MP3Quran v4")
        val reciterCode = reciter.optString("code")
        require(reciterCodePattern.matches(reciterCode)) { "Invalid MP3Quran reciter code" }

        val recitationsRoot = requestJson(
            "/recitations?reciter=" + encode(reciterCode) + "&all=true"
        )
        val recitations = recitationsRoot.optJSONArray("data")
            ?: throw IOException("MP3Quran v4 returned no recitation list")
        val recitation = chooseRecitation(recitations, narration, surahNumber)
            ?: throw IOException("No matching narration or surah in MP3Quran v4")
        val code = recitation.optString("code")
        require(recitationCodePattern.matches(code)) { "Invalid MP3Quran recitation code" }
        return code
    }

    private fun chooseReciter(items: JSONArray, requestedName: String): JSONObject? {
        val wanted = normalize(requestedName)
        if (wanted.isEmpty()) return null
        val candidates = (0 until items.length()).mapNotNull { items.optJSONObject(it) }
        return candidates.firstOrNull { item ->
            val arabic = normalize(item.optString("name"))
            val latin = normalize(item.optString("name_latin"))
            (arabic.isNotEmpty() &&
                (arabic == wanted || arabic.contains(wanted) || wanted.contains(arabic))) ||
                (latin.isNotEmpty() &&
                    (latin == wanted || latin.contains(wanted) || wanted.contains(latin)))
        }
    }

    private fun chooseRecitation(
        items: JSONArray,
        narrationName: String,
        surahNumber: Int
    ): JSONObject? {
        val wanted = when {
            narrationName.contains("ورش") -> "warsh"
            narrationName.contains("حفص") -> "hafs"
            narrationName.contains("قالون") -> "qalun"
            else -> ""
        }
        val candidates = (0 until items.length()).mapNotNull { items.optJSONObject(it) }
            .filter { item ->
                val coverage = item.optJSONObject("coverage")?.optJSONArray("surahs")
                coverage == null || (0 until coverage.length()).any {
                    coverage.optInt(it, -1) == surahNumber
                }
            }
            .filter { item ->
                if (wanted.isEmpty()) true else {
                    val riwayahs = item.optJSONArray("riwayahs") ?: JSONArray()
                    (0 until riwayahs.length()).any { index ->
                        riwayahs.optJSONObject(index)?.optString("code")
                            ?.contains(wanted, ignoreCase = true) == true
                    }
                }
            }
        return candidates.sortedBy {
            if (it.optString("style") == "murattal") 0 else 1
        }.firstOrNull()
    }

    private fun requestJson(path: String): JSONObject {
        require(path.startsWith("/") && !path.contains("..")) { "Invalid API path" }
        val url = URL(API_ROOT + path)
        require(url.protocol == "https" && url.host == "api.mp3quran.net") {
            "Unapproved MP3Quran API origin"
        }
        val connection = (url.openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000
            readTimeout = 15_000
            requestMethod = "GET"
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "MofakiraAnwarAndroid/1.0")
            instanceFollowRedirects = false
        }
        try {
            val status = connection.responseCode
            if (status == 429 || status == 503) {
                val retryAfter = connection.getHeaderField("Retry-After").orEmpty()
                throw IOException("MP3Quran v4 rate limited; retry after $retryAfter")
            }
            if (status !in 200..299) {
                throw IOException("MP3Quran v4 returned HTTP $status")
            }
            val declared = connection.contentLength.toLong()
            require(declared < 0L || declared <= MAX_JSON_BYTES) {
                "MP3Quran v4 response is too large"
            }
            val output = ByteArrayOutputStream()
            connection.inputStream.use { input ->
                val buffer = ByteArray(8 * 1024)
                var total = 0L
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    total += count
                    require(total <= MAX_JSON_BYTES) { "MP3Quran v4 response is too large" }
                    output.write(buffer, 0, count)
                }
            }
            return JSONObject(String(output.toByteArray(), Charsets.UTF_8))
        } finally {
            connection.disconnect()
        }
    }

    private fun readCached(context: Context, key: String): QuranSurahAudio? = runCatching {
        val sources = cacheFile(context).takeIf { it.isFile }?.let {
            JSONObject(it.readText(Charsets.UTF_8)).optJSONObject("sources")
        } ?: return@runCatching null
        val item = sources.optJSONObject(key) ?: return@runCatching null
        val code = item.optString("recitationCode")
        val url = item.optString("url")
        val bytes = item.optLong("expectedBytes", -1L).takeIf { it > 0L }
        val hash = item.optString("expectedSha256").takeIf { hashPattern.matches(it) }
        if (!recitationCodePattern.matches(code) || !isAllowedAudioUrl(url)) return@runCatching null
        QuranSurahAudio(code, url, bytes, hash)
    }.getOrNull()

    private fun writeCached(context: Context, key: String, value: QuranSurahAudio) {
        val file = cacheFile(context)
        val root = runCatching { JSONObject(file.takeIf { it.isFile }?.readText(Charsets.UTF_8) ?: "{}") }
            .getOrDefault(JSONObject())
        val sources = root.optJSONObject("sources") ?: JSONObject()
        sources.put(key, JSONObject().apply {
            put("recitationCode", value.recitationCode)
            put("url", value.url)
            value.expectedBytes?.let { put("expectedBytes", it) }
            value.expectedSha256?.let { put("expectedSha256", it) }
        })
        root.put("schemaVersion", 1)
        root.put("sources", sources)

        val temporary = File(file.parentFile, file.name + ".tmp")
        temporary.writeText(root.toString(), Charsets.UTF_8)
        if (file.exists() && !file.delete()) {
            temporary.delete()
            throw IOException("Unable to update Quran metadata cache")
        }
        if (!temporary.renameTo(file)) {
            temporary.delete()
            throw IOException("Unable to finalize Quran metadata cache")
        }
    }

    private fun cacheFile(context: Context): File {
        val directory = File(context.filesDir, "quran-library")
        if (!directory.isDirectory && !directory.mkdirs()) {
            throw IOException("Unable to create Quran library directory")
        }
        return File(directory, "mp3quran-v4-cache.json")
    }

    private fun cacheKey(name: String, narration: String): String =
        sha256("$name|$narration".toByteArray(Charsets.UTF_8))

    private fun readCachedRecitation(context: Context, key: String): String? = runCatching {
        val root = cacheFile(context).takeIf { it.isFile }?.let {
            JSONObject(it.readText(Charsets.UTF_8))
        } ?: return@runCatching null
        root.optJSONObject("recitations")?.optString(key)
            ?.takeIf { recitationCodePattern.matches(it) }
    }.getOrNull()

    private fun writeCachedRecitation(context: Context, key: String, code: String) {
        val file = cacheFile(context)
        val root = runCatching {
            JSONObject(file.takeIf { it.isFile }?.readText(Charsets.UTF_8) ?: "{}")
        }.getOrDefault(JSONObject())
        val recitations = root.optJSONObject("recitations") ?: JSONObject()
        recitations.put(key, code)
        root.put("schemaVersion", 1)
        root.put("recitations", recitations)
        val temporary = File(file.parentFile, file.name + ".tmp")
        temporary.writeText(root.toString(), Charsets.UTF_8)
        if (file.exists() && !file.delete()) {
            temporary.delete()
            throw IOException("Unable to update Quran recitation cache")
        }
        if (!temporary.renameTo(file)) {
            temporary.delete()
            throw IOException("Unable to finalize Quran recitation cache")
        }
    }

    private fun normalize(value: String): String =
        Normalizer.normalize(value.trim(), Normalizer.Form.NFD)
            .replace(Regex("[\\u064B-\\u065F\\u0670]"), "")
            .replace(Regex("\\s+"), " ")
            .lowercase()

    private fun encode(value: String): String = URLEncoder.encode(value, "UTF-8")

    private fun sha256(value: ByteArray): String =
        java.security.MessageDigest.getInstance("SHA-256").digest(value)
            .joinToString("") { "%02x".format(it) }

    private const val MAX_TRACK_BYTES = 80L * 1024L * 1024L
}
