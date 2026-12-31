package com.anouar.r8witness;

import androidx.annotation.Keep;

@Keep
public final class NativeBridge {
    static {
        System.loadLibrary("witness_jni");
    }

    public native String echo(String value);
}
