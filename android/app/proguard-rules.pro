# JNI methods are resolved by their exact class and method names at runtime.
# Keep the bridge stable when Release minification is enabled in a later,
# separately validated security-hardening milestone.
-keep class com.anwar.mofakira.NativeCoreBridge { *; }
-keep class com.anwar.mofakira.NativeCoreBridge$Companion { *; }
# AndroidX Test Runner loads Trace across the instrumentation/application classloader boundary.
-keep class androidx.tracing.** { *; }
# AndroidX Test Runner executes in the target process and uses Kotlin stdlib APIs.
# Preserve the runtime ABI across the independently shrunk app and test APKs.
-keep class kotlin.** { *; }
