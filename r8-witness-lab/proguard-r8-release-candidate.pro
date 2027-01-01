# Candidate-only bridge for the separately packaged Release instrumentation APK.
# The application itself calls this guard at startup; this narrow rule preserves
# the exact test-visible ABI for the non-published R8 candidate only.
-keep class com.anwar.mofakira.NativeRuntimeIntegrityGuard { *; }
-keep enum com.anwar.mofakira.NativeRuntimeIntegrityStatus { *; }
