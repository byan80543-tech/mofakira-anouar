# JNI methods are resolved by their exact class and method names at runtime.
# Keep the bridge stable when Release minification is enabled in a later,
# separately validated security-hardening milestone.
-keep class com.anwar.mofakira.NativeCoreBridge {
    native <methods>;
}
# AndroidX Test Runner loads Trace across the instrumentation/application classloader boundary.
-keep class androidx.tracing.** { *; }
