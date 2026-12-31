package com.anouar.r8witness

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RuntimeWitnessInstrumentedTest {
    @Test
    fun capturesReducesAndReviewsRealReflectionSerializationAndJniRequests() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val scenario = "r8-release-seed"
        val result = JSONObject(LabRuntimeApi.execute(context, scenario))

        assertEquals("CLASS_NOT_FOUND", result.getString("reflectionOutcome"))
        assertTrue(result.getString("serializationOutput").contains("instrumentation-sample"))
        assertEquals("jni-ok", result.getString("jniOutput"))

        val records = result.getJSONArray("records")
        assertEquals(3, records.length())
        val mechanisms = (0 until records.length()).map { index ->
            val record = records.getJSONObject(index)
            assertTrue(record.getString("id").isNotBlank())
            assertTrue(record.getString("target").isNotBlank())
            assertTrue(record.getString("descriptor").isNotBlank())
            assertTrue(record.getString("member").isNotBlank())
            assertEquals(scenario, record.getString("scenario"))
            assertEquals("OBSERVED", record.getString("status"))
            assertEquals(
                setOf("id", "mechanism", "target", "descriptor", "scenario", "status", "member"),
                record.keys().asSequence().toSet()
            )
            record.getString("mechanism")
        }
        assertEquals(setOf("reflection", "serialization", "jni"), mechanisms.toSet())
        assertEquals(1, result.getInt("uncoveredCount"))
        assertEquals(
            "-keep,allowoptimization class com.anouar.r8witness.fixture.ReflectiveFixture { java.lang.String echo(java.lang.String); }",
            result.getString("proposal")
        )
        assertTrue(result.getBoolean("blockedWithoutReview"))
        assertTrue(result.getBoolean("passedWithReview"))
        assertFalse(result.getBoolean("uncoveredCount") < 0)
    }
}
