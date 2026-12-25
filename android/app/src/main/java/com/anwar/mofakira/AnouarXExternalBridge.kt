package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.net.Uri

/**
 * Explicit file-only handoff to the separately installed AnouarX package.
 * The Memo app has no library-store, Activity class, or Keystore dependency on AnouarX.
 */
internal object AnouarXExternalBridge {
    const val PACKAGE_NAME = "com.anwar.anwarx"
    const val ACTIVITY_NAME = "com.anwar.anwarx.AnouarXActivity"
    const val DOCUMENT_MIME = "application/vnd.anouarx.document+json"

    fun openLibrary(activity: Activity): Boolean = runCatching {
        activity.startActivity(
            Intent(Intent.ACTION_MAIN).setClassName(PACKAGE_NAME, ACTIVITY_NAME)
        )
        true
    }.getOrDefault(false)

    fun openDocument(activity: Activity, uri: Uri): Boolean = runCatching {
        activity.startActivity(
            Intent(Intent.ACTION_VIEW)
                .setClassName(PACKAGE_NAME, ACTIVITY_NAME)
                .setDataAndType(uri, DOCUMENT_MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        )
        true
    }.getOrDefault(false)
}
