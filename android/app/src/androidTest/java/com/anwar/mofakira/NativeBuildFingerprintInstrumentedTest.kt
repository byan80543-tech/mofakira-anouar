package com.anwar.mofakira

import android.content.Context
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest

class NativeBuildFingerprintInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun installedApkSha256MatchesItsBytes() {
        val fingerprint = requireNotNull(NativeBuildFingerprintReader.read(context))
        val digest = MessageDigest.getInstance("SHA-256")
        FileInputStream(File(context.applicationInfo.sourceDir)).use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        assertEquals(digest.digest().toHex(), fingerprint.apkSha256)
        assertTrue(fingerprint.apkSha256.matches(Regex("^[a-f0-9]{64}$")))
    }

    @Test
    fun installedSigningCertificateSha256MatchesPackageManager() {
        val fingerprint = requireNotNull(NativeBuildFingerprintReader.read(context))
        val certificate = packageInfo().let { info ->
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.signingInfo?.apkContentsSigners?.firstOrNull()?.toByteArray()
            } else {
                @Suppress("DEPRECATION")
                info.signatures?.firstOrNull()?.toByteArray()
            }
        }
        assertNotNull(certificate)
        val expected = MessageDigest.getInstance("SHA-256").digest(requireNotNull(certificate)).toHex()
        assertEquals(expected, fingerprint.signingCertificateSha256)
        assertTrue(fingerprint.signingCertificateSha256.matches(Regex("^[a-f0-9]{64}$")))
    }

    @Test
    fun installedBuildCarriesItsSourceAndWorkflowIdentity() {
        val fingerprint = requireNotNull(NativeBuildFingerprintReader.read(context))
        val localBuild = fingerprint.sourceRevision == "local-build" &&
            fingerprint.workflowRunId == "local-build"
        assertTrue(
            "the official build embeds its 40-character source revision",
            localBuild || fingerprint.sourceRevision.matches(Regex("^[a-f0-9]{40}$"))
        )
        assertTrue(
            "the official build embeds its GitHub Actions run identity",
            localBuild || fingerprint.workflowRunId.matches(Regex("^[0-9]{1,20}$"))
        )
        assertEquals(localBuild, fingerprint.workflowRunUrl == null)
    }

    @Suppress("DEPRECATION")
    private fun packageInfo(): PackageInfo =
        if (Build.VERSION.SDK_INT >= 33) {
            context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.PackageInfoFlags.of(
                    PackageManager.GET_SIGNING_CERTIFICATES.toLong()
                )
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.GET_SIGNING_CERTIFICATES
            )
        } else {
            context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.GET_SIGNATURES
            )
        }

    private fun ByteArray.toHex(): String = joinToString("") { byte ->
        "%02x".format(byte.toInt() and 0xff)
    }
}
