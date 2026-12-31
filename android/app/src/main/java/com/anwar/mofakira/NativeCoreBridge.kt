package com.anwar.mofakira

import androidx.annotation.Keep

/**
 * Narrow, opt-in bridge to the isolated Rust core.
 *
 * The production application does not call this bridge in this milestone.
 * Loading is explicit and failure-safe so a missing or incompatible native
 * library cannot prevent the Kotlin application from starting.
 */
@Keep
class NativeCoreBridge private constructor() {
    external fun nativeAbiVersion(): Int

    external fun nativeSelfTest(): Int

    companion object {
        private val libraryLoaded: Boolean by lazy(LazyThreadSafetyMode.SYNCHRONIZED) {
            try {
                System.loadLibrary("anouar_secure_core")
                true
            } catch (_: UnsatisfiedLinkError) {
                false
            } catch (_: SecurityException) {
                false
            }
        }

        fun loadIfAvailable(): NativeCoreBridge? {
            return if (libraryLoaded) NativeCoreBridge() else null
        }
    }
}
