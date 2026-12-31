package com.anouar.r8witness;

public final class NativeBridge {
    static {
        System.loadLibrary("witness_jni");
    }

    public native String echo(String value);
}
