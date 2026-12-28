package com.anwar.mofakira

import android.app.Activity
import androidx.annotation.Keep

/**
 * Hardened-only host for instrumentation of the isolated, headless prosody
 * engine. It deliberately creates no browser or custom view and is absent
 * from the production Release source set.
 */
@Keep
class NativeProsodyBridgeTestHostActivity : Activity()
