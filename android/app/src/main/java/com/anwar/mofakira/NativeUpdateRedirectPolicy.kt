package com.anwar.mofakira

import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.URI

/**
 * Narrow network boundary for the in-app release updater.
 *
 * The updater reads one public release endpoint or a release-manifest asset.
 * A single HTTPS redirect is accepted only to GitHub's release-asset CDN.
 * No general URL, arbitrary redirect chain, credential-bearing URI, or
 * user-controlled host is accepted.
 */
internal object NativeUpdateRedirectPolicy {
    const val GITHUB_JSON_ACCEPT = "application/vnd.github+json"
    const val OCTET_STREAM_ACCEPT = "application/octet-stream"

    private const val API_HOST = "api.github.com"
    private const val RELEASE_HOST = "github.com"
    private const val ASSET_CDN_HOST = "release-assets.githubusercontent.com"
    private const val RELEASE_PREFIX =
        "/byan80543-tech/mofakira-anouar/releases/download/"
    private const val LATEST_RELEASE_PATH =
        "/repos/byan80543-tech/mofakira-anouar/releases/latest"
    private const val ASSET_API_PATTERN =
        "^/repos/byan80543-tech/mofakira-anouar/releases/assets/[0-9]+$"
    private const val ASSET_CDN_PREFIX = "/github-production-release-asset/"

    fun isAllowedBrowserReleaseAsset(address: String): Boolean =
        parseHttps(address)?.let(::isBrowserReleaseAsset) == true

    fun isAllowedReleaseAssetApiUrl(address: String): Boolean =
        parseHttps(address)?.let(::isReleaseAssetApi) == true

    fun isAllowedInitialRequest(address: String, accept: String): Boolean {
        val uri = parseHttps(address) ?: return false
        return when (accept) {
            GITHUB_JSON_ACCEPT ->
                uri.host.equals(API_HOST, ignoreCase = true) &&
                    uri.path == LATEST_RELEASE_PATH &&
                    uri.rawQuery == null

            OCTET_STREAM_ACCEPT ->
                isReleaseAssetApi(uri) || isBrowserReleaseAsset(uri)

            else -> false
        }
    }

    /**
     * Resolve a redirect relative to its trusted source, then permit only the
     * canonical HTTPS GitHub release-asset CDN. This intentionally allows
     * exactly one redirect; callers must reject another 3xx response.
     */
    fun resolveAssetRedirect(sourceAddress: String, location: String?): String? {
        if (location.isNullOrBlank() || location.length > 8_192) return null
        val source = parseHttps(sourceAddress) ?: return null
        if (!isReleaseAssetApi(source) && !isBrowserReleaseAsset(source)) return null

        return runCatching {
            val target = source.resolve(URI(location)).normalize()
            val safePath = target.path.orEmpty()
            val noTraversal = safePath.split('/').none { it == "." || it == ".." }
            if (
                !target.isAbsolute ||
                !target.scheme.equals("https", ignoreCase = true) ||
                !target.host.equals(ASSET_CDN_HOST, ignoreCase = true) ||
                target.port !in setOf(-1, 443) ||
                target.userInfo != null ||
                target.fragment != null ||
                !safePath.startsWith(ASSET_CDN_PREFIX) ||
                !noTraversal
            ) {
                null
            } else {
                target.toASCIIString()
            }
        }.getOrNull()
    }

    /** Reads a bounded UTF-8 response by bytes, not by decoded character count. */
    fun readUtf8Bounded(input: InputStream, maxBytes: Int): String {
        require(maxBytes in 1..1_000_000)
        val output = ByteArrayOutputStream(minOf(maxBytes, 16 * 1024))
        val buffer = ByteArray(8 * 1024)
        var total = 0
        try {
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                if (count == 0) {
                    val single = input.read()
                    if (single < 0) break
                    require(total < maxBytes) { "Update response exceeded its byte limit." }
                    output.write(single)
                    total += 1
                } else {
                    require(count <= maxBytes - total) {
                        "Update response exceeded its byte limit."
                    }
                    output.write(buffer, 0, count)
                    total += count
                }
            }
            return output.toByteArray().toString(Charsets.UTF_8)
        } finally {
            buffer.fill(0)
            output.reset()
        }
    }

    private fun parseHttps(value: String): URI? {
        if (value.length !in 10..8_192) return null
        return runCatching {
            URI(value).takeIf { uri ->
                uri.isAbsolute &&
                    !uri.isOpaque &&
                    uri.scheme.equals("https", ignoreCase = true) &&
                    !uri.host.isNullOrBlank() &&
                    uri.port in setOf(-1, 443) &&
                    uri.userInfo == null &&
                    uri.fragment == null &&
                    uri.path.orEmpty().split('/').none { it == "." || it == ".." }
            }
        }.getOrNull()
    }

    private fun isReleaseAssetApi(uri: URI): Boolean =
        uri.host.equals(API_HOST, ignoreCase = true) &&
            uri.path.orEmpty().matches(Regex(ASSET_API_PATTERN)) &&
            uri.rawQuery == null

    private fun isBrowserReleaseAsset(uri: URI): Boolean {
        val path = uri.path.orEmpty()
        return uri.host.equals(RELEASE_HOST, ignoreCase = true) &&
            path.startsWith(RELEASE_PREFIX) &&
            path.length > RELEASE_PREFIX.length &&
            uri.rawQuery == null
    }
}
