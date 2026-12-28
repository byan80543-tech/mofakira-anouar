package com.anwar.shared.core

import platform.Foundation.NSUUID

internal actual fun generateOpaqueId(): String = NSUUID().UUIDString.lowercase()
