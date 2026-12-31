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

        // R8 deliberately removes this class because its only entrypoint is a
        // resource string. The runtime observer must still record the attempted request.
        assertEquals("CLASS_NOT_FOUND", ReflectionGateway.attempt(context, scenario))

        val json = SerializationGateway.encode(
            context,
            WitnessPayload("instrumentation-sample"),
            scenario
        )
        assertTrue(json.contains("instrumentation-sample"))

        assertEquals(
            "jni-ok",
            JniGateway.echo(context, "jni-ok", scenario)
        )

        val lines = RuntimeWitness.readLines(context).filter { line ->
            JSONObject(line).getString("scenario") == scenario
        }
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
            assertEquals(scenario, record.getString("scenario"))
            assertEquals("OBSERVED", record.getString("status"))
            assertEquals(
                setOf("id", "mechanism", "target", "descriptor", "scenario", "status", "member"),
                record.keys().asSequence().toSet()
            )
        }

        val serializationKey = SymbolKey(
            "org.json.JSONObject",
            "put",
            "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;"
        )
        val jniKey = SymbolKey(
            "com.anouar.r8witness.NativeBridge",
            "echo",
            "(Ljava/lang/String;)Ljava/lang/String;"
        )
        val directEvidence = setOf(serializationKey, jniKey)
        val firstPass = WitnessPipeline.inspect(
            context = context,
            scenario = scenario,
            catalog = CoverageCatalog(directBytecodeReferences = directEvidence)
        )

        assertEquals(1, firstPass.reduction.uncoveredCount)
        val uncovered = firstPass.reduction.records.single { it.mechanism == "reflection" }
        assertEquals("UNCOVERED", uncovered.status)
        val proposal = firstPass.reduction.proposedRules.single()
        assertEquals(
            "-keep,allowoptimization class com.anouar.r8witness.fixture.ReflectiveFixture { java.lang.String echo(java.lang.String); }",
            proposal
        )
        assertFalse(firstPass.gate.passed)

        // A second pass includes the reviewed, exact-signature class-retention rule.
        val approvedReview = RuleReview(
            rule = proposal,
            approved = true,
            reviewer = "runtime-witness-test-reviewer",
            justification = "The class name is loaded from a resource string and R8 removed it; this exact rule retains only the reflected class and echo signature without renaming the externally addressed class."
        )
        val approvedPass = WitnessPipeline.inspect(
            context = context,
            scenario = scenario,
            catalog = CoverageCatalog(
                approvedRules = setOf(SymbolKey.from(uncovered)),
                directBytecodeReferences = directEvidence
            ),
            reviewedRules = listOf(proposal),
            reviews = listOf(approvedReview)
        )
        assertEquals(0, approvedPass.reduction.uncoveredCount)
        assertTrue(approvedPass.gate.passed)
    }
}
