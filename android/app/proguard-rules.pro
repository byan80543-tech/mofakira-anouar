# JNI resolves the bridge through its exact class and native method names.
# Preserve this deliberately small ABI in minified Release builds.
-keep class com.anwar.mofakira.NativeCoreBridge { *; }
-keep class com.anwar.mofakira.NativeCoreBridge$Companion { *; }
