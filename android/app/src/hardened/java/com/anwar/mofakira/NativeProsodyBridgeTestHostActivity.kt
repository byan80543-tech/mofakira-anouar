package com.anwar.mofakira

import android.app.Activity

/**
 * Hardened-only host for instrumentation of the isolated, headless prosody
 * engine. Kept out of the production Release source set and manifest.
 */
class NativeProsodyBridgeTestHostActivity : Activity()
