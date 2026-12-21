package com.anwar.mofakira

import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import java.util.UUID
import androidx.work.BackoffPolicy
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.util.concurrent.TimeUnit

internal object AnouarXRecoveryClient {
    const val AUTHORITY = "com.anwar.anouarx.recovery"
    const val CONTENT_URI = "content://$AUTHORITY"
    const val METHOD_BACKUP_RESULT = "backupResult"
    const val METHOD_LIST = "list"
    const val METHOD_READ = "read"
    const val EXTRA_ID = "id"
    const val KEY_LAST_GENERATION = "lastGeneration"
    const val KEY_LAST_BACKUP_AT = "lastBackupAt"
    const val KEY_LAST_BACKUP_COUNT = "lastBackupCount"
    const val KEY_BACKUP_STATE = "backupState"
    const val PREFS = "anouarx_local_recovery"

    private const val UNIQUE_WORK = "anouarx-local-writing-recovery"

    fun scheduleBackup(context: Context) {
        val appContext = context.applicationContext
        if (!providerAvailable(appContext)) {
            appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(KEY_BACKUP_STATE, "anouarx-not-installed").apply()
            return
        }
        val request = OneTimeWorkRequestBuilder<AnouarXRecoveryBackupWorker>()
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(appContext).enqueueUniqueWork(
            UNIQUE_WORK,
            ExistingWorkPolicy.KEEP,
            request
        )
    }

    fun providerAvailable(context: Context): Boolean = runCatching {
        context.packageManager.resolveContentProvider(AUTHORITY, PackageManager.MATCH_DEFAULT_ONLY) != null
    }.getOrDefault(false)
}

internal class AnouarXRecoveryBackupWorker(
    appContext: Context,
    parameters: WorkerParameters
) : CoroutineWorker(appContext, parameters) {

    override suspend fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences(
            AnouarXRecoveryClient.PREFS,
            Context.MODE_PRIVATE
        )
        return try {
            val snapshot = NativeWritingLibraryStore.createRecoverySnapshot(applicationContext)
                ?: run {
                    prefs.edit().putString(AnouarXRecoveryClient.KEY_BACKUP_STATE, "empty").apply()
                    return Result.success()
                }

            if (!AnouarXRecoveryClient.providerAvailable(applicationContext)) {
                prefs.edit().putString(AnouarXRecoveryClient.KEY_BACKUP_STATE, "anouarx-not-installed").apply()
                return Result.success()
            }

            val requestId = UUID.randomUUID().toString()
            val streamUri = Uri.parse("${AnouarXRecoveryClient.CONTENT_URI}/backup/$requestId")
            val payload = snapshot.toByteArray(Charsets.UTF_8)
            try {
                val output = applicationContext.contentResolver.openOutputStream(streamUri, "w")
                    ?: return Result.retry()
                output.use { it.write(payload); it.flush() }
            } finally {
                payload.fill(0)
            }
            val response = applicationContext.contentResolver.call(
                Uri.parse(AnouarXRecoveryClient.CONTENT_URI),
                AnouarXRecoveryClient.METHOD_BACKUP_RESULT,
                requestId,
                null
            ) ?: return Result.retry()

            val metadata = JSONObject(
                response.getString("metadata")
                    ?: throw IllegalStateException("AnouarX did not confirm the backup generation.")
            )
            val sourceCount = JSONObject(snapshot).optJSONArray("works")?.length() ?: -1
            if (!metadata.optBoolean("valid", false) ||
                metadata.optInt("workCount", -1) != sourceCount) {
                throw IllegalStateException("AnouarX backup verification did not match the source work count.")
            }

            prefs.edit()
                .putString(AnouarXRecoveryClient.KEY_BACKUP_STATE, "ready")
                .putLong(AnouarXRecoveryClient.KEY_LAST_GENERATION, metadata.optLong("generation"))
                .putLong(AnouarXRecoveryClient.KEY_LAST_BACKUP_AT, metadata.optLong("createdAt"))
                .putInt(AnouarXRecoveryClient.KEY_LAST_BACKUP_COUNT, metadata.optInt("workCount"))
                .apply()
            Result.success()
        } catch (security: SecurityException) {
            prefs.edit().putString(AnouarXRecoveryClient.KEY_BACKUP_STATE, "signature-mismatch").apply()
            Result.failure()
        } catch (error: IllegalArgumentException) {
            prefs.edit().putString(AnouarXRecoveryClient.KEY_BACKUP_STATE, "invalid-snapshot").apply()
            Result.failure()
        } catch (error: Exception) {
            if (NativeWritingEncryptedStore.isAuthenticationExpired(error)) {
                // The writing key requires a recent device credential.
                // Do not spin background retries; the next authenticated app
                // foreground will enqueue a fresh, user-authorized backup.
                prefs.edit()
                    .putString(AnouarXRecoveryClient.KEY_BACKUP_STATE, "waiting-for-device-auth")
                    .commit()
                return Result.failure()
            }
            prefs.edit().putString(AnouarXRecoveryClient.KEY_BACKUP_STATE, "retry-needed").apply()
            Result.retry()
        }
    }
}
