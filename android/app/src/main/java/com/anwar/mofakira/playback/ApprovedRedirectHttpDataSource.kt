package com.anwar.mofakira.playback

import android.net.Uri
import androidx.media3.common.C
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.BaseDataSource
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import java.io.EOFException
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL

/**
 * HTTP source that validates every redirect destination before opening it.
 *
 * DefaultHttpDataSource delegates same-protocol redirects to HttpURLConnection,
 * which can follow a redirect to a different host without giving the app a
 * chance to enforce its media-host allowlist. This source keeps redirects
 * visible and validates each hop before any request is sent to the next host.
 */
@OptIn(UnstableApi::class)
internal class ApprovedRedirectHttpDataSource : BaseDataSource(/* isNetwork= */ true) {
    private var connection: HttpURLConnection? = null
    private var inputStream: InputStream? = null
    private var openedUri: Uri? = null
    private var responseHeaders: Map<String, List<String>> = emptyMap()
    private var bytesRemaining: Long = C.LENGTH_UNSET.toLong()
    private var transferIsStarted = false

    override fun open(dataSpec: DataSpec): Long {
        close()
        transferInitializing(dataSpec)

        if (dataSpec.httpMethod != DataSpec.HTTP_METHOD_GET || dataSpec.httpBody != null) {
            throw IOException("Only body-free GET requests are supported by the approved media source")
        }
        if (!NativeMediaCatalog.isAllowedLiveRadioUrl(dataSpec.uri.toString())) {
            throw IOException("Media URL is outside the approved HTTPS provider list")
        }

        var currentUrl = try {
            URL(dataSpec.uri.toString())
        } catch (error: Exception) {
            throw IOException("Invalid media URL", error)
        }

        if (dataSpec.length == 0L) {
            openedUri = dataSpec.uri
            bytesRemaining = 0L
            transferStarted(dataSpec)
            transferIsStarted = true
            return 0L
        }

        try {
            var redirects = 0
            while (true) {
                val activeConnection = (currentUrl.openConnection() as? HttpURLConnection)
                    ?: throw IOException("Unsupported media connection")
                connection = activeConnection
                activeConnection.instanceFollowRedirects = false
                activeConnection.connectTimeout = CONNECT_TIMEOUT_MS
                activeConnection.readTimeout = READ_TIMEOUT_MS
                activeConnection.useCaches = false
                activeConnection.requestMethod = "GET"
                activeConnection.setRequestProperty("Accept-Encoding", "identity")
                activeConnection.setRequestProperty("User-Agent", USER_AGENT)

                val originalHost = dataSpec.uri.host
                val isCrossHostHop = !currentUrl.host.equals(originalHost, ignoreCase = true)
                dataSpec.httpRequestHeaders.forEach { (name, value) ->
                    val key = name.lowercase()
                    val credentialHeader = key == "authorization" ||
                        key == "cookie" || key == "proxy-authorization"
                    val transportHeader = key == "host" || key == "range" ||
                        key == "accept-encoding" || key == "connection"
                    if (!transportHeader && !(isCrossHostHop && credentialHeader)) {
                        activeConnection.setRequestProperty(name, value)
                    }
                }
                if (dataSpec.position > 0L || dataSpec.length != C.LENGTH_UNSET.toLong()) {
                    val end = if (dataSpec.length == C.LENGTH_UNSET.toLong()) {
                        ""
                    } else {
                        val lastByte = try {
                            Math.addExact(dataSpec.position, dataSpec.length - 1L)
                        } catch (error: ArithmeticException) {
                            throw IOException("Invalid media byte range", error)
                        }
                        lastByte.toString()
                    }
                    activeConnection.setRequestProperty(
                        "Range",
                        "bytes=${dataSpec.position}-$end"
                    )
                }

                val responseCode = activeConnection.responseCode
                if (isRedirect(responseCode)) {
                    val location = activeConnection.getHeaderField("Location")
                    val nextUrl = NativeMediaRedirectPolicy.resolveRedirect(currentUrl, location)
                    activeConnection.disconnect()
                    connection = null
                    if (nextUrl == null) {
                        throw IOException("Media redirect destination is not approved")
                    }
                    redirects += 1
                    if (redirects > MAX_REDIRECTS) {
                        throw IOException("Media redirect limit exceeded")
                    }
                    currentUrl = nextUrl
                    continue
                }

                if (responseCode !in 200..299) {
                    throw IOException("Media server returned HTTP $responseCode")
                }

                val skipBytes = if (responseCode == HttpURLConnection.HTTP_OK &&
                    dataSpec.position > 0L
                ) dataSpec.position else 0L

                val stream = activeConnection.inputStream
                skipFully(stream, skipBytes)
                inputStream = stream
                openedUri = Uri.parse(currentUrl.toString())
                responseHeaders = activeConnection.headerFields
                    .filterKeys { it != null }
                    .mapKeys { it.key!! }
                    .mapValues { it.value ?: emptyList() }

                val contentLength = activeConnection.getHeaderField("Content-Length")
                    ?.toLongOrNull()
                val availableBytes = contentLength
                    ?.minus(skipBytes)
                    ?.coerceAtLeast(0L)
                    ?: C.LENGTH_UNSET.toLong()
                bytesRemaining = when {
                    dataSpec.length != C.LENGTH_UNSET.toLong() && availableBytes != C.LENGTH_UNSET.toLong() ->
                        minOf(dataSpec.length, availableBytes)
                    dataSpec.length != C.LENGTH_UNSET.toLong() -> dataSpec.length
                    else -> availableBytes
                }

                transferStarted(dataSpec)
                transferIsStarted = true
                return bytesRemaining
            }
        } catch (error: IOException) {
            closeConnection()
            throw error
        } catch (error: Exception) {
            closeConnection()
            throw IOException("Unable to open approved media stream", error)
        }
    }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
        if (length == 0) return 0
        if (bytesRemaining == 0L) return C.RESULT_END_OF_INPUT

        val stream = inputStream ?: throw IOException("Media stream is not open")
        val requested = if (bytesRemaining == C.LENGTH_UNSET.toLong()) {
            length
        } else {
            minOf(length.toLong(), bytesRemaining).toInt()
        }
        val count = stream.read(buffer, offset, requested)
        if (count == -1) {
            if (bytesRemaining > 0L) {
                throw EOFException("Media stream ended before the requested byte range")
            }
            return C.RESULT_END_OF_INPUT
        }
        bytesTransferred(count)
        if (bytesRemaining != C.LENGTH_UNSET.toLong()) bytesRemaining -= count.toLong()
        return count
    }

    override fun getUri(): Uri? = openedUri

    override fun getResponseHeaders(): Map<String, List<String>> = responseHeaders

    override fun close() {
        var closeError: IOException? = null
        try {
            inputStream?.close()
        } catch (error: IOException) {
            closeError = error
        } finally {
            inputStream = null
            openedUri = null
            responseHeaders = emptyMap()
            bytesRemaining = C.LENGTH_UNSET.toLong()
            closeConnection()
            if (transferIsStarted) {
                transferIsStarted = false
                transferEnded()
            }
        }
        closeError?.let { throw it }
    }

    private fun closeConnection() {
        runCatching { inputStream?.close() }
        inputStream = null
        connection?.disconnect()
        connection = null
    }

    private fun skipFully(stream: InputStream, requestedBytes: Long) {
        var remaining = requestedBytes
        val discard = ByteArray(SKIP_BUFFER_BYTES)
        while (remaining > 0L) {
            val skipped = stream.skip(remaining)
            if (skipped > 0L) {
                remaining -= skipped
            } else {
                val read = stream.read(discard, 0, minOf(discard.size.toLong(), remaining).toInt())
                if (read == -1) throw EOFException("Media server returned fewer bytes than requested")
                remaining -= read.toLong()
            }
        }
    }

    private fun isRedirect(code: Int): Boolean =
        code == HttpURLConnection.HTTP_MULT_CHOICE ||
            code == HttpURLConnection.HTTP_MOVED_PERM ||
            code == HttpURLConnection.HTTP_MOVED_TEMP ||
            code == HttpURLConnection.HTTP_SEE_OTHER ||
            code == HTTP_TEMPORARY_REDIRECT ||
            code == HTTP_PERMANENT_REDIRECT

    @OptIn(UnstableApi::class)
    internal class Factory : DataSource.Factory {
        override fun createDataSource(): DataSource = ApprovedRedirectHttpDataSource()
    }

    private companion object {
        const val CONNECT_TIMEOUT_MS = 8_000
        const val READ_TIMEOUT_MS = 20_000
        const val MAX_REDIRECTS = 5
        const val SKIP_BUFFER_BYTES = 8 * 1024
        const val HTTP_TEMPORARY_REDIRECT = 307
        const val HTTP_PERMANENT_REDIRECT = 308
        const val USER_AGENT = "MofakiraAnwarAndroid/0.10.5"
    }
}

/** Pure redirect decision shared by the network source and emulator tests. */
internal object NativeMediaRedirectPolicy {
    fun resolveRedirect(currentUrl: URL, location: String?): URL? {
        val destination = location?.trim()?.takeIf { it.isNotEmpty() && it.length <= 2_000 }
            ?: return null
        return runCatching {
            val next = URL(currentUrl, destination)
            val nextUri = Uri.parse(next.toString())
            if (nextUri.scheme != "https" ||
                nextUri.userInfo != null ||
                nextUri.query != null ||
                nextUri.fragment != null ||
                !nextUri.host.equals(currentUrl.host, ignoreCase = true) ||
                nextUri.port != currentUrl.port ||
                !NativeMediaCatalog.isAllowedLiveRadioUrl(next.toString())
            ) {
                null
            } else {
                next
            }
        }.getOrNull()
    }
}
