# JNI methods are resolved by their exact class and method names at runtime.
# Keep the complete bridge and companion API available to minified instrumentation
# tests and future production integration; native symbol names must remain exact.
-keep class com.anwar.mofakira.NativeCoreBridge { *; }
-keep class com.anwar.mofakira.NativeCoreBridge$Companion { *; }
# AndroidX Test Runner loads Trace across the instrumentation/application classloader boundary.
-keep class androidx.tracing.** { *; }
