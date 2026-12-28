package com.anwar.shared.core

import java.util.UUID

internal actual fun generateOpaqueId(): String = UUID.randomUUID().toString()
