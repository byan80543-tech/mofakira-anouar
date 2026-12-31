# android.test.InstrumentationTestRunner discovers JUnit3 tests reflectively.
# Keep one exact test class and method name in the separate AndroidTest APK only.
-keep,allowoptimization class com.anouar.r8witness.RuntimeWitnessInstrumentationTest {
    public void testCapturesReducesAndReviewsRealReflectionSerializationAndJniRequests();
}
