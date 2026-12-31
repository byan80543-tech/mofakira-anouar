package com.anwar.mofakira.r8witness

/**
 * Intentionally reachable only through a resource string in the hardened
 * instrumentation scenario. R8 should remove this class until a reviewer
 * approves the exact reflected-entrypoint rule.
 */
object ReflectiveOnlyFixture {
    @JvmStatic
    fun run(): String = "reflective-fixture-ran"
}
