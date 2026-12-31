package com.anouar.r8witness;

import android.test.InstrumentationTestCase;
import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * JUnit 3 instrumentation using the platform runner. This avoids loading
 * AndroidX Test's Kotlin-backed FileTestStorage into the minified target app.
 */
public final class RuntimeWitnessInstrumentationTest extends InstrumentationTestCase {
    public void testCapturesReducesAndReviewsRealReflectionSerializationAndJniRequests() throws Exception {
        Context context = getInstrumentation().getTargetContext();
        String scenario = "r8-release-seed";
        JSONObject result = new JSONObject(LabRuntimeApi.execute(context, scenario));

        assertEquals("CLASS_NOT_FOUND", result.getString("reflectionOutcome"));
        assertTrue(result.getString("serializationOutput").contains("instrumentation-sample"));
        assertEquals("jni-ok", result.getString("jniOutput"));

        JSONArray records = result.getJSONArray("records");
        assertEquals(3, records.length());
        java.util.HashSet<String> mechanisms = new java.util.HashSet<>();
        for (int index = 0; index < records.length(); index++) {
            JSONObject record = records.getJSONObject(index);
            assertTrue(record.getString("id").length() > 0);
            assertTrue(record.getString("target").length() > 0);
            assertTrue(record.getString("descriptor").length() > 0);
            assertTrue(record.getString("member").length() > 0);
            assertEquals(scenario, record.getString("scenario"));
            assertEquals("OBSERVED", record.getString("status"));
            assertEquals(7, record.length());
            mechanisms.add(record.getString("mechanism"));
        }
        assertEquals(3, mechanisms.size());
        assertTrue(mechanisms.contains("reflection"));
        assertTrue(mechanisms.contains("serialization"));
        assertTrue(mechanisms.contains("jni"));

        assertEquals(1, result.getInt("uncoveredCount"));
        assertEquals(
            "-keep,allowoptimization class com.anouar.r8witness.fixture.ReflectiveFixture { java.lang.String echo(java.lang.String); }",
            result.getString("proposal")
        );

        JSONArray classifications = result.getJSONArray("classifications");
        assertEquals(3, classifications.length());
        java.util.HashMap<String, JSONObject> byMechanism = new java.util.HashMap<>();
        for (int index = 0; index < classifications.length(); index++) {
            JSONObject item = classifications.getJSONObject(index);
            byMechanism.put(item.getString("mechanism"), item);
        }
        assertEquals("UNCOVERED", byMechanism.get("reflection").getString("status"));
        assertEquals("COVERED", byMechanism.get("serialization").getString("status"));
        assertEquals(
            "covered-by-approved-library-baseline",
            byMechanism.get("serialization").getString("reason")
        );
        assertEquals("COVERED", byMechanism.get("jni").getString("status"));
        assertEquals(
            "covered-by-approved-keep-annotation",
            byMechanism.get("jni").getString("reason")
        );
        assertTrue(result.getBoolean("blockedWithoutReview"));
        assertTrue(result.getJSONArray("gateBlockers").length() > 0);
    }
}
