# JNI methods are resolved by their exact class and method names at runtime.
# Keep the bridge stable when Release minification is enabled in a later,
# separately validated security-hardening milestone.
-keep class com.anwar.mofakira.NativeCoreBridge {
    native <methods>;
}
# AndroidX Test Runner loads Trace across the instrumentation/application classloader boundary.
-keep class androidx.tracing.** { *; }
# AndroidX Test Runner uses Kotlin's top-level lazy helper in the target process.
-keep class kotlin.LazyKt { *; }
