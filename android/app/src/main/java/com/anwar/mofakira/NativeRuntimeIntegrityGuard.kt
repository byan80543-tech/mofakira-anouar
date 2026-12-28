package com.anwar.mofakira

import android.content.Context
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Debug
import java.security.MessageDigest
import java.util.Locale

/**
 * Release-only runtime integrity signals.
 *
 * This guard checks the signing certificate embedded by the official release
 * pipeline and records debugger/debuggable state. It does not inspect user
 * content, use network services, infer root status, or block normal startup.
 */
internal enum class NativeRuntimeIntegrityStatus {
    SKIPPED,
    TRUSTED,
    SIGNATURE_PIN_MISSING,
    SIGNATURE_UNAVAILABLE,
    SIGNATURE_MISMATCH,
    RELEASE_DEBUGGABLE,
    RELEASE_DEBUGGER_ATTACHED
}

internal object NativeRuntimeIntegrityGuard {
    fun verify(context: Context): NativeRuntimeIntegrityStatus {
        if (BuildConfig.BUILD_TYPE != "release") {
            return NativeRuntimeIntegrityStatus.SKIPPED
        }

        val expected = normalizeFingerprint(BuildConfig.EXPECTED_SIGNING_CERT_SHA256)
        if (expected.isEmpty()) {
            return NativeRuntimeIntegrityStatus.SIGNATURE_PIN_MISSING
        }

        val actual = runCatching { currentSignerFingerprints(context) }.getOrDefault(emptySet())
        if (actual.isEmpty()) {
            return NativeRuntimeIntegrityStatus.SIGNATURE_UNAVAILABLE
        }
        if (!matchesFingerprint(expected, actual)) {
            return NativeRuntimeIntegrityStatus.SIGNATURE_MISMATCH
        }

        if (context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            return NativeRuntimeIntegrityStatus.RELEASE_DEBUGGABLE
        }
        if (Debug.isDebuggerConnected() || Debug.waitingForDebugger()) {
            return NativeRuntimeIntegrityStatus.RELEASE_DEBUGGER_ATTACHED
        }
        return NativeRuntimeIntegrityStatus.TRUSTED
    }

    internal fun normalizeFingerprint(raw: String): String {
        val normalized = raw
            .replace(":", "")
            .filterNot(Char::isWhitespace)
            .lowercase(Locale.ROOT)
        return normalized.takeIf { it.matches(Regex("^[0-9a-f]{64}$")) }.orEmpty()
    }

    internal fun fingerprint(certificateBytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(certificateBytes)
        return buildString(digest.size * 2) {
            digest.forEach { byte ->
                val unsigned = byte.toInt() and 0xff
                append(HEX[unsigned ushr 4])
                append(HEX[unsigned and 0x0f])
            }
        }
    }

    internal fun matchesFingerprint(expected: String, actualFingerprints: Set<String>): Boolean {
        val normalizedExpected = normalizeFingerprint(expected)
        if (normalizedExpected.isEmpty()) return false
        val normalizedActual = actualFingerprints
            .map(::normalizeFingerprint)
            .filter(String::isNotEmpty)
            .toSet()
        // This app is distributed with one persistent signer. Reject an
        // unexpected additional signer instead of accepting any matching member.
        if (normalizedActual.size != 1) return false
        return MessageDigest.isEqual(
            normalizedExpected.toByteArray(Charsets.US_ASCII),
            normalizedActual.single().toByteArray(Charsets.US_ASCII)
        )
    }

    @Suppress("DEPRECATION")
    private fun currentSignerFingerprints(context: Context): Set<String> {
        val packageManager = context.packageManager
        val packageInfo: PackageInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            packageManager.getPackageInfo(
                context.packageName,
                PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES.toLong())
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            packageManager.getPackageInfo(
                context.packageName,
                PackageManager.GET_SIGNING_CERTIFICATES
            )
        } else {
            packageManager.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
        }

        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            packageInfo.signingInfo?.apkContentsSigners
        } else {
            packageInfo.signatures
        } ?: return emptySet()

        return signatures.map { signature -> fingerprint(signature.toByteArray()) }.toSet()
    }

    private const val HEX = "0123456789abcdef"
}
