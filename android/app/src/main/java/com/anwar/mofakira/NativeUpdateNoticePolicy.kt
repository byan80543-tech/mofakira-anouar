package com.anwar.mofakira

/** Stable identity for an update prompt after the UI has been presented. */
internal object NativeUpdateNoticePolicy {
    fun identity(versionCode: Long, versionName: String): String {
        require(versionCode > 0L)
        require(versionName.isNotBlank())
        return "$versionCode:$versionName"
    }

    fun shouldPrompt(
        lastNotifiedIdentity: String?,
        versionCode: Long,
        versionName: String
    ): Boolean = lastNotifiedIdentity != identity(versionCode, versionName)
}
