package com.anouar.r8witness

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RuntimeWitnessInstrumentedTest {
    @Test
    fun capturesRealRequestsAcrossReflectionSerializationAndJni() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        RuntimeWitness.clearForTest(context)

        // In the hardened build, this resource-only reflective target is intentionally
        // not protected by a keep rule. A missing class is the expected R8 witness seed.
        assertEquals("CLASS_NOT_FOUND", ReflectionGateway.attempt(context, "r8-hardened-seed"))

        val json = SerializationGateway.encode(
            context,
            WitnessPayload("instrumentation-sample"),
            "r8-hardened-seed"
        )
        assertTrue(json.contains("instrumentation-sample"))

        assertEquals(
            "jni-ok",
            JniGateway.echo(context, "jni-ok", "r8-hardened-seed")
        )

        val lines = RuntimeWitness.readLinesForTest(context)
        assertEquals(3, lines.size)
        val records = lines.map(::JSONObject)
        assertEquals(
            setOf("reflection", "serialization", "jni"),
            records.map { it.getString("mechanism") }.toSet()
        )
        records.forEach { record ->
            assertTrue(record.getString("id").isNotBlank())
            assertTrue(record.getString("target").isNotBlank())
            assertTrue(record.getString("descriptor").isNotBlank())
            assertTrue(record.getString("member").isNotBlank())
            assertEquals("r8-hardened-seed", record.getString("scenario"))
            assertEquals("OBSERVED", record.getString("status"))
            assertEquals(
                setOf("id", "mechanism", "target", "descriptor", "scenario", "status", "member"),
                record.keys().asSequence().toSet()
            )
        }
    }
}
