# Test APK runs inside the target process and must retain the runner's runtime ABI.
-keep class kotlin.** { *; }
-keep class androidx.test.** { *; }
-keep class androidx.tracing.** { *; }
-keep class com.anwar.mofakira.NativeCoreBridgeInstrumentedTest { *; }
-keep class com.anwar.mofakira.NativeR8WitnessInstrumentedTest { *; }
-keep class com.anwar.mofakira.NativeReleaseIntegrityInstrumentedTest { *; }
