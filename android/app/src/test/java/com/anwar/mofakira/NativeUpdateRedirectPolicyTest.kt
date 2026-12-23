package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream

class NativeUpdateRedirectPolicyTest {
    @Test
    fun onlyTheExactLatestReleaseEndpointAcceptsJsonRequests() {
        assertTrue(
            NativeUpdateRedirectPolicy.isAllowedInitialRequest(
                "https://api.github.com/repos/byan80543-tech/mofakira-anouar/releases/latest",
                NativeUpdateRedirectPolicy.GITHUB_JSON_ACCEPT
            )
        )
        assertFalse(
            NativeUpdateRedirectPolicy.isAllowedInitialRequest(
                "https://api.github.com/repos/other/repository/releases/latest",
                NativeUpdateRedirectPolicy.GITHUB_JSON_ACCEPT
            )
        )
        assertFalse(
            NativeUpdateRedirectPolicy.isAllowedInitialRequest(
                "http://api.github.com/repos/byan80543-tech/mofakira-anouar/releases/latest",
                NativeUpdateRedirectPolicy.GITHUB_JSON_ACCEPT
            )
        )
    }

    @Test
    fun binaryRequestsAreLimitedToThisRepositoryReleaseAssets() {
        assertTrue(
            NativeUpdateRedirectPolicy.isAllowedInitialRequest(
                "https://api.github.com/repos/byan80543-tech/mofakira-anouar/releases/assets/12345",
                NativeUpdateRedirectPolicy.OCTET_STREAM_ACCEPT
            )
        )
        assertTrue(
            NativeUpdateRedirectPolicy.isAllowedInitialRequest(
                "https://github.com/byan80543-tech/mofakira-anouar/releases/download/v1/app.apk",
                NativeUpdateRedirectPolicy.OCTET_STREAM_ACCEPT
            )
        )
        assertFalse(
            NativeUpdateRedirectPolicy.isAllowedInitialRequest(
                "https://github.com/other/repository/releases/download/v1/app.apk",
                NativeUpdateRedirectPolicy.OCTET_STREAM_ACCEPT
            )
        )
        assertFalse(
            NativeUpdateRedirectPolicy.isAllowedInitialRequest(
                "https://user@github.com/byan80543-tech/mofakira-anouar/releases/download/v1/app.apk",
                NativeUpdateRedirectPolicy.OCTET_STREAM_ACCEPT
            )
        )
    }

    @Test
    fun onlyOneRedirectToTheGitHubReleaseAssetCdnIsAccepted() {
        val source =
            "https://api.github.com/repos/byan80543-tech/mofakira-anouar/releases/assets/12345"
        assertEquals(
            "https://release-assets.githubusercontent.com/github-production-release-asset/abc/file?token=signature",
            NativeUpdateRedirectPolicy.resolveAssetRedirect(
                source,
                "https://release-assets.githubusercontent.com/github-production-release-asset/abc/file?token=signature"
            )
        )
        assertNull(
            NativeUpdateRedirectPolicy.resolveAssetRedirect(
                source,
                "https://evil.example/github-production-release-asset/file"
            )
        )
        assertNull(
            NativeUpdateRedirectPolicy.resolveAssetRedirect(
                "https://release-assets.githubusercontent.com/github-production-release-asset/abc/file",
                "https://evil.example/redirect"
            )
        )
        assertNull(
            NativeUpdateRedirectPolicy.resolveAssetRedirect(
                source,
                "http://release-assets.githubusercontent.com/github-production-release-asset/file"
            )
        )
    }

    @Test
    fun updateResponseIsBoundedByBytes() {
        assertEquals(
            "{\"ok\":true}",
            NativeUpdateRedirectPolicy.readUtf8Bounded(
                ByteArrayInputStream("{\"ok\":true}".toByteArray()),
                32
            )
        )
    }
}
