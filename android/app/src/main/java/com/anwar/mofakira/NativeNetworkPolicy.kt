package com.anwar.mofakira

import android.net.Uri
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.util.Locale

/**
 * Explicit outbound policy for the native app's existing, user-facing update
 * and audio features. Security/storage flows have no network purpose.
 */
internal object NativeNetworkPolicy {
    const val UPDATE_METADATA_URL =
        "https://api.github.com/repos/byan80543-tech/mofakira-anouar/releases/latest"

    private const val UPDATE_HOST = "api.github.com"
    private const val UPDATE_PATH = "/repos/byan80543-tech/mofakira-anouar/releases/latest"
    private const val RELEASE_HOST = "github.com"
    private const val RELEASE_PATH_PREFIX = "/byan80543-tech/mofakira-anouar/releases/download/"
    private const val CATALOG_HOST = "www.mp3quran.net"

    private val AUDIO_HOSTS = setOf(
        "media.way2quran.com",
        "islamhouse.com",
        "d1.islamhouse.com",
        "alfiqh.net",
        "archive.org",
        "sabil-alrashad.com",
        "al-badr.net",
        "mail.al-badr.net",
        "www.ajurry.com",
        "asmaki.ma"
    )

    fun isAllowedUpdateMetadata(value: String): Boolean {
        val uri = parseHttps(value) ?: return false
        return uri.host.equals(UPDATE_HOST, ignoreCase = true) &&
            uri.port in setOf(-1, 443) &&
            uri.path == UPDATE_PATH &&
            uri.query == null &&
            uri.fragment == null
    }

    private const val RELEASE_ASSET_API_PATH_PREFIX =
        "/repos/byan80543-tech/mofakira-anouar/releases/assets/"

    private val RELEASE_ASSET_CDN_HOSTS = setOf(
        "release-assets.githubusercontent.com",
        "objects.githubusercontent.com"
    )

    fun isAllowedReleaseMetadataAssetApiUrl(value: String): Boolean {
        val uri = parseHttps(value) ?: return false
        return uri.host.equals(UPDATE_HOST, ignoreCase = true) &&
            uri.port in setOf(-1, 443) &&
            Regex("^" + Regex.escape(RELEASE_ASSET_API_PATH_PREFIX) + "[0-9]+$")
                .matches(uri.path.orEmpty()) &&
            uri.query == null &&
            uri.fragment == null &&
            uri.userInfo == null
    }

    /**
     * GitHub may redirect a validated release-asset API request to its
     * dedicated release CDN. Keep this second hop on exact, reviewed hosts.
     */
    fun isAllowedReleaseMetadataRedirect(value: String): Boolean {
        val uri = parseHttps(value) ?: return false
        return uri.host.orEmpty().lowercase(Locale.ROOT) in RELEASE_ASSET_CDN_HOSTS &&
            uri.port in setOf(-1, 443) &&
            !uri.path.isNullOrBlank() &&
            uri.userInfo == null &&
            uri.fragment == null
    }

    fun isAllowedReleaseAsset(value: String): Boolean {
        val uri = parseHttps(value) ?: return false
        return uri.host.equals(RELEASE_HOST, ignoreCase = true) &&
            uri.port in setOf(-1, 443) &&
            uri.path.orEmpty().startsWith(RELEASE_PATH_PREFIX) &&
            uri.path.orEmpty().length > RELEASE_PATH_PREFIX.length &&
            uri.query == null &&
            uri.fragment == null &&
            uri.userInfo == null
    }

    fun isAllowedAudioCatalog(value: String): Boolean {
        val uri = parseHttps(value) ?: return false
        return uri.host.equals(CATALOG_HOST, ignoreCase = true) &&
            uri.port in setOf(-1, 443) &&
            uri.path.orEmpty().startsWith("/api/v3/") &&
            uri.query.orEmpty().length <= 64 &&
            uri.fragment == null
    }

    fun isAllowedAudioMedia(value: String): Boolean {
        val uri = parseHttps(value) ?: return false
        val host = uri.host.orEmpty().lowercase(Locale.ROOT)
        val portAllowed = when (host) {
            "asmaki.ma" -> uri.port == 8000 || uri.port == -1 || uri.port == 443
            else -> uri.port == -1 || uri.port == 443
        }
        val hostAllowed = host in AUDIO_HOSTS || host.endsWith(".mp3quran.net")
        return hostAllowed && portAllowed && !uri.path.isNullOrBlank()
    }

    /**
     * Reads a network response with a byte bound while streaming. The excess
     * chunk is rejected before it is copied into memory.
     */
    fun readUtf8Bounded(input: InputStream, maxBytes: Int): String {
        require(maxBytes in 1..5_000_000)
        val output = ByteArrayOutputStream(minOf(maxBytes, 16 * 1024))
        val buffer = ByteArray(8192)
        var total = 0
        try {
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                if (count == 0) {
                    val single = input.read()
                    if (single < 0) break
                    require(total < maxBytes) {
                        "استجابة الشبكة تجاوزت الحد المسموح؛ أوقفنا القراءة."
                    }
                    output.write(single)
                    total++
                    continue
                }
                require(count <= maxBytes - total) {
                    "استجابة الشبكة تجاوزت الحد المسموح؛ أوقفنا القراءة."
                }
                total += count
                output.write(buffer, 0, count)
            }
            return output.toByteArray().toString(Charsets.UTF_8)
        } finally {
            buffer.fill(0)
            output.reset()
        }
    }

    private fun parseHttps(value: String): Uri? {
        if (value.length !in 10..4096) return null
        return runCatching {
            Uri.parse(value.trim()).takeIf { uri ->
                uri.isHierarchical &&
                    uri.scheme.equals("https", ignoreCase = true) &&
                    !uri.host.isNullOrBlank() &&
                    uri.userInfo == null &&
                    uri.fragment == null &&
                    uri.encodedAuthority?.contains("@") != true
            }
        }.getOrNull()
    }
}
