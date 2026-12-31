package com.anwar.mofakira

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.anwar.mofakira.r8witness.NativeR8WitnessProbe
import com.anwar.mofakira.r8witness.RuntimeWitness
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeR8WitnessInstrumentedTest {
    @Test
    fun hardenedGoldenUsesRealNotebookCodecAndRustJniAndDetectsRemovedReflection() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val scenario = "golden-r8-hardened"
        val result = JSONObject(NativeR8WitnessProbe.execute(context, scenario))

        assertEquals("CLASS_NOT_FOUND", result.getString("reflectionOutcome"))
        assertTrue(result.getBoolean("serializationRoundTrip"))
        assertEquals(1, result.getInt("jniAbiVersion"))
        assertEquals(0, result.getInt("jniSelfTest"))

        val records = result.getJSONArray("records")
        assertEquals(4, records.length())
        val expectedFields = setOf(
            "id", "mechanism", "target", "descriptor", "scenario", "status", "member"
        )
        val observedMechanisms = (0 until records.length()).map { index ->
            val record = records.getJSONObject(index)
            assertEquals(expectedFields, record.keys().asSequence().toSet())
            assertEquals("OBSERVED", record.getString("status"))
            assertEquals(scenario, record.getString("scenario"))
            record.getString("mechanism")
        }
        assertEquals(1, observedMechanisms.count { it == "reflection" })
        assertEquals(1, observedMechanisms.count { it == "serialization" })
        assertEquals(2, observedMechanisms.count { it == "jni" })

        val classifications = result.getJSONArray("classifications")
        assertEquals(4, classifications.length())
        val classified = (0 until classifications.length()).map { index ->
            classifications.getJSONObject(index)
        }
        val reflection = classified.single { it.getString("mechanism") == "reflection" }
        val serialization = classified.single { it.getString("mechanism") == "serialization" }
        val jni = classified.filter { it.getString("mechanism") == "jni" }

        assertEquals("UNCOVERED", reflection.getString("status"))
        assertEquals("COVERED", serialization.getString("status"))
        assertEquals(
            "covered-by-approved-library-baseline",
            serialization.getString("reason")
        )
        assertEquals(2, jni.size)
        jni.forEach { record ->
            assertEquals("COVERED", record.getString("status"))
            assertEquals(
                "covered-by-approved-keep-annotation",
                record.getString("reason")
            )
        }

        assertEquals(1, result.getInt("uncoveredCount"))
        assertEquals(
            "-keep,allowoptimization class com.anwar.mofakira.r8witness.ReflectiveOnlyFixture { void run(); }",
            result.getString("proposal")
        )
        assertTrue(result.getBoolean("reviewGateBlocked"))
        assertTrue(result.getJSONArray("gateBlockers").length() > 0)
    }
    @Test
    fun hardenedWitnessRejectsUnapprovedTargetsAndFreeFormScenarios() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        RuntimeWitness.clearForTest(context)
        assertThrows(IllegalArgumentException::class.java) {
            RuntimeWitness.record(
                context = context,
                mechanism = "reflection",
                target = "com.example.UserSuppliedTitle",
                descriptor = "()V",
                scenario = "golden-r8-hardened",
                member = "run"
            )
        }
        assertThrows(IllegalArgumentException::class.java) {
            RuntimeWitness.record(
                context = context,
                mechanism = "reflection",
                target = "com.anwar.mofakira.r8witness.ReflectiveOnlyFixture",
                descriptor = "()V",
                scenario = "user-supplied-title",
                member = "run"
            )
        }
        assertTrue(RuntimeWitness.readLines(context).isEmpty())
    }

}
