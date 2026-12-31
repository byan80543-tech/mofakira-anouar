package com.anouar.r8witness;

import android.test.InstrumentationTestCase;
import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.HashSet;

/**
 * JUnit 3 instrumentation using the platform runner. Assertions are local and
 * dependency-free so no test framework runtime has to be retained in the target APK.
 */
public final class RuntimeWitnessInstrumentationTest extends InstrumentationTestCase {
    public void testCapturesReducesAndReviewsRealReflectionSerializationAndJniRequests() throws Exception {
        Context context = getInstrumentation().getTargetContext();
        String scenario = "r8-release-seed";
        JSONObject result = new JSONObject(LabRuntimeApi.execute(context, scenario));

        verifyEqual("CLASS_NOT_FOUND", result.getString("reflectionOutcome"), "reflective target was not removed");
        verifyTrue(result.getString("serializationOutput").contains("instrumentation-sample"), "serialization result missing");
        verifyEqual("jni-ok", result.getString("jniOutput"), "JNI round trip failed");

        JSONArray records = result.getJSONArray("records");
        verifyEqual(3, records.length(), "expected three observed records");
        HashSet<String> mechanisms = new HashSet<>();
        for (int index = 0; index < records.length(); index++) {
            JSONObject record = records.getJSONObject(index);
            verifyTrue(record.getString("id").length() > 0, "record id is blank");
            verifyTrue(record.getString("target").length() > 0, "record target is blank");
            verifyTrue(record.getString("descriptor").length() > 0, "record descriptor is blank");
            verifyTrue(record.getString("member").length() > 0, "record member is blank");
            verifyEqual(scenario, record.getString("scenario"), "scenario mismatch");
            verifyEqual("OBSERVED", record.getString("status"), "runtime record is not OBSERVED");
            verifyEqual(7, record.length(), "witness record has unexpected fields");
            mechanisms.add(record.getString("mechanism"));
        }
        verifyEqual(3, mechanisms.size(), "expected three distinct mechanisms");
        verifyTrue(mechanisms.contains("reflection"), "reflection request missing");
        verifyTrue(mechanisms.contains("serialization"), "serialization request missing");
        verifyTrue(mechanisms.contains("jni"), "JNI request missing");

        verifyEqual(1, result.getInt("uncoveredCount"), "expected exactly one uncovered request");
        verifyEqual(
            "-keep,allowoptimization class com.anouar.r8witness.fixture.ReflectiveFixture { java.lang.String echo(java.lang.String); }",
            result.getString("proposal"),
            "reflective keep proposal was not narrow or exact"
        );

        JSONArray classifications = result.getJSONArray("classifications");
        verifyEqual(3, classifications.length(), "expected one classification per request");
        HashMap<String, JSONObject> byMechanism = new HashMap<>();
        for (int index = 0; index < classifications.length(); index++) {
            JSONObject item = classifications.getJSONObject(index);
            byMechanism.put(item.getString("mechanism"), item);
        }
        verifyEqual("UNCOVERED", byMechanism.get("reflection").getString("status"), "reflection was not marked UNCOVERED");
        verifyEqual("COVERED", byMechanism.get("serialization").getString("status"), "serialization was not covered");
        verifyEqual(
            "covered-by-approved-library-baseline",
            byMechanism.get("serialization").getString("reason"),
            "serialization coverage source is incorrect"
        );
        verifyEqual("COVERED", byMechanism.get("jni").getString("status"), "JNI was not covered");
        verifyEqual(
            "covered-by-approved-keep-annotation",
            byMechanism.get("jni").getString("reason"),
            "JNI coverage source is incorrect"
        );
        verifyTrue(result.getBoolean("blockedWithoutReview"), "live review gate accepted without human review");
        verifyTrue(result.getJSONArray("gateBlockers").length() > 0, "review gate did not explain the blocker");
    }

    private static void verifyTrue(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static void verifyEqual(Object expected, Object actual, String message) {
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(message + "; expected=" + expected + ", actual=" + actual);
        }
    }

    private static void verifyEqual(int expected, int actual, String message) {
        if (expected != actual) {
            throw new AssertionError(message + "; expected=" + expected + ", actual=" + actual);
        }
    }
}
