package com.anouar.r8witness.fixture;

/**
 * Deliberately reachable only by a runtime class name stored in a resource.
 * The hardened variant should expose whether R8 removes this unapproved edge.
 */
public final class ReflectiveFixture {
    private ReflectiveFixture() {}

    public static String echo(String value) {
        return "echo:" + value;
    }
}
