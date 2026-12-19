package com.anwar.mofakira

import android.content.Context
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest

internal data class NativeBuildFingerprint(
    val apkSha256: String,
    val signingCertificateSha256: String,
    val sourceRevision: String,
    val workflowRunId: String
) {
    val workflowRunUrl: String?
        get() = workflowRunId.takeIf { it.matches(Regex("^[0-9]{1,20}$")) }
            ?.let { "https://github.com/byan80543-tech/mofakira-anouar/actions/runs/$it" }

    fun asCopyText(): String = buildString {
        appendLine("Mofakira Anouar — Digital Build Identity")
        appendLine("APK SHA-256: $apkSha256")
        appendLine("Signing certificate SHA-256: $signingCertificateSha256")
        appendLine("Source revision: $sourceRevision")
        appendLine("GitHub Actions run: $workflowRunId")
        workflowRunUrl?.let { appendLine("Build record: $it") }
    }
}

internal object NativeBuildFingerprintReader {
    fun read(context: Context): NativeBuildFingerprint? = runCatching {
        val apkFile = File(context.applicationInfo.sourceDir)
        val apkDigest = MessageDigest.getInstance("SHA-256")
        FileInputStream(apkFile).use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                apkDigest.update(buffer, 0, count)
            }
        }

        val packageInfo = packageInfo(context)
        val certificates = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            packageInfo.signingInfo?.apkContentsSigners
        } else {
            @Suppress("DEPRECATION")
            packageInfo.signatures
        }
        val signingCertificate = certificates?.firstOrNull()?.toByteArray()
            ?: error("The installed APK signing certificate is unavailable.")

        NativeBuildFingerprint(
            apkSha256 = apkDigest.digest().toHex(),
            signingCertificateSha256 = MessageDigest.getInstance("SHA-256")
                .digest(signingCertificate).toHex(),
            sourceRevision = BuildConfig.ANWAR_SOURCE_REVISION,
            workflowRunId = BuildConfig.ANWAR_BUILD_RUN_ID
        )
    }.getOrNull()

    @Suppress("DEPRECATION")
    private fun packageInfo(context: Context): PackageInfo =
        if (Build.VERSION.SDK_INT >= 33) {
            context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES.toLong())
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
