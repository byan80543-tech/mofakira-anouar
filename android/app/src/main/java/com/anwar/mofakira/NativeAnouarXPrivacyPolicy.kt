package com.anwar.mofakira

/**
 * Lifecycle policy for the native AnouarX reader.
 *
 * Do not relock while Android is showing our credential prompt, while a
 * document picker is awaiting its result, during configuration changes, or
 * while this Activity is already finishing.
 */
internal object NativeAnouarXPrivacyPolicy {
    fun shouldRelockOnStop(
        authenticated: Boolean,
        promptingCredential: Boolean,
        externalActivityPending: Boolean,
        isChangingConfigurations: Boolean,
        isFinishing: Boolean
    ): Boolean = authenticated &&
        !promptingCredential &&
        !externalActivityPending &&
        !isChangingConfigurations &&
        !isFinishing
}
