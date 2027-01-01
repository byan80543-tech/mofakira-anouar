package com.anwar.mofakira

import android.app.Activity
import android.app.AlertDialog
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.concurrent.thread

/**
 * Checks the public Android release channel and offers a user-approved APK
 * install. It is intentionally disabled for CI/debug previews because those
 * builds use isolated package IDs and disposable signing certificates.
 * Android always owns the final installation confirmation.
 */
internal class AppUpdateManager(
    private val activity: Activity
) {
    private data class UpdateInfo(
        val versionName: String,
        val versionCode: Long,
        val apkUrl: String,
        val apkAssetName: String,
        val sha256: String,
        val releaseNotes: String
    )

    private data class UpdateCheckResult(
        val update: UpdateInfo? = null,
        val currentVersionName: String? = null,
        val failureMessage: String? = null
    )

    private class UpdateNetworkException(message: String, cause: Throwable? = null) :
        IOException(message, cause)

    val isSupported: Boolean
        get() = activity.packageName == PRODUCTION_PACKAGE

    private val preferences = activity.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
    private val mainHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private var latestUpdate: UpdateInfo? = null
    private var downloadId: Long = -1L
    private var receiverRegistered = false
    private var checkInProgress = false
    private var verifyingDownload = false
    private var awaitingInstallPermission = false
    private var destroyed = false
    private var pendingDialogRequest = false
    private var pendingAutomaticUpdateDialog = false
    private var pendingPreparedDialog = false
    private var preparedDialogShowing = false
    private var availableDialogShowing = false

    private val downloadReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action != DownloadManager.ACTION_DOWNLOAD_COMPLETE) return
            val completedId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
            if (completedId > 0L && completedId == downloadId) inspectDownload(completedId)
        }
    }

    fun start() {
        if (activity.packageName != PRODUCTION_PACKAGE) return

        downloadId = preferences.getLong(KEY_DOWNLOAD_ID, -1L)
        runCatching {
            ContextCompat.registerReceiver(
                activity,
                downloadReceiver,
                IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
                ContextCompat.RECEIVER_NOT_EXPORTED
            )
            receiverRegistered = true
        }

        if (downloadId > 0L) inspectDownload(downloadId)
        pendingPreparedDialog = preparedApkFile() != null
        checkForUpdate(force = true)
    }

    fun onWindowFocusChanged(hasFocus: Boolean) {
        if (!hasFocus || destroyed || activity.isFinishing || activity.isDestroyed ||
            activity.packageName != PRODUCTION_PACKAGE
        ) return

        if (pendingPreparedDialog && preparedApkFile() != null) {
            showPreparedUpdateDialog()
            return
        }
        if (pendingAutomaticUpdateDialog) {
            latestUpdate?.let {
                pendingAutomaticUpdateDialog = false
                showAvailableUpdateDialog(it)
            }
        }
    }

    fun onResume() {
        if (destroyed || activity.packageName != PRODUCTION_PACKAGE) return
        if (isInstalledVersionNewerThanPending()) {
            clearPendingUpdate()
            latestUpdate = null
            Toast.makeText(activity, "تم تحديث مفكرة أنوار بنجاح.", Toast.LENGTH_LONG).show()
            checkForUpdate(force = true)
            return
        }

        if (awaitingInstallPermission) {
            awaitingInstallPermission = false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !activity.packageManager.canRequestPackageInstalls()
            ) {
                Toast.makeText(
                    activity,
                    "لم يُمنح إذن تثبيت التحديثات. يمكنك تفعيله لاحقاً من إعدادات التطبيق.",
                    Toast.LENGTH_LONG
                ).show()
            } else {
                installPreparedUpdate()
            }
        }
        if (pendingPreparedDialog && preparedApkFile() != null) {
            showPreparedUpdateDialog()
            return
        }
        if (pendingAutomaticUpdateDialog) {
            latestUpdate?.let {
                pendingAutomaticUpdateDialog = false
                showAvailableUpdateDialog(it)
            }
        }
        checkForUpdate(force = false)
    }

    fun destroy() {
        destroyed = true
        if (receiverRegistered) {
            runCatching { activity.unregisterReceiver(downloadReceiver) }
            receiverRegistered = false
        }
    }

    /**
     * Opens the release flow from the compact services menu. No toolbar
     * indicator or animated update button is required.
     */
    fun showUpdateDialog() {
        if (activity.packageName != PRODUCTION_PACKAGE) {
            Toast.makeText(
                activity,
                "تثبيت التحديثات المباشرة متاح عند استخدام النسخة الإنتاجية.",
                Toast.LENGTH_LONG
            ).show()
            return
        }

        if (preparedApkFile() != null) {
            showPreparedUpdateDialog()
            return
        }
        val update = latestUpdate
        if (update != null) {
            showAvailableUpdateDialog(update)
            return
        }

        pendingDialogRequest = true
        Toast.makeText(activity, "جارٍ التحقق من وجود تحديث لمفكرة أنوار…", Toast.LENGTH_SHORT).show()
        checkForUpdate(force = true)
    }

    private fun showPreparedUpdateDialog() {
        if (preparedDialogShowing) return
        val targetName = preferences.getString(KEY_PENDING_VERSION_NAME, "الإصدار الجديد")
            ?: "الإصدار الجديد"
        val dialog = AlertDialog.Builder(activity)
            .setTitle("التحديث جاهز")
            .setMessage("تم تنزيل مفكرة أنوار " + targetName + " والتحقق من سلامة الملف. يمكنك الآن تثبيته عبر Android.")
            .setPositiveButton("تثبيت الآن") { _, _ -> installPreparedUpdate() }
            .setNegativeButton("لاحقاً", null)
            .create()
        preparedDialogShowing = true
        pendingPreparedDialog = false
        dialog.setOnDismissListener { preparedDialogShowing = false }
        dialog.show()
    }

    private fun showAvailableUpdateDialog(update: UpdateInfo) {
        if (availableDialogShowing) return
        val dialog = AlertDialog.Builder(activity)
            .setTitle("تحديث جديد لمفكرة أنوار")
            .setMessage(
                "الإصدار " + update.versionName + " متاح الآن.\n\n" +
                    update.releaseNotes.ifBlank { "تحسينات وإصلاحات جديدة." } +
                    "\n\nسيُنزل التطبيق التحديث ويتحقق من بصمته، ثم يعرض Android نافذة التثبيت. لن يُثبّت أي تحديث بصمت."
            )
            .setPositiveButton("تنزيل التحديث") { _, _ -> downloadUpdate(update) }
            .setNegativeButton("لاحقاً", null)
            .create()
        availableDialogShowing = true
        dialog.setOnDismissListener { availableDialogShowing = false }
        dialog.show()
        preferences.edit().putString(
            KEY_NOTIFIED_VERSION,
            NativeUpdateNoticePolicy.identity(update.versionCode, update.versionName)
        ).apply()
    }

    private fun checkForUpdate(force: Boolean) {
        if (destroyed || checkInProgress) return
        val now = System.currentTimeMillis()
        val lastCheck = preferences.getLong(KEY_LAST_CHECK, 0L)
        if (!force && now - lastCheck < CHECK_INTERVAL_MS) return

        checkInProgress = true
        preferences.edit().putLong(KEY_LAST_CHECK, now).apply()
        thread(name = "AnwarAppUpdateCheck") {
            val result = runCatching { findLatestUpdate() }.getOrElse { error ->
                UpdateCheckResult(
                    failureMessage = when (error) {
                        is IOException -> "تعذّر الاتصال بخادم تحديث مفكرة أنوار. تحقق من الإنترنت وحاول مجدداً."
                        else -> "تعذّرت قراءة بيانات التحديث المنشورة. سنحافظ على التطبيق وبياناتك كما هي؛ حاول مجدداً لاحقاً."
                    }
                )
            }
            mainHandler.post {
                checkInProgress = false
                if (destroyed || activity.isFinishing || activity.isDestroyed) return@post
                latestUpdate = result.update
                val available = result.update
                if (available != null) {
                    val notifiedVersion = preferences.getString(KEY_NOTIFIED_VERSION, null)
                    if (NativeUpdateNoticePolicy.shouldPrompt(
                            notifiedVersion,
                            available.versionCode,
                            available.versionName
                        )
                    ) {
                        // Persist only after the dialog is actually shown. If
                        // the Activity loses focus or the process dies first,
                        // the next launch must offer the update again.
                        pendingAutomaticUpdateDialog = true
                    }
                }
                if (pendingDialogRequest) {
                    pendingDialogRequest = false
                    val prepared = preparedApkFile()
                    when {
                        prepared != null -> showPreparedUpdateDialog()
                        available != null -> {
                            pendingAutomaticUpdateDialog = false
                            showAvailableUpdateDialog(available)
                        }
                        result.currentVersionName != null -> Toast.makeText(
                            activity,
                            "مفكرتك محدّثة بالفعل — الإصدار " + result.currentVersionName + ".",
                            Toast.LENGTH_LONG
                        ).show()
                        else -> Toast.makeText(
                            activity,
                            result.failureMessage ?: "تعذّر التحقق من التحديث الآن. حاول مجدداً لاحقاً.",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                } else if (pendingAutomaticUpdateDialog && available != null && activity.hasWindowFocus()) {
                    pendingAutomaticUpdateDialog = false
                    showAvailableUpdateDialog(available)
                }
            }
        }
    }

    private fun findLatestUpdate(): UpdateCheckResult {
        val release = getJson(LATEST_RELEASE_URL)
        val assets = release.optJSONArray("assets")
            ?: throw IllegalStateException("The latest release has no asset list")
        val metadataAsset = findAsset(assets, UPDATE_METADATA_ASSET)
            ?: throw IllegalStateException("The published update manifest is missing")
        val metadata = getReleaseMetadata(metadataAsset)

        val targetPackage = metadata.optString("packageName")
        val versionName = metadata.optString("versionName")
        val versionCode = metadata.optLong("versionCode", -1L)
        val apkAssetName = metadata.optString("apkAssetName")
        val sha256 = metadata.optString("sha256").lowercase()

        if (targetPackage != PRODUCTION_PACKAGE || versionName.isBlank() ||
            versionCode <= 0L || apkAssetName.isBlank() ||
            !sha256.matches(Regex("^[a-f0-9]{64}$"))
        ) throw IllegalStateException("The published update manifest is invalid")

        val apkAsset = findAsset(assets, apkAssetName)
            ?: throw IllegalStateException("The APK asset named by the manifest is missing")
        val apkUrl = apkAsset.optString("browser_download_url")
        if (!isTrustedReleaseUrl(apkUrl)) {
            throw IllegalStateException("The APK asset URL is not an approved repository release URL")
        }

        val currentCode = currentInstalledVersionCode()
        if (versionCode <= currentCode) {
            return UpdateCheckResult(currentVersionName = currentInstalledVersionName())
        }

        val notes = metadata.optString("releaseNotes").take(MAX_RELEASE_NOTES_LENGTH)
        return UpdateCheckResult(
            update = UpdateInfo(versionName, versionCode, apkUrl, apkAssetName, sha256, notes)
        )
    }

    /**
     * GitHub's asset API supports a binary Accept header and redirects to the
     * asset CDN. Prefer that documented endpoint, then fall back to the
     * repository-scoped browser download URL for networks/proxies that reject it.
     */
    private fun getReleaseMetadata(asset: JSONObject): JSONObject {
        val apiUrl = asset.optString("url")
        if (isTrustedReleaseAssetApiUrl(apiUrl)) {
            val apiMetadata = runCatching {
                getJson(apiUrl, "application/octet-stream")
            }.getOrNull()
            if (apiMetadata?.has("packageName") == true) return apiMetadata
        }

        val browserUrl = asset.optString("browser_download_url")
        if (!isTrustedReleaseUrl(browserUrl)) {
            throw IllegalStateException("The update manifest URL is not an approved repository release URL")
        }
        val browserMetadata = getJson(browserUrl, "application/octet-stream")
        if (!browserMetadata.has("packageName")) {
            throw IllegalStateException("The downloaded update manifest has no package identity")
        }
        return browserMetadata
    }

    private fun findAsset(assets: org.json.JSONArray, name: String): JSONObject? {
        for (index in 0 until assets.length()) {
            val asset = assets.optJSONObject(index) ?: continue
            if (asset.optString("name") == name) return asset
        }
        return null
    }

    private fun getJson(
        address: String,
        accept: String = NativeUpdateRedirectPolicy.GITHUB_JSON_ACCEPT
    ): JSONObject {
        require(NativeUpdateRedirectPolicy.isAllowedInitialRequest(address, accept)) {
            "حُجب اتصال تحديث خارج وجهة GitHub المعتمدة."
        }

        var connection = openUpdateConnection(address, accept)
        try {
            var status = connection.responseCode
            if (status in 300..399) {
                val redirect = NativeUpdateRedirectPolicy.resolveAssetRedirect(
                    address,
                    connection.getHeaderField("Location")
                ) ?: throw IllegalStateException(
                    "حُجب تحويل تحديث إلى مضيف أو مسار غير معتمد."
                )
                connection.disconnect()
                connection = openUpdateConnection(redirect, accept)
                status = connection.responseCode
                if (status in 300..399) {
                    throw IllegalStateException(
                        "أوقفنا سلسلة تحويلات تحديث تتجاوز الحد الآمن."
                    )
                }
            }

            if (status !in 200..299) {
                throw UpdateNetworkException("Update server returned HTTP $status")
            }

            val body = connection.inputStream.use {
                NativeUpdateRedirectPolicy.readUtf8Bounded(it, MAX_JSON_LENGTH)
            }
            return JSONObject(body)
        } finally {
            connection.disconnect()
        }
    }

    private fun openUpdateConnection(address: String, accept: String): HttpURLConnection =
        (URL(address).openConnection() as HttpURLConnection).apply {
            connectTimeout = NETWORK_TIMEOUT_MS
            readTimeout = NETWORK_TIMEOUT_MS
            requestMethod = "GET"
            setRequestProperty("Accept", accept)
            setRequestProperty("User-Agent", "Mofakirat-Anwar-Android-Updater")
            setRequestProperty("X-GitHub-Api-Version", "2022-11-28")
            setRequestProperty("Cache-Control", "no-cache")
            setRequestProperty("Pragma", "no-cache")
            // Redirects are resolved and checked manually, one hop only.
            instanceFollowRedirects = false
        }

    private fun isTrustedReleaseUrl(value: String): Boolean =
        NativeUpdateRedirectPolicy.isAllowedBrowserReleaseAsset(value)

    private fun isTrustedReleaseAssetApiUrl(value: String): Boolean =
        NativeUpdateRedirectPolicy.isAllowedReleaseAssetApiUrl(value)

    private fun downloadUpdate(update: UpdateInfo) {
        if (preparedApkFile() != null) {
            installPreparedUpdate()
            return
        }

        val manager = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val request = DownloadManager.Request(Uri.parse(update.apkUrl))
            .setTitle("تحديث مفكرة أنوار " + update.versionName)
            .setDescription("تنزيل ملف التحديث والتحقق من سلامته")
            .setMimeType(APK_MIME_TYPE)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(false)
            .setDestinationInExternalFilesDir(
                activity,
                Environment.DIRECTORY_DOWNLOADS,
                update.apkAssetName
            )

        runCatching {
            downloadId = manager.enqueue(request)
            preferences.edit()
                .putLong(KEY_DOWNLOAD_ID, downloadId)
                .putString(KEY_PENDING_VERSION_NAME, update.versionName)
                .putLong(KEY_PENDING_VERSION_CODE, update.versionCode)
                .putString(KEY_PENDING_SHA256, update.sha256)
                .putString(KEY_PENDING_ASSET_NAME, update.apkAssetName)
                .apply()
            Toast.makeText(activity, "بدأ تنزيل تحديث مفكرة أنوار.", Toast.LENGTH_LONG).show()
        }.onFailure {
            Toast.makeText(activity, "تعذّر بدء تنزيل التحديث. حاول لاحقاً.", Toast.LENGTH_LONG).show()
        }
    }

    private fun inspectDownload(id: Long) {
        if (destroyed || verifyingDownload || id <= 0L) return
        val manager = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val cursor = runCatching { manager.query(DownloadManager.Query().setFilterById(id)) }.getOrNull()
            ?: return
        cursor.use {
            if (!it.moveToFirst()) return
            val status = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
            when (status) {
                DownloadManager.STATUS_SUCCESSFUL -> {
                    val uri = manager.getUriForDownloadedFile(id) ?: return
                    verifyAndPrepare(uri)
                }
                DownloadManager.STATUS_FAILED -> {
                    val reason = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON))
                    preferences.edit().remove(KEY_DOWNLOAD_ID).apply()
                    downloadId = -1L
                    Toast.makeText(
                        activity,
                        "تعذّر تنزيل التحديث (رمز " + reason + "). يمكنك المحاولة مجدداً.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }
    }

    private fun verifyAndPrepare(downloadUri: Uri) {
        if (verifyingDownload) return
        verifyingDownload = true
        val expectedDigest = preferences.getString(KEY_PENDING_SHA256, null).orEmpty()
        val targetCode = preferences.getLong(KEY_PENDING_VERSION_CODE, -1L)
        thread(name = "AnwarVerifyAppUpdate") {
            val prepared = runCatching {
                require(targetCode > currentInstalledVersionCode())
                require(expectedDigest.matches(Regex("^[a-f0-9]{64}$")))
                val directory = File(activity.cacheDir, "updates").apply { mkdirs() }
                val destination = File(directory, "mofakira-anwar-update.apk")
                val digest = MessageDigest.getInstance("SHA-256")
                val input = activity.contentResolver.openInputStream(downloadUri)
                    ?: throw IllegalStateException("Downloaded APK is unavailable")
                input.use { source ->
                    BufferedInputStream(source).use { buffered ->
                        FileOutputStream(destination).use { output ->
                            val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
                            while (true) {
                                val count = buffered.read(buffer)
                                if (count < 0) break
                                digest.update(buffer, 0, count)
                                output.write(buffer, 0, count)
                            }
                            output.fd.sync()
                        }
                    }
                }
                val actualDigest = digest.digest().joinToString("") { "%02x".format(it) }
                if (actualDigest != expectedDigest) {
                    destination.delete()
                    throw SecurityException("APK SHA-256 mismatch")
                }

                @Suppress("DEPRECATION")
                val signingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    PackageManager.GET_SIGNING_CERTIFICATES
                } else {
                    PackageManager.GET_SIGNATURES
                }
                val archiveInfo = activity.packageManager.getPackageArchiveInfo(
                    destination.absolutePath,
                    signingFlags
                ) ?: throw SecurityException("Downloaded file is not a readable Android package")
                @Suppress("DEPRECATION")
                val archiveVersion = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    archiveInfo.longVersionCode
                } else {
                    archiveInfo.versionCode.toLong()
                }
                if (archiveInfo.packageName != PRODUCTION_PACKAGE || archiveVersion != targetCode) {
                    destination.delete()
                    throw SecurityException("APK package identity or version does not match the update manifest")
                }

                @Suppress("DEPRECATION")
                val archiveSignatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    archiveInfo.signingInfo?.apkContentsSigners
                } else {
                    archiveInfo.signatures
                }
                val archiveFingerprints = archiveSignatures
                    ?.map { signature ->
                        NativeRuntimeIntegrityGuard.fingerprint(signature.toByteArray())
                    }
                    ?.toSet()
                    .orEmpty()
                if (!NativeRuntimeIntegrityGuard.matchesFingerprint(
                        BuildConfig.EXPECTED_SIGNING_CERT_SHA256,
                        archiveFingerprints
                    )
                ) {
                    destination.delete()
                    throw SecurityException(
                        "APK signing certificate does not match the embedded Golden certificate pin"
                    )
                }
                destination
            }.getOrNull()

            mainHandler.post {
                verifyingDownload = false
                if (destroyed || activity.isFinishing || activity.isDestroyed) return@post
                if (prepared == null) {
                    clearPendingUpdate()
                    Toast.makeText(
                        activity,
                        "لم يجتز ملف التحديث فحص السلامة؛ لم نفتح أداة التثبيت.",
                        Toast.LENGTH_LONG
                    ).show()
                } else {
                    preferences.edit().putString(KEY_VERIFIED_APK_PATH, prepared.absolutePath).apply()
                    pendingPreparedDialog = true
                    if (activity.hasWindowFocus()) showPreparedUpdateDialog()
                }
            }
        }
    }

    private fun preparedApkFile(): File? {
        val path = preferences.getString(KEY_VERIFIED_APK_PATH, null) ?: return null
        return File(path).takeIf { it.isFile && it.length() > 0L }
    }

    private fun installPreparedUpdate() {
        val file = preparedApkFile()
        if (file == null) {
            latestUpdate?.let { showUpdateDialog() }
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !activity.packageManager.canRequestPackageInstalls()
        ) {
            awaitingInstallPermission = true
            val settingsIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES)
                .setData(Uri.parse("package:" + activity.packageName))
            runCatching { activity.startActivity(settingsIntent) }.onFailure {
                awaitingInstallPermission = false
                Toast.makeText(
                    activity,
                    "افتح إعدادات Android واسمح لمفكرة أنوار بتثبيت التحديثات.",
                    Toast.LENGTH_LONG
                ).show()
            }
            return
        }

        runCatching {
            val uri = FileProvider.getUriForFile(
                activity,
                activity.packageName + ".updates",
                file
            )
            val installIntent = Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, APK_MIME_TYPE)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            activity.startActivity(installIntent)
        }.onFailure {
            Toast.makeText(
                activity,
                "تعذّر فتح مثبت Android. بقي ملف التحديث المحقق محفوظاً لإعادة المحاولة.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun currentInstalledVersionCode(): Long {
        @Suppress("DEPRECATION")
        val packageInfo = activity.packageManager.getPackageInfo(activity.packageName, 0)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            packageInfo.longVersionCode
        } else {
            packageInfo.versionCode.toLong()
        }
    }

    private fun currentInstalledVersionName(): String {
        @Suppress("DEPRECATION")
        return activity.packageManager.getPackageInfo(activity.packageName, 0).versionName
            ?: "المثبت حالياً"
    }

    private fun isInstalledVersionNewerThanPending(): Boolean {
        val targetCode = preferences.getLong(KEY_PENDING_VERSION_CODE, -1L)
        if (targetCode <= 0L) return false
        return runCatching { currentInstalledVersionCode() >= targetCode }.getOrDefault(false)
    }

    private fun clearPendingUpdate() {
        preparedApkFile()?.delete()
        preferences.edit()
            .remove(KEY_DOWNLOAD_ID)
            .remove(KEY_PENDING_VERSION_NAME)
            .remove(KEY_PENDING_VERSION_CODE)
            .remove(KEY_PENDING_SHA256)
            .remove(KEY_PENDING_ASSET_NAME)
            .remove(KEY_VERIFIED_APK_PATH)
            .apply()
        downloadId = -1L
    }

    private companion object {
        const val PRODUCTION_PACKAGE = "com.anwar.mofakira"
        const val LATEST_RELEASE_URL =
            "https://api.github.com/repos/byan80543-tech/mofakira-anouar/releases/latest"
        const val UPDATE_METADATA_ASSET = "mofakira-anwar-update.json"
        const val RELEASE_DOWNLOAD_PATH = "/byan80543-tech/mofakira-anouar/releases/download/"
        const val PREFERENCES = "anwar_app_updates_v1"
        const val KEY_LAST_CHECK = "last_check_at"
        const val KEY_NOTIFIED_VERSION = "notified_version"
        const val KEY_DOWNLOAD_ID = "download_id"
        const val KEY_PENDING_VERSION_NAME = "pending_version_name"
        const val KEY_PENDING_VERSION_CODE = "pending_version_code"
        const val KEY_PENDING_SHA256 = "pending_sha256"
        const val KEY_PENDING_ASSET_NAME = "pending_asset_name"
        const val KEY_VERIFIED_APK_PATH = "verified_apk_path"
        const val CHECK_INTERVAL_MS = 6L * 60L * 60L * 1000L
        const val NETWORK_TIMEOUT_MS = 20_000
        const val MAX_JSON_LENGTH = 64 * 1024
        const val MAX_RELEASE_NOTES_LENGTH = 700
        const val APK_MIME_TYPE = "application/vnd.android.package-archive"
    }
}
