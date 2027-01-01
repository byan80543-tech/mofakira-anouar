# AndroidJUnitRunner executes inside the hardened target process during instrumentation.
# These dependencies are otherwise not reachable from the app's production entry points,
# so the isolated hardened APK must preserve their runtime ABI while R8 is enabled.
-keep class kotlin.** { *; }
-keep class androidx.tracing.** { *; }
